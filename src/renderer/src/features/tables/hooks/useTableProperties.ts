import {
    useEffect,
    useCallback
} from 'react'

import type {
    ExplorerNode
} from '@/features/explorer/types/explorer.types'

import {
    useMetadataStore
} from '@/features/explorer/stores/metadata.store'

import {
    useConnectionSessionStore
} from '@/features/connections/stores/connection-session.store'

export function useTableProperties(
    node: ExplorerNode,
    enabled = true
) {

    const connectionId =
        node.connectionId

    const databaseName =
        node.databaseName

    const tableName =
        node.tableName ?? node.name

    const schemaName =
        node.schemaName

    const session =
        useConnectionSessionStore(
            state => connectionId

                ? state.sessions[connectionId]

                : undefined
        )

    const isPending =
        useConnectionSessionStore(
            state => connectionId

                ? state.pendingIds.includes(
                    connectionId
                )

                : false
        )

    const entry = useMetadataStore(
        state => {

            if (
                !connectionId ||
                !databaseName
            ) {

                return undefined
            }

            const metadata =
                state.connections[connectionId]

            if (
                !metadata ||
                !Object.hasOwn(
                    metadata.tables,
                    databaseName
                )
            ) {

                return undefined
            }

            return metadata.tables[databaseName]
        }
    )

    const loadTables =
        useMetadataStore(
            state => state.loadTables
        )

    const isConnected =
        session?.status === 'connected'

    const canLoad = Boolean(

        enabled &&

        connectionId &&

        databaseName &&

        isConnected &&

        !isPending
    )

    useEffect(() => {

        if (
            !canLoad ||
            !connectionId ||
            !databaseName
        ) {

            return
        }

        void loadTables(
            connectionId,
            databaseName
        )

    }, [

        canLoad,

        connectionId,

        databaseName,

        session?.connectedAt,

        loadTables
    ])

    const refresh = useCallback(() => {

        if (
            !canLoad ||
            !connectionId ||
            !databaseName
        ) {

            return
        }

        void loadTables(

            connectionId,

            databaseName,

            true
        )

    }, [

        canLoad,

        connectionId,

        databaseName,

        loadTables
    ])

    const table = canLoad

        ? entry?.data.find(item =>

            item.name === tableName &&

            (item.schemaName ?? '') ===
            (schemaName ?? '')

        ) ?? null

        : null

    const isLoading =

        canLoad &&

        (
            !entry ||
            entry.isLoading
        )

    const error = !canLoad

        ? null

        : entry?.error ??

            (
                entry?.isLoaded &&
                !table

                    ? 'The table no longer exists or is not accessible.'

                    : null
            )

    return {

        table,

        isLoading,

        error,

        isConnected,

        isPending,

        refresh
    }
}