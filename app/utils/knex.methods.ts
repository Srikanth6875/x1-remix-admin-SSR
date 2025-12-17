import type { Knex } from "knex";
import { getDb } from "../shared-library/db.server";

type Primitive = string | number | boolean | null | Date;
type JoinType = "inner" | "left" | "right";
type Operator = "=" | "!=" | ">" | "<" | ">=" | "<=" | "like";

interface Condition {
  column: string;
  operator?: Operator;
  value: Primitive;
}

interface ConditionGroup {
  and?: Condition[];
  or?: Condition[];
}

interface JoinOption {
  table: string;
  first: string;
  second: string;
  operator?: Operator;
  type?: JoinType;
  onWhere?: Condition[];
}

interface OrderByOption {
  column: string;
  order?: "asc" | "desc";
}

interface IncludeOption {
  table: string;
  localKey: string;
  foreignKey: string;
  type?: JoinType;
  select?: string[];
  where?: Condition[];
}

interface BaseQueryOptions {
  select?: (string | Knex.Raw<any>)[];
  distinct?: boolean;

  joins?: JoinOption[];
  include?: IncludeOption[];

  where?: Record<string, Primitive>;
  orWhere?: Record<string, Primitive>;
  whereRaw?: Condition[];
  whereGroups?: ConditionGroup[];

  whereIn?: Record<string, Primitive[]>;
  whereLike?: Record<string, string>;
  whereBetween?: Record<string, [Primitive, Primitive]>;
  whereNull?: string[];

  groupBy?: string[];
  having?: Record<string, Primitive>;

  orderBy?: OrderByOption | OrderByOption[];
  limit?: number;
  offset?: number;

  includeDeleted?: boolean;
  transaction?: Knex.Transaction;
}

interface WriteQueryOptions extends BaseQueryOptions {
  data: Record<string, Primitive> | Record<string, Primitive>[];
  returning?: string | string[];
}

export class DatabaseService {
  public readonly knex: Knex;

  constructor() {
    this.knex = getDb();
  }

  private sanitize<T extends Record<string, any>>(obj: T | undefined | null): Partial<T> {
    const cleaned: Partial<T> = {};
    if (!obj) return cleaned;
    for (const [key, value] of Object.entries(obj)) {
      if (value !== undefined) {
        cleaned[key as keyof T] = value;
      }
    }
    return cleaned;
  }

  private applyJoin(qb: Knex.QueryBuilder, join: JoinOption) {
    const type = join.type ?? "inner";
    const operator = join.operator ?? "=";

    const joinFunc = (j: Knex.JoinClause) => {
      j.on(join.first, operator, join.second);
      join.onWhere?.forEach((c) =>
        j.andOn(c.column, c.operator ?? "=", this.knex.raw("?", [c.value]))
      );
    };

    if (type === "left") qb.leftJoin(join.table, joinFunc);
    else if (type === "right") qb.rightJoin(join.table, joinFunc);
    else qb.join(join.table, joinFunc);
  }

  private applyIncludes(query: Knex.QueryBuilder, includes?: IncludeOption[]) {
    includes?.forEach((inc) => {
      const type = inc.type ?? "left";

      const joinFunc = (j: Knex.JoinClause) => {
        j.on(inc.localKey, "=", inc.foreignKey);
        inc.where?.forEach((c) =>
          j.andOn(c.column, c.operator ?? "=", this.knex.raw("?", [c.value]))
        );
      };

      if (type === "left") query.leftJoin(inc.table, joinFunc);
      else if (type === "right") query.rightJoin(inc.table, joinFunc);
      else query.join(inc.table, joinFunc);

      if (inc.select && inc.select.length > 0) {
        query.select(inc.select.map((col) => `${inc.table}.${col} as ${inc.table}_${col}`));
      }
    });
  }

