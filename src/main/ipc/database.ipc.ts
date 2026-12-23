import { writeEvent } from '../database/metadata/event-write'
import type { EventWriteRequest } from '@shared/types/event-write.types'
import { dropTrigger } from '../database/metadata/trigger-drop'
import { createTrigger } from '../database/metadata/trigger-create'
import type { TriggerDefinition } from '@shared/types/trigger-designer.types'
import { loadTriggerMetadata } from '../database/metadata/trigger-metadata'
import { loadDdlDefinition } from '../database/metadata/ddl-viewer'
import { loadEventMetadata } from '../database/metadata/event-metadata'
import { callFunction } from '../database/metadata/function-call'
import { dropFunction } from '../database/metadata/function-drop'
import { createFunction } from '../database/metadata/function-create'
import { alterFunctionComment } from '../database/metadata/function-alter'
import type { FunctionDefinition } from '@shared/types/function-designer.types'
import { dropProcedure } from '../database/metadata/procedure-drop'
import { callProcedure } from '../database/metadata/procedure-call'
import type { ProcedureCallRequest } from '../../shared/types/procedure-call.types'
import { inspectProcedureReplacement } from '../database/metadata/procedure-replacement-preflight'
import { alterProcedureComment } from '../database/metadata/procedure-alter'
import { createProcedure } from '../database/metadata/procedure-create'
import type { ProcedureDefinition } from '../../shared/types/procedure-designer.types'
import { loadFunctionMetadata } from '../database/metadata/function-metadata'
import { loadProcedureMetadata } from '../database/metadata/procedure-metadata'
import { loadViewMetadata } from '../database/metadata/view-metadata'
import { loadTableProperties } from '../database/metadata/table-properties'
import { loadDatabaseProperties } from '../database/metadata/database-properties'
import { loadDatabaseCharsets } from '../database/metadata/database-charsets'
import { CONNECTION_PROTECTION_CHANNELS as PROTECTION } from '../../shared/constants/connection-protection.channels'
import { getConnectionPolicy, setConnectionPolicy, assertConnectionOperation } from '../database/protection/connection-policy.store'
import { MANUAL_TRANSACTION_CHANNELS as MANUAL } from '../../shared/constants/manual-transaction.channels'
import { ManualTransactionManager } from '../database/execution/manual-transaction.manager'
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

const changingConnections = new Set<string>()
const activeProtectedOperations = new Map<string, number>()

async function protectedOperation<T>(id: string, kind: Parameters<typeof assertConnectionOperation>[1], reviewed: boolean, operation: () => T | Promise<T>): Promise<T> {
    if (changingConnections.has(id)) throw new Error('Connection change in progress.')
    assertConnectionOperation(id, kind, reviewed)
    activeProtectedOperations.set(id, (activeProtectedOperations.get(id) ?? 0) + 1)
    try { return await operation() }
    finally {
        const remaining = (activeProtectedOperations.get(id) ?? 1) - 1
        if (remaining) activeProtectedOperations.set(id, remaining)
        else activeProtectedOperations.delete(id)
    }
}

function protectedQuery<T>(input: unknown, kind: 'query' | 'preview' | 'explain', operation: () => T | Promise<T>): Promise<T> {
    const request = input as { connectionId?: unknown; guardianReviewed?: unknown } | null
    return protectedOperation(validateConnectionId(request?.connectionId), kind, request?.guardianReviewed === true, operation)
}

async function changeConnection<T>(id: string, operation: () => T | Promise<T>): Promise<T> {
    if (changingConnections.has(id) || activeProtectedOperations.has(id) || manualManager?.hasConnection(id)) {
        throw new Error('Finish active transactions before changing this connection.')
    }
    changingConnections.add(id)
    try { return await operation() }
    finally { changingConnections.delete(id) }
}

let registered = false
let manualManager: ManualTransactionManager | null = null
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

