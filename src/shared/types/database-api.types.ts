import type { ConnectionEnvironment, ConnectionProtectionPolicy } from './connection-protection.types'
import type { ManualTransactionContext, ManualTransactionInfo, ManualTransactionFinish } from './manual-transaction.types'
import type { QueryBatchResult } from './query-batch.types'
import type { ConnectionInfo, ConnectionProfile, ConnectionTestResult, DatabaseInfo, SchemaInfo, TableInfo, TableReference, TableStructure, TableDataResult, PaginationOptions, QueryOptions, QueryResult, DatabaseErrorInfo } from './database.types'
import type { CreateConnectionInput, UpdateConnectionInput, ConnectionCredentials, CredentialStorageStatus } from './connection-profile.types'
import type { MutationAPI } from './mutation-api.types'
import type { QueryExecutionRequest, QueryExecutionOutcome, QueryCancellationResult } from './query-execution.types'

export type IPCResult<T> = { success: true; data: T } | { success: false; error: DatabaseErrorInfo }

export interface DatabaseSessionInfo extends ConnectionInfo {
    name: string
    lastActivityAt?: number
    lastHealthCheckAt?: number
    lastError?: DatabaseErrorInfo
}

export interface DatabaseAPI {
    protection: {
        get(id: string): Promise<IPCResult<ConnectionProtectionPolicy>>
        set(id: string, environment: ConnectionEnvironment): Promise<IPCResult<ConnectionProtectionPolicy>>
    }
    profiles: {
        list(): Promise<IPCResult<ConnectionProfile[]>>
        get(connectionId: string): Promise<IPCResult<ConnectionProfile>>
        create(input: CreateConnectionInput): Promise<IPCResult<ConnectionProfile>>
        update(connectionId: string, input: UpdateConnectionInput): Promise<IPCResult<ConnectionProfile>>
        delete(connectionId: string): Promise<IPCResult<boolean>>
    }
    credentials: { status(): Promise<IPCResult<CredentialStorageStatus>> }
    connection: {
        test(connectionId: string, credentials?: ConnectionCredentials): Promise<IPCResult<ConnectionTestResult>>
        testUnsaved(input: CreateConnectionInput): Promise<IPCResult<ConnectionTestResult>>
        connect(connectionId: string, credentials?: ConnectionCredentials): Promise<IPCResult<DatabaseSessionInfo>>
        disconnect(connectionId: string): Promise<IPCResult<void>>
        list(): Promise<IPCResult<DatabaseSessionInfo[]>>
        ping(connectionId: string): Promise<IPCResult<boolean>>
        onStatusChanged(callback: (session: DatabaseSessionInfo) => void): () => void
    }
    metadata: {
        ddlDefinition(connectionId: string, expectedConnectedAt: number, target: import('./ddl-viewer.types').DdlTarget): Promise<IPCResult<import('./ddl-viewer.types').DdlDefinition>>
        viewMetadata(connectionId: string, expectedConnectedAt: number, databaseName: string, viewName: string): Promise<IPCResult<import('./view-metadata.types').ViewMetadata>>
        procedureReplacementPreflight(connectionId: string, epoch: number, database: string, procedure: string, expected: string): Promise<IPCResult<import('./procedure-replacement-preflight.types').ProcedureReplacementPreflight>>
        procedureMetadata(connectionId: string, expectedConnectedAt: number, databaseName: string, procedureName: string): Promise<IPCResult<import('./procedure-metadata.types').ProcedureMetadata>>
        functionMetadata(connectionId: string, expectedConnectedAt: number, databaseName: string, functionName: string): Promise<IPCResult<import('./function-metadata.types').FunctionMetadata>>
        triggerMetadata(connectionId: string, expectedConnectedAt: number, databaseName: string, triggerName: string): Promise<IPCResult<import('./trigger-metadata.types').TriggerMetadata>>
        eventMetadata(connectionId: string, expectedConnectedAt: number, databaseName: string, eventName: string): Promise<IPCResult<import('./event-metadata.types').EventMetadata>>
        tableProperties(connectionId: string, expectedConnectedAt: number, databaseName: string, tableName: string): Promise<IPCResult<import('./table-properties.types').TableProperties>>
        properties(connectionId: string, expectedConnectedAt: number, databaseName: string): Promise<IPCResult<import('./database-properties.types').DatabaseProperties>>
        charsets(connectionId: string, expectedConnectedAt: number): Promise<IPCResult<import('./database-charset.types').DatabaseCharsetInfo[]>>
        version(connectionId: string): Promise<IPCResult<string>>
        databases(connectionId: string): Promise<IPCResult<DatabaseInfo[]>>
        schemas(connectionId: string, databaseName: string): Promise<IPCResult<SchemaInfo[]>>
        tables(connectionId: string, databaseName: string, schemaName?: string): Promise<IPCResult<TableInfo[]>>
        structure(connectionId: string, table: TableReference): Promise<IPCResult<TableStructure>>
    }
    data: {
        table(connectionId: string, table: TableReference, pagination: PaginationOptions): Promise<IPCResult<TableDataResult>>
    } & MutationAPI
    query: {
        dropProcedure(connectionId: string, epoch: number, database: string, procedure: string, expected: string, confirmation: string, reviewed: boolean): Promise<IPCResult<{ status: 'dropped' | 'outcome-unknown'; message: string }>>
        callProcedure(connectionId: string, epoch: number, input: import('./procedure-call.types').ProcedureCallRequest, reviewed: boolean): Promise<IPCResult<import('./procedure-call.types').ProcedureCallResult>>
        callFunction(connectionId: string, epoch: number, database: string, name: string, expected: string, values: (string | null)[], reviewed: boolean): Promise<IPCResult<{status: 'completed' | 'outcome-unknown'; message: string; results: string}>>
        dropFunction(connectionId: string, epoch: number, database: string, name: string, expected: string, confirmation: string, reviewed: boolean): Promise<IPCResult<{status: 'dropped' | 'outcome-unknown'; message: string}>>
        dropTrigger(connectionId: string, epoch: number, database: string, name: string, expected: string, confirmation: string, reviewed: boolean): Promise<IPCResult<{status: 'dropped' | 'outcome-unknown'; message: string}>>
        alterFunctionComment(connectionId: string, epoch: number, database: string, functionName: string, expected: string, comment: string, reviewed: boolean): Promise<IPCResult<{ status: 'altered' | 'outcome-unknown'; message: string }>>
        alterProcedureComment(connectionId: string, epoch: number, database: string, procedure: string, expected: string, comment: string, reviewed: boolean): Promise<IPCResult<{ status: 'altered' | 'outcome-unknown'; message: string }>>
        createFunction(connectionId: string, epoch: number, definition: import('./function-designer.types').FunctionDefinition, reviewed: boolean): Promise<IPCResult<{ status: 'created' | 'outcome-unknown'; message: string }>>
        writeEvent(connectionId: string, epoch: number, request: import('./event-write.types').EventWriteRequest, reviewed: boolean): Promise<IPCResult<import('./event-write.types').EventWriteOutcome>>
        createTrigger(connectionId: string, epoch: number, definition: import('./trigger-designer.types').TriggerDefinition, reviewed: boolean): Promise<IPCResult<{ status: 'created' | 'outcome-unknown'; message: string }>>
        createProcedure(connectionId: string, epoch: number, definition: import('./procedure-designer.types').ProcedureDefinition, reviewed: boolean): Promise<IPCResult<{ status: 'created' | 'outcome-unknown'; message: string }>>
        execute(connectionId: string, sql: string, options?: QueryOptions): Promise<IPCResult<QueryResult>>
        run(request: QueryExecutionRequest): Promise<IPCResult<QueryExecutionOutcome>>
        preview(request: QueryExecutionRequest): Promise<IPCResult<QueryExecutionOutcome>>
        explain(request: QueryExecutionRequest): Promise<IPCResult<QueryExecutionOutcome>>
        runBatch(request: QueryExecutionRequest): Promise<IPCResult<QueryBatchResult>>
        cancel(requestId: string): Promise<IPCResult<QueryCancellationResult>>
    }
    manualTransaction: {
        begin(context: ManualTransactionContext): Promise<IPCResult<ManualTransactionInfo>>
        list(): Promise<IPCResult<ManualTransactionInfo[]>>
        finish(tabId: string, transactionId: string, action: 'commit' | 'rollback'): Promise<IPCResult<ManualTransactionFinish>>
    }
    transaction: {
        begin(connectionId: string): Promise<IPCResult<void>>
        commit(connectionId: string): Promise<IPCResult<void>>
        rollback(connectionId: string): Promise<IPCResult<void>>
    }
}
