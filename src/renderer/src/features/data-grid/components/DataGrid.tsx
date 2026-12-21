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
    defaultRangeExtractor,
    useVirtualizer
} from '@tanstack/react-virtual'

import {
    KeyRound,
    Table2
} from 'lucide-react'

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

import {
    getCellKey
} from '../utils/data-edit.utils'

import DataGridCell from './DataGridCell'

import DataGridCellEditor
    from './DataGridCellEditor'

export default function DataGrid({
    columns,
    rows,

    density = 'comfortable',
    showRowNumbers = true,
    rowOffset = 0,

    selectedRow = null,
    onRowSelect,

    editable = false,
    columnMetadata = [],

    changes = {},
    editingCell = null,

    canEditCell,
    onStartEdit,
    onCommitEdit,
    onCancelEdit
}: DataGridProps): React.JSX.Element {
    const containerRef =
        useRef<HTMLDivElement>(null)

    const rowHeight =
        GRID_ROW_HEIGHTS[density]

    const metadataMap = useMemo(
        () => new Map(
            columnMetadata.map(
                column => [column.name, column]
            )
        ),
        [columnMetadata]
    )

    const columnDefinitions = useMemo<
        ColumnDef<DataGridRow, DatabaseValue>[]
    >(() => {
        return columns.map(
            (column, index) => ({
                id: `column-${index}`,
                accessorFn: row => row[index],
                header: column.name,
                size: getColumnWidth(column)
            })
        )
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

        scrollMargin: GRID_HEADER_HEIGHT,

        rangeExtractor: range => {
            const indexes =
                defaultRangeExtractor(range)

            if (
                editingCell &&
                editingCell.rowIndex < tableRows.length
            ) {
                indexes.push(
                    editingCell.rowIndex
                )
            }

            return Array.from(
                new Set(indexes)
            ).sort((a, b) => a - b)
        }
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

    const modifiedRows = useMemo(
        () => new Set(
            Object.values(changes).map(
                change => change.rowIndex
            )
        ),
        [changes]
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
                aria-readonly={!editable}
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
                                    (header, index) => {
                                        const column =
                                            columns[index]

                                        const metadata =
                                            metadataMap.get(
                                                column.name
                                            )

                                        return (
                                            <div
                                                key={header.id}
                                                role="columnheader"
                                                title={
                                                    `${column.name} — ${
                                                        metadata?.columnType ??
                                                        column.dataType
                                                    }`
                                                }
                                                style={{
                                                    width: header.getSize()
                                                }}
                                                className="flex shrink-0 items-center gap-1.5 overflow-hidden border-r border-border px-2.5 text-xs font-semibold"
                                            >
                                                {metadata?.primaryKey && (
                                                    <KeyRound
                                                        size={12}
                                                        className="shrink-0 text-warning"
                                                    />
                                                )}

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
                                    }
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

                            const rowIndex =
                                virtualRow.index

                            const selected =
                                selectedRow === rowIndex

                            const modified =
                                modifiedRows.has(rowIndex)

                            return (
                                <div
                                    key={row.id}
                                    role="row"
                                    aria-rowindex={rowIndex + 2}
                                    aria-selected={selected}
                                    onClick={() =>
                                        onRowSelect?.(rowIndex)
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
                                        'absolute left-0 top-0 flex w-full border-b border-border',

                                        selected
                                            ? 'bg-selection text-selection-text'
                                            : rowIndex % 2 === 0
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
                                                'sticky left-0 z-10 flex shrink-0 items-center justify-end gap-1 border-r border-border px-2 text-xs tabular-nums',

                                                selected
                                                    ? 'bg-selection text-selection-text'
                                                    : 'bg-surface text-muted'
                                            )}
                                        >
                                            {modified && (
                                                <span
                                                    title="Modified row"
                                                    className="size-1.5 shrink-0 rounded-full bg-warning"
                                                />
                                            )}

                                            {
                                                rowOffset +
                                                rowIndex +
                                                1
                                            }
                                        </div>
                                    )}

                                    {row.getVisibleCells().map(
                                        (cell, columnIndex) => {
                                            const key =
                                                getCellKey(
                                                    rowIndex,
                                                    columnIndex
                                                )

                                            const change =
                                                changes[key]

                                            const value =
                                                change
                                                    ? change.newValue
                                                    : cell.getValue() as DatabaseValue

                                            const column =
                                                columns[columnIndex]

                                            const metadata =
                                                metadataMap.get(
                                                    column.name
                                                )

                                            const cellEditable =
                                                editable &&
                                                canEditCell?.(
                                                    rowIndex,
                                                    columnIndex
                                                ) === true

                                            const isEditing =
                                                cellEditable &&
                                                editingCell?.rowIndex === rowIndex &&
                                                editingCell.columnIndex === columnIndex

                                            return (
                                                <div
                                                    key={cell.id}
                                                    role="gridcell"
                                                    aria-readonly={!cellEditable}
                                                    style={{
                                                        width:
                                                            cell.column.getSize()
                                                    }}
                                                    onDoubleClick={() => {
                                                        if (cellEditable) {
                                                            onStartEdit?.(
                                                                rowIndex,
                                                                columnIndex
                                                            )
                                                        }
                                                    }}
                                                    className={cn(
                                                        'relative shrink-0 overflow-hidden border-r border-border',

                                                        cellEditable &&
                                                        'cursor-text',

                                                        change &&
                                                        'bg-warning/15'
                                                    )}
                                                >
                                                    {isEditing &&
                                                    metadata &&
                                                    onCommitEdit &&
                                                    onCancelEdit ? (
                                                        <DataGridCellEditor
                                                            value={value}
                                                            column={metadata}
                                                            onCommit={onCommitEdit}
                                                            onCancel={onCancelEdit}
                                                        />
                                                    ) : (
                                                        <DataGridCell
                                                            value={value}
                                                        />
                                                    )}

                                                    {change && !isEditing && (
                                                        <span
                                                            title="Unsaved change"
                                                            className="absolute right-0 top-0 size-2 bg-warning"
                                                        />
                                                    )}
                                                </div>
                                            )
                                        }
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