  /**
   * Applies all WHERE-related conditions directly to the query builder.
   * Returns true if any condition was applied.
   */
  private applyWhere(query: Knex.QueryBuilder, options: BaseQueryOptions): boolean {
    let hasConditions = false;

    // Basic where
    const where = this.sanitize(options.where);
    if (Object.keys(where).length > 0) {
      query.where(where);
      hasConditions = true;
    }

    // orWhere
    const orWhere = this.sanitize(options.orWhere);
    if (Object.keys(orWhere).length > 0) {
      query.orWhere(orWhere);
      hasConditions = true;
    }

    // Raw conditions
    if (options.whereRaw?.length) {
      options.whereRaw.forEach((c) =>
        query.where(c.column, c.operator ?? "=", c.value)
      );
      hasConditions = true;
    }

    // whereIn
    if (options.whereIn) {
      Object.entries(options.whereIn).forEach(([col, vals]) => {
        if (vals.length > 0) {
          query.whereIn(col, vals);
          hasConditions = true;
        }
      });
    }

    // whereLike
    if (options.whereLike) {
      Object.entries(options.whereLike).forEach(([col, val]) => {
        if (val !== undefined) {
          query.where(col, "like", val);
          hasConditions = true;
        }
      });
    }

    // whereBetween
    if (options.whereBetween) {
      Object.entries(options.whereBetween).forEach(([col, range]) => {
        if (range[0] !== undefined && range[1] !== undefined) {
          query.whereBetween(col, range);
          hasConditions = true;
        }
      });
    }

    // whereNull
    if (options.whereNull?.length) {
      options.whereNull.forEach((col) => query.whereNull(col));
      hasConditions = true;
    }

    // Complex grouped conditions (AND/OR nesting)
    if (options.whereGroups?.length) {
      options.whereGroups.forEach((group) => {
        query.orWhere((sub) => {
          group.and?.forEach((c) =>
            sub.where(c.column, c.operator ?? "=", c.value)
          );
          group.or?.forEach((c) =>
            sub.orWhere(c.column, c.operator ?? "=", c.value)
          );
        });
      });
      hasConditions = true;
    }

    return hasConditions;
  }

  private baseBuilderQuery(table: string, options: BaseQueryOptions = {}): Knex.QueryBuilder {
    let query = options.transaction ? this.knex(table).transacting(options.transaction) : this.knex(table);

    // Soft delete filter
    if (!options.includeDeleted) {
      query = query.whereNull(`${table}.deleted_at`);
    }

    // Select
    if (options.select?.length) {
      query = query.select(options.select);
    }

    if (options.distinct) {
      query = query.distinct();
    }

    // Joins
    options.joins?.forEach((j) => this.applyJoin(query, j));

    // Includes (eager-loading style)
    this.applyIncludes(query, options.include);

    // Where conditions – applied directly
    this.applyWhere(query, options);

    // Group By
    if (options.groupBy?.length) {
      query = query.groupBy(options.groupBy);
    }

    // Having
    const having = this.sanitize(options.having);
    if (Object.keys(having).length > 0) {
      Object.entries(having).forEach(([column, value]) => {
        if (value !== undefined) {
          query = query.having(column, "=", value);
        }
      });
    }

    // Order By
    if (options.orderBy) {
      const orders = Array.isArray(options.orderBy) ? options.orderBy : [options.orderBy];
      orders.forEach((o) => {
        query = query.orderBy(o.column, o.order ?? "asc");
      });
    }

    // Pagination
    if (options.limit !== undefined) query = query.limit(options.limit);
    if (options.offset !== undefined) query = query.offset(options.offset);

    return query;
  }

  /* ───────────────────────────── */
  /* READ METHODS                  */
  /* ───────────────────────────── */

  async find<T = unknown>(table: string, options: BaseQueryOptions = {}): Promise<T[]> {
    const query = this.baseBuilderQuery(table, options);
    this.DisplayLog(query);
    return await query;
  }

  async findOne<T = unknown>(table: string, options: BaseQueryOptions = {}): Promise<T | null> {
    const query = this.baseBuilderQuery(table, options).first();
    this.DisplayLog(query);
    return await query;
  }

  async findById<T = unknown>(table: string, id: Primitive, options: BaseQueryOptions = {}): Promise<T | null> {
    return this.findOne<T>(table, {
      ...options,
      where: { ...(options.where ?? {}), id },
    });
  }

  async countRows(table: string, options: BaseQueryOptions = {}): Promise<number> {
    const result = await this.baseBuilderQuery(table, options).count<{ count: string }>("* as count").first();
    this.DisplayLog(result ?? "count query");
    return Number(result?.count ?? 0);
  }

  /* ───────────────────────────── */
  /* WRITE METHODS                 */
  /* ───────────────────────────── */

  async insertQuery<T = unknown>(table: string, options: WriteQueryOptions): Promise<T | T[]> {
    const { data, returning = "*" } = options;

    if (!data || (Array.isArray(data) && data.length === 0)) {
      throw new Error("Insert requires non-empty data");
    }

    const query = this.baseBuilderQuery(table, options).insert(data).returning(returning);
    this.DisplayLog(query);

    const result = await query;
    return Array.isArray(data) ? result : result[0];
  }

  async updateQuery<T = unknown>(table: string, options: WriteQueryOptions): Promise<T[] | number> {
    const { data, returning } = options;

    if (!data) throw new Error("Update requires data");

    const qb = this.baseBuilderQuery(table, options).update(data);

    if (returning) {
      const result = await qb.returning(returning);
      this.DisplayLog(qb);
      return result;
    }

    const count = await qb;
    this.DisplayLog(qb);
    return count;
  }

