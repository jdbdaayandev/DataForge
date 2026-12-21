import {
    useEffect,
    useCallback
} from 'react'

import type {
    TableReference
} from '@shared/types/database.types'

import {
    useConnectionSessionStore
} from '@/features/connections/stores/connection-session.store'

import {
    useStructureStore,
    getStructureKey
} from '@/features/explorer/stores/structure.store'

export function useTableStructure(
    connectionId: string | undefined,
    table: TableReference,
    enabled = true
) {

    const {

        databaseName,

        schemaName,

        tableName

    } = table

    const session =
        useConnectionSessionStore(
            state => connectionId
                ? state.sessions[connectionId]
                : undefined
        )

    const pending =
        useConnectionSessionStore(
            state => connectionId
                ? state.pendingIds.includes(
                    connectionId
                )
                : false
        )

    const isConnected =
        session?.status === 'connected'

    const key =
        connectionId

            ? getStructureKey(
                connectionId,
                table
            )

            : ''

    const entry =
        useStructureStore(
            state => state.entries[key]
        )

    const loadStructure =
        useStructureStore(
            state => state.loadStructure
        )

    const canLoad =

        enabled &&

        isConnected &&

        !pending

    useEffect(() => {

        if (
            !canLoad ||
            !connectionId
        ) return

        void loadStructure(

            connectionId,

            {

                databaseName,

                schemaName,

                tableName
            }
        )

    }, [

        canLoad,

        connectionId,

        databaseName,

        schemaName,

        tableName,

        session?.connectedAt,

        loadStructure
    ])

    const refresh = useCallback(() => {

        if (
            !canLoad ||
            !connectionId
        ) return

        void loadStructure(

            connectionId,

            {

                databaseName,

                schemaName,

                tableName
            },

            true
        )

    }, [

        canLoad,

        connectionId,

        databaseName,

        schemaName,

        tableName,

        loadStructure
    ])

    return {

        structure:

            canLoad

                ? entry?.data ?? null

                : null,

        isLoading:

            canLoad &&

            (

                !entry ||

                entry.isLoading
            ),

        error:

            canLoad

                ? entry?.error ?? null

                : null,

        isConnected,

        isPending: pending,

        refresh
    }
}