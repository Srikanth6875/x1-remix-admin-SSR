import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { ResellerModal } from "./ResellerModal";
import { ChevronUp, ChevronDown } from "lucide-react";
import { ActionButtons } from "./ActionButtons";

type ColumnDef = {
  key: string;
  label: string;
};

type Props = {
  initialData: any[];
  columns: ColumnDef[];
  userId: number;
};

type SortConfig = {
  key: string;
  direction: "asc" | "desc";
} | null;

export const ResellerTable = ({ initialData, columns, userId }: Props) => {
  const [searchParams, setSearchParams] = useSearchParams();

  /* -------------------- Modal Logic -------------------- */
  const action = searchParams.get("action");
  const editId = searchParams.get("editId");

  const resellerToEdit = editId
    ? initialData.find((r) => r.id === Number(editId))
    : null;

  const showModal = action === "add" || !!resellerToEdit;

  const openAddModal = () => {
    setSearchParams((prev) => {
      prev.set("action", "add");
      prev.delete("editId");
      return prev;
    });
  };

  const openEditModal = (id: number) => {
    setSearchParams((prev) => {
      prev.set("editId", String(id));
      prev.delete("action");
      return prev;
    });
  };

  const closeModal = () => {
    setSearchParams((prev) => {
      prev.delete("action");
      prev.delete("editId");
      return prev;
    });
  };

  useEffect(() => {
    document.body.style.overflow = showModal ? "hidden" : "unset";
  }, [showModal]);

  /* -------------------- Search & Sorting -------------------- */
  const [searchTerm, setSearchTerm] = useState("");
  const [sortConfig, setSortConfig] = useState<SortConfig>(null);

  const handleSort = (key: string) => {
    setSortConfig((prev) => {
      if (prev?.key === key) {
        return {
          key,
          direction: prev.direction === "asc" ? "desc" : "asc",
        };
      }
      return { key, direction: "asc" };
    });
  };

  const filteredAndSortedData = useMemo(() => {
    let data = [...initialData];

    /* Global Search */
    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      data = data.filter((row) =>
        columns.some((col) =>
          String(row[col.key] ?? "")
            .toLowerCase()
            .includes(lower)
        )
      );
    }

    /* Sorting */
    if (sortConfig) {
      data.sort((a, b) => {
        const aVal = a[sortConfig.key];
        const bVal = b[sortConfig.key];

        if (aVal == null) return 1;
        if (bVal == null) return -1;

        if (typeof aVal === "number" && typeof bVal === "number") {
          return sortConfig.direction === "asc"
            ? aVal - bVal
            : bVal - aVal;
        }

        return sortConfig.direction === "asc"
          ? String(aVal).localeCompare(String(bVal))
          : String(bVal).localeCompare(String(aVal));
      });
    }

    return data;
  }, [initialData, searchTerm, sortConfig, columns]);

  const renderSortIcon = (key: string) => {
    const baseClass = "ml-1 h-3 w-3 text-gray-400";

    if (sortConfig?.key !== key) {
      return (
        <span className="ml-1 flex flex-col leading-none">
          <ChevronUp className={baseClass} />
          <ChevronDown className={baseClass} />
        </span>
      );
    }

    return sortConfig.direction === "asc" ? (
      <ChevronUp className="ml-1 h-3 w-3 text-gray-700" />
    ) : (
      <ChevronDown className="ml-1 h-3 w-3 text-gray-700" />
    );
  };


  /* -------------------- JSX -------------------- */
  return (
    <div className="p-4 bg-white rounded-lg shadow-lg">
      <div className="flex justify-between items-center mb-2">
        <h1 className="text-xl font-bold text-gray-800">Resellers List</h1>

        {userId !== 2 && (
          <button
            onClick={openAddModal}
            className="px-3 py-1 bg-gradient-to-r from-emerald-400 to-teal-500 text-white rounded-lg shadow-md hover:shadow-lg transition"
          >
            Add Reseller
          </button>
        )}
      </div>

      {/* Global Search */}
      <input
        type="text"
        placeholder="Search resellers..."
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        className="mb-3 w-full md:w-1/3 px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-gray-400"
      />

      {showModal && (
        <ResellerModal reseller={resellerToEdit} onClose={closeModal} />
      )}

      <div className="overflow-x-auto">
        <table className="min-w-full border border-gray-200">
          <thead className="bg-gray-100">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  onClick={() => handleSort(col.key)}
                  className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider border-b cursor-pointer select-none"
                >
                  <div className="flex items-center">
                    {col.label}
                    {renderSortIcon(col.key)}
                  </div>
                </th>
              ))}

              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider border-b">
                Actions
              </th>
            </tr>
          </thead>

          <tbody className="bg-white divide-y divide-gray-200">
            {filteredAndSortedData.map((row) => (
              <tr key={row.id} className="hover:bg-gray-50">
                {columns.map((col) => (
                  <td key={col.key} className="px-2 py-2 text-sm">
                    {row[col.key]}
                  </td>
                ))}

                <td className="px-4 py-3 text-sm">
                  <ActionButtons
                    reseller={row}
                    onEdit={() => openEditModal(row.id)}
                    userId={userId}
                  />
                </td>
              </tr>
            ))}

            {filteredAndSortedData.length === 0 && (
              <tr>
                <td
                  colSpan={columns.length + 1}
                  className="text-center py-6 text-gray-500"
                >
                  No records found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
