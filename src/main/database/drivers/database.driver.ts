import type {
    DatabaseEngine,
    ConnectionConfig,
    ConnectionTestResult,
    DriverCapabilities,
    DatabaseInfo,
    SchemaInfo,
    TableInfo,
    TableReference,
    TableStructure,
    QueryOptions,
    QueryResult,
    PaginationOptions,
    TableDataResult
} from '../../../shared/types/database.types'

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

    beginTransaction(): Promise<void>

    commit(): Promise<void>

    rollback(): Promise<void>

    quoteIdentifier(
        identifier: string
    ): string
}