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
    Info
} from 'lucide-react'

import { cn } from '@/lib/utils'

import type {
    TableTab
} from '../types/tab.types'

import {
    useTabsStore
} from '../stores/tabs.store'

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

export default function TablePage({
    tab
}: TablePageProps): React.JSX.Element {
    const [section, setSection] =
        useState<TableSection>('data')

    const setDirty = useTabsStore(
        state => state.setDirty
    )

    const dirty = useTabsStore(
        state =>
            state.tabs.find(
                item => item.id === tab.id
            )?.dirty ?? false
    )

    const node = tab.node

    const gridId = JSON.stringify([
        node.connectionId,
        node.databaseName,
        node.schemaName ?? '',
        node.tableName ?? node.name,
        node.type
    ])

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

    function changeSection(
        target: TableSection
    ): void {
        if (target === section) {
            return
        }

        if (
            dirty &&
            section === 'data'
        ) {
            return
        }

        setSection(target)
    }

    function renderContent(): React.JSX.Element {
        switch (section) {
            case 'data':
                return (
                    <DataGridProvider
                        key={node.id}
                        gridId={gridId}
                    >
                        <TableDataPanel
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

                        {dirty && (
                            <span
                                title="Unsaved changes"

                                className="size-2 shrink-0 rounded-full bg-warning"
                            />
                        )}
                    </div>

                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
                        <Database size={11}/>

                        {node.databaseName}
                    </div>
                </div>

                {dirty && (
                    <span className="ml-auto text-xs font-medium text-warning">
                        Unsaved changes
                    </span>
                )}

                <span
                    className={cn(
                        'rounded border border-border bg-surface px-2 py-1 text-[10px] font-medium uppercase text-muted',

                        !dirty && 'ml-auto'
                    )}
                >
                    {node.type}
                </span>
            </div>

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
                        dirty &&
                        section === 'data' &&
                        item.id !== 'data'

                    return (
                        <button
                            key={item.id}

                            type="button"

                            role="tab"

                            aria-selected={active}

                            disabled={disabled}

                            title={
                                disabled
                                    ? 'Discard pending changes before switching sections'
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

                className="min-h-0 flex-1 overflow-hidden"
            >
                {renderContent()}
            </div>
        </div>
    )
}