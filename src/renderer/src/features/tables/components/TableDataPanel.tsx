import {
    useEffect,
    useState
} from 'react'

import {
    LoaderCircle,
    AlertCircle,
    Unplug,
    Table2,
    Lock,
    Pencil
} from 'lucide-react'

import type {
    ExplorerNode
} from '@/features/explorer/types/explorer.types'

import {
    requestConnection
} from '@/features/connections/services/connection-actions'

import {
    usePreferencesStore
} from '@/features/preferences/stores/preferences.store'

import {
    useTableData
} from '@/features/data-grid/hooks/useTableData'

import {
    useDataEdits
} from '@/features/data-grid/hooks/useDataEdits'

import {
    useTableStructure
} from '../hooks/useTableStructure'

import {
    getTableReference
} from '../utils/table.utils'

import {
    databaseService
} from '@/services/database.service'

import DataGrid
    from '@/features/data-grid/components/DataGrid'

import DataGridToolbar
    from '@/features/data-grid/components/DataGridToolbar'

import DataGridStatusBar
    from '@/features/data-grid/components/DataGridStatusBar'

import DataGridPagination
    from '@/features/data-grid/components/DataGridPagination'

interface TableDataPanelProps {
    node: ExplorerNode

    onDirtyChange?: (
        dirty: boolean
    ) => void
}

interface RowSelection {
    requestKey: string
    index: number
}

interface WritableMetadata {
    requestKey: string
    columns: Set<string>
    error: string | null
}

const EMPTY_COLUMNS = new Set<string>()

function quoteIdentifier(
    identifier: string
): string {
    return `\`${identifier.replace(/`/g, '``')}\``
}

