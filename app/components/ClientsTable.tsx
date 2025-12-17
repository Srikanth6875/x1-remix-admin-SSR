import { useMemo, useState } from "react";
import { ChevronUp, ChevronDown } from "lucide-react";


type ColumnDef = {
    key: string;
    label: string;
};

type Props = {
    initialData: any[];
    columns: ColumnDef[];
};

type SortConfig = {
    key: string;
    direction: "asc" | "desc";
} | null;

export const ClientsTable = ({ initialData, columns }: Props) => {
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


    return (
        <div className="p-4 bg-white rounded-lg shadow-lg">
            <div className="flex justify-between items-center mb-2">
                <h1 className="text-xl font-bold text-gray-800">Clients List</h1>
            </div>

            {/* Global Search */}
            <input
                type="text"
                placeholder="Search clients..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="mb-3 w-full md:w-1/3 px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-gray-400"
            />

            <div className="overflow-x-auto">
                <table className="min-w-full border border-gray-200">
                    <thead className="bg-gradient-to-r from-gray-100 to-gray-200">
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
                        </tr>
                    </thead>

                    <tbody className="bg-white divide-y divide-gray-200">
                        {filteredAndSortedData.map((row) => (
                            <tr key={row.id} className="hover:bg-gray-50">
                                {columns.map((col) => (
                                    <td key={col.key} className="px-4 py-3 text-sm">
                                        {row[col.key]}
                                    </td>
                                ))}
                            </tr>
                        ))}

                        {filteredAndSortedData.length === 0 && (
                            <tr>
                                <td
                                    colSpan={columns.length}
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
