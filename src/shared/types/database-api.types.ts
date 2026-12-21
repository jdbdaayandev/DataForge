import type {
    ConnectionInfo,
    ConnectionProfile,
    ConnectionTestResult,
    DatabaseInfo,
    SchemaInfo,
    TableInfo,
    TableReference,
    TableStructure,
    TableDataResult,
    PaginationOptions,
    QueryOptions,
    QueryResult,
    DatabaseErrorInfo
} from './database.types'

import type {
    CreateConnectionInput,
    UpdateConnectionInput,
    ConnectionCredentials,
    CredentialStorageStatus
} from './connection-profile.types'

import type {
    MutationAPI
} from './mutation-api.types'

// =========================================
// IPC RESPONSE
// =========================================

export type IPCResult<T> =
    | {
        success: true
        data: T
    }
    | {
        success: false
        error: DatabaseErrorInfo
    }

// =========================================
// DATABASE SESSION
// =========================================

export interface DatabaseSessionInfo
    extends ConnectionInfo {

    name: string

    lastActivityAt?: number

    lastHealthCheckAt?: number

    lastError?: DatabaseErrorInfo
}

// =========================================
// DATABASE API
// =========================================

export interface DatabaseAPI {

    // -----------------------------------------
    // Connection profiles
    // -----------------------------------------

    profiles: {

        list(): Promise<
            IPCResult<ConnectionProfile[]>
        >

        get(
            connectionId: string
        ): Promise<
            IPCResult<ConnectionProfile>
        >

        create(
            input: CreateConnectionInput
        ): Promise<
            IPCResult<ConnectionProfile>
        >

        update(
            connectionId: string,
            input: UpdateConnectionInput
        ): Promise<
            IPCResult<ConnectionProfile>
        >

        delete(
            connectionId: string
        ): Promise<
            IPCResult<boolean>
        >
    }

    // -----------------------------------------
    // Credential storage
    // -----------------------------------------

    credentials: {

        status(): Promise<
            IPCResult<CredentialStorageStatus>
        >
    }

    // -----------------------------------------
    // Connection sessions
    // -----------------------------------------

    connection: {

        test(
            connectionId: string,
            credentials?: ConnectionCredentials
        ): Promise<
            IPCResult<ConnectionTestResult>
        >

        testUnsaved(
            input: CreateConnectionInput
        ): Promise<
            IPCResult<ConnectionTestResult>
        >

        connect(
            connectionId: string,
            credentials?: ConnectionCredentials
        ): Promise<
            IPCResult<DatabaseSessionInfo>
        >

        disconnect(
            connectionId: string
        ): Promise<
            IPCResult<void>
        >

        list(): Promise<
            IPCResult<DatabaseSessionInfo[]>
        >

        ping(
            connectionId: string
        ): Promise<
            IPCResult<boolean>
        >

        onStatusChanged(
            callback: (
                session: DatabaseSessionInfo
            ) => void
        ): () => void
    }

    // -----------------------------------------
    // Database metadata
    // -----------------------------------------

    metadata: {

        version(
            connectionId: string
        ): Promise<
            IPCResult<string>
        >

        databases(
            connectionId: string
        ): Promise<
            IPCResult<DatabaseInfo[]>
        >

        schemas(
            connectionId: string,
            databaseName: string
        ): Promise<
            IPCResult<SchemaInfo[]>
        >

        tables(
            connectionId: string,
            databaseName: string,
            schemaName?: string
        ): Promise<
            IPCResult<TableInfo[]>
        >

        structure(
            connectionId: string,
            table: TableReference
        ): Promise<
            IPCResult<TableStructure>
        >
    }

    // -----------------------------------------
    // Table data and mutations
    // -----------------------------------------

    data: {

        table(
            connectionId: string,
            table: TableReference,
            pagination: PaginationOptions
        ): Promise<
            IPCResult<TableDataResult>
        >

    } & MutationAPI

    // -----------------------------------------
    // SQL execution
    // -----------------------------------------

    query: {

        execute(
            connectionId: string,
            sql: string,
            options?: QueryOptions
        ): Promise<
            IPCResult<QueryResult>
        >
    }

    // -----------------------------------------
    // Manual transactions
    // -----------------------------------------

    transaction: {

        begin(
            connectionId: string
        ): Promise<
            IPCResult<void>
        >

        commit(
            connectionId: string
        ): Promise<
            IPCResult<void>
        >

        rollback(
            connectionId: string
        ): Promise<
            IPCResult<void>
        >
    }
}