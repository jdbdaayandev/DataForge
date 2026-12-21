import { create } from 'zustand'

import type {
    AppNotification,
    NotificationInput
} from '../types/notification.types'

const MAX_NOTIFICATIONS = 100

interface NotificationState {
    notifications: AppNotification[]

    panelOpen: boolean

    notify: (input: NotificationInput) => void

    markAsRead: (id: string) => void

    markAllAsRead: () => void

    removeNotification: (id: string) => void

    clearNotifications: () => void

    setPanelOpen: (open: boolean) => void

    togglePanel: () => void
}

export const useNotificationStore =
    create<NotificationState>((set) => ({

        notifications: [],

        panelOpen: false,

        notify: (input) => {

            const notification: AppNotification = {
                ...input,

                id: crypto.randomUUID(),

                createdAt: Date.now(),

                read: false
            }

            set((state) => ({

                notifications: [
                    notification,
                    ...state.notifications
                ].slice(0, MAX_NOTIFICATIONS)
            }))
        },

        markAsRead: (id) => {

            set((state) => ({

                notifications: state.notifications.map(
                    notification =>

                        notification.id === id

                            ? {
                                ...notification,
                                read: true
                            }

                            : notification
                )
            }))
        },

        markAllAsRead: () => {

            set((state) => ({

                notifications: state.notifications.map(
                    notification => ({
                        ...notification,
                        read: true
                    })
                )
            }))
        },

        removeNotification: (id) => {

            set((state) => ({

                notifications: state.notifications.filter(
                    notification => notification.id !== id
                )
            }))
        },

        clearNotifications: () => {

            set({
                notifications: []
            })
        },

        setPanelOpen: (open) => {

            set({
                panelOpen: open
            })
        },

        togglePanel: () => {

            set((state) => ({

                panelOpen: !state.panelOpen
            }))
        }
    }))

export function notify(
    input: NotificationInput
): void {

    useNotificationStore
        .getState()
        .notify(input)
}