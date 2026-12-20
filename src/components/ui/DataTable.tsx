'use client';

import { useState } from 'react';
import { flexRender } from '@tanstack/react-table';
import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useLegacyTable,
} from '@tanstack/react-table/legacy';
import type {
  PaginationState,
  RowSelectionState,
  SortingState,
} from '@tanstack/react-table';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
} from 'lucide-react';
import { downloadSafeCsv } from '@/lib/ui/csv';
import { cn } from '@/lib/ui/cn';
import { Button } from './Button';
import { EmptyState } from './Display';

export interface DataTableCsvColumn<T> {
  header: string;
  accessor: (row: T) => unknown;
}

export interface DataTableProps<T extends { id: string }> {
  data: T[];
  columns: LegacyColumnDef<T, unknown>[];
  searchPlaceholder?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  defaultPageSize?: number;
  loading?: boolean;
  enableRowSelection?: boolean;
  bulkActions?: (selectedRows: T[], clearSelection: () => void) => React.ReactNode;
  toolbarSlot?: React.ReactNode;
  csvExport?: {
    fileName: string;
    columns: DataTableCsvColumn<T>[];
  };
  className?: string;
}

export function DataTable<T extends { id: string }>({
  data,
  columns,
  searchPlaceholder = 'Cari data…',
  emptyTitle = 'Belum ada data',
  emptyDescription = 'Tambahkan entri baru atau sesuaikan kata kunci pencarian Anda.',
  defaultPageSize = 10,
  loading = false,
  enableRowSelection = false,
  bulkActions,
  toolbarSlot,
  csvExport,
  className,
}: DataTableProps<T>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: defaultPageSize,
  });

  const table = useLegacyTable({
    data,
    columns,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    enableRowSelection,
    state: {
      sorting,
      globalFilter,
      rowSelection,
      pagination,
    },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onRowSelectionChange: setRowSelection,
    onPaginationChange: setPagination,
  });

  const filteredRows = table.getFilteredRowModel().rows;
  const visibleRows = table.getRowModel().rows;
  const selectedRows = table.getSelectedRowModel().rows.map((r) => r.original);
  const clearSelection = (): void => setRowSelection({});

  const pageCount = Math.max(1, table.getPageCount());
  const currentPage = pagination.pageIndex + 1;

  function handleExportCsv(): void {
    if (!csvExport) return;
    const rowsToExport =
      selectedRows.length > 0 ? selectedRows : filteredRows.map((r) => r.original);
    downloadSafeCsv(csvExport.fileName, rowsToExport, csvExport.columns);
  }

  return (
    <div
      className={cn(
        'overflow-hidden rounded-2xl border border-line bg-surface shadow-xs',
        className,
      )}
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface-soft px-4 py-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-fg-muted" />
            <input
              type="search"
              value={globalFilter}
              onChange={(e) => {
                setGlobalFilter(e.target.value);
                setPagination((p) => ({ ...p, pageIndex: 0 }));
              }}
              placeholder={searchPlaceholder}
              className="h-9 w-full rounded-xl border border-line bg-surface pr-3 pl-9 text-xs text-fg outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </div>
          {toolbarSlot}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {csvExport ? (
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              disabled={filteredRows.length === 0}
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {selectedRows.length > 0
                  ? `Export (${selectedRows.length})`
                  : 'Export CSV'}
              </span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Bulk Action Bar */}
      {enableRowSelection && selectedRows.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-brand-soft px-4 py-2 text-xs">
          <span className="font-semibold text-brand">
            {selectedRows.length} baris dipilih
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {bulkActions?.(selectedRows, clearSelection)}
            <Button variant="ghost" size="sm" onClick={clearSelection}>
              Batal pilih
            </Button>
          </div>
        </div>
      ) : null}

      {/* Table Body */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="border-b border-line bg-surface-soft text-[11px] font-bold tracking-wider text-fg-muted uppercase">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {enableRowSelection ? (
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      aria-label="Pilih semua baris pada halaman ini"
                      checked={table.getIsAllPageRowsSelected()}
                      onChange={table.getToggleAllPageRowsSelectedHandler()}
                      className="h-4 w-4 cursor-pointer rounded border-line accent-[#0c3b2e] dark:accent-[#2ea07d]"
                    />
                  </th>
                ) : null}
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  const sortDir = header.column.getIsSorted();
                  return (
                    <th key={header.id} className="px-4 py-3 whitespace-nowrap">
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="inline-flex cursor-pointer items-center gap-1 font-bold transition hover:text-fg"
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {sortDir === 'asc' ? (
                            <ArrowUp className="h-3.5 w-3.5 text-brand" />
                          ) : sortDir === 'desc' ? (
                            <ArrowDown className="h-3.5 w-3.5 text-brand" />
                          ) : (
                            <ArrowUpDown className="h-3 w-3 opacity-45" />
                          )}
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-line">
            {loading ? (
              Array.from({ length: 5 }, (_, idx) => (
                <tr key={`skeleton-${idx}`}>
                  {enableRowSelection ? (
                    <td className="px-4 py-3">
                      <div className="skeleton-shimmer h-4 w-4 rounded" />
                    </td>
                  ) : null}
                  {columns.map((_, cIdx) => (
                    <td key={cIdx} className="px-4 py-3.5">
                      <div className="skeleton-shimmer h-4 w-3/4 rounded" />
                    </td>
                  ))}
                </tr>
              ))
            ) : visibleRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + (enableRowSelection ? 1 : 0)} className="p-6">
                  <EmptyState title={emptyTitle} description={emptyDescription} />
                </td>
              </tr>
            ) : (
              visibleRows.map((row) => (
                <tr
                  key={row.id}
                  data-state={row.getIsSelected() ? 'selected' : undefined}
                  className={cn(
                    'transition-colors hover:bg-surface-soft',
                    row.getIsSelected() && 'bg-brand-soft/60',
                  )}
                >
                  {enableRowSelection ? (
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        aria-label={`Pilih baris ${row.id}`}
                        checked={row.getIsSelected()}
                        disabled={!row.getCanSelect()}
                        onChange={row.getToggleSelectedHandler()}
                        className="h-4 w-4 cursor-pointer rounded border-line accent-[#0c3b2e] dark:accent-[#2ea07d]"
                      />
                    </td>
                  ) : null}
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3 align-middle text-fg-secondary">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-soft px-4 py-3 text-xs text-fg-muted">
        <div className="flex items-center gap-2">
          <span>
            Total <strong className="text-fg tabular-nums">{filteredRows.length}</strong> data
          </span>
          <span className="opacity-40">·</span>
          <select
            aria-label="Baris per halaman"
            value={pagination.pageSize}
            onChange={(e) =>
              setPagination({ pageIndex: 0, pageSize: Number(e.target.value) })
            }
            className="h-7 rounded-lg border border-line bg-surface px-2 text-xs text-fg outline-none focus:border-brand"
          >
            {[5, 10, 25, 50].map((sz) => (
              <option key={sz} value={sz}>
                {sz} / hal
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="mr-1 tabular-nums">
            Hal <strong className="text-fg">{currentPage}</strong> / {pageCount}
          </span>
          <Button
            variant="outline"
            size="icon"
            className="h-7 w-7 rounded-lg"
            aria-label="Halaman sebelumnya"
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.previousPage()}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="h-7 w-7 rounded-lg"
            aria-label="Halaman berikutnya"
            disabled={!table.getCanNextPage()}
            onClick={() => table.nextPage()}
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