  async deleteQuery(table: string, options: BaseQueryOptions = {}): Promise<number> {
    const qb = this.baseBuilderQuery(table, options).del();
    this.DisplayLog(qb);
    return await qb;
  }

  /* ───────────────────────────── */
  /* SOFT DELETE                   */
  /* ───────────────────────────── */

  async softDelete(table: string, where: Record<string, Primitive>): Promise<number> {
    const sanitized = this.sanitize(where);
    if (Object.keys(sanitized).length === 0) {
      throw new Error("softDelete requires where conditions");
    }

    const qb = this.knex(table)
      .where(sanitized)
      .update({ deleted_at: this.knex.fn.now() });

    this.DisplayLog(qb);
    return await qb;
  }

  async restore(table: string, where: Record<string, Primitive>): Promise<number> {
    const sanitized = this.sanitize(where);
    const qb = this.knex(table).where(sanitized).update({ deleted_at: null });
    this.DisplayLog(qb);
    return await qb;
  }

  async hardDeleteExpired(table: string, minutes = 1): Promise<number> {
    const qb = this.knex(table)
      .whereNotNull("deleted_at")
      .whereRaw(`deleted_at < NOW() - INTERVAL '${minutes} minute'`)
      .del();

    this.DisplayLog(qb);
    return await qb;
  }

  async rawQueryExecuter<T = any>(query: string, bindings: any[] = []): Promise<T> {
    this.logSql(query, bindings);
    const result = await this.knex.raw(query, bindings);
    return result.rows ?? result; // PostgreSQL returns .rows, others return array directly
  }

  private logSql(sql: string, bindings: any[]) {
    console.log("[Knex Raw]", sql.trim(), bindings ?? []);
  }

  /* ───────────────────────────── */
  /* LOGGING                       */
  /* ───────────────────────────── */

  private DisplayLog(query: Knex.QueryBuilder | any) {
    if (query && typeof (query as any).toSQL === "function") {
      const { sql, bindings } = (query as Knex.QueryBuilder).toSQL().toNative();
      console.log("[Knex]", sql, bindings ?? []);
    } else {
      console.log("[Knex Result]", query);
    }
  }
}

