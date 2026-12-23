import { CONNECTION_PROTECTION_CHANNELS as PROTECTION } from '../shared/constants/connection-protection.channels'
import { MANUAL_TRANSACTION_CHANNELS as MANUAL } from '../shared/constants/manual-transaction.channels'
import { ipcRenderer } from 'electron'
import type { IpcRendererEvent } from 'electron'
import { DATABASE_CHANNELS as CHANNELS } from '../shared/constants/database.channels'
import { QUERY_EXECUTION_CHANNELS as EXECUTION } from '../shared/constants/query-execution.channels'
import type { DatabaseAPI, DatabaseSessionInfo } from '../shared/types/database-api.types'
import type { MutationResponse } from '../shared/types/mutation-api.types'

export const databaseAPI: DatabaseAPI = {
    protection: {
        get: id => ipcRenderer.invoke(PROTECTION.GET, id),
        set: (id, environment) => ipcRenderer.invoke(PROTECTION.SET, id, environment)
    },
    profiles: {
        list: () => ipcRenderer.invoke(CHANNELS.PROFILES.LIST),
        get: id => ipcRenderer.invoke(CHANNELS.PROFILES.GET, id),
        create: input => ipcRenderer.invoke(CHANNELS.PROFILES.CREATE, input),
        update: (id, input) => ipcRenderer.invoke(CHANNELS.PROFILES.UPDATE, id, input),
        delete: id => ipcRenderer.invoke(CHANNELS.PROFILES.DELETE, id)
    },
    credentials: { status: () => ipcRenderer.invoke(CHANNELS.CREDENTIALS.STATUS) },
    connection: {
        test: (id, credentials) => ipcRenderer.invoke(CHANNELS.CONNECTION.TEST, id, credentials),
        testUnsaved: input => ipcRenderer.invoke(CHANNELS.CONNECTION.TEST_UNSAVED, input),
        connect: (id, credentials) => ipcRenderer.invoke(CHANNELS.CONNECTION.CONNECT, id, credentials),
        disconnect: id => ipcRenderer.invoke(CHANNELS.CONNECTION.DISCONNECT, id),
        list: () => ipcRenderer.invoke(CHANNELS.CONNECTION.LIST),
        ping: id => ipcRenderer.invoke(CHANNELS.CONNECTION.PING, id),
        onStatusChanged: callback => {
            const listener = (_event: IpcRendererEvent, session: DatabaseSessionInfo): void => callback(session)
            ipcRenderer.on(CHANNELS.CONNECTION.STATUS_CHANGED, listener)
            return () => { ipcRenderer.removeListener(CHANNELS.CONNECTION.STATUS_CHANGED, listener) }
        }
    },
    metadata: {
        ddlDefinition: (id, epoch, target) => ipcRenderer.invoke(CHANNELS.METADATA.DDL_DEFINITION, id, epoch, target),
        viewMetadata: (id, epoch, database, view) => ipcRenderer.invoke(CHANNELS.METADATA.VIEW_METADATA, id, epoch, database, view),
        procedureReplacementPreflight: (id, epoch, database, procedure, expected) => ipcRenderer.invoke(CHANNELS.METADATA.PROCEDURE_REPLACEMENT_PREFLIGHT, id, epoch, database, procedure, expected),
        procedureMetadata: (id, epoch, database, procedure) => ipcRenderer.invoke(CHANNELS.METADATA.PROCEDURE_METADATA, id, epoch, database, procedure),
        functionMetadata: (id, epoch, database, functionName) => ipcRenderer.invoke(CHANNELS.METADATA.FUNCTION_METADATA, id, epoch, database, functionName),
        triggerMetadata: (id, epoch, database, triggerName) => ipcRenderer.invoke(CHANNELS.METADATA.TRIGGER_METADATA, id, epoch, database, triggerName),
        eventMetadata: (id, epoch, database, eventName) => ipcRenderer.invoke(CHANNELS.METADATA.EVENT_METADATA, id, epoch, database, eventName),
        tableProperties: (id, epoch, database, table) => ipcRenderer.invoke(CHANNELS.METADATA.TABLE_PROPERTIES, id, epoch, database, table),
        properties: (id, epoch, name) => ipcRenderer.invoke(CHANNELS.METADATA.PROPERTIES, id, epoch, name),
        charsets: (id, epoch) => ipcRenderer.invoke(CHANNELS.METADATA.CHARSETS, id, epoch),
        version: id => ipcRenderer.invoke(CHANNELS.METADATA.VERSION, id),
        databases: id => ipcRenderer.invoke(CHANNELS.METADATA.DATABASES, id),
        schemas: (id, databaseName) => ipcRenderer.invoke(CHANNELS.METADATA.SCHEMAS, id, databaseName),
        tables: (id, databaseName, schemaName) => ipcRenderer.invoke(CHANNELS.METADATA.TABLES, id, databaseName, schemaName),
        structure: (id, table) => ipcRenderer.invoke(CHANNELS.METADATA.STRUCTURE, id, table)
    },
    data: {
        table: (id, table, pagination) => ipcRenderer.invoke(CHANNELS.DATA.TABLE, id, table, pagination),
        save: (id, request, expectedConnectedAt, requestId): Promise<MutationResponse> => ipcRenderer.invoke(CHANNELS.DATA.SAVE, id, request, expectedConnectedAt, requestId)
    },
    query: {
        dropProcedure: (id, epoch, database, procedure, expected, confirmation, reviewed) => ipcRenderer.invoke(CHANNELS.QUERY.DROP_PROCEDURE, id, epoch, database, procedure, expected, confirmation, reviewed),
        callProcedure: (id, epoch, input, reviewed) => ipcRenderer.invoke(CHANNELS.QUERY.CALL_PROCEDURE, id, epoch, input, reviewed),
        callFunction: (id, epoch, database, name, expected, values, reviewed) => ipcRenderer.invoke(CHANNELS.QUERY.CALL_FUNCTION, id, epoch, database, name, expected, values, reviewed),
        dropFunction: (id, epoch, database, name, expected, confirmation, reviewed) => ipcRenderer.invoke(CHANNELS.QUERY.DROP_FUNCTION, id, epoch, database, name, expected, confirmation, reviewed),
        dropTrigger: (id, epoch, database, name, expected, confirmation, reviewed) => ipcRenderer.invoke(CHANNELS.QUERY.DROP_TRIGGER, id, epoch, database, name, expected, confirmation, reviewed),
        alterFunctionComment: (id, epoch, database, functionName, expected, comment, reviewed) => ipcRenderer.invoke(CHANNELS.QUERY.ALTER_FUNCTION_COMMENT, id, epoch, database, functionName, expected, comment, reviewed),
        alterProcedureComment: (id, epoch, database, procedure, expected, comment, reviewed) => ipcRenderer.invoke(CHANNELS.QUERY.ALTER_PROCEDURE_COMMENT, id, epoch, database, procedure, expected, comment, reviewed),
        createFunction: (id, epoch, definition, reviewed) => ipcRenderer.invoke(CHANNELS.QUERY.CREATE_FUNCTION, id, epoch, definition, reviewed),
        writeEvent: (id, epoch, request, reviewed) => ipcRenderer.invoke(CHANNELS.QUERY.WRITE_EVENT, id, epoch, request, reviewed),
        createTrigger: (id, epoch, definition, reviewed) => ipcRenderer.invoke(CHANNELS.QUERY.CREATE_TRIGGER, id, epoch, definition, reviewed),
        createProcedure: (id, epoch, definition, reviewed) => ipcRenderer.invoke(CHANNELS.QUERY.CREATE_PROCEDURE, id, epoch, definition, reviewed),
        execute: (id, sql, options) => ipcRenderer.invoke(CHANNELS.QUERY.EXECUTE, id, sql, options),
        run: request => ipcRenderer.invoke(EXECUTION.RUN, request),
        preview: request => ipcRenderer.invoke(EXECUTION.PREVIEW, request),
        explain: request => ipcRenderer.invoke(EXECUTION.EXPLAIN, request),
        runBatch: request => ipcRenderer.invoke(EXECUTION.RUN_BATCH, request),
        cancel: requestId => ipcRenderer.invoke(EXECUTION.CANCEL, requestId)
    },
    manualTransaction: {
        begin: context => ipcRenderer.invoke(MANUAL.BEGIN, context),
        list: () => ipcRenderer.invoke(MANUAL.LIST),
        finish: (tabId, transactionId, action) => ipcRenderer.invoke(MANUAL.FINISH, { tabId, transactionId, action })
    },
    transaction: {
        begin: id => ipcRenderer.invoke(CHANNELS.TRANSACTION.BEGIN, id),
        commit: id => ipcRenderer.invoke(CHANNELS.TRANSACTION.COMMIT, id),
        rollback: id => ipcRenderer.invoke(CHANNELS.TRANSACTION.ROLLBACK, id)
    }
}
