import {
    RefreshCw,
    LoaderCircle,
    AlertCircle,
    Unplug,
    Columns3,
    KeyRound,
    ListTree,
    Link2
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

import TableStructureGrid
    from './TableStructureGrid'

interface TableStructurePanelProps {

    node: ExplorerNode

    enabled?: boolean
}

export default function TableStructurePanel({

    node,

    enabled = true

}: TableStructurePanelProps): React.JSX.Element {

    const table =
        getTableReference(node)

    const {

        structure,

        isLoading,

        error,

        isConnected,

        isPending,

        refresh

    } = useTableStructure(

        node.connectionId,

        table,

        enabled
    )

    const columnCount =
        structure?.columns.length ?? 0

    const primaryKeyCount =
        structure?.columns.filter(
            column => column.primaryKey
        ).length ?? 0

    const indexCount =
        structure?.indexes.length ?? 0

    const foreignKeyCount =
        structure?.foreignKeys.length ?? 0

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

                        ? `${columnCount} columns`

                        : 'Table structure'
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

                        <p className="max-w-sm text-center text-xs text-muted">

                            Connect to the database to view
                            the actual table structure.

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

                        Loading table structure...

                    </div>

                ) : error ? (

                    <div className="flex h-full flex-col items-center justify-center gap-3 p-6">

                        <AlertCircle
                            size={32}
                            className="text-danger"
                        />

                        <h3 className="font-semibold">

                            Unable to load table structure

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

                    <TableStructureGrid
                        columns={structure.columns}
                    />

                ) : null}

            </div>

            {/* Structure Summary */}

            {structure && (

                <div className="flex shrink-0 flex-wrap items-center gap-4 border-t border-border bg-surface px-3 py-2 text-[11px] text-muted">

                    <div className="flex items-center gap-1.5">

                        <Columns3 size={13} />

                        {columnCount} columns

                    </div>

                    <div className="flex items-center gap-1.5">

                        <KeyRound
                            size={13}
                            className="text-warning"
                        />

                        {primaryKeyCount} PK columns

                    </div>

                    <div className="flex items-center gap-1.5">

                        <ListTree size={13} />

                        {indexCount} indexes

                    </div>

                    <div className="flex items-center gap-1.5">

                        <Link2 size={13} />

                        {foreignKeyCount} foreign keys

                    </div>

                </div>

            )}

        </section>
    )
}