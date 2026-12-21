import {
    useConnectionsStore
} from '@/features/connections/stores/connections.store'

import {
    useConnectionSessionStore
} from '@/features/connections/stores/connection-session.store'

import {
    useWorkspaceStore
} from '@/stores/workspace.store'

import {
    useMetadataStore
} from '../stores/metadata.store'

import {
    useExplorerStore
} from '../stores/explorer.store'

import {
    findExplorerNode
} from '../utils/explorer.utils'

import type {
    ExplorerNode
} from '../types/explorer.types'

let refreshTask: Promise<void> | null = null

function setStatus(message: string): void {

    useWorkspaceStore
        .getState()
        .setStatusMessage(message)
}

function ensureConnected(
    connectionId: string
): void {

    const store =
        useConnectionSessionStore.getState()

    if (!store.isConnected(connectionId)) {

        throw new Error(
            'The database connection is not active.'
        )
    }

    if (store.pendingIds.includes(connectionId)) {

        throw new Error(
            'A connection operation is in progress.'
        )
    }
}

async function refreshDatabase(
    connectionId: string,
    databaseName: string
): Promise<void> {

    ensureConnected(connectionId)

    const store =
        useMetadataStore.getState()

    await store.loadTables(
        connectionId,
        databaseName,
        true
    )

    const entry =
        useMetadataStore.getState()
            .connections[connectionId]
            ?.tables[databaseName]

    if (entry?.error) {

        throw new Error(entry.error)
    }

    ensureConnected(connectionId)
}

async function refreshConnection(
    connectionId: string
): Promise<void> {

    ensureConnected(connectionId)

    await useMetadataStore
        .getState()
        .loadDatabases(
            connectionId,
            true
        )

    const metadata =
        useMetadataStore
            .getState()
            .connections[connectionId]

    if (metadata?.databases.error) {

        throw new Error(
            metadata.databases.error
        )
    }

    ensureConnected(connectionId)

    const loadedDatabases = Object.entries(
        metadata?.tables ?? {}
    )
        .filter(([, entry]) =>
            entry.isLoaded || Boolean(entry.error)
        )
        .map(([name]) => name)

    for (const databaseName of loadedDatabases) {

        await refreshDatabase(
            connectionId,
            databaseName
        )
    }
}

async function performRefresh(): Promise<void> {

    setStatus('Refreshing database explorer...')

    try {

        await Promise.all([

            useConnectionsStore
                .getState()
                .loadConnections(),

            useConnectionSessionStore
                .getState()
                .loadSessions()
        ])

        const error =
            useConnectionsStore.getState().error ??
            useConnectionSessionStore.getState().error

        if (error) {

            throw new Error(error)
        }

        const sessionStore =
            useConnectionSessionStore.getState()

        const activeSessions = Object.values(
            sessionStore.sessions
        ).filter(session =>

            session.status === 'connected' &&

            !sessionStore.pendingIds.includes(
                session.connectionId
            )
        )

        const results = await Promise.allSettled(

            activeSessions.map(session =>

                refreshConnection(
                    session.connectionId
                )
            )
        )

        const failed = results.filter(
            result => result.status === 'rejected'
        )

        if (failed.length > 0) {

            throw new Error(
                `Unable to refresh ${failed.length} connection(s).`
            )
        }

        setStatus('Database explorer refreshed')

    } catch (error) {

        setStatus('Explorer refresh failed')

        throw error
    }
}

function refreshAll(): Promise<void> {

    if (refreshTask) {

        return refreshTask
    }

    refreshTask = performRefresh().finally(() => {

        refreshTask = null
    })

    return refreshTask
}

async function refreshNode(
    node: ExplorerNode
): Promise<void> {

    if (node.type === 'connection') {

        const id =
            node.connectionId ?? node.id

        if (
            useConnectionSessionStore
                .getState()
                .isConnected(id)
        ) {

            await refreshConnection(id)

        } else {

            await refreshAll()
        }

        return
    }

    if (node.connectionId && node.databaseName) {

        await refreshDatabase(
            node.connectionId,
            node.databaseName
        )

        return
    }

    await refreshAll()
}

async function refreshSelected(): Promise<void> {

    const { nodes, selectedId } =
        useExplorerStore.getState()

    const node = selectedId
        ? findExplorerNode(nodes, selectedId)
        : undefined

    if (!node) {

        await refreshAll()

        return
    }

    setStatus(`Refreshing ${node.name}...`)

    try {

        await refreshNode(node)

        setStatus(`${node.name} refreshed`)

    } catch (error) {

        setStatus('Metadata refresh failed')

        throw error
    }
}

export const explorerService = {

    refreshAll,

    refreshConnection,

    refreshDatabase,

    refreshNode,

    refreshSelected
}