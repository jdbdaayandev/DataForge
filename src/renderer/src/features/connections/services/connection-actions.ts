import {
    useConnectionSessionStore
} from '../stores/connection-session.store'

import {
    useConnectionPasswordStore
} from '../stores/connection-password.store'

import {
    useConnectionsStore
} from '../stores/connections.store'

import {
    notify
} from '@/features/notifications/stores/notification.store'

import {
    useWorkspaceStore
} from '@/stores/workspace.store'

import {
    DatabaseClientError
} from '@/services/database.service'

import type {
    ConnectionCredentials
} from '@shared/types/connection-profile.types'

function setStatus(message: string): void {

    useWorkspaceStore
        .getState()
        .setStatusMessage(message)
}

function getConnection(id: string) {

    const connection =
        useConnectionsStore
            .getState()
            .connections
            .find(item => item.id === id)

    if (!connection) {

        throw new Error(
            'Connection profile was not found.'
        )
    }

    return connection
}

export async function connectConnection(
    id: string,
    credentials?: ConnectionCredentials
): Promise<void> {

    const connection = getConnection(id)

    const store =
        useConnectionSessionStore.getState()

    if (
        store.pendingIds.includes(id) ||
        store.isConnected(id)
    ) {
        return
    }

    setStatus(`Connecting to ${connection.name}...`)

    try {

        await store.connect(id, credentials)

        const message =
            `Connected to ${connection.name}`

        setStatus(message)

        notify({

            type: 'success',

            title: 'Connection established',

            message
        })

    } catch (error) {

        setStatus(
            `Connection to ${connection.name} failed`
        )

        throw error
    }
}

export async function requestConnection(
    id: string
): Promise<void> {

    try {

        const connection = getConnection(id)

        const store =
            useConnectionSessionStore.getState()

        if (
            store.pendingIds.includes(id) ||
            store.isConnected(id)
        ) {
            return
        }

        if (!connection.hasSavedPassword) {

            useConnectionPasswordStore
                .getState()
                .open(connection)

            return
        }

        try {

            await connectConnection(id)

        } catch (error) {

            if (
                error instanceof DatabaseClientError &&
                (
                    error.code === 'AUTHENTICATION_FAILED' ||
                    error.code === 'ACCESS_DENIED'
                )
            ) {

                useConnectionPasswordStore
                    .getState()
                    .open(connection)

                return
            }

            throw error
        }

    } catch (error) {

        notify({

            type: 'error',

            title: 'Connection failed',

            message: error instanceof Error
                ? error.message
                : 'Unable to connect to the database.'
        })
    }
}

export async function disconnectConnection(
    id: string
): Promise<void> {

    try {

        const connection = getConnection(id)

        const store =
            useConnectionSessionStore.getState()

        if (store.pendingIds.includes(id)) return

        setStatus(
            `Disconnecting from ${connection.name}...`
        )

        await store.disconnect(id)

        const message =
            `Disconnected from ${connection.name}`

        setStatus(message)

        notify({

            type: 'info',

            title: 'Connection closed',

            message
        })

    } catch (error) {

        setStatus('Unable to disconnect')

        notify({

            type: 'error',

            title: 'Disconnect failed',

            message: error instanceof Error
                ? error.message
                : 'Unable to disconnect from the database.'
        })
    }
}