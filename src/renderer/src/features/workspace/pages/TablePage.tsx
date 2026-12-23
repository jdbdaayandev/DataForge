import ImportWizard from '@/features/data-transfer/components/ImportWizard'
import ExportWizard from '@/features/data-transfer/components/ExportWizard'
import Button from '@/components/ui/Button'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import type { TransferTarget } from '@shared/types/data-transfer.types'
import { Download } from 'lucide-react'
import {
    useCallback,
    useState
} from 'react'

import {
    Database,
    Table2,
    Columns3,
    ListTree,
    Link2,
    FileCode,
    Info,
    LoaderCircle,
    ShieldAlert,
    Lock
} from 'lucide-react'

import { cn } from '@/lib/utils'

import type {
    TableTab
} from '../types/tab.types'

import {
    useTabsStore
} from '../stores/tabs.store'

import {
    useWorkspaceLockStore
} from '../stores/workspace-lock.store'

import {
    DataGridProvider
} from '@/features/data-grid/contexts/DataGridContext'

import TableDataPanel
    from '@/features/tables/components/TableDataPanel'

import TableStructurePanel
    from '@/features/tables/components/TableStructurePanel'

import TableIndexesPanel
    from '@/features/tables/components/TableIndexesPanel'

import TableForeignKeysPanel
    from '@/features/tables/components/TableForeignKeysPanel'

import TablePropertiesPanel
    from '@/features/tables/components/TablePropertiesPanel'

import TableDefinitionPanel
    from '@/features/tables/components/TableDefinitionPanel'

// =========================================
// Types
// =========================================

type TableSection =
    | 'data'
    | 'structure'
    | 'indexes'
    | 'foreignKeys'
    | 'properties'
    | 'sql'

interface TablePageProps {
    tab: TableTab
}

// =========================================
// Table sections
// =========================================

const sections = [
    {
        id: 'data',
        label: 'Data',
        icon: Table2
    },
    {
        id: 'structure',
        label: 'Structure',
        icon: Columns3
    },
    {
        id: 'indexes',
        label: 'Indexes',
        icon: ListTree
    },
    {
        id: 'foreignKeys',
        label: 'Foreign Keys',
        icon: Link2
    },
    {
        id: 'properties',
        label: 'Properties',
        icon: Info
    },
    {
        id: 'sql',
        label: 'SQL',
        icon: FileCode
    }
] as const

// =========================================
// Table page
// =========================================

