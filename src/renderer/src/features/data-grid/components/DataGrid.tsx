import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState
} from 'react'

import {
    flexRender,
    getCoreRowModel,
    useReactTable
} from '@tanstack/react-table'

import type {
    ColumnDef,
    ColumnSizingState
} from '@tanstack/react-table'

import {
    defaultRangeExtractor,
    useVirtualizer
} from '@tanstack/react-virtual'

import {
    KeyRound,
    Table2,
    RotateCcw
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

import {
    MIN_COLUMN_WIDTH,
    MAX_COLUMN_WIDTH,
    clampColumnWidth,
    getColumnAutoFitWidth
} from '../utils/column-sizing.utils'

import {
    useColumnSizingStore
} from '../stores/column-sizing.store'

import {
    useDataGridId
} from '../contexts/DataGridContext'

import DataGridCell from './DataGridCell'

import DataGridCellEditor
    from './DataGridCellEditor'

import DataGridColumnBar from './DataGridColumnBar'
import DataGridClipboardBar from './DataGridClipboardBar'
import { cellText, serializeRecords, serializeSqlInserts, writeClipboard } from '../utils/clipboard.utils'
import type { SqlClipboardTarget } from '../utils/clipboard.utils'
import { resolveColumnLayout, useColumnLayoutStore } from '../stores/column-layout.store'
import type { ColumnLayout } from '../stores/column-layout.store'

type LayoutGridProps = DataGridProps & {
    activePanel?: import('./DataGridToolbar').GridPanel | null
    sqlTarget?: SqlClipboardTarget
    columnLayoutKey?: string
    columnLayoutDisabled?: boolean
    canChangeColumnLayout?: () => boolean
}

const EMPTY_SIZING: ColumnSizingState = {}
const EMPTY_METADATA: NonNullable<DataGridProps['columnMetadata']> = []
const EMPTY_CHANGES: NonNullable<DataGridProps['changes']> = {}
const coreRowModel = getCoreRowModel<DataGridRow>()

export default function DataGrid({
    columns,
    rows,

    density = 'comfortable',
    showRowNumbers = true,
    rowOffset = 0,

    selectedRow = null,
    onRowSelect,

    editable = false,
    columnMetadata = EMPTY_METADATA,

    changes = EMPTY_CHANGES,
    editingCell = null,

    canEditCell,
    onStartEdit,
    onCommitEdit,
    onCancelEdit,
    sqlTarget,
    activePanel,
    columnLayoutKey,
    columnLayoutDisabled = false,
    canChangeColumnLayout
}: LayoutGridProps): React.JSX.Element {
    const containerRef =
        useRef<HTMLDivElement>(null)

    const gridId = useDataGridId()

    const layoutKey = useMemo(
        () => gridId
            ? JSON.stringify([
                gridId,
                columns.map(column => column.name)
            ])
            : null,
        [gridId, columns]
    )

    const savedLayout = useColumnLayoutStore(state =>
        columnLayoutKey ? state.layouts[columnLayoutKey] : undefined
    )
    const columnLayout = useMemo(() => resolveColumnLayout(
        columns.map(column => column.name), savedLayout
    ), [columns, savedLayout])
    const originalIndexes = useMemo(() => new Map(
        columns.map((column, index) => [column.name, index])
    ), [columns])
    // Duplicate result labels are ambiguous; leave those grids unchanged.
    const layoutEnabled = Boolean(columnLayoutKey) && originalIndexes.size === columns.length
    const visibleIndexes = useMemo(() => layoutEnabled
        ? columnLayout.order.filter(name => !columnLayout.hidden.includes(name))
            .map(name => originalIndexes.get(name)!)
        : columns.map((_, index) => index),
        [layoutEnabled, columnLayout, originalIndexes, columns])
    const [clipboardCell, setClipboardCell] = useState<{ rowIndex: number; columnIndex: number } | null>(null)
    const clipboardNames = useMemo(() => visibleIndexes.map(index => columns[index].name), [visibleIndexes, columns])
    const getClipboardRow = useCallback((index: number) => {
        const row = rows[index]
        return row ? visibleIndexes.map(column => row[column]) : undefined
    }, [rows, visibleIndexes])
    const clipboardColumn = clipboardCell ? visibleIndexes.indexOf(clipboardCell.columnIndex) : -1
    const selectedClipboardCell = clipboardCell && clipboardCell.rowIndex === selectedRow && clipboardColumn >= 0
        ? { rowIndex: clipboardCell.rowIndex, columnIndex: clipboardColumn } : null
    const layoutLocked = columnLayoutDisabled || editingCell !== null || Object.keys(changes).length > 0

    const [copyMenu, setCopyMenu] = useState<{ x: number; y: number; row: number; column: number } | null>(null)
    const [copyStatus, setCopyStatus] = useState('')
    useEffect(() => {
        setCopyMenu(null)
        setClipboardCell(null)
    }, [rows, visibleIndexes, layoutLocked])
    useEffect(() => {
        if (!copyMenu) return
        const close = (): void => setCopyMenu(null)
        const key = (event: KeyboardEvent): void => { if (event.key === 'Escape') close() }
        window.addEventListener('pointerdown', close)
        window.addEventListener('keydown', key)
        window.addEventListener('scroll', close, true)
        window.addEventListener('resize', close)
        window.addEventListener('blur', close)
        return () => {
            window.removeEventListener('pointerdown', close)
            window.removeEventListener('keydown', key)
            window.removeEventListener('scroll', close, true)
            window.removeEventListener('resize', close)
            window.removeEventListener('blur', close)
        }
    }, [copyMenu])
    async function copyFromMenu(kind: 'cell' | 'tsv' | 'csv' | 'json' | 'sql'): Promise<void> {
        const menu = copyMenu
        setCopyMenu(null)
        if (!menu || layoutLocked || (canChangeColumnLayout && !canChangeColumnLayout())) return
        const row = getClipboardRow(menu.row)
        const value = rows[menu.row]?.[menu.column]
        if (!row || value === undefined) return
        try {
            const text = kind === 'cell' ? cellText(value)
                : kind === 'sql' ? (sqlTarget ? serializeSqlInserts(sqlTarget, clipboardNames, [row]) : '')
                : serializeRecords(clipboardNames, [row], kind, kind !== 'tsv')
            if (kind === 'sql' && !sqlTarget) return
            await writeClipboard(text)
            setCopyStatus('Copied to clipboard')
        } catch (error) {
            setCopyStatus(error instanceof Error ? error.message : 'Copy failed')
        }
    }

    function updateLayout(next?: ColumnLayout): void {
        if (!columnLayoutKey || !layoutEnabled || layoutLocked || resizingColumn ||
            (canChangeColumnLayout && !canChangeColumnLayout())) return
        const store = useColumnLayoutStore.getState()
        if (next) store.setLayout(columnLayoutKey, resolveColumnLayout(columns.map(c => c.name), next))
        else store.resetLayout(columnLayoutKey)
    }

    const savedSizing = useColumnSizingStore(
        state => layoutKey
            ? state.layouts[layoutKey] ?? EMPTY_SIZING
            : EMPTY_SIZING
    )

    const saveColumnSizing = useColumnSizingStore(
        state => state.setColumnSizing
    )

    const resetSavedSizing = useColumnSizingStore(
        state => state.resetColumnSizing
    )

    const [columnSizing, setColumnSizing] =
        useState<ColumnSizingState>(
            () => ({ ...savedSizing })
        )

    useEffect(() => {
        setColumnSizing({
            ...savedSizing
        })
    }, [layoutKey, savedSizing])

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
        return visibleIndexes.map(
            index => {
                const column = columns[index]
                return ({
                id: `column-${index}`,

                accessorFn: row => row[index],

                header: column.name,

                size: clampColumnWidth(
                    getColumnWidth(column)
                ),

                minSize: MIN_COLUMN_WIDTH,

                maxSize: MAX_COLUMN_WIDTH,

                enableResizing: true
            })
            }
        )
    }, [columns, visibleIndexes])

    const table = useReactTable({
        data: rows,

        columns: columnDefinitions,

        getCoreRowModel: coreRowModel,

        enableColumnResizing: true,

        columnResizeMode: 'onChange',

        columnResizeDirection: 'ltr',

        state: {
            columnSizing
        },

        onColumnSizingChange: setColumnSizing
    })

    const resizingColumn =
        table.getState()
            .columnSizingInfo
            .isResizingColumn

    const wasResizing =
        useRef(false)

    useEffect(() => {
        if (resizingColumn) {
            wasResizing.current = true

            return
        }

        if (wasResizing.current) {
            wasResizing.current = false

            if (layoutKey) {
                saveColumnSizing(
                    layoutKey,
                    columnSizing
                )
            }
        }
    }, [
        resizingColumn,
        layoutKey,
        columnSizing,
        saveColumnSizing
    ])

    useEffect(() => {
        if (!resizingColumn) {
            return
        }

        const previousCursor =
            document.body.style.cursor

        const previousSelection =
            document.body.style.userSelect

        document.body.style.cursor =
            'col-resize'

        document.body.style.userSelect =
            'none'

        return () => {
            document.body.style.cursor =
                previousCursor

            document.body.style.userSelect =
                previousSelection
        }
    }, [resizingColumn])

    function applySizing(
        sizing: ColumnSizingState
    ): void {
        setColumnSizing(sizing)

        if (layoutKey) {
            saveColumnSizing(
                layoutKey,
                sizing
            )
        }
    }

    function autoFitColumn(
        columnIndex: number
    ): void {
        const column =
            columns[columnIndex]

        if (!column) {
            return
        }

        const metadata =
            metadataMap.get(column.name)

        const width =
            getColumnAutoFitWidth(
                column,
                columnIndex,
                rows,
                metadata?.primaryKey === true
            )

        applySizing({
            ...columnSizing,
            [`column-${columnIndex}`]: width
        })
    }

    function resetColumnWidths(): void {
        setColumnSizing({})

        if (layoutKey) {
            resetSavedSizing(layoutKey)
        }
    }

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
                editingCell.rowIndex >= 0 &&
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

    useEffect(() => {
        rowVirtualizer.measure()
    }, [rowHeight, rowVirtualizer])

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
        <div className="flex h-full min-h-0 flex-col">

            {layoutEnabled && (activePanel === undefined || activePanel === 'columns') && (
                <DataGridColumnBar
                    expanded={activePanel === undefined ? undefined : true}
                    layout={columnLayout}
                    disabled={layoutLocked || Boolean(resizingColumn)}
                    onChange={updateLayout}
                    onReset={() => updateLayout()}
                />
            )}

            {(activePanel === undefined || activePanel === 'clipboard') && <DataGridClipboardBar
                sqlTarget={sqlTarget}
                names={clipboardNames}
                rowCount={rows.length}
                getRow={getClipboardRow}
                selectedRow={selectedRow}
                selectedCell={selectedClipboardCell}
                disabled={layoutLocked}
            />}

            {copyStatus && <div role="status" className="px-3 py-1 text-xs text-muted">{copyStatus}</div>}
            {copyMenu && !layoutLocked && <div role="group" aria-label="Clipboard actions"
                className="fixed z-50 w-52 rounded border border-border bg-surface p-1 shadow-xl"
                style={{ left: copyMenu.x, top: copyMenu.y }} onPointerDown={event => event.stopPropagation()}>
                {(['cell', 'tsv', 'csv', 'json', 'sql'] as const).filter(kind => kind !== 'sql' || sqlTarget).map(kind =>
                    <button key={kind} type="button" className="block w-full rounded px-3 py-2 text-left text-xs hover:bg-secondary"
                        onClick={() => void copyFromMenu(kind)}>
                        {{ cell: 'Copy cell', tsv: 'Copy row', csv: 'Copy row as CSV', json: 'Copy row as JSON', sql: 'Copy row as SQL INSERT' }[kind]}
                    </button>)}
            </div>}
            {/* Column Management */}

            <div className="flex h-7 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-3">

                <span className="truncate text-[10px] text-muted">
                    Drag column edges to resize · Double-click to auto-fit
                </span>

                <button
                    type="button"
                    title="Reset all column widths"
                    disabled={
                        Object.keys(columnSizing).length === 0 ||
                        Boolean(resizingColumn)
                    }
                    onClick={resetColumnWidths}
                    className="flex shrink-0 items-center gap-1.5 rounded px-2 py-0.5 text-[10px] text-muted hover:bg-secondary hover:text-foreground disabled:opacity-40"
                >
                    <RotateCcw size={11}/>

                    Reset widths
                </button>
            </div>

            {/* Scrollable Grid */}

            <div
                ref={containerRef}
                className="relative min-h-0 flex-1 overflow-auto bg-background"
            >
                <div
                    role="grid"

                    aria-rowcount={
                        rows.length + 1
                    }

                    aria-colcount={
                        visibleIndexes.length +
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
                                        (header) => {
                                            const index = Number(header.column.id.slice(7))
                                            const column =
                                                columns[index]

                                            const metadata =
                                                metadataMap.get(
                                                    column.name
                                                )

                                            const isResizing =
                                                header.column.getIsResizing()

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

                                                    className={cn(
                                                        'group relative flex shrink-0 items-center gap-1.5 border-r border-border pl-2.5 pr-3 text-xs font-semibold',

                                                        isResizing &&
                                                        'bg-primary/10'
                                                    )}
                                                >
                                                    {metadata?.primaryKey && (
                                                        <KeyRound
                                                            size={12}
                                                            className="shrink-0 text-warning"
                                                        />
                                                    )}

                                                    <span className="min-w-0 truncate">
                                                        {header.isPlaceholder
                                                            ? null
                                                            : flexRender(
                                                                header.column.columnDef.header,
                                                                header.getContext()
                                                            )}
                                                    </span>

                                                    {/* Resize Handle */}

                                                    {header.column.getCanResize() && (
                                                        <div
                                                            role="separator"

                                                            tabIndex={0}

                                                            aria-label={
                                                                `Resize ${column.name}`
                                                            }

                                                            aria-orientation="vertical"

                                                            aria-valuemin={
                                                                MIN_COLUMN_WIDTH
                                                            }

                                                            aria-valuemax={
                                                                MAX_COLUMN_WIDTH
                                                            }

                                                            aria-valuenow={
                                                                Math.round(
                                                                    header.getSize()
                                                                )
                                                            }

                                                            title="Drag to resize. Double-click to auto-fit."

                                                            onMouseDown={
                                                                header.getResizeHandler()
                                                            }

                                                            onTouchStart={
                                                                header.getResizeHandler()
                                                            }

                                                            onClick={event =>
                                                                event.stopPropagation()
                                                            }

                                                            onDoubleClick={event => {
                                                                event.preventDefault()
                                                                event.stopPropagation()

                                                                autoFitColumn(index)
                                                            }}

                                                            onKeyDown={event => {
                                                                if (
                                                                    event.key === 'ArrowLeft' ||
                                                                    event.key === 'ArrowRight'
                                                                ) {
                                                                    event.preventDefault()
                                                                    event.stopPropagation()

                                                                    const direction =
                                                                        event.key === 'ArrowRight'
                                                                            ? 1
                                                                            : -1

                                                                    const step =
                                                                        event.shiftKey
                                                                            ? 50
                                                                            : 10

                                                                    applySizing({
                                                                        ...columnSizing,

                                                                        [header.column.id]:
                                                                            clampColumnWidth(
                                                                                header.getSize() +
                                                                                direction * step
                                                                            )
                                                                    })
                                                                }

                                                                if (
                                                                    event.key === 'Enter'
                                                                ) {
                                                                    event.preventDefault()

                                                                    autoFitColumn(index)
                                                                }
                                                            }}

                                                            className={cn(
                                                                'absolute right-0 top-0 z-10 flex h-full w-2 cursor-col-resize touch-none select-none justify-end',

                                                                'focus-visible:outline-primary'
                                                            )}
                                                        >
                                                            <div
                                                                className={cn(
                                                                    'h-full w-0.5 transition-colors',

                                                                    isResizing
                                                                        ? 'bg-primary'
                                                                        : 'bg-transparent group-hover:bg-primary/40 hover:bg-primary'
                                                                )}
                                                            />
                                                        </div>
                                                    )}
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

                                if (!row) {
                                    return null
                                }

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

                                        aria-rowindex={
                                            rowIndex + 2
                                        }

                                        aria-selected={
                                            selected
                                        }

                                        onClick={() =>
                                            onRowSelect?.(
                                                rowIndex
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
                                            (cell) => {
                                                const columnIndex = Number(cell.column.id.slice(7))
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
                                                        onClick={() => setClipboardCell({ rowIndex, columnIndex })}
                                                        onContextMenu={event => {
                                                            if (layoutLocked || (canChangeColumnLayout && !canChangeColumnLayout())) return
                                                            event.preventDefault()
                                                            onRowSelect?.(rowIndex)
                                                            setClipboardCell({ rowIndex, columnIndex })
                                                            setCopyMenu({ x: Math.max(0, Math.min(event.clientX, window.innerWidth - 220)), y: Math.max(0, Math.min(event.clientY, window.innerHeight - 200)), row: rowIndex, column: columnIndex })
                                                        }}

                                                        aria-readonly={
                                                            !cellEditable
                                                        }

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

                                                            clipboardCell?.rowIndex === rowIndex && clipboardCell.columnIndex === columnIndex && selectedRow === rowIndex && 'ring-1 ring-inset ring-primary',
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
        </div>
    )
}