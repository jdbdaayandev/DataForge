export type NotificationType =
    | 'info'
    | 'success'
    | 'warning'
    | 'error'

export interface AppNotification {
    id: string
    type: NotificationType
    title: string
    message: string
    createdAt: number
    read: boolean
}

export interface NotificationInput {
    type: NotificationType
    title: string
    message: string
}