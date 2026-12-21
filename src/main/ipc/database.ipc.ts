import type { QueryBatchResult } from '../../shared/types/query-batch.types'
import { QUERY_EXECUTION_CHANNELS as EXECUTION } from '../../shared/constants/query-execution.channels'
import { QueryExecutionManager } from '../database/execution/query-execution.manager'
import type { QueryExecutionOutcome, QueryCancellationResult } from '../../shared/types/query-execution.types'
import {
    BrowserWindow,
    ipcMain
} from 'electron'

import type {
    IpcMainInvokeEvent
} from 'electron'

import {
    DATABASE_CHANNELS as CHANNELS
} from '../../shared/constants/database.channels'

import type {
    IPCResult
} from '../../shared/types/database-api.types'

import type {
    MutationResponse
} from '../../shared/types/mutation-api.types'

import {
    handleMutationSave
} from '../database/mutations/mutation-ipc.service'

import {
    connectionManager,
    connectionProfileService,
    credentialService,
    DatabaseError,
    normalizeDatabaseError
} from '../database'

import {
    validateConnectionId,
    validateDatabaseName,
    validateSchemaName,
    validateCreateConnection,
    validateUpdateConnection,
    validateCredentials,
    validateTableReference,
    validatePagination,
    validateSQL,
    validateQueryOptions
} from './database-ipc.validator'

import { validateTableFilter } from '../database/utils/table-filter.validator'
import { validateTableSort } from '../database/utils/table-sort.validator'

const trustedWindows = new WeakSet<BrowserWindow>()

let registered = false
let executionManager: QueryExecutionManager | null = null

function handleExecution<T>(channel: string, operation: (manager: QueryExecutionManager, owner: number, input: unknown) => T | Promise<T>): void {
    ipcMain.handle(channel, async (event, input: unknown): Promise<IPCResult<T>> => {
        try {
            validateSender(event)
            const manager = executionManager
            if (!manager) throw new Error('Execution service is unavailable.')
            return { success: true, data: await operation(manager, event.sender.id, input) }
        } catch (error) {
            return { success: false, error: normalizeDatabaseError(error).toJSON() }
        }
    })
}

let unsubscribeStatus: (() => void) | null = null

// -----------------------------------------
// Trusted window registration
// -----------------------------------------

export function registerDatabaseWindow(
    window: BrowserWindow
): void {

    trustedWindows.add(window)
    const ownerId = window.webContents.id
    window.webContents.once('destroyed', () => executionManager?.cancelOwner(ownerId))
}

function validateSender(
    event: IpcMainInvokeEvent
): void {

    const window = BrowserWindow.fromWebContents(
        event.sender
    )

    if (
        !window ||
        window.isDestroyed() ||
        !trustedWindows.has(window) ||
        !event.senderFrame ||
        event.senderFrame !== event.sender.mainFrame
    ) {

        throw new DatabaseError(
            'UNSUPPORTED_OPERATION',
            'Unauthorized database request.'
        )
    }
}

// -----------------------------------------
// Standard IPC handler
// -----------------------------------------

function handle<T>(
    channel: string,
    operation: (...args: unknown[]) => T | Promise<T>
): void {

    ipcMain.handle(

        channel,

        async (
            event,
            ...args: unknown[]
        ): Promise<IPCResult<T>> => {

            try {

                validateSender(event)

                const data = await operation(...args)

                return {
                    success: true,
                    data
                }

            } catch (error) {

                const normalized =
                    normalizeDatabaseError(error)

                return {
                    success: false,
                    error: normalized.toJSON()
                }
            }
        }
    )
}

// -----------------------------------------
// Secure mutation IPC handler
// -----------------------------------------

function registerMutationHandler(): void {

    ipcMain.handle(

        CHANNELS.DATA.SAVE,

        async (
            event,
            connectionId: unknown,
            request: unknown,
            expectedConnectedAt: unknown,
            requestId: unknown
        ): Promise<MutationResponse> => {

            try {

                validateSender(event)

            } catch {

                return {
                    success: false,

                    error: {
                        code: 'PERMISSION_DENIED',

                        message:
                            'Unauthorized database mutation request.',

                        requiresVerification: false
                    }
                }
            }

            return handleMutationSave(
                connectionId,
                request,
                expectedConnectedAt,
                requestId
            )
        }
    )
}

// -----------------------------------------
// Register all database handlers
// -----------------------------------------

