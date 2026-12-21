import {
    Plus,
    RefreshCw,
    Search,
    ChevronsDownUp,
    ChevronsUpDown,
    LoaderCircle,
    AlertCircle
} from 'lucide-react'

import {
    executeCommand
} from '@/commands/command.registry'

import {
    useConnectionsStore
} from '@/features/connections/stores/connections.store'

import {
    useConnectionSessionStore
} from '@/features/connections/stores/connection-session.store'

import {
    notify
} from '@/features/notifications/stores/notification.store'

import {
    useExplorerStore
} from '../stores/explorer.store'

import {
    useMetadataStore
} from '../stores/metadata.store'

import {
    explorerService
} from '../services/explorer.service'

import ExplorerTree from './ExplorerTree'

export default function ExplorerSidebar(): React.JSX.Element {

    const connections = useConnectionsStore(
        state => state.connections
    )

    const isLoading = useConnectionsStore(
        state => state.isLoading
    )

    const error = useConnectionsStore(
        state => state.error
    )

    const sessions = useConnectionSessionStore(
        state => state.sessions
    )

    const sessionLoading = useConnectionSessionStore(
        state => state.isLoading
    )

    const sessionError = useConnectionSessionStore(
        state => state.error
    )

    const metadata = useMetadataStore(
        state => state.connections
    )

    const search = useExplorerStore(
        state => state.search
    )

    const setSearch = useExplorerStore(
        state => state.setSearch
    )

    const expandAll = useExplorerStore(
        state => state.expandAll
    )

    const collapseAll = useExplorerStore(
        state => state.collapseAll
    )

    const activeCount = connections.filter(
        connection =>
            sessions[connection.id]?.status === 'connected'
    ).length

    const metadataLoading =
        Object.values(metadata).some(connection =>

            connection.databases.isLoading ||

            Object.values(connection.tables).some(
                entry => entry.isLoading
            )
        )

    const refreshing =
        isLoading ||
        sessionLoading ||
        metadataLoading

    const displayError =
        error ?? sessionError

    async function handleRefresh(): Promise<void> {

        try {

            await explorerService.refreshAll()

        } catch (error) {

            notify({

                type: 'error',

                title: 'Explorer refresh failed',

                message: error instanceof Error
                    ? error.message
                    : 'Unable to refresh database objects.'
            })
        }
    }

    return (

        <aside className="flex h-full min-h-0 w-full flex-col bg-sidebar">

            <div className="flex h-10 shrink-0 items-center gap-1 border-b border-border px-3">

                <h2 className="flex-1 text-[11px] font-semibold tracking-wide text-muted">

                    CONNECTIONS

                </h2>

                <button
                    type="button"
                    title="New connection"
                    aria-label="New connection"
                    onClick={() => {
                        void executeCommand('connection.new')
                    }}
                    className="flex size-7 items-center justify-center rounded hover:bg-secondary"
                >

                    <Plus size={16} />

                </button>

                <button
                    type="button"
                    title="Refresh all connections"
                    aria-label="Refresh all connections"
                    disabled={refreshing}
                    onClick={() => {
                        void handleRefresh()
                    }}
                    className="flex size-7 items-center justify-center rounded hover:bg-secondary disabled:opacity-50"
                >

                    <RefreshCw
                        size={15}
                        className={
                            refreshing
                                ? 'animate-spin'
                                : undefined
                        }
                    />

                </button>

            </div>

            <div className="space-y-2 border-b border-border p-2">

                <div className="relative">

                    <Search
                        size={14}
                        className="absolute left-2 top-1/2 -translate-y-1/2 text-muted"
                    />

                    <input
                        value={search}
                        onChange={event =>
                            setSearch(event.target.value)
                        }
                        placeholder="Search loaded objects..."
                        aria-label="Search loaded objects"
                        className="h-8 w-full rounded border border-border bg-background pl-8 pr-2 text-xs outline-none focus:border-primary"
                    />

                </div>

                <div className="flex items-center gap-1">

                    <span className="flex-1 text-[11px] text-muted">

                        {connections.length} connections

                    </span>

                    <button
                        type="button"
                        title="Expand loaded objects"
                        aria-label="Expand loaded objects"
                        onClick={expandAll}
                        className="rounded p-1 hover:bg-secondary"
                    >

                        <ChevronsUpDown size={14} />

                    </button>

                    <button
                        type="button"
                        title="Collapse all"
                        aria-label="Collapse all"
                        onClick={collapseAll}
                        className="rounded p-1 hover:bg-secondary"
                    >

                        <ChevronsDownUp size={14} />

                    </button>

                </div>

            </div>

            {displayError && (

                <div className="m-2 rounded border border-danger/30 bg-danger/5 p-2">

                    <div className="flex items-start gap-2">

                        <AlertCircle
                            size={14}
                            className="shrink-0 text-danger"
                        />

                        <p className="break-words text-xs text-danger">

                            {displayError}

                        </p>

                    </div>

                    <button
                        type="button"
                        onClick={() => {
                            void handleRefresh()
                        }}
                        className="mt-2 text-xs text-primary hover:underline"
                    >

                        Retry

                    </button>

                </div>

            )}

            <div className="min-h-0 flex-1 overflow-auto py-1">

                {isLoading && connections.length === 0 ? (

                    <div className="flex items-center justify-center gap-2 p-4 text-xs text-muted">

                        <LoaderCircle
                            size={15}
                            className="animate-spin"
                        />

                        Loading connections...

                    </div>

                ) : (

                    <ExplorerTree />

                )}

            </div>

            <div className="flex shrink-0 items-center gap-2 border-t border-border px-3 py-2 text-[11px] text-muted">

                <span
                    className={
                        activeCount > 0
                            ? 'size-2 rounded-full bg-success'
                            : 'size-2 rounded-full bg-muted'
                    }
                />

                <span>
                    {activeCount} active
                </span>

                <span>·</span>

                <span>
                    {connections.length} saved
                </span>

            </div>

        </aside>
    )
}