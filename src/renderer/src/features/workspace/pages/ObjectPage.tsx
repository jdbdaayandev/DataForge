import {
    Database,
    Eye,
    Columns3,
    ListTree,
    Link2,
    FileCode,
    Info
} from 'lucide-react'

import type {
    ObjectTab
} from '../types/tab.types'

import type {
    ExplorerNode
} from '@/features/explorer/types/explorer.types'

import {
    useExplorerStore
} from '@/features/explorer/stores/explorer.store'

import {
    findExplorerNode
} from '@/features/explorer/utils/explorer.utils'

import {
    useConnectionSessionStore
} from '@/features/connections/stores/connection-session.store'

import TableDefinitionPanel
    from '@/features/tables/components/TableDefinitionPanel'

import {
    formatReferencedTable
} from '@/features/tables/utils/foreign-key.utils'

import {
    getIndexLabel
} from '@/features/tables/utils/index.utils'

interface ObjectPageProps {

    tab: ObjectTab
}

interface DetailItem {

    label: string

    value: string
}

function yesNo(
    value: boolean
): string {

    return value
        ? 'YES'
        : 'NO'
}

function getDetails(
    node: ExplorerNode
): DetailItem[] {

    if (node.type === 'column' && node.column) {

        const column = node.column

        return [

            {
                label: 'Column name',
                value: column.name
            },

            {
                label: 'Data type',
                value: column.dataType
            },

            {
                label: 'Column type',
                value: column.columnType
            },

            {
                label: 'Nullable',
                value: yesNo(column.nullable)
            },

            {
                label: 'Primary key',
                value: yesNo(column.primaryKey)
            },

            {
                label: 'Auto increment',
                value: yesNo(column.autoIncrement)
            },

            {
                label: 'Default value',
                value: column.defaultValue ?? 'NULL / Not specified'
            },

            {
                label: 'Position',
                value: String(
                    column.ordinalPosition
                )
            },

            {
                label: 'Comment',
                value: column.comment || '—'
            }
        ]
    }

    if (node.type === 'index' && node.index) {

        const index = node.index

        return [

            {
                label: 'Index name',
                value: index.name
            },

            {
                label: 'Category',
                value: getIndexLabel(index)
            },

            {
                label: 'Columns',
                value: index.columns.join(', ') || '—'
            },

            {
                label: 'Method',
                value: index.type ?? '—'
            },

            {
                label: 'Unique',
                value: yesNo(index.unique)
            },

            {
                label: 'Primary',
                value: yesNo(index.primary)
            },

            {
                label: 'Composite',
                value: yesNo(
                    index.columns.length > 1
                )
            }
        ]
    }

    if (
        node.type === 'foreignKey' &&
        node.foreignKey
    ) {

        const foreignKey =
            node.foreignKey

        return [

            {
                label: 'Constraint name',
                value: foreignKey.name
            },

            {
                label: 'Columns',
                value:
                    foreignKey.columns.join(', ')
            },

            {
                label: 'Referenced table',
                value:
                    formatReferencedTable(
                        foreignKey
                    )
            },

            {
                label: 'Referenced columns',
                value:
                    foreignKey.referencedColumns
                        .join(', ')
            },

            {
                label: 'On update',
                value: foreignKey.onUpdate ?? '—'
            },

            {
                label: 'On delete',
                value: foreignKey.onDelete ?? '—'
            }
        ]
    }

    return []
}

function getObjectIcon(
    type: ExplorerNode['type']
) {

    switch (type) {

        case 'view':
            return Eye

        case 'column':
            return Columns3

        case 'index':
            return ListTree

        case 'foreignKey':
            return Link2

        default:
            return FileCode
    }
}

export default function ObjectPage({

    tab

}: ObjectPageProps): React.JSX.Element {

    const currentNode =
        useExplorerStore(
            state =>
                findExplorerNode(
                    state.nodes,
                    tab.node.id
                )
        )

    const node =
        currentNode ?? tab.node

    const isConnected =
        useConnectionSessionStore(
            state => Boolean(
                node.connectionId &&
                state.sessions[node.connectionId]
                    ?.status === 'connected'
            )
        )

    const Icon =
        getObjectIcon(node.type)

    const details =
        currentNode && isConnected
            ? getDetails(currentNode)
            : []

    return (

        <div className="flex h-full min-h-0 flex-col bg-background">

            {/* Object Header */}

            <div className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3">

                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">

                    <Icon
                        size={20}
                        className="text-primary"
                    />

                </div>

                <div className="min-w-0">

                    <h2 className="truncate text-sm font-semibold">

                        {node.name}

                    </h2>

                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">

                        <Database size={11}/>

                        {node.databaseName}

                        {node.tableName &&
                            node.type !== 'view' && (

                            <span>

                                / {node.tableName}

                            </span>
                        )}

                    </div>

                </div>

                <span className="ml-auto rounded border border-border bg-surface px-2 py-1 text-[10px] font-medium uppercase text-muted">

                    {node.type === 'foreignKey'
                        ? 'Foreign key'
                        : node.type}

                </span>

            </div>

            {/* Content */}

            <div className="min-h-0 flex-1 overflow-hidden">

                {node.type === 'view' ? (

                    <TableDefinitionPanel
                        key={node.id}
                        node={node}
                    />

                ) : details.length > 0 ? (

                    <div className="h-full overflow-auto p-5">

                        <section className="mx-auto max-w-3xl rounded-lg border border-border bg-surface">

                            <div className="flex items-center gap-2 border-b border-border px-4 py-3">

                                <Info
                                    size={16}
                                    className="text-primary"
                                />

                                <h3 className="text-sm font-semibold">

                                    Object details

                                </h3>

                            </div>

                            <div className="px-4">

                                {details.map(item => (

                                    <div
                                        key={item.label}
                                        className="grid grid-cols-[minmax(120px,1fr)_2fr] gap-4 border-b border-border py-3 text-xs last:border-b-0"
                                    >

                                        <span className="text-muted">

                                            {item.label}

                                        </span>

                                        <span className="select-text whitespace-pre-wrap break-all font-medium">

                                            {item.value}

                                        </span>

                                    </div>
                                ))}

                            </div>

                        </section>

                    </div>

                ) : (

                    <div className="flex h-full flex-col items-center justify-center gap-3 p-6">

                        <Icon
                            size={36}
                            className="text-muted"
                        />

                        <h3 className="font-semibold">

                            Object details unavailable

                        </h3>

                        <p className="max-w-sm text-center text-xs text-muted">

                            {!isConnected

                                ? 'Reconnect to the database to inspect this object.'

                                : !currentNode

                                    ? 'Expand or refresh the parent table to reload this object.'

                                    : 'Detailed metadata is not yet available for this object type.'}

                        </p>

                    </div>

                )}

            </div>

        </div>
    )
}