export function registerDatabaseIPC(): void {

    if (registered) {
        return
    }

    registered = true
    executionManager = new QueryExecutionManager((id, connectedAt) => connectionManager.resolveExecutionConfig(id, connectedAt))
    handleExecution<QueryExecutionOutcome>(EXECUTION.RUN, (manager, owner, input) => manager.run(owner, input))
    handleExecution<QueryBatchResult>(EXECUTION.RUN_BATCH, (manager, owner, input) => manager.runBatch(owner, input))
    handleExecution<QueryCancellationResult>(EXECUTION.CANCEL, (manager, owner, input) => manager.cancel(owner, typeof input === 'string' ? input : ''))

    // -------------------------------------
    // Connection profiles
    // -------------------------------------

    handle(
        CHANNELS.PROFILES.LIST,
        () => connectionProfileService.getAll()
    )

    handle(
        CHANNELS.PROFILES.GET,
        id => connectionProfileService.get(
            validateConnectionId(id)
        )
    )

    handle(
        CHANNELS.PROFILES.CREATE,
        input => connectionProfileService.create(
            validateCreateConnection(input)
        )
    )

    handle(
        CHANNELS.PROFILES.UPDATE,
        (id, input) => connectionProfileService.update(
            validateConnectionId(id),
            validateUpdateConnection(input)
        )
    )

    handle(
        CHANNELS.PROFILES.DELETE,
        id => connectionProfileService.delete(
            validateConnectionId(id)
        )
    )

    // -------------------------------------
    // Credential storage
    // -------------------------------------

    handle(
        CHANNELS.CREDENTIALS.STATUS,
        () => credentialService.getStatus()
    )

    // -------------------------------------
    // Connection lifecycle
    // -------------------------------------

    handle(
        CHANNELS.CONNECTION.TEST,
        (id, credentials) => connectionProfileService.test(
            validateConnectionId(id),
            validateCredentials(credentials)
        )
    )

    handle(
        CHANNELS.CONNECTION.TEST_UNSAVED,
        input => connectionProfileService.testUnsaved(
            validateCreateConnection(input)
        )
    )

    handle(
        CHANNELS.CONNECTION.CONNECT,
        (id, credentials) => connectionProfileService.connect(
            validateConnectionId(id),
            validateCredentials(credentials)
        )
    )

    handle(
        CHANNELS.CONNECTION.DISCONNECT,
        id => connectionProfileService.disconnect(
            validateConnectionId(id)
        )
    )

    handle(
        CHANNELS.CONNECTION.LIST,
        () => connectionManager.getConnections()
    )

    handle(
        CHANNELS.CONNECTION.PING,
        id => connectionManager.ping(
            validateConnectionId(id)
        )
    )

    // -------------------------------------
    // Database metadata
    // -------------------------------------

    handle(
        CHANNELS.METADATA.VERSION,
        id => connectionManager.getServerVersion(
            validateConnectionId(id)
        )
    )

    handle(
        CHANNELS.METADATA.DATABASES,
        id => connectionManager.getDatabases(
            validateConnectionId(id)
        )
    )

    handle(
        CHANNELS.METADATA.SCHEMAS,
        (id, database) => connectionManager.getSchemas(
            validateConnectionId(id),
            validateDatabaseName(database)
        )
    )

    handle(
        CHANNELS.METADATA.TABLES,
        (id, database, schema) => connectionManager.getTables(
            validateConnectionId(id),
            validateDatabaseName(database),
            validateSchemaName(schema)
        )
    )

    handle(
        CHANNELS.METADATA.STRUCTURE,
        (id, table) => connectionManager.getTableStructure(
            validateConnectionId(id),
            validateTableReference(table)
        )
    )

    // -------------------------------------
    // Table data
    // -------------------------------------

    handle(
        CHANNELS.DATA.TABLE,
        (id, table, pagination) => connectionManager.getTableData(
            validateConnectionId(id),
            validateTableReference(table),
            {
                ...validatePagination(pagination),
                filter: validateTableFilter(
                    typeof pagination === 'object' && pagination !== null
                        ? (pagination as Record<string, unknown>).filter
                        : undefined
                ),
                sort: validateTableSort(
                    typeof pagination === 'object' && pagination !== null
                        ? (pagination as Record<string, unknown>).sort
                        : undefined
                )
            }
        )
    )

    // -------------------------------------
    // Record mutations
    // -------------------------------------

    registerMutationHandler()

    // -------------------------------------
    // SQL queries
    // -------------------------------------

    handle(
        CHANNELS.QUERY.EXECUTE,
        (id, sql, options) => connectionManager.executeQuery(
            validateConnectionId(id),
            validateSQL(sql),
            validateQueryOptions(options)
        )
    )

    // -------------------------------------
    // Transactions
    // -------------------------------------

    handle(
        CHANNELS.TRANSACTION.BEGIN,
        id => connectionManager.beginTransaction(
            validateConnectionId(id)
        )
    )

    handle(
        CHANNELS.TRANSACTION.COMMIT,
        id => connectionManager.commit(
            validateConnectionId(id)
        )
    )

    handle(
        CHANNELS.TRANSACTION.ROLLBACK,
        id => connectionManager.rollback(
            validateConnectionId(id)
        )
    )

    // -------------------------------------
    // Connection status events
    // -------------------------------------

    unsubscribeStatus = connectionManager.subscribe(
        connection => {

            for (
                const window of BrowserWindow.getAllWindows()
            ) {

                if (
                    window.isDestroyed() ||
                    !trustedWindows.has(window) ||
                    window.webContents.isDestroyed()
                ) {
                    continue
                }

                try {

                    window.webContents.send(
                        CHANNELS.CONNECTION.STATUS_CHANGED,
                        connection
                    )

                } catch {

                    // Window may have closed during delivery.
                }
            }
        }
    )
}

// -----------------------------------------
// Cleanup
// -----------------------------------------

export function unregisterDatabaseIPC(): void {

    if (!registered) {
        return
    }

    executionManager?.shutdown()
    executionManager = null
    ipcMain.removeHandler(EXECUTION.RUN)
    ipcMain.removeHandler(EXECUTION.RUN_BATCH)
    ipcMain.removeHandler(EXECUTION.CANCEL)

    const groups = Object.values(CHANNELS)

    for (const group of groups) {

        for (const channel of Object.values(group)) {

            if (
                channel !== CHANNELS.CONNECTION.STATUS_CHANGED
            ) {
                ipcMain.removeHandler(channel)
            }
        }
    }

    unsubscribeStatus?.()

    unsubscribeStatus = null

    registered = false
}