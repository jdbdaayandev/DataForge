import {
    Database,
    Rows3,
    HardDrive,
    RefreshCw,
    LoaderCircle,
    AlertCircle,
    Unplug,
    Info,
    CalendarDays,
    MessageSquare,
    Table2
} from 'lucide-react'

import type {
    LucideIcon
} from 'lucide-react'

import { cn } from '@/lib/utils'

import type {
    ExplorerNode
} from '@/features/explorer/types/explorer.types'

import {
    requestConnection
} from '@/features/connections/services/connection-actions'

import {
    useTableProperties
} from '../hooks/useTableProperties'

import {
    formatBytes,
    formatNumber,
    formatTableDate,
    getTotalStorage
} from '../utils/table-properties.utils'

import TableStorageChart
    from './TableStorageChart'

interface TablePropertiesPanelProps {

    node: ExplorerNode
}

interface MetricCardProps {

    label: string

    value: string

    description: string

    icon: LucideIcon
}

function MetricCard({

    label,

    value,

    description,

    icon: Icon

}: MetricCardProps): React.JSX.Element {

    return (

        <div className="min-w-0 rounded-lg border border-border bg-surface p-4">

            <div className="mb-3 flex size-9 items-center justify-center rounded-lg bg-primary/10">

                <Icon
                    size={19}
                    className="text-primary"
                />

            </div>

            <p className="text-xs text-muted">

                {label}

            </p>

            <p
                title={value}
                className="mt-1 truncate text-xl font-semibold"
            >

                {value}

            </p>

            <p className="mt-1 text-[11px] text-muted">

                {description}

            </p>

        </div>
    )
}

interface PropertyRowProps {

    label: string

    value?: string
}

function PropertyRow({

    label,

    value

}: PropertyRowProps): React.JSX.Element {

    return (

        <div className="grid grid-cols-[minmax(110px,1fr)_2fr] gap-4 border-b border-border py-3 text-xs last:border-b-0">

            <span className="text-muted">

                {label}

            </span>

            <span className="select-text break-all text-right font-medium">

                {value || '—'}

            </span>

        </div>
    )
}

export default function TablePropertiesPanel({

    node

}: TablePropertiesPanelProps): React.JSX.Element {

    const {

        table,

        isLoading,

        error,

        isConnected,

        isPending,

        refresh

    } = useTableProperties(node)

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

                    Table properties

                </span>

            </div>

            {/* Content */}

            <div className="min-h-0 flex-1 overflow-auto">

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

                            Connect to view table properties.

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

                        Loading table properties...

                    </div>

                ) : error ? (

                    <div className="flex h-full flex-col items-center justify-center gap-3 p-6">

                        <AlertCircle
                            size={32}
                            className="text-danger"
                        />

                        <h3 className="font-semibold">

                            Unable to load properties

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

                ) : table ? (

                    <div className="mx-auto flex max-w-6xl flex-col gap-4 p-5">

                        {/* Metrics */}

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">

                            <MetricCard
                                label="Estimated rows"
                                value={
                                    formatNumber(
                                        table.rowCount
                                    )
                                }
                                description="Database-reported estimate"
                                icon={Rows3}
                            />

                            <MetricCard
                                label="Total storage"
                                value={
                                    formatBytes(
                                        getTotalStorage(table)
                                    )
                                }
                                description="Data and index storage"
                                icon={HardDrive}
                            />

                            <MetricCard
                                label="Storage engine"
                                value={
                                    table.engine ?? '—'
                                }
                                description="Database storage engine"
                                icon={Database}
                            />

                        </div>

                        {/* Storage Chart */}

                        <TableStorageChart
                            table={table}
                        />

                        {/* Information Cards */}

                        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">

                            {/* General */}

                            <section className="rounded-lg border border-border bg-surface p-4">

                                <div className="mb-2 flex items-center gap-2">

                                    <Table2
                                        size={16}
                                        className="text-primary"
                                    />

                                    <h3 className="text-sm font-semibold">

                                        General information

                                    </h3>

                                </div>

                                <PropertyRow
                                    label="Table name"
                                    value={table.name}
                                />

                                <PropertyRow
                                    label="Database"
                                    value={table.databaseName}
                                />

                                <PropertyRow
                                    label="Schema"
                                    value={table.schemaName}
                                />

                                <PropertyRow
                                    label="Object type"
                                    value={
                                        table.type === 'table'

                                            ? 'BASE TABLE'

                                            : 'VIEW'
                                    }
                                />

                                <PropertyRow
                                    label="Storage engine"
                                    value={table.engine}
                                />

                            </section>

                            {/* Statistics */}

                            <section className="rounded-lg border border-border bg-surface p-4">

                                <div className="mb-2 flex items-center gap-2">

                                    <CalendarDays
                                        size={16}
                                        className="text-primary"
                                    />

                                    <h3 className="text-sm font-semibold">

                                        Statistics and dates

                                    </h3>

                                </div>

                                <PropertyRow
                                    label="Estimated rows"
                                    value={
                                        formatNumber(
                                            table.rowCount
                                        )
                                    }
                                />

                                <PropertyRow
                                    label="Data size"
                                    value={
                                        formatBytes(
                                            table.dataSize
                                        )
                                    }
                                />

                                <PropertyRow
                                    label="Index size"
                                    value={
                                        formatBytes(
                                            table.indexSize
                                        )
                                    }
                                />

                                <PropertyRow
                                    label="Created at"
                                    value={
                                        formatTableDate(
                                            table.createdAt
                                        )
                                    }
                                />

                                <PropertyRow
                                    label="Updated at"
                                    value={
                                        formatTableDate(
                                            table.updatedAt
                                        )
                                    }
                                />

                            </section>

                        </div>

                        {/* Comments */}

                        <section className="rounded-lg border border-border bg-surface p-4">

                            <div className="mb-3 flex items-center gap-2">

                                <MessageSquare
                                    size={16}
                                    className="text-primary"
                                />

                                <h3 className="text-sm font-semibold">

                                    Table comment

                                </h3>

                            </div>

                            <p className="select-text whitespace-pre-wrap break-words text-xs leading-relaxed text-muted">

                                {table.comment ||
                                    'No table comment provided.'}

                            </p>

                        </section>

                        {/* Metadata Notice */}

                        <div className="flex items-start gap-2 rounded-lg border border-border bg-secondary/30 p-3">

                            <Info
                                size={16}
                                className="shrink-0 text-primary"
                            />

                            <p className="text-[11px] leading-relaxed text-muted">

                                Row counts and storage sizes are
                                reported by the database engine
                                and may be approximate. Update
                                timestamps may not be available
                                for all storage engines.

                            </p>

                        </div>

                    </div>

                ) : (

                    <div className="flex h-full items-center justify-center text-xs text-muted">

                        No table properties available.

                    </div>

                )}

            </div>

            {/* Footer */}

            {table && !isLoading && !error && (

                <div className="flex shrink-0 items-center gap-2 border-t border-border bg-surface px-3 py-2 text-[11px] text-muted">

                    <Info size={13}/>

                    Metadata retrieved from the database

                </div>

            )}

        </section>
    )
}