function handleManual<T>(channel: string, operation: (manager: ManualTransactionManager, owner: number, input: unknown) => T | Promise<T>): void {
    ipcMain.handle(channel, async (event, input: unknown): Promise<IPCResult<T>> => {
        try {
            validateSender(event)
            if (!manualManager) throw new Error('Manual transaction service unavailable.')
            return { success: true, data: await operation(manualManager, event.sender.id, input) }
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
    window.webContents.once('destroyed', () => {
        executionManager?.cancelOwner(ownerId)
        manualManager?.cancelOwner(ownerId)
    })
    window.webContents.on('did-start-navigation', (_event, _url, isInPlace, isMainFrame) => {
        if (isMainFrame && !isInPlace) manualManager?.cancelOwner(ownerId)
    })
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

            try {
                return await protectedOperation(validateConnectionId(connectionId), 'mutation', false, () => handleMutationSave(connectionId, request, expectedConnectedAt, requestId))
            } catch (error) {
                return { success: false, error: { code: 'PERMISSION_DENIED', message: error instanceof Error ? error.message : 'Operation blocked.', requiresVerification: false } }
            }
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
    manualManager = new ManualTransactionManager((id, connectedAt) => connectionManager.resolveExecutionConfig(id, connectedAt))
    executionManager = new QueryExecutionManager((id, connectedAt) => connectionManager.resolveExecutionConfig(id, connectedAt), manualManager)
    handleManual(MANUAL.BEGIN, (manager, owner, input) => {
        const id = validateConnectionId((input as { connectionId?: unknown } | null)?.connectionId)
        if (changingConnections.has(id)) throw new Error('Connection change in progress.')
        return protectedOperation(id, 'manual', false, () => manager.begin(owner, input))
    })
    handleManual(MANUAL.LIST, (manager, owner) => manager.list(owner))
    handleManual(MANUAL.FINISH, (manager, owner, input) => {
        if (!input || typeof input !== 'object') throw new Error('Invalid transaction request.')
        const { tabId, transactionId, action } = input as Record<string, unknown>
        if (typeof tabId !== 'string' || tabId.length > 255 || typeof transactionId !== 'string' || transactionId.length > 64 || (action !== 'commit' && action !== 'rollback')) throw new Error('Invalid transaction request.')
        return manager.finish(owner, tabId, transactionId, action)
    })
    handleExecution<QueryExecutionOutcome>(EXECUTION.RUN, (manager, owner, input) => protectedQuery(input, 'query', () => manager.run(owner, input)))
    handleExecution<QueryExecutionOutcome>(EXECUTION.PREVIEW, (manager, owner, input) => protectedQuery(input, 'preview', () => manager.preview(owner, input)))
    handleExecution<QueryExecutionOutcome>(EXECUTION.EXPLAIN, (manager, owner, input) => protectedQuery(input, 'explain', () => manager.explain(owner, input)))
    handleExecution<QueryBatchResult>(EXECUTION.RUN_BATCH, (manager, owner, input) => protectedQuery(input, 'query', () => manager.runBatch(owner, input)))
    handleExecution<QueryCancellationResult>(EXECUTION.CANCEL, (manager, owner, input) => manager.cancel(owner, typeof input === 'string' ? input : ''))

    handle(PROTECTION.GET, id => getConnectionPolicy(validateConnectionId(id)))
    handle(PROTECTION.SET, (rawId, environment) => {
        const id = validateConnectionId(rawId)
        return changeConnection(id, async () => {
            if (connectionManager.getConnections().some(session => session.connectionId === id && session.status !== 'disconnected')) throw new Error('Disconnect before changing protection settings.')
            const profile = await connectionProfileService.get(id)
            if (!profile) throw new Error('Connection profile not found.')
            return setConnectionPolicy(id, environment)
        })
    })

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
        (id, input) => changeConnection(validateConnectionId(id), () => connectionProfileService.update(
            validateConnectionId(id),
            validateUpdateConnection(input)
        ))
    )

    handle(
        CHANNELS.PROFILES.DELETE,
        id => changeConnection(validateConnectionId(id), () => connectionProfileService.delete(
            validateConnectionId(id)
        ))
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
        (id, credentials) => changeConnection(validateConnectionId(id), () => connectionProfileService.connect(
            validateConnectionId(id),
            validateCredentials(credentials)
        ))
    )

    handle(
        CHANNELS.CONNECTION.DISCONNECT,
        id => changeConnection(validateConnectionId(id), () => connectionProfileService.disconnect(
            validateConnectionId(id)
        ))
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

    handle(CHANNELS.QUERY.CALL_PROCEDURE, (rawId, epoch, input, reviewed) => {
        const id = validateConnectionId(rawId)
        if (typeof epoch !== 'number' || !Number.isSafeInteger(epoch) || epoch <= 0 || reviewed !== true) throw new Error('Invalid or unreviewed call.')
        if (manualManager?.hasConnection(id) || activeProtectedOperations.has(id)) throw new Error('Finish active operations first.')
        return protectedOperation(id, 'query', true, () => callProcedure(() => connectionManager.resolveExecutionConfig(id, epoch), input as ProcedureCallRequest))
    })

    handle(CHANNELS.QUERY.DROP_PROCEDURE, (rawId, epoch, database, procedure, expected, confirmation, reviewed) => {
        const id = validateConnectionId(rawId)
        if (typeof epoch !== 'number' || !Number.isSafeInteger(epoch) || epoch <= 0) throw new Error('Invalid session.')
        if (reviewed !== true) throw new Error('Explicit procedure review is required.')
        if (manualManager?.hasConnection(id) || activeProtectedOperations.has(id)) throw new Error('Finish active operations first.')
        if ([database, procedure, expected, confirmation].some(v => typeof v !== 'string')) throw new Error('Invalid routine confirmation request.')
        return protectedOperation(id, 'query', true, () => dropProcedure(() => connectionManager.resolveExecutionConfig(id, epoch), database as string, procedure as string, expected as string, confirmation as string))
    })

    handle(CHANNELS.QUERY.ALTER_PROCEDURE_COMMENT, (rawId, epoch, database, procedure, expected, comment, reviewed) => {
        const id = validateConnectionId(rawId)
        if (typeof epoch !== 'number' || !Number.isSafeInteger(epoch) || epoch <= 0) throw new Error('Invalid session.')
        if (reviewed !== true) throw new Error('Explicit procedure review is required.')
        if (manualManager?.hasConnection(id) || activeProtectedOperations.has(id)) throw new Error('Finish active operations first.')
        if ([database, procedure, expected, comment].some(v => typeof v !== 'string')) throw new Error('Invalid routine comment request.')
        return protectedOperation(id, 'query', true, () => alterProcedureComment(() => connectionManager.resolveExecutionConfig(id, epoch), database as string, procedure as string, expected as string, comment as string))
    })

    handle(CHANNELS.QUERY.CREATE_PROCEDURE, (rawId, epoch, definition, reviewed) => {
        const id = validateConnectionId(rawId)
        if (typeof epoch !== 'number' || !Number.isSafeInteger(epoch) || epoch <= 0) throw new Error('Invalid session.')
        if (reviewed !== true) throw new Error('Explicit procedure review is required.')
        if (manualManager?.hasConnection(id) || activeProtectedOperations.has(id)) throw new Error('Finish active operations first.')
        if (!definition || typeof definition !== 'object') throw new Error('Invalid procedure definition.')
        return protectedOperation(id, 'query', true, () => createProcedure(() => connectionManager.resolveExecutionConfig(id, epoch), definition as ProcedureDefinition))
    })

    handle(CHANNELS.QUERY.CALL_FUNCTION, (rawId, epoch, database, name, expected, values, reviewed) => {
        const id = validateConnectionId(rawId)
        if (typeof epoch !== 'number' || !Number.isSafeInteger(epoch) || epoch <= 0) throw new Error('Invalid session.')
        if (reviewed !== true) throw new Error('Explicit review required.')
        if (manualManager?.hasConnection(id) || activeProtectedOperations.has(id)) throw new Error('Finish active operations first.')
        if (typeof database !== 'string' || typeof name !== 'string' || typeof expected !== 'string') throw new Error('Invalid routine request.')
        return protectedOperation(id, 'query', true, () => callFunction(() => connectionManager.resolveExecutionConfig(id, epoch), database, name, expected, values))
    })

    handle(CHANNELS.QUERY.DROP_FUNCTION, (rawId, epoch, database, name, expected, confirmation, reviewed) => {
        const id = validateConnectionId(rawId)
        if (typeof epoch !== 'number' || !Number.isSafeInteger(epoch) || epoch <= 0) throw new Error('Invalid session.')
        if (reviewed !== true) throw new Error('Explicit review required.')
        if (manualManager?.hasConnection(id) || activeProtectedOperations.has(id)) throw new Error('Finish active operations first.')
        if (typeof database !== 'string' || typeof name !== 'string' || typeof expected !== 'string') throw new Error('Invalid routine request.')
        if (typeof confirmation !== 'string') throw new Error('Invalid confirmation.')
        return protectedOperation(id, 'query', true, () => dropFunction(() => connectionManager.resolveExecutionConfig(id, epoch), database, name, expected, confirmation))
    })

    handle(CHANNELS.QUERY.DROP_TRIGGER, (rawId, epoch, database, name, expected, confirmation, reviewed) => {
        const id = validateConnectionId(rawId)
        if (typeof epoch !== 'number' || !Number.isSafeInteger(epoch) || epoch <= 0) throw new Error('Invalid session.')
        if (reviewed !== true) throw new Error('Explicit review required.')
        if (manualManager?.hasConnection(id) || activeProtectedOperations.has(id)) throw new Error('Finish active operations first.')
        if (typeof database !== 'string' || typeof name !== 'string' || typeof expected !== 'string') throw new Error('Invalid routine request.')
        if (typeof confirmation !== 'string') throw new Error('Invalid confirmation.')
        return protectedOperation(id, 'query', true, () => dropTrigger(() => connectionManager.resolveExecutionConfig(id, epoch), database, name, expected, confirmation))
    })

    handle(CHANNELS.QUERY.ALTER_FUNCTION_COMMENT, (rawId, epoch, database, functionName, expected, comment, reviewed) => {
        const id = validateConnectionId(rawId)
        if (typeof epoch !== 'number' || !Number.isSafeInteger(epoch) || epoch <= 0) throw new Error('Invalid session.')
        if (reviewed !== true) throw new Error('Explicit functionName review is required.')
        if (manualManager?.hasConnection(id) || activeProtectedOperations.has(id)) throw new Error('Finish active operations first.')
        if ([database, functionName, expected, comment].some(v => typeof v !== 'string')) throw new Error('Invalid routine comment request.')
        return protectedOperation(id, 'query', true, () => alterFunctionComment(() => connectionManager.resolveExecutionConfig(id, epoch), database as string, functionName as string, expected as string, comment as string))
    })

    handle(CHANNELS.QUERY.CREATE_FUNCTION, (rawId, epoch, definition, reviewed) => {
        const id = validateConnectionId(rawId)
        if (typeof epoch !== 'number' || !Number.isSafeInteger(epoch) || epoch <= 0) throw new Error('Invalid session.')
        if (reviewed !== true) throw new Error('Explicit functionName review is required.')
        if (manualManager?.hasConnection(id) || activeProtectedOperations.has(id)) throw new Error('Finish active operations first.')
        if (!definition || typeof definition !== 'object') throw new Error('Invalid functionName definition.')
        return protectedOperation(id, 'query', true, () => createFunction(() => connectionManager.resolveExecutionConfig(id, epoch), definition as FunctionDefinition))
    })

    handle(CHANNELS.QUERY.WRITE_EVENT, (rawId, epoch, request, reviewed) => {
        const id = validateConnectionId(rawId)
        if (typeof epoch !== 'number' || !Number.isSafeInteger(epoch) || epoch <= 0) throw new Error('Invalid session.')
        if (reviewed !== true) throw new Error('Explicit event review is required.')
        if (manualManager?.hasConnection(id) || activeProtectedOperations.has(id)) throw new Error('Finish active operations first.')
        if (!request || typeof request !== 'object') throw new Error('Invalid event request.')
        return protectedOperation(id, 'query', true, () => writeEvent(() => connectionManager.resolveExecutionConfig(id, epoch), request as EventWriteRequest))
    })

    handle(CHANNELS.QUERY.CREATE_TRIGGER, (rawId, epoch, definition, reviewed) => {
        const id = validateConnectionId(rawId)
        if (typeof epoch !== 'number' || !Number.isSafeInteger(epoch) || epoch <= 0) throw new Error('Invalid session.')
        if (reviewed !== true) throw new Error('Explicit trigger review is required.')
        if (manualManager?.hasConnection(id) || activeProtectedOperations.has(id)) throw new Error('Finish active operations first.')
        if (!definition || typeof definition !== 'object') throw new Error('Invalid trigger definition.')
        return protectedOperation(id, 'query', true, () => createTrigger(() => connectionManager.resolveExecutionConfig(id, epoch), definition as TriggerDefinition))
    })

    handle(CHANNELS.METADATA.PROCEDURE_REPLACEMENT_PREFLIGHT, (rawId, epoch, database, procedure, expected) => {
        const id = validateConnectionId(rawId)
        if (typeof epoch !== 'number' || !Number.isSafeInteger(epoch) || epoch <= 0) throw new Error('Invalid session.')
        if (typeof database !== 'string' || typeof procedure !== 'string' || typeof expected !== 'string') throw new Error('Invalid preflight request.')
        return inspectProcedureReplacement(() => connectionManager.resolveExecutionConfig(id, epoch), database, procedure, expected)
    })

    handle(CHANNELS.METADATA.PROCEDURE_METADATA, (rawId, epoch, database, procedure) => {
        const id = validateConnectionId(rawId)
        if (typeof epoch !== 'number' || !Number.isSafeInteger(epoch) || epoch <= 0) throw new Error('Invalid session.')
        if (typeof database !== 'string' || !database.length || database.length > 255 || database.includes('\0')) throw new Error('Invalid database name.')
        if (typeof procedure !== 'string' || !procedure.length || procedure.length > 255 || procedure.includes('\0')) throw new Error('Invalid procedure name.')
        return loadProcedureMetadata(() => connectionManager.resolveExecutionConfig(id, epoch), database, procedure)
    })

    handle(CHANNELS.METADATA.TRIGGER_METADATA, (rawId, epoch, database, triggerName) => {
        const id = validateConnectionId(rawId)
        if (typeof epoch !== 'number' || !Number.isSafeInteger(epoch) || epoch <= 0) throw new Error('Invalid session.')
        if (typeof database !== 'string' || !database.length || database.length > 255 || database.includes('\0')) throw new Error('Invalid database name.')
        if (typeof triggerName !== 'string' || !triggerName.length || triggerName.length > 255 || triggerName.includes('\0')) throw new Error('Invalid trigger name.')
        return loadTriggerMetadata(() => connectionManager.resolveExecutionConfig(id, epoch), database, triggerName)
    })

    handle(CHANNELS.METADATA.DDL_DEFINITION, (rawId, epoch, target) => {
        const id = validateConnectionId(rawId)
        if (typeof epoch !== 'number' || !Number.isSafeInteger(epoch) || epoch <= 0) throw new Error('Invalid session.')
        return loadDdlDefinition(() => connectionManager.resolveExecutionConfig(id, epoch), target)
    })

    handle(CHANNELS.METADATA.EVENT_METADATA, (rawId, epoch, database, eventName) => {
        const id = validateConnectionId(rawId)
        if (typeof epoch !== 'number' || !Number.isSafeInteger(epoch) || epoch <= 0) throw new Error('Invalid session.')
        if (typeof database !== 'string' || !database.length || database.length > 255 || database.includes('\0')) throw new Error('Invalid database name.')
        if (typeof eventName !== 'string' || !eventName.length || eventName.length > 255 || eventName.includes('\0')) throw new Error('Invalid event name.')
        return loadEventMetadata(() => connectionManager.resolveExecutionConfig(id, epoch), database, eventName)
    })

    handle(CHANNELS.METADATA.FUNCTION_METADATA, (rawId, epoch, database, functionName) => {
        const id = validateConnectionId(rawId)
        if (typeof epoch !== 'number' || !Number.isSafeInteger(epoch) || epoch <= 0) throw new Error('Invalid session.')
        if (typeof database !== 'string' || !database.length || database.length > 255 || database.includes('\0')) throw new Error('Invalid database name.')
        if (typeof functionName !== 'string' || !functionName.length || functionName.length > 255 || functionName.includes('\0')) throw new Error('Invalid function name.')
        return loadFunctionMetadata(() => connectionManager.resolveExecutionConfig(id, epoch), database, functionName)
    })

    handle(CHANNELS.METADATA.VIEW_METADATA, (rawId, epoch, database, view) => {
        const id = validateConnectionId(rawId)
        if (typeof epoch !== 'number' || !Number.isSafeInteger(epoch) || epoch <= 0) throw new Error('Invalid session.')
        if (typeof database !== 'string' || !database.length || database.length > 255 || database.includes('\0')) throw new Error('Invalid database name.')
        if (typeof view !== 'string' || !view.length || view.length > 255 || view.includes('\0')) throw new Error('Invalid view name.')
        return loadViewMetadata(() => connectionManager.resolveExecutionConfig(id, epoch), database, view)
    })

    handle(CHANNELS.METADATA.TABLE_PROPERTIES, (rawId, epoch, database, table) => {
        const id = validateConnectionId(rawId)
        if (typeof epoch !== 'number' || !Number.isSafeInteger(epoch) || epoch <= 0) throw new Error('Invalid session.')
        if (typeof database !== 'string' || !database.length || database.length > 255 || database.includes('\0')) throw new Error('Invalid database name.')
        if (typeof table !== 'string' || !table.length || table.length > 255 || table.includes('\0')) throw new Error('Invalid table name.')
        return loadTableProperties(() => connectionManager.resolveExecutionConfig(id, epoch), database, table)
    })

    handle(CHANNELS.METADATA.PROPERTIES, (rawId, epoch, name) => {
        const id = validateConnectionId(rawId)
        if (typeof epoch !== 'number' || !Number.isSafeInteger(epoch) || epoch <= 0) throw new Error('Invalid session.')
        if (typeof name !== 'string' || !name.length || name.length > 255 || name.includes('\0')) throw new Error('Invalid database name.')
        return loadDatabaseProperties(() => connectionManager.resolveExecutionConfig(id, epoch), name)
    })

    handle(CHANNELS.METADATA.CHARSETS, (rawId, epoch) => {
        const id = validateConnectionId(rawId)
        if (typeof epoch !== 'number' || !Number.isSafeInteger(epoch)) throw new Error('Invalid session.')
        return loadDatabaseCharsets(() => connectionManager.resolveExecutionConfig(id, epoch))
    })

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
        (id, sql, options) => protectedOperation(validateConnectionId(id), 'legacy', false, () => connectionManager.executeQuery(
            validateConnectionId(id),
            validateSQL(sql),
            validateQueryOptions(options)
        ))
    )

    // -------------------------------------
    // Transactions
    // -------------------------------------

    handle(
        CHANNELS.TRANSACTION.BEGIN,
        id => protectedOperation(validateConnectionId(id), 'manual', false, () => connectionManager.beginTransaction(validateConnectionId(id)))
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

    manualManager?.shutdown()
    manualManager = null
    for (const channel of Object.values(MANUAL)) ipcMain.removeHandler(channel)
    executionManager?.shutdown()
    executionManager = null
    for (const channel of Object.values(EXECUTION)) ipcMain.removeHandler(channel)
    for (const channel of Object.values(PROTECTION)) ipcMain.removeHandler(channel)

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