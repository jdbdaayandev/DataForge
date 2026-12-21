import {
    useEffect,
    useRef
} from 'react'

import { createPortal } from 'react-dom'

import {
    Bell,
    BellOff,
    Info,
    CheckCircle2,
    AlertTriangle,
    XCircle,
    CheckCheck,
    Trash2,
    X
} from 'lucide-react'

import type { LucideIcon } from 'lucide-react'

import {
    useNotificationStore
} from '../stores/notification.store'

import type {
    NotificationType
} from '../types/notification.types'

import { IconButton } from '@/components/ui'

import { cn } from '@/lib/utils'

const notificationStyles: Record<
    NotificationType,
    {
        icon: LucideIcon
        color: string
        background: string
    }
> = {

    info: {
        icon: Info,
        color: 'text-primary',
        background: 'bg-primary/10'
    },

    success: {
        icon: CheckCircle2,
        color: 'text-success',
        background: 'bg-success/10'
    },

    warning: {
        icon: AlertTriangle,
        color: 'text-warning',
        background: 'bg-warning/10'
    },

    error: {
        icon: XCircle,
        color: 'text-danger',
        background: 'bg-danger/10'
    }
}

export default function NotificationPanel():
    React.JSX.Element | null {

    const notifications = useNotificationStore(
        state => state.notifications
    )

    const panelOpen = useNotificationStore(
        state => state.panelOpen
    )

    const setPanelOpen = useNotificationStore(
        state => state.setPanelOpen
    )

    const markAsRead = useNotificationStore(
        state => state.markAsRead
    )

    const markAllAsRead = useNotificationStore(
        state => state.markAllAsRead
    )

    const removeNotification = useNotificationStore(
        state => state.removeNotification
    )

    const clearNotifications = useNotificationStore(
        state => state.clearNotifications
    )

    const panelRef = useRef<HTMLDivElement>(null)

    useEffect(() => {

        if (!panelOpen) {
            return
        }

        function handlePointerDown(
            event: PointerEvent
        ): void {

            if (!(event.target instanceof Element)) {
                return
            }

            if (
                panelRef.current?.contains(event.target) ||
                event.target.closest('[data-notification-toggle]')
            ) {
                return
            }

            setPanelOpen(false)
        }

        function handleKeyDown(
            event: KeyboardEvent
        ): void {

            if (event.key === 'Escape') {

                setPanelOpen(false)
            }
        }

        document.addEventListener(
            'pointerdown',
            handlePointerDown
        )

        document.addEventListener(
            'keydown',
            handleKeyDown
        )

        return () => {

            document.removeEventListener(
                'pointerdown',
                handlePointerDown
            )

            document.removeEventListener(
                'keydown',
                handleKeyDown
            )
        }

    }, [panelOpen, setPanelOpen])

    if (!panelOpen) {
        return null
    }

    return createPortal(

        <div
            ref={panelRef}
            role="region"
            aria-label="Notifications"
            className="
                fixed bottom-9 right-2 z-[120]
                flex w-[380px] max-w-[calc(100vw-16px)]
                max-h-[480px] flex-col
                overflow-hidden rounded-lg
                border border-border
                bg-background shadow-xl
            "
        >

            {/* Panel header */}

            <div
                className="
                    flex h-11 shrink-0 items-center
                    gap-2 border-b border-border px-3
                "
            >

                <Bell size={16} />

                <span className="flex-1 text-xs font-semibold">

                    Notifications

                </span>

                <IconButton
                    icon={CheckCheck}
                    size="sm"
                    label="Mark all as read"
                    disabled={notifications.length === 0}
                    onClick={markAllAsRead}
                />

                <IconButton
                    icon={Trash2}
                    size="sm"
                    label="Clear notifications"
                    disabled={notifications.length === 0}
                    onClick={clearNotifications}
                />

                <IconButton
                    icon={X}
                    size="sm"
                    label="Close notifications"
                    onClick={() => setPanelOpen(false)}
                />

            </div>

            {/* Notification content */}

            <div className="min-h-0 flex-1 overflow-y-auto">

                {notifications.length === 0 ? (

                    <div className="px-6 py-12 text-center">

                        <BellOff
                            size={32}
                            strokeWidth={1.5}
                            className="mx-auto mb-3 text-muted"
                        />

                        <p className="text-xs font-medium">

                            No notifications

                        </p>

                        <p className="mt-2 text-xs text-muted">

                            You're all caught up.

                        </p>

                    </div>

                ) : (

                    notifications.map(notification => {

                        const style =
                            notificationStyles[notification.type]

                        const Icon = style.icon

                        return (

                            <div
                                key={notification.id}
                                className={cn(

                                    'flex items-start gap-3',
                                    'border-b border-border p-3',
                                    'last:border-b-0',

                                    !notification.read &&
                                    'bg-primary/5'
                                )}
                            >

                                <div
                                    className={cn(

                                        'flex size-8 shrink-0',
                                        'items-center justify-center',
                                        'rounded-md',

                                        style.background,
                                        style.color
                                    )}
                                >

                                    <Icon size={17} />

                                </div>

                                <button
                                    type="button"
                                    onClick={() => {

                                        markAsRead(notification.id)
                                    }}
                                    className="min-w-0 flex-1 text-left"
                                >

                                    <div className="flex items-center gap-2">

                                        <span className="text-xs font-semibold">

                                            {notification.title}

                                        </span>

                                        {!notification.read && (

                                            <span
                                                className="
                                                    size-1.5 rounded-full
                                                    bg-primary
                                                "
                                            />

                                        )}

                                    </div>

                                    <p
                                        className="
                                            mt-1 break-words text-xs
                                            leading-relaxed text-muted
                                        "
                                    >

                                        {notification.message}

                                    </p>

                                    <p className="mt-2 text-[10px] text-muted">

                                        {new Date(
                                            notification.createdAt
                                        ).toLocaleString()}

                                    </p>

                                </button>

                                <IconButton
                                    icon={X}
                                    size="sm"
                                    label="Remove notification"
                                    onClick={() => {

                                        removeNotification(
                                            notification.id
                                        )
                                    }}
                                />

                            </div>
                        )
                    })
                )}

            </div>

            <div
                className="
                    shrink-0 border-t border-border
                    px-3 py-2 text-[10px] text-muted
                "
            >

                {notifications.length} notifications

            </div>

        </div>,

        document.body
    )
}