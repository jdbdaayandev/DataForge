import type {
    ConnectionConfig,
    ConnectionTestResult,
    DatabaseEngine,
    DatabaseInfo,
    SchemaInfo,
    TableInfo,
    TableReference,
    TableStructure,
    TableDataResult,
    PaginationOptions,
    QueryOptions,
    QueryResult,
    DriverCapabilities
} from '../../../shared/types/database.types'

import type {
    MutationRequest,
    MutationResult
} from '../../../shared/types/mutation.types'

export interface DatabaseDriver {
    readonly engine: DatabaseEngine

    readonly capabilities: DriverCapabilities

    connect(
        config: ConnectionConfig
    ): Promise<void>

    disconnect(): Promise<void>

    isConnected(): boolean

    ping(): Promise<boolean>

    testConnection(
        config: ConnectionConfig
    ): Promise<ConnectionTestResult>

    getServerVersion(): Promise<string>

    getDatabases(): Promise<DatabaseInfo[]>

    getSchemas(
        databaseName: string
    ): Promise<SchemaInfo[]>

    getTables(
        databaseName: string,
        schemaName?: string
    ): Promise<TableInfo[]>

    getTableStructure(
        table: TableReference
    ): Promise<TableStructure>

    getTableData(
        table: TableReference,
        pagination: PaginationOptions
    ): Promise<TableDataResult>

    executeQuery(
        sql: string,
        options?: QueryOptions
    ): Promise<QueryResult>

    saveMutations(
        request: MutationRequest
    ): Promise<MutationResult>

    beginTransaction(): Promise<void>

    commit(): Promise<void>

    rollback(): Promise<void>

    quoteIdentifier(
        identifier: string
    ): string
}