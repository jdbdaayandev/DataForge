import {
    useEffect,
    useId,
    useMemo,
    useRef,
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
    ColumnInfo
} from '@shared/types/database.types'

import type {
    ExplorerNode
} from '@/features/explorer/types/explorer.types'

import type {
    InsertColumnMetadata
} from '@/features/data-grid/types/record-mutation.types'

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
    useRecordMutations
} from '@/features/data-grid/hooks/useRecordMutations'

import { useWorkspaceLockStore } from '@/features/workspace/stores/workspace-lock.store'
import { useDraftGenerationStore } from '@/features/data-grid/stores/draft-generation.store'
import { matchesDraftGeneration } from '@/features/data-grid/utils/draft-generation.utils'
import { useSaveChanges } from '@/features/data-grid/hooks/useSaveChanges'
import { useMutationGuardStore } from '@/features/data-grid/stores/mutation-guard.store'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import { buildMutationRequest } from '@/features/data-grid/utils/mutation-payload.utils'
import SaveChangesDialog from '@/features/data-grid/components/SaveChangesDialog'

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

import DataGridFilterBar from '@/features/data-grid/components/DataGridFilterBar'
import type { TableFilter } from '@shared/types/table-filter.types'
import DataGridSortBar from '@/features/data-grid/components/DataGridSortBar'
import type { TableSortColumn } from '@shared/types/table-sort.types'

import type { GridPanel } from '@/features/data-grid/components/DataGridToolbar'

import DataGridToolbar
    from '@/features/data-grid/components/DataGridToolbar'

import DataGridStatusBar
    from '@/features/data-grid/components/DataGridStatusBar'

import DataGridPagination
    from '@/features/data-grid/components/DataGridPagination'

import InsertRecordDialog
    from '@/features/data-grid/components/InsertRecordDialog'

import PendingRecordsPanel
    from '@/features/data-grid/components/PendingRecordsPanel'

interface TableDataPanelProps {
    tabId: string
    node: ExplorerNode

    onDirtyChange?: (
        dirty: boolean
    ) => void
}

interface RowSelection {
    requestKey: string
    index: number
}

interface InspectedColumn {
    name: string
    generated: boolean
    canUpdate: boolean
    canInsert: boolean
    hasDefault: boolean
}

interface WritableMetadata {
    requestKey: string
    columns: InspectedColumn[]
    error: string | null
}

// Keep writes disabled until backend safety verification is complete.
const MUTATION_WRITES_ENABLED: boolean = false

const EMPTY_METADATA: ColumnInfo[] = []

const EMPTY_INSPECTED: InspectedColumn[] = []

function quoteIdentifier(
    identifier: string
): string {
    if (
        !identifier ||
        identifier.includes('\0')
    ) {
        throw new Error(
            'Invalid database identifier.'
        )
    }

    return `\`${identifier.replace(/`/g, '``')}\``
}

