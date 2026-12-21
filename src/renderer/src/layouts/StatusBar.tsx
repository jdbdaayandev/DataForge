import {
    Bell,
    Database,
    Server,
    Layers,
    Circle
} from 'lucide-react'

import { cn } from '@/lib/utils'

import {
    useStatusBar
} from '@/hooks/useStatusBar'

import {
    useNotificationStore
} from '@/features/notifications/stores/notification.store'

import NotificationPanel
    from '@/features/notifications/components/NotificationPanel'

import type {
    ConnectionStatus
} from '@shared/types/database.types'

const STATUS_CONFIG: Record<
    ConnectionStatus,
    {
        label: string
        color: string
        dot: string
    }
> = {

    connected: {
        label: 'Connected',
        color: 'text-success',
        dot: 'bg-success'
    },

    disconnected: {
        label: 'Disconnected',
        color: 'text-muted',
        dot: 'bg-muted'
    },

    connecting: {
        label: 'Connecting...',
        color: 'text-warning',
        dot: 'bg-warning animate-pulse'
    },

    error: {
        label: 'Connection error',
        color: 'text-danger',
        dot: 'bg-danger'
    }
}

export default function StatusBar(): React.JSX.Element {

    const {
        connection,
        connectionStatus,
        databaseName,
        session,
        isPending,
        dirtyCount,
        tabCount,
        unreadCount,
        statusMessage
    } = useStatusBar()

    const togglePanel = useNotificationStore(
        state => state.togglePanel
    )

    const panelOpen = useNotificationStore(
        state => state.panelOpen
    )

    const status =
        STATUS_CONFIG[connectionStatus]

    const disconnecting =
        isPending &&
        connectionStatus === 'connected'

    return (

        <>

            <footer className="flex h-7 shrink-0 select-none items-center gap-3 overflow-hidden border-t border-border bg-surface px-3 text-[11px]">

                <div className="flex shrink-0 items-center gap-1.5">

                    <span
                        className={cn(
                            'size-2 rounded-full',

                            disconnecting
                                ? 'bg-warning animate-pulse'
                                : status.dot
                        )}
                    />

                    <span
                        className={
                            disconnecting
                                ? 'text-warning'
                                : status.color
                        }
                    >

                        {!connection

                            ? 'No connection'

                            : disconnecting

                                ? 'Disconnecting...'

                                : status.label
                        }

                    </span>

                </div>

                {connection && (

                    <div className="flex shrink-0 items-center gap-1.5 border-l border-border pl-3 text-muted">

                        <Server size={12} />

                        <span className="max-w-36 truncate">

                            {connection.name}

                        </span>

                    </div>

                )}

                {databaseName && (

                    <div className="flex shrink-0 items-center gap-1.5 border-l border-border pl-3 text-muted">

                        <Database size={12} />

                        <span className="max-w-32 truncate">

                            {databaseName}

                        </span>

                    </div>

                )}

                {connectionStatus === 'connected' &&
                    session?.serverVersion && (

                    <div className="max-w-40 shrink-0 truncate border-l border-border pl-3 text-muted">

                        {session.serverVersion}

                    </div>

                )}

                <div className="min-w-0 flex-1 truncate text-muted">

                    {statusMessage}

                </div>

                {dirtyCount > 0 && (

                    <div className="flex shrink-0 items-center gap-1 text-warning">

                        <Circle
                            size={8}
                            fill="currentColor"
                        />

                        {dirtyCount} unsaved

                    </div>

                )}

                <div className="flex shrink-0 items-center gap-1 text-muted">

                    <Layers size={12} />

                    {tabCount} tabs

                </div>

                <button
                    type="button"
                    data-notification-toggle
                    aria-label="Notifications"
                    aria-expanded={panelOpen}
                    title="Notifications"
                    onClick={togglePanel}
                    className={cn(
                        'relative flex h-full shrink-0 items-center px-1.5 hover:bg-secondary',
                        panelOpen && 'bg-secondary'
                    )}
                >

                    <Bell size={13} />

                    {unreadCount > 0 && (

                        <span className="absolute right-0 top-0.5 flex min-w-3 items-center justify-center rounded-full bg-primary px-0.5 text-[9px] text-white">

                            {unreadCount > 99
                                ? '99+'
                                : unreadCount
                            }

                        </span>

                    )}

                </button>

                <span className="shrink-0 border-l border-border pl-3 text-muted">

                    v0.1.0

                </span>

            </footer>

            <NotificationPanel />

        </>
    )
}