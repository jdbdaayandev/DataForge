import type {
    TableSortColumn
} from './table-sort.types'

import type {
    TableFilter
} from './table-filter.types'

export type DatabaseEngine =
    | 'mysql'
    | 'mariadb'
    | 'postgresql'
    | 'sqlite'
    | 'sqlserver'
    | 'oracle'

export type ConnectionStatus =
    | 'connected'
    | 'disconnected'
    | 'connecting'
    | 'error'

export type DatabaseObjectType =
    | 'table'
    | 'view'
    | 'function'
    | 'procedure'
    | 'trigger'
    | 'event'
    | 'index'
    | 'column'

export interface SSLConfig {
    enabled: boolean
    rejectUnauthorized: boolean
    ca?: string
    cert?: string
    key?: string
}

export interface ConnectionConfig {
    id: string
    name: string
    engine: DatabaseEngine

    host: string
    port: number

    username: string
    password: string

    database?: string
    filePath?: string

    connectionTimeout: number
    queryTimeout: number

    ssl: SSLConfig
}

export type ConnectionProfile = Omit<
    ConnectionConfig,
    'password' | 'ssl'
> & {
    ssl: Omit<SSLConfig, 'key'>
    hasSavedPassword: boolean
    createdAt: number
    updatedAt: number
}

export interface ConnectionTestResult {
    success: boolean
    message: string
    duration: number
    serverVersion?: string
    errorCode?: string
}

export interface ConnectionInfo {
    connectionId: string
    engine: DatabaseEngine
    status: ConnectionStatus
    serverVersion?: string
    connectedAt?: number
}

export interface DatabaseInfo {
    name: string
    charset?: string
    collation?: string
    isSystem?: boolean
}

export interface SchemaInfo {
    name: string
    databaseName: string
}

export interface TableInfo {
    name: string
    databaseName: string
    schemaName?: string

    type: 'table' | 'view'

    engine?: string
    rowCount?: number
    dataSize?: number
    indexSize?: number

    comment?: string
    createdAt?: string
    updatedAt?: string
}

export interface ColumnInfo {
    name: string
    dataType: string
    columnType: string

    nullable: boolean
    primaryKey: boolean
    autoIncrement: boolean

    defaultValue: string | null
    ordinalPosition: number
    mysqlAttributes?: {
        extra: string
        characterSet: string | null
        collation: string | null
        generationExpression: string | null
        privileges?: string
    }

    comment?: string
}

export interface IndexInfo {
    name: string
    columns: string[]
    unique: boolean
    primary: boolean
    type?: string
}

export interface ForeignKeyInfo {
    name: string

    columns: string[]

    referencedDatabase?: string
    referencedSchema?: string
    referencedTable: string
    referencedColumns: string[]

    onUpdate?: string
    onDelete?: string
}

export interface TableReference {
    databaseName: string
    schemaName?: string
    tableName: string
}

export interface TableStructure {
    table: TableReference
    columns: ColumnInfo[]
    indexes: IndexInfo[]
    foreignKeys: ForeignKeyInfo[]
}

export type DatabaseValue =
    | string
    | number
    | boolean
    | null
    | DatabaseValue[]
    | { [key: string]: DatabaseValue }

export interface QueryColumn {
    name: string
    dataType: string
    tableName?: string
    databaseName?: string
}

export interface QueryOptions {
    databaseName?: string
    schemaName?: string
    timeout?: number
    parameters?: DatabaseValue[]
}

export interface QueryResult {
    columns: QueryColumn[]

    rows: DatabaseValue[][]

    rowCount: number
    affectedRows: number

    insertId?: string

    duration: number

    warnings: string[]
}

export interface PaginationOptions {
    page: number
    pageSize: number
    sort?: TableSortColumn[]
    filter?: TableFilter
}

export interface TableDataResult extends QueryResult {
    page: number
    pageSize: number
    totalRows?: number
    hasNextPage: boolean
}

export interface DriverCapabilities {
    schemas: boolean
    transactions: boolean
    views: boolean
    procedures: boolean
    functions: boolean
    triggers: boolean
    events: boolean
    ssl: boolean
}

export interface DatabaseErrorInfo {
    code: string
    message: string
    retryable: boolean
}

export type DatabaseResponse<T> =
    | {
        success: true
        data: T
    }
    | {
        success: false
        error: DatabaseErrorInfo
    }