export default function TableDataPanel({
    node,
    onDirtyChange
}: TableDataPanelProps): React.JSX.Element {
    const data = useTableData(node)

    const {
        result,
        isLoading,
        error,
        isConnected,
        isPending,

        page,
        pageSize,

        canGoPrevious,
        canGoNext,

        requestKey,

        refresh,
        goToPage,
        firstPage,
        previousPage,
        nextPage,
        changePageSize
    } = data

    const density = usePreferencesStore(
        state => state.preferences.dataGrid.rowDensity
    )

    const showRowNumbers = usePreferencesStore(
        state => state.preferences.dataGrid.showRowNumbers
    )

    const tableReference =
        getTableReference(node)

    const structureState =
        useTableStructure(
            node.connectionId,
            tableReference
        )

    const metadata =
        structureState.structure?.columns ?? []

    const [writableMetadata, setWritableMetadata] =
        useState<WritableMetadata | null>(null)

    const connectionId = node.connectionId
    const databaseName = node.databaseName
    const tableName = node.tableName ?? node.name

    const canInspectColumns = Boolean(
        isConnected &&
        !isPending &&
        result &&
        connectionId &&
        databaseName &&
        node.type === 'table' &&
        (
            node.engine === 'mysql' ||
            node.engine === 'mariadb'
        )
    )

    useEffect(() => {
        if (
            !canInspectColumns ||
            !connectionId ||
            !databaseName
        ) {
            return
        }

        let cancelled = false

        const id = connectionId

        const sql =
            `SHOW FULL COLUMNS FROM ${
                quoteIdentifier(databaseName)
            }.${
                quoteIdentifier(tableName)
            }`

        async function inspectColumns(): Promise<void> {
            try {
                const response =
                    await databaseService.query.execute(
                        id,
                        sql
                    )

                const fieldIndex =
                    response.columns.findIndex(
                        column =>
                            column.name.toLowerCase() === 'field'
                    )

                const extraIndex =
                    response.columns.findIndex(
                        column =>
                            column.name.toLowerCase() === 'extra'
                    )

                const privilegesIndex =
                    response.columns.findIndex(
                        column =>
                            column.name.toLowerCase() === 'privileges'
                    )

                if (
                    fieldIndex === -1 ||
                    extraIndex === -1 ||
                    privilegesIndex === -1
                ) {
                    throw new Error(
                        'Writable column metadata is unavailable.'
                    )
                }

                const writable = new Set<string>()

                for (const row of response.rows) {
                    const field = row[fieldIndex]
                    const extra = row[extraIndex]
                    const privileges = row[privilegesIndex]

                    if (
                        typeof field !== 'string' ||
                        typeof extra !== 'string' ||
                        typeof privileges !== 'string'
                    ) {
                        continue
                    }

                    const generated =
                        /(?:virtual|stored|persistent)\s+generated/i.test(extra)

                    const canUpdate =
                        privileges
                            .toLowerCase()
                            .split(',')
                            .map(item => item.trim())
                            .includes('update')

                    if (
                        !generated &&
                        canUpdate
                    ) {
                        writable.add(field)
                    }
                }

                if (!cancelled) {
                    setWritableMetadata({
                        requestKey,
                        columns: writable,
                        error: null
                    })
                }
            } catch (error) {
                if (!cancelled) {
                    setWritableMetadata({
                        requestKey,
                        columns: new Set(),
                        error: error instanceof Error
                            ? error.message
                            : 'Unable to inspect writable columns.'
                    })
                }
            }
        }

        void inspectColumns()

        return () => {
            cancelled = true
        }
    }, [
        canInspectColumns,
        connectionId,
        databaseName,
        tableName,
        requestKey
    ])

    const writableReady =
        writableMetadata?.requestKey === requestKey

    const writableColumns =
        writableReady
            ? writableMetadata.columns
            : EMPTY_COLUMNS

    const editEnabled =
        canInspectColumns &&
        writableReady &&
        !structureState.isLoading &&
        !structureState.error &&
        writableColumns.size > 0

    const edits = useDataEdits({
        result,
        metadata,
        writableColumns,
        enabled: editEnabled,
        requestKey
    })

    const editable =
        editEnabled &&
        edits.hasPrimaryKey &&
        !edits.staleDraft

    const dirty =
        edits.hasChanges ||
        edits.editingCell !== null

    useEffect(() => {
        onDirtyChange?.(dirty)
    }, [
        dirty,
        onDirtyChange
    ])

    const navigationLocked = dirty

    const [selection, setSelection] =
        useState<RowSelection | null>(null)

    const selectedRow =
        result &&
        selection?.requestKey === requestKey &&
        selection.index < result.rows.length
            ? selection.index
            : null

    let readOnlyReason = ''

    if (node.type !== 'table') {
        readOnlyReason =
            'Only base tables support editing.'
    } else if (edits.staleDraft) {
        readOnlyReason =
            'The original data context changed.'
    } else if (
        structureState.isLoading ||
        (
            canInspectColumns &&
            !writableReady
        )
    ) {
        readOnlyReason =
            'Checking column metadata...'
    } else if (
        structureState.error ||
        writableMetadata?.error
    ) {
        readOnlyReason =
            'Unable to verify writable columns.'
    } else if (!edits.hasPrimaryKey) {
        readOnlyReason =
            'A primary key is required for editing.'
    } else if (writableColumns.size === 0) {
        readOnlyReason =
            'No writable columns are available.'
    }

    function handleRefresh(): void {
        if (navigationLocked) {
            return
        }

        setSelection(null)
        refresh()
    }

    function handleRowSelect(
        index: number
    ): void {
        setSelection({
            requestKey,
            index
        })
    }

    function handleDiscard(): void {
        if (
            edits.hasChanges &&
            !window.confirm(
                'Discard all unsaved record changes?'
            )
        ) {
            return
        }

        edits.discardChanges()
    }

    function navigate(
        action: () => void
    ): void {
        if (navigationLocked) {
            return
        }

        setSelection(null)
        action()
    }

    return (
        <section className="flex h-full min-h-0 flex-col">

            <DataGridToolbar
                isLoading={isLoading}
                isConnected={isConnected}
                isPending={isPending}
                pageSize={pageSize}

                editable={editable}
                hasChanges={edits.hasChanges}
                changeCount={edits.changeCount}
                modifiedRowCount={edits.modifiedRowCount}
                isEditing={edits.editingCell !== null}
                readOnlyReason={readOnlyReason}

                onRefresh={handleRefresh}
                onDiscard={handleDiscard}
            />

            {edits.hasChanges ? (
                <div className="flex shrink-0 items-center gap-2 border-b border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
                    <Pencil size={13}/>

                    {edits.staleDraft
                        ? 'The data context changed. Discard pending edits before continuing.'
                        : 'Changes are staged locally and have not been saved to the database.'}
                </div>
            ) : (
                isConnected &&
                result &&
                !editable &&
                readOnlyReason && (
                    <div className="flex shrink-0 items-center gap-2 border-b border-border bg-surface px-3 py-2 text-xs text-muted">
                        <Lock size={13}/>

                        {readOnlyReason}
                    </div>
                )
            )}

            <div className="min-h-0 flex-1 overflow-hidden">
                {isPending ? (
                    <div className="flex h-full items-center justify-center gap-2 text-sm text-muted">
                        <LoaderCircle
                            size={18}
                            className="animate-spin text-primary"
                        />

                        Connection operation in progress...
                    </div>
                ) : !isConnected ? (
                    <div className="flex h-full flex-col items-center justify-center gap-3 p-6">
                        <Unplug
                            size={36}
                            className="text-muted"
                        />

                        <h3 className="font-semibold">
                            Database disconnected
                        </h3>

                        <p className="text-center text-xs text-muted">
                            Connect to the database to browse records.
                        </p>

                        {node.connectionId && (
                            <button
                                type="button"
                                onClick={() => {
                                    if (node.connectionId) {
                                        void requestConnection(
                                            node.connectionId
                                        )
                                    }
                                }}
                                className="rounded bg-primary px-4 py-2 text-xs text-white hover:bg-primary-hover"
                            >
                                Connect
                            </button>
                        )}
                    </div>
                ) : isLoading ? (
                    <div className="flex h-full items-center justify-center gap-3 text-sm text-muted">
                        <LoaderCircle
                            size={20}
                            className="animate-spin text-primary"
                        />

                        Loading page {page.toLocaleString()}...
                    </div>
                ) : error ? (
                    <div className="flex h-full flex-col items-center justify-center gap-3 p-6">
                        <AlertCircle
                            size={32}
                            className="text-danger"
                        />

                        <h3 className="font-semibold">
                            Unable to retrieve records
                        </h3>

                        <p className="max-w-md break-words text-center text-xs text-muted">
                            {error}
                        </p>

                        <button
                            type="button"
                            disabled={navigationLocked}
                            onClick={handleRefresh}
                            className="rounded border border-border px-4 py-2 text-xs hover:bg-secondary disabled:opacity-40"
                        >
                            Retry
                        </button>
                    </div>
                ) : result ? (
                    result.rows.length === 0 &&
                    page > 1 ? (
                        <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-muted">
                            <Table2 size={32}/>

                            <h3 className="font-semibold text-foreground">
                                No records on this page
                            </h3>

                            <button
                                type="button"
                                disabled={navigationLocked}
                                onClick={() =>
                                    navigate(firstPage)
                                }
                                className="rounded border border-border px-4 py-2 text-xs hover:bg-secondary disabled:opacity-40"
                            >
                                Return to first page
                            </button>
                        </div>
                    ) : (
                        <DataGrid
                            key={requestKey}

                            columns={result.columns}
                            rows={result.rows}

                            density={density}
                            showRowNumbers={showRowNumbers}

                            rowOffset={
                                (result.page - 1) *
                                result.pageSize
                            }

                            selectedRow={selectedRow}
                            onRowSelect={handleRowSelect}

                            editable={editable}
                            columnMetadata={metadata}

                            changes={
                                edits.staleDraft
                                    ? {}
                                    : edits.changes
                            }

                            editingCell={edits.editingCell}

                            canEditCell={edits.canEditCell}

                            onStartEdit={edits.startEdit}
                            onCommitEdit={edits.commitEdit}
                            onCancelEdit={edits.cancelEdit}
                        />
                    )
                ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-3 text-muted">
                        <Table2 size={32}/>

                        No table data available.
                    </div>
                )}
            </div>

            <DataGridPagination
                key={requestKey}
                result={result}
                page={page}
                pageSize={pageSize}
                isLoading={isLoading}

                isConnected={
                    isConnected &&
                    !navigationLocked
                }

                isPending={isPending}

                canGoPrevious={
                    canGoPrevious &&
                    !navigationLocked
                }

                canGoNext={
                    canGoNext &&
                    !navigationLocked
                }

                onFirstPage={() =>
                    navigate(firstPage)
                }

                onPreviousPage={() =>
                    navigate(previousPage)
                }

                onNextPage={() =>
                    navigate(nextPage)
                }

                onGoToPage={target =>
                    navigate(() =>
                        goToPage(target)
                    )
                }

                onPageSizeChange={size =>
                    navigate(() =>
                        changePageSize(size)
                    )
                }
            />

            <DataGridStatusBar
                result={result}
                isLoading={isLoading}
                selectedRow={selectedRow}
            />
        </section>
    )
}