/*
1. Basic: Find All Records
const db = new DatabaseService();

const users = await db.find("users");
// → SELECT * FROM users WHERE deleted_at IS NULL

2. Find One Record
const user = await db.findOne("users", {
  where: { email: "john@example.com" }
});
// → SELECT * FROM users WHERE email = 'john@example.com' AND deleted_at IS NULL LIMIT 1

3. Find by ID (Convenient Helper)=
const user = await db.findById("users", 42);
// → SELECT * FROM users WHERE id = 42 AND deleted_at IS NULL LIMIT 1

4. Custom WHERE Conditions
const admins = await db.find("users", {
  where: { role: "admin" },
  orWhere: { email: "super@admin.com" }
});
// WHERE (role = 'admin' OR email = 'super@admin.com') AND deleted_at IS NULL

5. Complex WHERE with Raw Conditions & Groups
const activePosts = await db.find("posts", {
  where: { views: { operator: ">", value: 1000 } }, // views > 1000
  whereGroups: [
    {
      or: [
        { column: "title", operator: "like", value: "%AI%" },
        { column: "content", operator: "like", value: "%Grok%" }
      ]
    }
  ]
});
// WHERE views > 1000 AND (title LIKE '%AI%' OR content LIKE '%Grok%')

6. whereIn, whereLike, whereBetween, whereNull
const popularPosts = await db.find("posts", {
  whereIn: { user_id: [1, 5, 10] },
  whereLike: { title: "%tutorial%" },
  whereBetween: { created_at: ["2025-01-01", "2025-12-31"] },
  whereNull: ["deleted_at"] // redundant because soft delete does this by default
});

7. Joins (Manual Joins)
const postsWithAuthors = await db.find("posts", {
  joins: [
    {
      table: "users",
      first: "posts.user_id",
      second: "users.id",
      type: "left"
    }
  ],
  select: ["posts.*", "users.name as author_name", "users.email"]
});
// LEFT JOIN users ON posts.user_id = users.id

8. Include (Prisma-style Relations) – Recommended!
const posts = await db.find("posts", {
  include: [
    {
      table: "users",
      localKey: "posts.user_id",     // column in posts
      foreignKey: "users.id",        // column in users
      select: ["name", "email"],
      type: "left"
    }
  ],
  select: ["posts.*"] // main table columns
});
// → Joins users and selects users_name, users_email (aliased safely)

9. Multiple Includes (Nested-like)
const postsWithAuthorAndComments = await db.find("posts", {
  include: [
    {
      table: "users",
      localKey: "posts.user_id",
      foreignKey: "users.id",
      select: ["name", "email"]
    },
    {
      table: "comments",
      localKey: "posts.id",
      foreignKey: "comments.post_id",
      select: ["content"],
      where: [{ column: "comments.content", operator: "like", value: "%great%" }]
    }
  ]
});

10. Order By, Limit, Offset (Pagination)
const paginatedPosts = await db.find("posts", {
  orderBy: [
    { column: "views", order: "desc" },
    { column: "created_at", order: "desc" }
  ],
  limit: 10,
  offset: 20 // page 3 if limit=10
});

11. Distinct & Custom Select
const uniqueRoles = await db.find("users", {
  select: ["role"],
  distinct: true
});
// SELECT DISTINCT role FROM users

12. Group By + Having
const topAuthors = await db.find("posts", {
  select: ["users.name as author", this.knex.raw("COUNT(*) as post_count")],
  joins: [{ table: "users", first: "posts.user_id", second: "users.id" }],
  groupBy: ["users.name"],
  having: { post_count: { operator: ">=", value: 5 } } // post_count >= 5
});

13. Count Records
const totalPosts = await db.count("posts");
// → SELECT COUNT(*) FROM posts WHERE deleted_at IS NULL

const activeAdmins = await db.count("users", {
  where: { role: "admin" }
});

14. Insert Single Record
const newUser = await db.insert("users", {
  data: { name: "Alice", email: "alice@example.com", role: "user" },
  returning: ["id", "name", "email"]
});
// Returns the inserted row with selected fields

15. Insert Multiple (Batch)
const newPosts = await db.insert("posts", {
  data: [
    { title: "Post 1", content: "...", user_id: 1 },
    { title: "Post 2", content: "...", user_id: 1 }
  ],
  returning: "*"
});
// Returns array of inserted rows

16. Update
// Update + return updated rows
const updated = await db.update("users", {
  where: { id: 42 },
  data: { name: "John Updated" },
  returning: ["id", "name"]
});

// Update + return count only
const affected = await db.update("posts", {
  where: { views: { operator: "<", value: 100 } },
  data: { views: 100 }
});

17. Delete (Hard Delete)
const deletedCount = await db.delete("posts", {
  where: { id: 999 }
});
// Permanently removes rows

18. Soft Delete
await db.softDelete("users", { id: 123 });
// Sets deleted_at = NOW()

19. Restore Soft-Deleted
await db.restore("users", { id: 123 });
// Sets deleted_at = NULL

final complex query usage example:

const users = await db.find("users", {
  // Columns to select from users
  select: ["id", "name", "email", "role", "age"],

  // Joins
  joins: [
    {
      table: "orders",
      first: "users.id",
      second: "orders.user_id",
      type: "left",
      onWhere: [
        { column: "orders.total", operator: ">", value: 100 } // Only users with orders > 100
      ]
    }
  ],

  // Include related table (like eager loading)
  include: [
    {
      table: "profiles",
      localKey: "users.id",
      foreignKey: "profiles.user_id",
      select: ["bio", "avatar"]
    }
  ],

  // Filters
  where: { role: "admin" }, // basic AND condition
  orWhere: { role: "manager" }, // OR condition
  whereRaw: [{ column: "age", operator: ">", value: 25 }], // custom raw condition
  whereIn: { id: [1, 2, 3, 4] }, // id IN (...)
  whereLike: { email: "%@example.com" }, // pattern match
  whereBetween: { age: [20, 40] }, // age BETWEEN 20 AND 40
  whereNull: ["deleted_at"], // soft delete filter
  whereGroups: [
    {
      and: [{ column: "name", operator: "like", value: "%John%" }],
      or: [{ column: "email", operator: "like", value: "%doe%" }]
    }
  ],

  // Grouping and ordering
  groupBy: ["users.id"],
  orderBy: [{ column: "age", order: "desc" }, { column: "name", order: "asc" }],

  // Pagination
  limit: 10,
  offset: 0
});

console.log(users);




SELECT 
  users.id, users.name, users.email, users.role, users.age,
  profiles.bio AS profiles_bio, profiles.avatar AS profiles_avatar
FROM users
LEFT JOIN orders 
  ON users.id = orders.user_id 
  AND orders.total > 100
LEFT JOIN profiles 
  ON users.id = profiles.user_id
WHERE users.role = 'admin'
  OR users.role = 'manager'
  AND age > 25
  AND users.id IN (1,2,3,4)
  AND email LIKE '%@example.com'
  AND age BETWEEN 20 AND 40
  AND deleted_at IS NULL
  AND (name LIKE '%John%' OR email LIKE '%doe%')
GROUP BY users.id
ORDER BY age DESC, name ASC
LIMIT 10 OFFSET 0;








*/