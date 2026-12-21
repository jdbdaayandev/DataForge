import { ipcRenderer } from 'electron'

import type {
    IpcRendererEvent
} from 'electron'

import {
    DATABASE_CHANNELS as CHANNELS
} from '../shared/constants/database.channels'

import type {
    DatabaseAPI,
    DatabaseSessionInfo
} from '../shared/types/database-api.types'

import type {
    MutationResponse
} from '../shared/types/mutation-api.types'

export const databaseAPI: DatabaseAPI = {

    // =====================================
    // Connection profiles
    // =====================================

    profiles: {

        list: () =>
            ipcRenderer.invoke(
                CHANNELS.PROFILES.LIST
            ),

        get: id =>
            ipcRenderer.invoke(
                CHANNELS.PROFILES.GET,
                id
            ),

        create: input =>
            ipcRenderer.invoke(
                CHANNELS.PROFILES.CREATE,
                input
            ),

        update: (id, input) =>
            ipcRenderer.invoke(
                CHANNELS.PROFILES.UPDATE,
                id,
                input
            ),

        delete: id =>
            ipcRenderer.invoke(
                CHANNELS.PROFILES.DELETE,
                id
            )
    },

    // =====================================
    // Credential storage
    // =====================================

    credentials: {

        status: () =>
            ipcRenderer.invoke(
                CHANNELS.CREDENTIALS.STATUS
            )
    },

    // =====================================
    // Connection lifecycle
    // =====================================

    connection: {

        test: (id, credentials) =>
            ipcRenderer.invoke(
                CHANNELS.CONNECTION.TEST,
                id,
                credentials
            ),

        testUnsaved: input =>
            ipcRenderer.invoke(
                CHANNELS.CONNECTION.TEST_UNSAVED,
                input
            ),

        connect: (id, credentials) =>
            ipcRenderer.invoke(
                CHANNELS.CONNECTION.CONNECT,
                id,
                credentials
            ),

        disconnect: id =>
            ipcRenderer.invoke(
                CHANNELS.CONNECTION.DISCONNECT,
                id
            ),

        list: () =>
            ipcRenderer.invoke(
                CHANNELS.CONNECTION.LIST
            ),

        ping: id =>
            ipcRenderer.invoke(
                CHANNELS.CONNECTION.PING,
                id
            ),

        onStatusChanged: callback => {

            const listener = (
                _event: IpcRendererEvent,
                session: DatabaseSessionInfo
            ): void => {

                callback(session)
            }

            ipcRenderer.on(
                CHANNELS.CONNECTION.STATUS_CHANGED,
                listener
            )

            return () => {

                ipcRenderer.removeListener(
                    CHANNELS.CONNECTION.STATUS_CHANGED,
                    listener
                )
            }
        }
    },

    // =====================================
    // Database metadata
    // =====================================

    metadata: {

        version: id =>
            ipcRenderer.invoke(
                CHANNELS.METADATA.VERSION,
                id
            ),

        databases: id =>
            ipcRenderer.invoke(
                CHANNELS.METADATA.DATABASES,
                id
            ),

        schemas: (id, databaseName) =>
            ipcRenderer.invoke(
                CHANNELS.METADATA.SCHEMAS,
                id,
                databaseName
            ),

        tables: (
            id,
            databaseName,
            schemaName
        ) =>
            ipcRenderer.invoke(
                CHANNELS.METADATA.TABLES,
                id,
                databaseName,
                schemaName
            ),

        structure: (id, table) =>
            ipcRenderer.invoke(
                CHANNELS.METADATA.STRUCTURE,
                id,
                table
            )
    },

    // =====================================
    // Table data and record mutations
    // =====================================

    data: {

        table: (id, table, pagination) =>
            ipcRenderer.invoke(
                CHANNELS.DATA.TABLE,
                id,
                table,
                pagination
            ),

        save: (
            id,
            request,
            expectedConnectedAt,
            requestId
        ): Promise<MutationResponse> =>

            ipcRenderer.invoke(
                CHANNELS.DATA.SAVE,
                id,
                request,
                expectedConnectedAt,
                requestId
            )
    },

    // =====================================
    // SQL execution
    // =====================================

    query: {

        execute: (id, sql, options) =>
            ipcRenderer.invoke(
                CHANNELS.QUERY.EXECUTE,
                id,
                sql,
                options
            )
    },

    // =====================================
    // Manual transactions
    // =====================================

    transaction: {

        begin: id =>
            ipcRenderer.invoke(
                CHANNELS.TRANSACTION.BEGIN,
                id
            ),

        commit: id =>
            ipcRenderer.invoke(
                CHANNELS.TRANSACTION.COMMIT,
                id
            ),

        rollback: id =>
            ipcRenderer.invoke(
                CHANNELS.TRANSACTION.ROLLBACK,
                id
            )
    }
}