export default function TablePage({
    tab
}: TablePageProps): React.JSX.Element {

    const [section, setSection] =
        useState<TableSection>('data')

    // =====================================
    // Workspace state
    // =====================================

    const setDirty = useTabsStore(
        state => state.setDirty
    )

    const dirty = useTabsStore(
        state =>
            state.tabs.find(
                item => item.id === tab.id
            )?.dirty ?? false
    )

    // =====================================
    // Workspace lock state
    // =====================================

    const workspaceLock =
        useWorkspaceLockStore(
            state => state.locks[tab.id]
        )

    const isLocked =
        Boolean(workspaceLock)

    const isSaving =
        workspaceLock?.reason === 'saving'

    const requiresVerification =
        workspaceLock?.reason ===
            'verification-required'

    const navigationLocked =
        isLocked ||
        (
            dirty &&
            section === 'data'
        )

    const hasStatus =
        isLocked || dirty

    // =====================================
    // Table identity
    // =====================================

    const node = tab.node
    const [importTarget, setImportTarget] = useState<TransferTarget | null>(null)
    const [exportTarget, setExportTarget] = useState<TransferTarget | null>(null)
    const session = useConnectionSessionStore(state => node.connectionId ? state.sessions[node.connectionId] : undefined)
    const connectionPending = useConnectionSessionStore(state => !!node.connectionId && state.pendingIds.includes(node.connectionId))
    const canExport = node.type === 'table' && !!node.connectionId && !!node.databaseName && !connectionPending && session?.status === 'connected' && typeof session.connectedAt === 'number' && !navigationLocked

    function openExport(direction: 'export' | 'import' = 'export'): void {
        const id = node.connectionId
        const state = useConnectionSessionStore.getState()
        const current = id ? state.sessions[id] : undefined
        if (!id || !node.databaseName || node.type !== 'table' || state.pendingIds.includes(id) || current?.status !== 'connected' || typeof current.connectedAt !== 'number' || useWorkspaceLockStore.getState().getLock(tab.id) || useTabsStore.getState().tabs.find(item => item.id === tab.id)?.dirty) return
        (direction === 'import' ? setImportTarget : setExportTarget)({ connectionId: id, expectedConnectedAt: current.connectedAt, table: { databaseName: node.databaseName, schemaName: node.schemaName, tableName: node.tableName ?? node.name } })
    }

    const gridId = JSON.stringify([
        node.connectionId,
        node.databaseName,
        node.schemaName ?? '',
        node.tableName ?? node.name,
        node.type
    ])

    // =====================================
    // Dirty state handler
    // =====================================

    const handleDirtyChange = useCallback(

        (value: boolean): void => {

            setDirty(
                tab.id,
                value
            )
        },

        [
            setDirty,
            tab.id
        ]
    )

    // =====================================
    // Section navigation
    // =====================================

    function changeSection(
        target: TableSection
    ): void {

        if (target === section) {
            return
        }

        // Check the live workspace lock.
        // Do not rely only on rendered state.

        const liveLock =
            useWorkspaceLockStore
                .getState()
                .getLock(tab.id)

        if (liveLock) {
            return
        }

        // Check the latest dirty state.

        const currentTab =
            useTabsStore
                .getState()
                .tabs.find(
                    item => item.id === tab.id
                )

        if (!currentTab) {
            return
        }

        if (
            currentTab.dirty &&
            section === 'data'
        ) {
            return
        }

        setSection(target)
    }

    // =====================================
    // Section disabled message
    // =====================================

    function getNavigationMessage(): string {

        if (requiresVerification) {

            return (
                workspaceLock?.message ??
                'Verify the transaction before switching sections.'
            )
        }

        if (isSaving) {

            return 'Wait until the database save completes.'
        }

        if (isLocked) {

            return (
                workspaceLock?.message ??
                'This workspace is currently locked.'
            )
        }

        return 'Discard or save pending changes before switching sections.'
    }

    // =====================================
    // Render section content
    // =====================================

    function renderContent(): React.JSX.Element {

        switch (section) {

            case 'data':

                return (
                    <DataGridProvider
                        key={node.id}
                        gridId={gridId}
                    >
                        <TableDataPanel

                            tabId={tab.id}

                            node={node}

                            onDirtyChange={
                                handleDirtyChange
                            }
                        />
                    </DataGridProvider>
                )

            case 'structure':

                return (
                    <TableStructurePanel
                        key={node.id}
                        node={node}
                    />
                )

            case 'indexes':

                return (
                    <TableIndexesPanel
                        key={node.id}
                        node={node}
                    />
                )

            case 'foreignKeys':

                return (
                    <TableForeignKeysPanel
                        key={node.id}
                        node={node}
                    />
                )

            case 'properties':

                return (
                    <TablePropertiesPanel
                        key={node.id}
                        node={node}
                    />
                )

            case 'sql':

                return (
                    <TableDefinitionPanel
                        key={node.id}
                        node={node}
                    />
                )
        }
    }

    // =====================================
    // Render workspace status
    // =====================================

    function renderStatus(): React.JSX.Element | null {

        if (requiresVerification) {

            return (
                <div
                    role="status"

                    title={workspaceLock?.message}

                    className="ml-auto flex shrink-0 items-center gap-1.5 text-xs font-medium text-warning"
                >
                    <ShieldAlert size={14}/>

                    <span>
                        Verification required
                    </span>
                </div>
            )
        }

        if (isSaving) {

            return (
                <div
                    role="status"

                    className="ml-auto flex shrink-0 items-center gap-1.5 text-xs font-medium text-primary"
                >
                    <LoaderCircle
                        size={14}
                        className="animate-spin"
                    />

                    <span>
                        Saving changes...
                    </span>
                </div>
            )
        }

        if (isLocked) {

            return (
                <div
                    role="status"

                    title={workspaceLock?.message}

                    className="ml-auto flex shrink-0 items-center gap-1.5 text-xs font-medium text-muted"
                >
                    <Lock size={13}/>

                    <span>
                        Workspace locked
                    </span>
                </div>
            )
        }

        if (dirty) {

            return (
                <span className="ml-auto text-xs font-medium text-warning">
                    Unsaved changes
                </span>
            )
        }

        return null
    }

    // =====================================
    // Render
    // =====================================

    return (
        <div className="flex h-full min-h-0 flex-col bg-background">

            {/* Table Header */}

            <div className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3">

                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">

                    <Table2
                        size={20}
                        className="text-primary"
                    />

                </div>

                <div className="min-w-0">

                    <div className="flex items-center gap-2">

                        <h2 className="truncate text-sm font-semibold">
                            {node.name}
                        </h2>

                        {dirty && !isLocked && (

                            <span

                                title="Unsaved changes"

                                className="size-2 shrink-0 rounded-full bg-warning"
                            />
                        )}

                        {isLocked && (

                            <Lock

                                size={12}

                                className={cn(
                                    'shrink-0',

                                    requiresVerification
                                        ? 'text-warning'
                                        : 'text-primary'
                                )}
                            />
                        )}

                    </div>

                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">

                        <Database size={11}/>

                        {node.databaseName}

                    </div>

                </div>

                {renderStatus()}
                <Button size="sm" variant="outline" disabled={!canExport} onClick={() => openExport()}><Download size={14}/> Export</Button>
                <Button size="sm" variant="outline" disabled={!canExport} onClick={() => openExport('import')}>Import</Button>
                {importTarget && <ImportWizard target={importTarget} onClose={() => setImportTarget(null)} />}
                {exportTarget && <ExportWizard target={exportTarget} onClose={() => setExportTarget(null)} />}

                <span
                    className={cn(

                        'rounded border border-border bg-surface px-2 py-1 text-[10px] font-medium uppercase text-muted',

                        !hasStatus && 'ml-auto'
                    )}
                >
                    {node.type}
                </span>

            </div>

            {/* Transaction Verification Notice */}

            {requiresVerification && (

                <div
                    role="alert"

                    className="flex shrink-0 items-start gap-2 border-b border-warning/20 bg-warning/5 px-4 py-2.5"
                >

                    <ShieldAlert

                        size={16}

                        className="mt-0.5 shrink-0 text-warning"
                    />

                    <div className="min-w-0">

                        <p className="text-xs font-semibold text-warning">
                            Transaction verification required
                        </p>

                        <p className="mt-0.5 text-[11px] leading-relaxed text-muted">

                            {workspaceLock?.message ??
                                'The transaction must be reconciled before continuing.'}

                        </p>

                    </div>

                </div>
            )}

            {/* Section Navigation */}

            <div
                role="tablist"

                aria-label="Table sections"

                className="flex h-10 shrink-0 items-stretch overflow-x-auto border-b border-border bg-surface px-2"
            >

                {sections.map(item => {

                    const Icon = item.icon

                    const active =
                        section === item.id

                    const disabled =
                        navigationLocked &&
                        !active

                    return (
                        <button

                            key={item.id}

                            type="button"

                            role="tab"

                            aria-selected={active}

                            disabled={disabled}

                            title={
                                disabled

                                    ? getNavigationMessage()

                                    : item.label
                            }

                            onClick={() =>
                                changeSection(item.id)
                            }

                            className={cn(

                                'flex shrink-0 items-center gap-2 border-b-2 px-4 text-xs font-medium transition-colors',

                                active

                                    ? 'border-primary bg-background text-primary'

                                    : 'border-transparent text-muted hover:bg-secondary hover:text-foreground',

                                disabled &&
                                    'cursor-not-allowed opacity-40'
                            )}
                        >

                            <Icon size={14}/>

                            {item.label}

                        </button>
                    )
                })}

            </div>

            {/* Workspace Content */}

            <div

                role="tabpanel"

                aria-busy={isSaving}

                className="min-h-0 flex-1 overflow-hidden"
            >

                {renderContent()}

            </div>

        </div>
    )
}