import bcrypt from "bcrypt";
import { DatabaseService } from "~/shared-library/DatabaseService.service";

export class AuthService {
  private db: DatabaseService;

  constructor() {
    this.db = new DatabaseService();
  }

  async validateLogin(email: string, password: string) {
    const result = await this.db.query("users", "select", {
      where: { u_email: email },
      limit: 1,
    });

    if (!result || result.length === 0) return null;
    const user = result[0];
    const match = await bcrypt.compare(password, user.u_password_hash);
    if (!match) return null;

    return {
      id: user.u_id,
      username: user.u_username,
      email: user.u_email,
    };
  }

  async checkUserPermission(userId: number, appType: string, runType?: string) {
    if (runType) {
      return await this.getRunTypePermission(userId, appType, runType);
    }
    return await this.getDefaultAppPermission(userId, appType);
  }


  private async getRunTypePermission(userId: number, appType: string, runType: string) {
    const row = await this.db.knex('users as u')
      .join('user_role_map as urm', 'u.u_id', 'urm.urm_u_id')
      .join('roles as r', 'urm.urm_r_id', 'r.r_id')
      .join('role_permissions as rp', 'r.r_id', 'rp.rp_r_id')
      .join('app_run_types as ar', 'rp.rp_app_run_type_id', 'ar.ar_id')
      .join('app_types as a', 'ar.ar_a_id', 'a.a_id')
      .where({
        'u.u_id': userId,
        'u.u_status': true,
        'r.r_status': true,
        'a.a_type': appType,
        'ar.ar_type': runType,
      })
      .select('ar.ar_class as class_Name', 'ar.ar_method as class_Method_Name')
      .first();
    return row ?? null;
  }

  private async getDefaultAppPermission(userId: number, appType: string) {
    const row = await this.db.knex('users as u')
      .join('user_role_map as urm', 'u.u_id', 'urm.urm_u_id')
      .join('roles as r', 'urm.urm_r_id', 'r.r_id')
      .join('role_permissions as rp', 'r.r_id', 'rp.rp_r_id')
      .join('app_types as a', 'rp.rp_app_type_id', 'a.a_id')
      .where({
        'u.u_id': userId,
        'u.u_status': true,
        'r.r_status': true,
        'a.a_type': appType,
      })
      .select('a.a_default_class as class_Name', 'a.a_default_method as class_Method_Name')
      .first();
    return row ?? null;
  }


}