export default function TableDataPanel({
    tabId,
    node,
    onDirtyChange
}: TableDataPanelProps): React.JSX.Element {
    const gridScopeId = useId()
    const [activePanel, setActivePanel] = useState<GridPanel | null>(null)

    const {
        result,
        isLoading,
        error,
        isConnected,
        isPending,
        loadedConnectedAt,
        isSnapshotCurrent,
        snapshotId,

        page,
        pageSize,

        canGoPrevious,
        canGoNext,

        requestKey: loadRequestKey,

        refresh,
        goToPage,
        firstPage,
        previousPage,
        nextPage,
        changePageSize,
        sort,
        changeSort,
        filter,
        changeFilter
    } = useTableData(node)

    // Scope row-indexed drafts and metadata to the actual loaded dataset.
    const requestKey = JSON.stringify([loadRequestKey, snapshotId])

    const density = usePreferencesStore(
        state =>
            state.preferences.dataGrid.rowDensity
    )

    const showRowNumbers = usePreferencesStore(
        state =>
            state.preferences.dataGrid.showRowNumbers
    )

    const tableReference =
        getTableReference(node)

    const structureState =
        useTableStructure(
            node.connectionId,
            tableReference
        )

    const metadata =
        structureState.structure?.columns ??
        EMPTY_METADATA

    const connectionId =
        node.connectionId

    const databaseName =
        node.databaseName

    const tableName =
        node.tableName ?? node.name

    const [writableMetadata, setWritableMetadata] =
        useState<WritableMetadata | null>(null)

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

        const database = databaseName

        async function inspectColumns(): Promise<void> {
            try {
                const sql =
                    `SHOW FULL COLUMNS FROM ${
                        quoteIdentifier(database)
                    }.${
                        quoteIdentifier(tableName)
                    }`

                const response =
                    await databaseService.query.execute(
                        id,
                        sql
                    )

                const findIndex = (
                    name: string
                ): number => {
                    return response.columns.findIndex(
                        column =>
                            column.name.toLowerCase() === name
                    )
                }

                const fieldIndex =
                    findIndex('field')

                const extraIndex =
                    findIndex('extra')

                const privilegesIndex =
                    findIndex('privileges')

                const defaultIndex =
                    findIndex('default')

                if (
                    fieldIndex === -1 ||
                    extraIndex === -1 ||
                    privilegesIndex === -1 ||
                    defaultIndex === -1
                ) {
                    throw new Error(
                        'Column metadata is unavailable.'
                    )
                }

                const columns: InspectedColumn[] = []

                for (const row of response.rows) {
                    const field =
                        row[fieldIndex]

                    const extra =
                        row[extraIndex]

                    const privileges =
                        row[privilegesIndex]

                    const defaultValue =
                        row[defaultIndex]

                    if (
                        typeof field !== 'string' ||
                        typeof extra !== 'string' ||
                        typeof privileges !== 'string'
                    ) {
                        continue
                    }

                    const generated =
                        /(?:virtual|stored|persistent)\s+generated/i.test(
                            extra
                        )

                    const permissions =
                        privileges
                            .toLowerCase()
                            .split(',')
                            .map(
                                item => item.trim()
                            )

                    columns.push({
                        name: field,

                        generated,

                        canUpdate:
                            !generated &&
                            permissions.includes('update'),

                        canInsert:
                            !generated &&
                            permissions.includes('insert'),

                        hasDefault:
                            (
                                defaultValue !== null &&
                                defaultValue !== undefined
                            ) ||
                            /default_generated/i.test(extra)
                    })
                }

                if (!cancelled) {
                    setWritableMetadata({
                        requestKey,
                        columns,
                        error: null
                    })
                }
            } catch (error) {
                if (!cancelled) {
                    setWritableMetadata({
                        requestKey,
                        columns: [],
                        error:
                            error instanceof Error
                                ? error.message
                                : 'Unable to inspect columns.'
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

    const inspectedColumns =
        writableReady
            ? writableMetadata.columns
            : EMPTY_INSPECTED

    const inspectedMap = useMemo(
        () => new Map(
            inspectedColumns.map(
                column => [
                    column.name,
                    column
                ]
            )
        ),
        [inspectedColumns]
    )

    const writableColumns = useMemo(
        () => new Set(
            inspectedColumns
                .filter(
                    column => column.canUpdate
                )
                .map(
                    column => column.name
                )
        ),
        [inspectedColumns]
    )

    const insertColumns = useMemo<
        InsertColumnMetadata[]
    >(() => {
        return [...metadata]
            .sort(
                (a, b) =>
                    a.ordinalPosition -
                    b.ordinalPosition
            )
            .map(column => {
                const inspected =
                    inspectedMap.get(column.name)

                return {
                    column,

                    generated:
                        inspected?.generated ??
                        false,

                    insertable:
                        inspected?.canInsert ??
                        false,

                    hasDefault:
                        inspected?.hasDefault ??
                        false
                }
            })
    }, [
        metadata,
        inspectedMap
    ])

    const metadataReady =
        canInspectColumns &&
        writableReady &&
        !writableMetadata?.error &&
        !structureState.isLoading &&
        !structureState.error &&
        metadata.length > 0 &&
        metadata.every(
            column =>
                inspectedMap.has(column.name)
        )

    const generation = useDraftGenerationStore(state => state.generations[tabId])

    const generationContext = useMemo(() => {
        if (!connectionId || !snapshotId || loadedConnectedAt === null ||
            !isSnapshotCurrent || !metadataReady) return null
        return { tabId, requestKey, snapshotId, connectionId, connectedAt: loadedConnectedAt }
    }, [tabId, requestKey, snapshotId, connectionId, loadedConnectedAt,
        isSnapshotCurrent, metadataReady])

    const generationReady = Boolean(generation && generationContext &&
        matchesDraftGeneration(generation, generationContext) &&
        generation.status === 'active' && generation.requestId === null)

    const editEnabled =
        metadataReady &&
        writableColumns.size > 0

    const edits = useDataEdits({
        result,
        metadata,
        writableColumns,

        enabled: editEnabled && generationReady,

        requestKey
    })

    const canInsertRecords =
        generationReady &&
        metadataReady &&
        !edits.staleDraft &&
        insertColumns.some(
            column => column.insertable
        ) &&
        insertColumns.every(metadata => {
            return (
                metadata.insertable ||
                metadata.generated ||
                metadata.column.autoIncrement ||
                metadata.hasDefault ||
                metadata.column.nullable
            )
        })

    // DELETE permission is enforced by the database
    // when the save engine is implemented.

    const canDeleteRecords =
        generationReady &&
        metadataReady &&
        edits.hasPrimaryKey &&
        !edits.staleDraft

    const mutations = useRecordMutations({
        result,
        metadata,
        requestKey,

        canInsert: canInsertRecords,

        canDelete: canDeleteRecords
    })

    const staleDraft =
        edits.staleDraft ||
        mutations.staleDraft

    const hasChanges = edits.hasChanges || mutations.hasChanges
    const isEditing = edits.editingCell !== null || mutations.insertDialogOpen


    const blockedReason = useMutationGuardStore(state =>
        connectionId ? state.blockedConnections[connectionId] : undefined
    )
    const connectionSaving = useMutationGuardStore(state =>
        connectionId ? state.activeConnections.includes(connectionId) : false
    )
    const [saveError, setSaveError] = useState<string | null>(null)

    const workspaceLock = useWorkspaceLockStore(state => state.locks[tabId])

    useEffect(() => {
        if (!generationContext || hasChanges || isEditing || staleDraft) return
        if (useWorkspaceLockStore.getState().isLocked(tabId)) return
        const guard = useMutationGuardStore.getState()
        if (guard.isBlocked(generationContext.connectionId) ||
            guard.activeConnections.includes(generationContext.connectionId)) return
        const store = useDraftGenerationStore.getState()
        const existing = store.getGeneration(tabId)
        // Never recreate a consumed generation on the same snapshot.
        if (existing?.snapshotId === generationContext.snapshotId) return
        store.initialize(generationContext)
    }, [generationContext, hasChanges, isEditing, staleDraft, tabId, workspaceLock, blockedReason, connectionSaving, generation])


    // Only the explicitly requested post-commit load can complete reconciliation.
    const reconciliationRef = useRef<{
        expectedKey: string
        previousKey: string
        previousSnapshotId: string
        connectionId: string
        connectedAt: number
        generationId: string
        requestId: string
        resolve: () => void
        reject: (error: Error) => void
        timer: ReturnType<typeof setTimeout>
    } | null>(null)

    useEffect(() => {
        return () => {
            const pending = reconciliationRef.current
            if (!pending) return
            reconciliationRef.current = null
            clearTimeout(pending.timer)
            pending.reject(new Error('Workspace unmounted during reconciliation.'))
        }
    }, [])

    useEffect(() => {
        const pending = reconciliationRef.current
        if (!pending) return
        const finish = (message?: string): void => {
            reconciliationRef.current = null
            clearTimeout(pending.timer)
            if (message) pending.reject(new Error(message))
            else pending.resolve()
        }
        const sessions = useConnectionSessionStore.getState()
        const session = sessions.sessions[pending.connectionId]
        const current = useDraftGenerationStore.getState().getGeneration(tabId)
        if (connectionId !== pending.connectionId || !isConnected || isPending ||
            session?.status !== 'connected' || session.connectedAt !== pending.connectedAt ||
            sessions.pendingIds.includes(pending.connectionId) ||
            current?.id !== pending.generationId || current.requestId !== pending.requestId ||
            current.status !== 'committed') {
            finish('Session or generation changed during reconciliation.')
            return
        }
        if (loadRequestKey !== pending.expectedKey) {
            if (loadRequestKey !== pending.previousKey) finish('Refresh was superseded.')
            return
        }
        if (error) { finish(error); return }
        if (isLoading) return
        if (!result || !isSnapshotCurrent || !snapshotId ||
            snapshotId === pending.previousSnapshotId || loadedConnectedAt !== pending.connectedAt) {
            finish('Fresh snapshot could not be verified.')
            return
        }
        if (hasChanges || isEditing || staleDraft) return
        finish()
    }, [tabId, connectionId, isConnected, isPending, loadRequestKey, error,
        isLoading, result, isSnapshotCurrent, snapshotId, loadedConnectedAt,
        hasChanges, isEditing, staleDraft, generation])

    const save = useSaveChanges({
        tabId,
        getCurrentContext: () => {
            if (!connectionId || loadedConnectedAt === null ||
                !isSnapshotCurrent || staleDraft || !metadataReady || !generationContext) return null
            const currentGeneration = useDraftGenerationStore.getState().getGeneration(tabId)
            if (!currentGeneration || !matchesDraftGeneration(currentGeneration, generationContext) ||
                !['active', 'saving', 'committed'].includes(currentGeneration.status)) return null
            const store = useConnectionSessionStore.getState()
            const session = store.sessions[connectionId]
            if (session?.status !== 'connected' ||
                session.connectedAt !== loadedConnectedAt ||
                store.pendingIds.includes(connectionId)) return null
            return { connectionId, connectedAt: loadedConnectedAt, requestKey,
                snapshotId: generationContext.snapshotId, generationId: currentGeneration.id }
        },
        onSuccess: async (_result, draft) => {
            if (reconciliationRef.current) throw new Error('Reconciliation already pending.')
            edits.discardChanges()
            mutations.discardMutations()
            setSelection(null)
            setSaveError(null)
            await new Promise<void>((resolve, reject) => {
                const expectedKey = refresh()
                const timer = setTimeout(() => {
                    reconciliationRef.current = null
                    reject(new Error('Post-commit refresh timed out.'))
                }, 30000)
                reconciliationRef.current = {
                    expectedKey, previousKey: loadRequestKey,
                    previousSnapshotId: draft.snapshotId,
                    connectionId: draft.connectionId, connectedAt: draft.connectedAt,
                    generationId: draft.generationId, requestId: draft.requestId,
                    resolve, reject, timer
                }
            })
        }
    })

    const requiresVerification = Boolean(
        blockedReason || save.requiresVerification ||
        workspaceLock?.reason === 'verification-required' ||
        generation?.status === 'verification-required'
    )
    const interactionLocked = save.isOpen || save.isSaving || connectionSaving ||
        workspaceLock?.reason === 'saving'
    const mutationLocked = interactionLocked || requiresVerification || Boolean(workspaceLock) ||
        generation?.status === 'saving' || generation?.status === 'committed'
    const verificationMessage = blockedReason ?? workspaceLock?.message ?? save.error

    function isLiveMutationLocked(): boolean {
        const guard = useMutationGuardStore.getState()
        return mutationLocked || useDraftGenerationStore.getState().isLocked(tabId) || useWorkspaceLockStore.getState().isLocked(tabId) ||
            Boolean(connectionId && (guard.isBlocked(connectionId) ||
                guard.activeConnections.includes(connectionId)))
    }

    function canMutateCurrentGeneration(): boolean {
        if (isLiveMutationLocked() || !generationContext || !generationReady || !generation) return false
        const store = useDraftGenerationStore.getState()
        const current = store.getGeneration(tabId)
        const sessions = useConnectionSessionStore.getState()
        const session = sessions.sessions[generationContext.connectionId]
        return Boolean(current && current.id === generation.id &&
            matchesDraftGeneration(current, generationContext) &&
            store.canSave(tabId, current.id) && session?.status === 'connected' &&
            session.connectedAt === generationContext.connectedAt &&
            !sessions.pendingIds.includes(generationContext.connectionId))
    }

    const editable =
        generationReady &&
        !mutationLocked &&
        editEnabled &&
        edits.hasPrimaryKey &&
        !staleDraft &&
        !mutations.insertDialogOpen

    const canSave = Boolean(
        MUTATION_WRITES_ENABLED && generationReady && connectionId && tableReference && result &&
        loadedConnectedAt !== null && isSnapshotCurrent && metadataReady &&
        hasChanges && !isEditing && !staleDraft && !mutationLocked
    )

    const dirty = hasChanges || isEditing || mutationLocked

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

    const selectedRowDeleted =
        selectedRow !== null &&
        mutations.isDeleted(selectedRow)

    const selectedRowModified =
        selectedRow !== null &&
        Object.values(edits.changes).some(
            change =>
                change.rowIndex === selectedRow
        )

    const canDeleteSelected =
        selectedRow !== null &&
        !staleDraft &&
        (
            selectedRowDeleted ||
            (
                !selectedRowModified &&
                mutations.canDeleteRow(selectedRow)
            )
        )

    const rowOffset =
        result
            ? (
                (result.page - 1) *
                result.pageSize
            )
            : (
                (page - 1) *
                pageSize
            )

    // Scope deleted-row styling to this grid.
    // Existing DataGrid sizing and virtualization
    // remain unchanged.

    const deletedRowStyles = useMemo(() => {
        if (staleDraft) {
            return ''
        }

        const selector =
            `#${CSS.escape(gridScopeId)}`

        return mutations.deleted.map(record => {
            const rowSelector =
                `${selector} [role="row"][aria-rowindex="${record.rowIndex + 2}"]`

            return `
                ${rowSelector} {
                    opacity: 0.65;
                    background-color: rgba(220, 38, 38, 0.10);
                }

                ${rowSelector} [role="gridcell"] {
                    text-decoration: line-through;
                    text-decoration-color: #dc2626;
                }
            `
        }).join('\n')
    }, [
        gridScopeId,
        mutations.deleted,
        staleDraft
    ])

    let readOnlyReason = ''

    if (node.type !== 'table') {
        readOnlyReason =
            'Only base tables support mutations.'
    } else if (staleDraft) {
        readOnlyReason =
            'The original record context changed.'
    } else if (
        structureState.isLoading ||
        (
            canInspectColumns &&
            !writableReady
        )
    ) {
        readOnlyReason =
            'Checking column metadata...'
    } else if (!metadataReady) {
        readOnlyReason =
            'Unable to verify table metadata.'
    } else if (!generationReady) {
        readOnlyReason = 'Waiting for an eligible draft generation.'
    } else if (!edits.hasPrimaryKey) {
        readOnlyReason =
            'A primary key is required for updates and deletions.'
    } else if (writableColumns.size === 0) {
        readOnlyReason =
            'No writable update columns.'
    }

    function handleSave(): void {
        if (!canMutateCurrentGeneration() || !canSave || !connectionId || !tableReference || !result ||
            loadedConnectedAt === null || !generation || !snapshotId) return
        setSaveError(null)
        try {
            const request = buildMutationRequest({
                table: tableReference,
                result,
                changes: edits.changes,
                inserted: mutations.inserted,
                deleted: mutations.deleted
            })
            save.openConfirmation({
                connectionId,
                connectedAt: loadedConnectedAt,
                requestKey,
                snapshotId,
                generationId: generation.id,
                request
            })
        } catch (error) {
            setSaveError(error instanceof Error ? error.message : 'Unable to prepare changes.')
        }
    }

    function handleRefresh(): void {
        if (navigationLocked || isLiveMutationLocked()) {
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
        if (isLiveMutationLocked()) return
        setSaveError(null)
        if (
            hasChanges &&
            !window.confirm(
                'Discard all pending insertions, edits and deletions?'
            )
        ) {
            return
        }

        if (isLiveMutationLocked()) return

        edits.discardChanges()

        mutations.discardMutations()
    }

    function handleInsert(): void {
        if (!canMutateCurrentGeneration()) return
        if (
            isEditing ||
            staleDraft ||
            !canInsertRecords
        ) {
            return
        }

        mutations.openInsertDialog()
    }

    function handleDelete(): void {
        if (!canMutateCurrentGeneration()) return
        if (
            selectedRow === null ||
            !canDeleteSelected ||
            isEditing
        ) {
            return
        }

        mutations.toggleDeleteRecord(
            selectedRow
        )
    }

    function canEditCell(
        rowIndex: number,
        columnIndex: number
    ): boolean {
        return (
            editable &&
            canMutateCurrentGeneration() &&
            !mutations.isDeleted(rowIndex) &&
            edits.canEditCell(
                rowIndex,
                columnIndex
            )
        )
    }

    function handleStartEdit(
        rowIndex: number,
        columnIndex: number
    ): void {
        if (
            !canEditCell(
                rowIndex,
                columnIndex
            )
        ) {
            return
        }

        edits.startEdit(
            rowIndex,
            columnIndex
        )
    }

    function navigate(
        action: () => void
    ): void {
        if (navigationLocked || isLiveMutationLocked()) {
            return
        }

        setSelection(null)

        action()
    }

    const sortingDisabled = navigationLocked || staleDraft || isLoading || isPending ||
        !isConnected || (!isSnapshotCurrent && !error)

    function handleSort(next: TableSortColumn[]): void {
        if (sortingDisabled || isLiveMutationLocked()) return
        if (next.length > 0 && (!result || next.some(item => !result.columns.some(column => column.name === item.columnName)))) return
        navigate(() => changeSort(next))
    }

    function handleFilter(next: TableFilter): void {
        if (sortingDisabled || isLiveMutationLocked()) return
        if (next.conditions.length > 0 && (!result || next.conditions.some(item =>
            !result.columns.some(column => column.name === item.columnName)))) return
        navigate(() => changeFilter(next))
    }

    return (
        <section className="relative flex h-full min-h-0 flex-col">

            {/* Toolbar */}

            <DataGridToolbar
                activePanel={activePanel}
                onTogglePanel={panel => setActivePanel(current => current === panel ? null : panel)}
                filterCount={filter.conditions.length}
                sortCount={sort.length}
                panelsDisabled={sortingDisabled}
                columnsAvailable={Boolean(result && connectionId && tableReference && result.columns.length && new Set(result.columns.map(column => column.name)).size === result.columns.length)}
                clipboardAvailable={Boolean(result)}
                isLoading={isLoading}
                isConnected={isConnected}
                isPending={isPending}
                pageSize={pageSize}

                editable={editable}
                hasChanges={hasChanges}

                changeCount={edits.changeCount}

                modifiedRowCount={
                    edits.modifiedRowCount
                }

                isEditing={isEditing}

                insertCount={
                    mutations.insertCount
                }

                deleteCount={
                    mutations.deleteCount
                }

                canInsert={
                    canInsertRecords &&
                    !mutationLocked &&
                    !staleDraft
                }

                canDelete={
                    generationReady && !mutationLocked && canDeleteSelected
                }

                selectedRowDeleted={
                    selectedRowDeleted
                }

                readOnlyReason={
                    readOnlyReason
                }

                isSaving={save.isSaving || connectionSaving || workspaceLock?.reason === 'saving'}
                canSave={canSave}
                requiresVerification={requiresVerification}
                saveBlockedReason={verificationMessage ?? (!MUTATION_WRITES_ENABLED && hasChanges
                    ? 'Saving is disabled pending transaction safety verification.' : null)}
                onSave={handleSave}
                onRefresh={handleRefresh}
                onDiscard={handleDiscard}
                onInsert={handleInsert}
                onDelete={handleDelete}
            />

            {activePanel === 'sort' && <DataGridSortBar
                columns={result?.columns ?? []}
                sort={sort}
                disabled={sortingDisabled}
                onChange={handleSort}
            />}

            {activePanel === 'filter' && <DataGridFilterBar
                onClose={() => setActivePanel(null)}
                key={JSON.stringify([connectionId, databaseName, tableName, loadedConnectedAt])}
                columns={result?.columns ?? []}
                filter={filter}
                disabled={sortingDisabled}
                onChange={handleFilter}
            />}

            {(saveError || (save.status === 'success' && save.error)) && (
                <div role="alert" className="border-b border-border p-2 text-xs text-danger">
                    {saveError ?? save.error}
                </div>
            )}
            {requiresVerification && (
                <div role="alert" className="flex items-center gap-2 border-b border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
                    <Lock size={14}/>
                    {verificationMessage ?? 'Transaction verification is required. Pending changes are protected.'}
                </div>
            )}
            {/* Pending Changes Notice */}

            {hasChanges ? (
                <div className="flex shrink-0 items-center gap-2 border-b border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
                    <Pencil size={13}/>

                    {requiresVerification
                        ? 'Pending changes are protected until transaction reconciliation.'
                        : staleDraft
                        ? 'The original data context changed. Discard pending changes before continuing.'
                        : 'Pending changes are stored locally until committed.'}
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

            {selectedRowModified && (
                <div className="shrink-0 border-b border-border px-3 py-1.5 text-[11px] text-muted">
                    Revert the selected row's edits before deleting it.
                </div>
            )}

            {/* Main Grid */}

            <div
                id={gridScopeId}
                className="min-h-0 flex-1 overflow-hidden"
            >
                {deletedRowStyles && (
                    <style>
                        {deletedRowStyles}
                    </style>
                )}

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
                            Connect to browse records.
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
                            activePanel={activePanel}
                            key={requestKey}
                            sqlTarget={tableReference ?? undefined}
                            columnLayoutKey={connectionId && tableReference
                                ? JSON.stringify([connectionId, tableReference.databaseName,
                                    tableReference.schemaName ?? null, tableReference.tableName])
                                : undefined}
                            columnLayoutDisabled={sortingDisabled}
                            canChangeColumnLayout={() => !sortingDisabled && !isLiveMutationLocked()}

                            columns={result.columns}
                            rows={result.rows}

                            density={density}

                            showRowNumbers={
                                showRowNumbers
                            }

                            rowOffset={rowOffset}

                            selectedRow={
                                selectedRow
                            }

                            onRowSelect={
                                handleRowSelect
                            }

                            editable={editable}

                            columnMetadata={
                                metadata
                            }

                            changes={
                                staleDraft
                                    ? {}
                                    : edits.changes
                            }

                            editingCell={
                                edits.editingCell
                            }

                            canEditCell={
                                canEditCell
                            }

                            onStartEdit={
                                handleStartEdit
                            }

                            onCommitEdit={
                                value => { if (canMutateCurrentGeneration()) edits.commitEdit(value) }
                            }

                            onCancelEdit={
                                edits.cancelEdit
                            }
                        />
                    )
                ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-3 text-muted">
                        <Table2 size={32}/>

                        No table data available.
                    </div>
                )}
            </div>

            {/* Pending Insertions and Deletions */}

            <PendingRecordsPanel
                inserted={mutations.inserted}
                deleted={mutations.deleted}

                rowOffset={rowOffset}

                onRemoveInserted={
                    id => { if (!isLiveMutationLocked()) mutations.removeInsertedRecord(id) }
                }

                onRestoreDeleted={
                    id => { if (!isLiveMutationLocked()) mutations.restoreRecordById(id) }
                }
            />

            {/* Pagination */}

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

            {/* Status Bar */}

            <DataGridStatusBar
                result={result}
                isLoading={isLoading}
                selectedRow={selectedRow}
            />

            {/* Insert Record Dialog */}

            {mutations.insertDialogOpen && (
                <InsertRecordDialog
                    key={requestKey}

                    tableName={tableName}

                    columns={insertColumns}

                    onSubmit={record => {
                        if (
                            canMutateCurrentGeneration() &&
                            !staleDraft &&
                            canInsertRecords
                        ) {
                            mutations.insertRecord(
                                record
                            )
                        }
                    }}

                    onClose={
                        mutations.closeInsertDialog
                    }
                />
            )}
            {save.isOpen && save.request && (
                <SaveChangesDialog
                    request={save.request}
                    isSaving={save.isSaving}
                    error={save.error}
                    requiresVerification={requiresVerification}
                    onConfirm={() => {
                        if (MUTATION_WRITES_ENABLED && !requiresVerification && generation &&
                            useDraftGenerationStore.getState().canSave(tabId, generation.id)) {
                            void save.confirmSave()
                        }
                    }}
                    onClose={save.closeConfirmation}
                />
            )}
        </section>
    )
}