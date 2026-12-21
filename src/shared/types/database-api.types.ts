import type {
    ConnectionProfile,
    ConnectionInfo,
    ConnectionTestResult,
    DatabaseErrorInfo,
    DatabaseInfo,
    SchemaInfo,
    TableInfo,
    TableReference,
    TableStructure,
    PaginationOptions,
    TableDataResult,
    QueryOptions,
    QueryResult
} from './database.types'

import type {
    CreateConnectionInput,
    UpdateConnectionInput,
    ConnectionCredentials,
    CredentialStorageStatus
} from './connection-profile.types'

export type IPCResult<T> =
    | {
        success: true
        data: T
    }
    | {
        success: false
        error: DatabaseErrorInfo
    }

export interface DatabaseSessionInfo extends ConnectionInfo {

    name: string

    lastActivityAt?: number

    lastHealthCheckAt?: number

    lastError?: DatabaseErrorInfo
}

export interface DatabaseAPI {

    profiles: {

        list(): Promise<IPCResult<ConnectionProfile[]>>

        get(
            id: string
        ): Promise<IPCResult<ConnectionProfile>>

        create(
            input: CreateConnectionInput
        ): Promise<IPCResult<ConnectionProfile>>

        update(
            id: string,
            input: UpdateConnectionInput
        ): Promise<IPCResult<ConnectionProfile>>

        delete(
            id: string
        ): Promise<IPCResult<boolean>>
    }

    credentials: {

        status(): Promise<
            IPCResult<CredentialStorageStatus>
        >
    }

    connection: {

        test(
            id: string,
            credentials?: ConnectionCredentials
        ): Promise<IPCResult<ConnectionTestResult>>

        testUnsaved(
            input: CreateConnectionInput
        ): Promise<IPCResult<ConnectionTestResult>>

        connect(
            id: string,
            credentials?: ConnectionCredentials
        ): Promise<IPCResult<DatabaseSessionInfo>>

        disconnect(
            id: string
        ): Promise<IPCResult<void>>

        list(): Promise<
            IPCResult<DatabaseSessionInfo[]>
        >

        ping(
            id: string
        ): Promise<IPCResult<boolean>>

        onStatusChanged(
            callback: (
                connection: DatabaseSessionInfo
            ) => void
        ): () => void
    }

    metadata: {

        version(
            connectionId: string
        ): Promise<IPCResult<string>>

        databases(
            connectionId: string
        ): Promise<IPCResult<DatabaseInfo[]>>

        schemas(
            connectionId: string,
            databaseName: string
        ): Promise<IPCResult<SchemaInfo[]>>

        tables(
            connectionId: string,
            databaseName: string,
            schemaName?: string
        ): Promise<IPCResult<TableInfo[]>>

        structure(
            connectionId: string,
            table: TableReference
        ): Promise<IPCResult<TableStructure>>
    }

    data: {

        table(
            connectionId: string,
            table: TableReference,
            pagination: PaginationOptions
        ): Promise<IPCResult<TableDataResult>>
    }

    query: {

        execute(
            connectionId: string,
            sql: string,
            options?: QueryOptions
        ): Promise<IPCResult<QueryResult>>
    }

    transaction: {

        begin(
            connectionId: string
        ): Promise<IPCResult<void>>

        commit(
            connectionId: string
        ): Promise<IPCResult<void>>

        rollback(
            connectionId: string
        ): Promise<IPCResult<void>>
    }
}