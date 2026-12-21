import {
    RefreshCw,
    LoaderCircle,
    AlertCircle,
    Unplug,
    Link2,
    Table2,
    Layers,
    ArrowDownUp
} from 'lucide-react'

import { cn } from '@/lib/utils'

import type {
    ExplorerNode
} from '@/features/explorer/types/explorer.types'

import {
    requestConnection
} from '@/features/connections/services/connection-actions'

import {
    useTableStructure
} from '../hooks/useTableStructure'

import {
    getTableReference
} from '../utils/table.utils'

import {
    formatReferentialAction
} from '../utils/foreign-key.utils'

import TableForeignKeysGrid
    from './TableForeignKeysGrid'

interface TableForeignKeysPanelProps {
    node: ExplorerNode
}

export default function TableForeignKeysPanel({

    node

}: TableForeignKeysPanelProps): React.JSX.Element {

    const table = getTableReference(node)

    const {
        structure,
        isLoading,
        error,
        isConnected,
        isPending,
        refresh
    } = useTableStructure(
        node.connectionId,
        table
    )

    const foreignKeys =
        structure?.foreignKeys ?? []

    const referencedTables = new Set(

        foreignKeys.map(foreignKey =>

            JSON.stringify([

                foreignKey.referencedDatabase
                    ?? table.databaseName,

                foreignKey.referencedSchema
                    ?? '',

                foreignKey.referencedTable
            ])
        )

    ).size

    const compositeCount =
        foreignKeys.filter(
            foreignKey =>
                foreignKey.columns.length > 1
        ).length

    const cascadeCount =
        foreignKeys.filter(foreignKey =>

            formatReferentialAction(
                foreignKey.onDelete
            ) === 'CASCADE' ||

            formatReferentialAction(
                foreignKey.onUpdate
            ) === 'CASCADE'

        ).length

    return (

        <section className="flex h-full min-h-0 flex-col">

            {/* Toolbar */}

            <div className="flex h-10 shrink-0 items-center gap-2 border-b border-border bg-surface px-3">

                <button
                    type="button"
                    disabled={
                        !isConnected ||
                        isLoading ||
                        isPending
                    }
                    onClick={refresh}
                    className="flex h-7 items-center gap-2 rounded border border-border bg-background px-2.5 text-xs hover:bg-secondary disabled:opacity-40"
                >

                    <RefreshCw
                        size={13}
                        className={cn(
                            isLoading &&
                            'animate-spin'
                        )}
                    />

                    Refresh

                </button>

                <span className="ml-auto text-xs text-muted">

                    {structure

                        ? `${foreignKeys.length} foreign keys`

                        : 'Foreign key relationships'
                    }

                </span>

            </div>

            {/* Content */}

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
                            Connect to view foreign key
                            relationships.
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
                                className="rounded bg-primary px-4 py-2 text-xs font-medium text-white hover:bg-primary-hover"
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

                        Loading foreign keys...

                    </div>

                ) : error ? (

                    <div className="flex h-full flex-col items-center justify-center gap-3 p-6">

                        <AlertCircle
                            size={32}
                            className="text-danger"
                        />

                        <h3 className="font-semibold">
                            Unable to load foreign keys
                        </h3>

                        <p className="max-w-md break-words text-center text-xs text-muted">
                            {error}
                        </p>

                        <button
                            type="button"
                            onClick={refresh}
                            className="rounded border border-border px-4 py-2 text-xs hover:bg-secondary"
                        >
                            Retry
                        </button>

                    </div>

                ) : structure ? (

                    <TableForeignKeysGrid
                        foreignKeys={foreignKeys}
                    />

                ) : null}

            </div>

            {/* Relationship Summary */}

            {structure && (

                <div className="flex shrink-0 flex-wrap items-center gap-4 border-t border-border bg-surface px-3 py-2 text-[11px] text-muted">

                    <div className="flex items-center gap-1.5">

                        <Link2
                            size={13}
                            className="text-success"
                        />

                        {foreignKeys.length} foreign keys

                    </div>

                    <div className="flex items-center gap-1.5">

                        <Table2 size={13}/>

                        {referencedTables} referenced tables

                    </div>

                    <div className="flex items-center gap-1.5">

                        <Layers size={13}/>

                        {compositeCount} composite

                    </div>

                    <div className="flex items-center gap-1.5">

                        <ArrowDownUp
                            size={13}
                            className="text-warning"
                        />

                        {cascadeCount} cascading

                    </div>

                </div>

            )}

        </section>
    )
}