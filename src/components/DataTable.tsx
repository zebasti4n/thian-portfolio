'use client'

import React, { useState, useMemo } from 'react'
import {
  useReactTable,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
  type ColumnFiltersState,
  type PaginationState,
} from '@tanstack/react-table'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  ChevronUpIcon,
  ChevronDownIcon,
  FunnelIcon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline'
import { Pencil, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslations } from 'next-intl'

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[]
  data: TData[]
  searchPlaceholder?: string
  onRowClick?: (row: TData) => void
  onEdit?: (row: TData) => void
  onDelete?: (row: TData) => void
  loading?: boolean
  className?: string
  showToolbar?: boolean
  hideSearch?: boolean
  hideFilters?: boolean
  defaultPageSize?: number
}

export function DataTable<TData, TValue>({
  columns,
  data,
  searchPlaceholder = 'Buscar...',
  onRowClick,
  onEdit,
  onDelete,
  loading = false,
  className,
  showToolbar = true,
  hideSearch = false,
  hideFilters = false,
  defaultPageSize = 50,
}: DataTableProps<TData, TValue>) {
  const t = useTranslations('dataTable')
  const [sorting, setSorting] = useState<SortingState>([])
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
  const [globalFilter, setGlobalFilter] = useState('')
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: defaultPageSize,
  })

  const columnsWithActions = useMemo(() => {
    if (!onEdit && !onDelete) return columns

    const actionsColumn: ColumnDef<TData, TValue> = {
      id: 'actions',
      header: () => <div className="text-right w-full">Acciones</div>,
      cell: ({ row }) => (
        <div className="flex items-center justify-end space-x-3">
          {onEdit && (
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation()
                onEdit(row.original)
              }}
              className="h-8 w-8 p-0 hover:bg-accent"
            >
              <Pencil className="h-4 w-4" />
            </Button>
          )}
          {onDelete && (
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation()
                onDelete(row.original)
              }}
              className="h-8 w-8 p-0 hover:bg-red-100 hover:text-red-600"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      ),
      enableSorting: false,
      enableHiding: false,
    }

    return [...columns, actionsColumn]
  }, [columns, onEdit, onDelete])

  const table = useReactTable({
    data,
    columns: columnsWithActions,
    state: {
      sorting,
      columnFilters,
      globalFilter,
      pagination,
    },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setGlobalFilter,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })

  if (loading) {
    return (
      <div className={cn('rounded-lg border border-border bg-card', className)}>
        <div className="p-6 animate-pulse space-y-3">
          <div className="h-8 w-64 rounded bg-muted"></div>
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-10 rounded bg-muted/70"></div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className={cn('rounded-lg border border-border bg-card shadow-sm', className)}>
      {/* 🔍 Barra superior */}
      {showToolbar && (
        <div className="border-b border-border p-6">
          <div className="flex items-center justify-between space-x-4">
            <div className="flex items-center space-x-4 flex-1">
              {!hideSearch && (
                <div className="relative max-w-sm">
                  <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder={searchPlaceholder}
                    value={globalFilter}
                    onChange={(e) => setGlobalFilter(e.target.value)}
                    className="pl-10 h-10"
                  />
                </div>
              )}

              {!hideFilters && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="h-10">
                      <FunnelIcon className="h-4 w-4 mr-2" />
                      {t('filters')}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-48">
                    <DropdownMenuItem onClick={() => setColumnFilters([])}>
                      {t('clearFilters')}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>

            <div className="text-sm text-muted-foreground">
              {t('rowsCount', { filtered: table.getFilteredRowModel().rows.length, total: data.length })}
            </div>
          </div>
        </div>
      )}

      {/* 🧾 Tabla */}
      <div className="overflow-x-auto min-w-0">
        <table className="w-full">
          <thead className="bg-muted/60 border-b border-border">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    className={cn(
                      'px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground',
                      header.column.getCanSort() && 'cursor-pointer hover:bg-accent/60'
                    )}
                    onClick={header.column.getToggleSortingHandler()}
                  >
                    <div className="flex items-center space-x-2">
                      <span>
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </span>
                      {header.column.getCanSort() && (
                        <span className="flex flex-col">
                          <ChevronUpIcon
                            className={cn(
                              'h-3 w-3',
                              header.column.getIsSorted() === 'asc'
                                ? 'text-foreground'
                                : 'text-muted-foreground/50'
                            )}
                          />
                          <ChevronDownIcon
                            className={cn(
                              'h-3 w-3',
                              header.column.getIsSorted() === 'desc'
                                ? 'text-foreground'
                                : 'text-muted-foreground/50'
                            )}
                          />
                        </span>
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            ))}
          </thead>

          <tbody className="divide-y divide-border">
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                className={cn(
                  'hover:bg-accent/40 transition-colors',
                  onRowClick && 'cursor-pointer'
                )}
                onClick={() => onRowClick?.(row.original)}
              >
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="px-4 py-4 text-sm text-foreground">
                    <div className="flex items-center">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 🔽 Paginador */}
      <div className="flex items-center justify-between border-t border-border bg-muted/60 px-6 py-4 text-sm text-foreground">
        <div>
          {t('page')}{' '}
          <strong>
            {pagination.pageIndex + 1} {t('of')} {table.getPageCount() || 1}
          </strong>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.setPageIndex(0)}
            disabled={!table.getCanPreviousPage()}
          >
            {t('first')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            {t('previous')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            {t('next')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.setPageIndex(table.getPageCount() - 1)}
            disabled={!table.getCanNextPage()}
          >
            {t('last')}
          </Button>

          <select
            className="ml-2 rounded-md border border-border bg-card p-1 text-sm text-foreground"
            value={pagination.pageSize}
            onChange={(e) => table.setPageSize(Number(e.target.value))}
          >
            {[5, 10, 20, 50, 100].map((size) => (
              <option key={size} value={size}>
                {size} {t('perPage')}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  )
}

// === Extras ===

export function StatusBadge({
  status,
  type = 'default',
}: {
  status: string
  type?: 'success' | 'warning' | 'error' | 'info' | 'default' | 'success-accent'
}) {
  const variants = {
    success: 'bg-green-100 text-green-800 border-green-200',
    'success-accent': 'bg-green-100 text-green-800 border-green-200',
    warning: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    error: 'bg-red-100 text-red-800 border-red-200',
    info: 'bg-accent text-foreground border-border',
    default: 'bg-muted text-foreground border-border',
  }
  return <Badge className={cn('border text-xs font-medium', variants[type])}>{status}</Badge>
}

export function CurrencyCell({ value }: { value: number }) {
  return <span className="font-medium text-foreground">${value.toLocaleString()}</span>
}

export function DateCell({ value }: { value: string }) {
  const date = new Date(value)
  return (
    <span className="text-muted-foreground">
      {date.toLocaleDateString('es-CO', { month: 'short', day: 'numeric', year: 'numeric' })}
    </span>
  )
}

export default DataTable
