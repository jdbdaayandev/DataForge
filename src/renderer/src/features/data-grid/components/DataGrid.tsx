import {
    useMemo,
    useRef
} from 'react'

import {
    flexRender,
    getCoreRowModel,
    useReactTable
} from '@tanstack/react-table'

import type {
    ColumnDef
} from '@tanstack/react-table'

import {
    useVirtualizer
} from '@tanstack/react-virtual'

import { Table2 } from 'lucide-react'

import { cn } from '@/lib/utils'

import type {
    DatabaseValue
} from '@shared/types/database.types'

import type {
    DataGridProps,
    DataGridRow
} from '../types/data-grid.types'

import {
    GRID_HEADER_HEIGHT,
    GRID_ROW_HEIGHTS,
    ROW_NUMBER_WIDTH,
    getColumnWidth
} from '../utils/data-grid.utils'

import DataGridCell from './DataGridCell'

export default function DataGrid({
    columns,
    rows,
    density = 'comfortable',
    showRowNumbers = true,
    rowOffset = 0,
    selectedRow = null,
    onRowSelect
}: DataGridProps): React.JSX.Element {
    const containerRef =
        useRef<HTMLDivElement>(null)

    const rowHeight =
        GRID_ROW_HEIGHTS[density]

    const columnDefinitions = useMemo<
        ColumnDef<DataGridRow, DatabaseValue>[]
    >(() => {
        return columns.map((column, index) => ({
            id: `column-${index}`,

            accessorFn: row => row[index],

            header: column.name,

            size: getColumnWidth(column),

            cell: context => (
                <DataGridCell
                    value={context.getValue()}
                />
            )
        }))
    }, [columns])

    const table = useReactTable({
        data: rows,
        columns: columnDefinitions,
        getCoreRowModel: getCoreRowModel()
    })

    const tableRows =
        table.getRowModel().rows

    const rowVirtualizer = useVirtualizer({
        count: tableRows.length,

        getScrollElement: () =>
            containerRef.current,

        estimateSize: () =>
            rowHeight,

        overscan: 10,

        scrollMargin: GRID_HEADER_HEIGHT
    })

    const virtualRows =
        rowVirtualizer.getVirtualItems()

    const totalWidth =
        table.getTotalSize() +
        (
            showRowNumbers
                ? ROW_NUMBER_WIDTH
                : 0
        )

    return (
        <div
            ref={containerRef}
            className="relative h-full min-h-0 overflow-auto bg-background"
        >
            <div
                role="grid"
                aria-rowcount={rows.length + 1}
                aria-colcount={
                    columns.length +
                    (showRowNumbers ? 1 : 0)
                }
                style={{
                    width: totalWidth,
                    minWidth: '100%'
                }}
            >
                {/* Column Headers */}

                <div
                    role="rowgroup"
                    className="sticky top-0 z-20 bg-surface"
                >
                    {table.getHeaderGroups().map(
                        headerGroup => (
                            <div
                                key={headerGroup.id}
                                role="row"
                                aria-rowindex={1}
                                className="flex border-b border-border"
                                style={{
                                    height: GRID_HEADER_HEIGHT
                                }}
                            >
                                {showRowNumbers && (
                                    <div
                                        role="columnheader"
                                        className="sticky left-0 z-30 flex shrink-0 items-center justify-center border-r border-border bg-surface text-xs text-muted"
                                        style={{
                                            width: ROW_NUMBER_WIDTH
                                        }}
                                    >
                                        #
                                    </div>
                                )}

                                {headerGroup.headers.map(
                                    (header, index) => (
                                        <div
                                            key={header.id}
                                            role="columnheader"
                                            title={
                                                `${columns[index]?.name ?? ''} — ${columns[index]?.dataType ?? ''}`
                                            }
                                            style={{
                                                width: header.getSize()
                                            }}
                                            className="flex shrink-0 items-center overflow-hidden border-r border-border px-2.5 text-xs font-semibold"
                                        >
                                            <span className="truncate">
                                                {header.isPlaceholder
                                                    ? null
                                                    : flexRender(
                                                        header.column.columnDef.header,
                                                        header.getContext()
                                                    )}
                                            </span>
                                        </div>
                                    )
                                )}
                            </div>
                        )
                    )}
                </div>

                {/* Empty State */}

                {tableRows.length === 0 ? (
                    <div className="flex min-h-48 flex-col items-center justify-center gap-3 p-6 text-muted">
                        <Table2 size={32}/>

                        <h3 className="text-sm font-medium">
                            No records found
                        </h3>

                        <p className="text-xs">
                            This table contains no records.
                        </p>
                    </div>
                ) : (
                    /* Virtualized Rows */

                    <div
                        role="rowgroup"
                        className="relative"
                        style={{
                            height:
                                rowVirtualizer.getTotalSize()
                        }}
                    >
                        {virtualRows.map(virtualRow => {
                            const row =
                                tableRows[virtualRow.index]

                            const selected =
                                selectedRow === virtualRow.index

                            return (
                                <div
                                    key={row.id}
                                    role="row"
                                    aria-rowindex={
                                        virtualRow.index + 2
                                    }
                                    aria-selected={selected}
                                    onClick={() =>
                                        onRowSelect?.(
                                            virtualRow.index
                                        )
                                    }
                                    style={{
                                        height: rowHeight,

                                        transform:
                                            `translateY(${
                                                virtualRow.start -
                                                GRID_HEADER_HEIGHT
                                            }px)`
                                    }}
                                    className={cn(
                                        'absolute left-0 top-0 flex w-full cursor-default border-b border-border',

                                        selected
                                            ? 'bg-selection text-selection-text'
                                            : virtualRow.index % 2 === 0
                                                ? 'bg-background hover:bg-secondary'
                                                : 'bg-surface hover:bg-secondary'
                                    )}
                                >
                                    {showRowNumbers && (
                                        <div
                                            role="rowheader"
                                            style={{
                                                width: ROW_NUMBER_WIDTH
                                            }}
                                            className={cn(
                                                'sticky left-0 z-10 flex shrink-0 items-center justify-end border-r border-border px-2.5 text-xs tabular-nums',

                                                selected
                                                    ? 'bg-selection text-selection-text'
                                                    : 'bg-surface text-muted'
                                            )}
                                        >
                                            {
                                                rowOffset +
                                                virtualRow.index +
                                                1
                                            }
                                        </div>
                                    )}

                                    {row.getVisibleCells().map(
                                        cell => (
                                            <div
                                                key={cell.id}
                                                role="gridcell"
                                                style={{
                                                    width:
                                                        cell.column.getSize()
                                                }}
                                                className="shrink-0 overflow-hidden border-r border-border"
                                            >
                                                {flexRender(
                                                    cell.column.columnDef.cell,
                                                    cell.getContext()
                                                )}
                                            </div>
                                        )
                                    )}
                                </div>
                            )
                        })}
                    </div>
                )}
            </div>
        </div>
    )
}