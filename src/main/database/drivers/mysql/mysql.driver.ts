import mysql from 'mysql2/promise'

import type {
    Connection
} from 'mysql2/promise'

import type {
    RowDataPacket,
    ResultSetHeader,
    FieldPacket
} from 'mysql2'

import type {
    ConnectionConfig,
    ConnectionTestResult,
    DriverCapabilities,
    DatabaseInfo,
    SchemaInfo,
    TableInfo,
    TableReference,
    TableStructure,
    ColumnInfo,
    IndexInfo,
    ForeignKeyInfo,
    QueryOptions,
    QueryResult,
    PaginationOptions,
    TableDataResult,
    QueryColumn
} from '../../../../shared/types/database.types'

import {
    MYSQL_SYSTEM_DATABASES,
    MAX_PAGE_SIZE,
    DEFAULT_QUERY_TIMEOUT
} from '../../../../shared/constants/database.constants'

import type {
    DatabaseDriver
} from '../database.driver'

import {
    DatabaseError,
    normalizeDatabaseError
} from '../../errors/database.error'

import {
    validateConnectionConfig
} from '../../utils/connection.validator'

import type {
    MySQLEngine,
    VersionRow,
    DatabaseRow,
    TableRow,
    ColumnRow,
    IndexRow,
    ForeignKeyRow
} from './mysql.types'

import {
    createConnectionOptions,
    quoteMySQLIdentifier,
    qualifyTable,
    normalizeDatabaseValue,
    optionalNumber,
    optionalString
} from './mysql.utils'

import {
    MYSQL_QUERIES
} from './mysql.queries'

export class MySQLDriver implements DatabaseDriver {

    readonly engine: MySQLEngine

    readonly capabilities: DriverCapabilities = {

        schemas: false,
        transactions: true,
        views: true,
        procedures: true,
        functions: true,
        triggers: true,
        events: true,
        ssl: true
    }

    private connection: Connection | null = null

    private queryTimeout = DEFAULT_QUERY_TIMEOUT

    private queue: Promise<void> = Promise.resolve()

    constructor(engine: MySQLEngine = 'mysql') {

        this.engine = engine
    }

    // -----------------------------------------
    // Session management
    // -----------------------------------------

    private enqueue<T>(
        operation: () => Promise<T>
    ): Promise<T> {

        const result = this.queue.then(operation)

        this.queue = result.then(
            () => undefined,
            () => undefined
        )

        return result
    }

    private requireConnection(): Connection {

        if (!this.connection) {

            throw new DatabaseError(
                'NOT_CONNECTED',
                'No active database connection.'
            )
        }

        return this.connection
    }

    private invalidateConnection(
        connection: Connection
    ): void {

        if (this.connection === connection) {

            this.connection = null
        }

        connection.destroy()
    }

    private handleError(
        error: unknown,
        connection: Connection
    ): never {

        const normalized =
            normalizeDatabaseError(error)

        const fatal = (
            typeof error === 'object' &&
            error !== null &&
            'fatal' in error &&
            error.fatal === true
        )

        if (
            fatal ||
            normalized.code === 'QUERY_TIMEOUT' ||
            normalized.code === 'CONNECTION_FAILED' ||
            normalized.code === 'CONNECTION_TIMEOUT'
        ) {

            this.invalidateConnection(connection)
        }

        throw normalized
    }

    private async closeConnection(): Promise<void> {

        const connection = this.connection

        this.connection = null

        if (!connection) {
            return
        }

        try {

            await connection.end()

        } catch {

            connection.destroy()
        }
    }

    // -----------------------------------------
    // Connection
    // -----------------------------------------

    async connect(
        config: ConnectionConfig
    ): Promise<void> {

        return this.enqueue(async () => {

            validateConnectionConfig(config)

            if (config.engine !== this.engine) {

                throw new DatabaseError(
                    'INVALID_CONFIGURATION',
                    'Connection engine does not match the driver.'
                )
            }

            await this.closeConnection()

            try {

                const connection =
                    await mysql.createConnection(
                        createConnectionOptions(config)
                    )

                this.connection = connection

                this.queryTimeout =
                    config.queryTimeout

                connection.on('error', () => {

                    this.invalidateConnection(connection)
                })

            } catch (error) {

                this.connection = null

                throw normalizeDatabaseError(error)
            }
        })
    }

    async disconnect(): Promise<void> {

        return this.enqueue(
            () => this.closeConnection()
        )
    }

    isConnected(): boolean {

        return this.connection !== null
    }

    async ping(): Promise<boolean> {

        return this.enqueue(async () => {

            const connection = this.connection

            if (!connection) {
                return false
            }

            try {

                await connection.query({
                    sql: 'SELECT 1',
                    timeout: this.queryTimeout * 1000
                })

                return true

            } catch {

                this.invalidateConnection(connection)

                return false
            }
        })
    }

    // -----------------------------------------
    // Test connection
    // -----------------------------------------

    async testConnection(
        config: ConnectionConfig
    ): Promise<ConnectionTestResult> {

        const startedAt = performance.now()

        let connection: Connection | null = null

        try {

            validateConnectionConfig(config)

            if (config.engine !== this.engine) {

                throw new DatabaseError(
                    'INVALID_CONFIGURATION',
                    'Connection engine does not match the driver.'
                )
            }

            connection = await mysql.createConnection(
                createConnectionOptions(config)
            )

            const [rows] =
                await connection.query<VersionRow[]>({

                    sql: MYSQL_QUERIES.SERVER_VERSION,

                    timeout: config.queryTimeout * 1000
                })

            return {

                success: true,

                message: 'Connection successful.',

                duration: Math.round(
                    performance.now() - startedAt
                ),

                serverVersion: rows[0]?.version
            }

        } catch (error) {

            const normalized =
                normalizeDatabaseError(error)

            return {

                success: false,

                message: normalized.message,

                errorCode: normalized.code,

                duration: Math.round(
                    performance.now() - startedAt
                )
            }

        } finally {

            // Test sessions are never reused.
            connection?.destroy()
        }
    }

    // -----------------------------------------
    // Internal metadata queries
    // -----------------------------------------

    private async metadataQuery<T extends RowDataPacket>(
        sql: string,
        parameters: unknown[] = []
    ): Promise<T[]> {

        const connection = this.requireConnection()

        const bindings = parameters.map(value => {

            if (
                value === null ||
                typeof value === 'string' ||
                typeof value === 'boolean' ||
                (
                    typeof value === 'number' &&
                    Number.isFinite(value)
                )
            ) {
                return value
            }

            throw new DatabaseError(
                'INVALID_CONFIGURATION',
                'Invalid SQL parameter.'
            )
        })

        const [rows] = await connection.execute<T[]>(
            {
                sql,
                timeout: this.queryTimeout * 1000
            },
            bindings
        )

        return rows
    }

    // -----------------------------------------
    // Server metadata
    // -----------------------------------------

    async getServerVersion(): Promise<string> {

        return this.enqueue(async () => {

            const rows =
                await this.metadataQuery<VersionRow>(
                    MYSQL_QUERIES.SERVER_VERSION
                )

            return rows[0]?.version ?? 'Unknown'
        })
    }

    async getDatabases(): Promise<DatabaseInfo[]> {

        return this.enqueue(async () => {

            const rows =
                await this.metadataQuery<DatabaseRow>(
                    MYSQL_QUERIES.DATABASES
                )

            const systemDatabases =
                new Set<string>(
                    MYSQL_SYSTEM_DATABASES
                )

            return rows.map(row => ({

                name: row.SCHEMA_NAME,

                charset:
                    row.DEFAULT_CHARACTER_SET_NAME,

                collation:
                    row.DEFAULT_COLLATION_NAME,

                isSystem:
                    systemDatabases.has(
                        row.SCHEMA_NAME
                    )
            }))
        })
    }

    async getSchemas(
        databaseName: string
    ): Promise<SchemaInfo[]> {

        this.requireConnection()

        // MySQL treats schemas and databases
        // as equivalent namespaces.

        void databaseName

        return []
    }

    // -----------------------------------------
    // Tables and views
    // -----------------------------------------

    async getTables(
        databaseName: string,
        schemaName?: string
    ): Promise<TableInfo[]> {

        return this.enqueue(async () => {

            void schemaName

            const rows =
                await this.metadataQuery<TableRow>(

                    MYSQL_QUERIES.TABLES,

                    [databaseName]
                )

            return rows.map(row => ({

                name: row.TABLE_NAME,

                databaseName,

                type: row.TABLE_TYPE === 'VIEW'
                    ? 'view'
                    : 'table',

                engine: optionalString(row.ENGINE),

                rowCount: optionalNumber(
                    row.TABLE_ROWS
                ),

                dataSize: optionalNumber(
                    row.DATA_LENGTH
                ),

                indexSize: optionalNumber(
                    row.INDEX_LENGTH
                ),

                comment: optionalString(
                    row.TABLE_COMMENT
                ),

                createdAt: optionalString(
                    row.CREATE_TIME
                ),

                updatedAt: optionalString(
                    row.UPDATE_TIME
                )
            }))
        })
    }

    // -----------------------------------------
    // Column metadata
    // -----------------------------------------

    private async getColumns(
        table: TableReference
    ): Promise<ColumnInfo[]> {

        const rows =
            await this.metadataQuery<ColumnRow>(

                MYSQL_QUERIES.COLUMNS,

                [
                    table.databaseName,
                    table.tableName
                ]
            )

        return rows.map(row => ({

            name: row.COLUMN_NAME,

            dataType: row.DATA_TYPE,

            columnType: row.COLUMN_TYPE,

            nullable: row.IS_NULLABLE === 'YES',

            primaryKey: row.COLUMN_KEY === 'PRI',

            autoIncrement:
                row.EXTRA.includes('auto_increment'),

            defaultValue: row.COLUMN_DEFAULT,

            ordinalPosition: Number(
                row.ORDINAL_POSITION
            ),

            comment: row.COLUMN_COMMENT
        }))
    }

    // -----------------------------------------
    // Index metadata
    // -----------------------------------------

    private async getIndexes(
        table: TableReference
    ): Promise<IndexInfo[]> {

        const rows =
            await this.metadataQuery<IndexRow>(

                MYSQL_QUERIES.INDEXES,

                [
                    table.databaseName,
                    table.tableName
                ]
            )

        const indexes =
            new Map<string, IndexInfo>()

        for (const row of rows) {

            let index = indexes.get(
                row.INDEX_NAME
            )

            if (!index) {

                index = {

                    name: row.INDEX_NAME,

                    columns: [],

                    unique:
                        Number(row.NON_UNIQUE) === 0,

                    primary:
                        row.INDEX_NAME === 'PRIMARY',

                    type: row.INDEX_TYPE
                }

                indexes.set(
                    row.INDEX_NAME,
                    index
                )
            }

            if (row.COLUMN_NAME !== null) {

                index.columns.push(
                    row.COLUMN_NAME
                )
            }
        }

        return Array.from(indexes.values())
    }

    // -----------------------------------------
    // Foreign key metadata
    // -----------------------------------------

    private async getForeignKeys(
        table: TableReference
    ): Promise<ForeignKeyInfo[]> {

        const rows =
            await this.metadataQuery<ForeignKeyRow>(

                MYSQL_QUERIES.FOREIGN_KEYS,

                [
                    table.databaseName,
                    table.tableName
                ]
            )

        const foreignKeys =
            new Map<string, ForeignKeyInfo>()

        for (const row of rows) {

            let foreignKey = foreignKeys.get(
                row.CONSTRAINT_NAME
            )

            if (!foreignKey) {

                foreignKey = {

                    name: row.CONSTRAINT_NAME,

                    columns: [],

                    referencedDatabase:
                        row.REFERENCED_TABLE_SCHEMA,

                    referencedTable:
                        row.REFERENCED_TABLE_NAME,

                    referencedColumns: [],

                    onUpdate: row.UPDATE_RULE,

                    onDelete: row.DELETE_RULE
                }

                foreignKeys.set(
                    row.CONSTRAINT_NAME,
                    foreignKey
                )
            }

            foreignKey.columns.push(
                row.COLUMN_NAME
            )

            foreignKey.referencedColumns.push(
                row.REFERENCED_COLUMN_NAME
            )
        }

        return Array.from(
            foreignKeys.values()
        )
    }

    // -----------------------------------------
    // Complete table structure
    // -----------------------------------------

    async getTableStructure(
        table: TableReference
    ): Promise<TableStructure> {

        return this.enqueue(async () => {

            const columns =
                await this.getColumns(table)

            if (columns.length === 0) {

                throw new DatabaseError(
                    'TABLE_NOT_FOUND',
                    'Table not found or metadata is inaccessible.'
                )
            }

            const indexes =
                await this.getIndexes(table)

            const foreignKeys =
                await this.getForeignKeys(table)

            return {

                table,

                columns,

                indexes,

                foreignKeys
            }
        })
    }

    // -----------------------------------------
    // Query result conversion
    // -----------------------------------------

    private mapFields(
        fields: FieldPacket[]
    ): QueryColumn[] {

        return fields.map(field => ({

            name: field.name,

            dataType: String(
                field.columnType ?? 'unknown'
            ),

            tableName:
                field.table || undefined,

            databaseName:
                field.db || undefined
        }))
    }

    private isResultHeader(
        value: unknown
    ): value is ResultSetHeader {

        return (

            typeof value === 'object' &&

            value !== null &&

            !Array.isArray(value) &&

            'affectedRows' in value &&

            'insertId' in value
        )
    }

    // -----------------------------------------
    // Internal SQL execution
    // -----------------------------------------

    private async runQuery(
        sql: string,
        options: QueryOptions = {}
    ): Promise<QueryResult> {

        if (
            typeof sql !== 'string' ||
            sql.trim().length === 0
        ) {

            throw new DatabaseError(
                'QUERY_FAILED',
                'SQL statement cannot be empty.'
            )
        }

        const connection =
            this.requireConnection()

        const timeout =
            options.timeout ?? this.queryTimeout

        if (
            !Number.isInteger(timeout) ||
            timeout < 1 ||
            timeout > 3600
        ) {

            throw new DatabaseError(
                'INVALID_CONFIGURATION',
                'Invalid query timeout.'
            )
        }

        const startedAt = performance.now()

        try {

            if (options.databaseName) {

                await connection.query({

                    sql: `USE ${
                        this.quoteIdentifier(
                            options.databaseName
                        )
                    }`,

                    timeout: timeout * 1000
                })
            }

            const [result, fields] =
                await connection.query(

                    {
                        sql,

                        timeout: timeout * 1000,

                        rowsAsArray: true
                    },

                    options.parameters ?? []
                )

            const duration = Math.round(
                performance.now() - startedAt
            )

            if (this.isResultHeader(result)) {

                return {

                    columns: [],

                    rows: [],

                    rowCount: 0,

                    affectedRows:
                        result.affectedRows,

                    insertId:
                        result.insertId
                            ? String(result.insertId)
                            : undefined,

                    duration,

                    warnings:
                        result.warningStatus > 0
                            ? [
                                `${result.warningStatus} server warning(s)`
                            ]
                            : []
                }
            }

            if (
                !Array.isArray(result) ||
                !result.every(
                    row => Array.isArray(row)
                ) ||
                !Array.isArray(fields) ||
                fields.some(
                    field => Array.isArray(field)
                )
            ) {

                throw new DatabaseError(
                    'UNSUPPORTED_OPERATION',
                    'Multiple result sets are not supported yet.'
                )
            }

            const rows = result.map(row =>

                (row as unknown[]).map(
                    normalizeDatabaseValue
                )
            )

            return {

                columns: this.mapFields(fields),

                rows,

                rowCount: rows.length,

                affectedRows: 0,

                duration,

                warnings: []
            }

        } catch (error) {

            return this.handleError(
                error,
                connection
            )
        }
    }

    // -----------------------------------------
    // Public SQL execution
    // -----------------------------------------

    async executeQuery(
        sql: string,
        options: QueryOptions = {}
    ): Promise<QueryResult> {

        return this.enqueue(

            () => this.runQuery(
                sql,
                options
            )
        )
    }

    // -----------------------------------------
    // Paginated table data
    // -----------------------------------------

    async getTableData(
        table: TableReference,
        pagination: PaginationOptions
    ): Promise<TableDataResult> {

        return this.enqueue(async () => {

            const { page, pageSize } = pagination

            if (
                !Number.isSafeInteger(page) ||
                page < 1
            ) {

                throw new DatabaseError(
                    'INVALID_CONFIGURATION',
                    'Page must be a positive integer.'
                )
            }

            if (
                !Number.isSafeInteger(pageSize) ||
                pageSize < 1 ||
                pageSize > MAX_PAGE_SIZE
            ) {

                throw new DatabaseError(
                    'INVALID_CONFIGURATION',
                    'Invalid page size.'
                )
            }

            const offset =
                (page - 1) * pageSize

            if (!Number.isSafeInteger(offset)) {

                throw new DatabaseError(
                    'INVALID_CONFIGURATION',
                    'Pagination offset is too large.'
                )
            }

            const qualifiedTable =
                qualifyTable(table)

            const indexes =
                await this.getIndexes(table)

            const primaryKey =
                indexes.find(index => index.primary)

            const orderBy =
                primaryKey?.columns.length

                    ? `ORDER BY ${
                        primaryKey.columns
                            .map(column =>
                                this.quoteIdentifier(column)
                            )
                            .join(', ')
                    }`

                    : ''

            const result = await this.runQuery(

                `
                    SELECT *
                    FROM ${qualifiedTable}
                    ${orderBy}
                    LIMIT ?
                    OFFSET ?
                `,

                {

                    parameters: [
                        pageSize + 1,
                        offset
                    ]
                }
            )

            const hasNextPage =
                result.rows.length > pageSize

            const rows =
                result.rows.slice(0, pageSize)

            return {

                ...result,

                rows,

                rowCount: rows.length,

                page,

                pageSize,

                hasNextPage
            }
        })
    }

    // -----------------------------------------
    // Transactions
    // -----------------------------------------

    async beginTransaction(): Promise<void> {

        await this.executeQuery(
            'START TRANSACTION'
        )
    }

    async commit(): Promise<void> {

        await this.executeQuery(
            'COMMIT'
        )
    }

    async rollback(): Promise<void> {

        await this.executeQuery(
            'ROLLBACK'
        )
    }

    // -----------------------------------------
    // SQL identifiers
    // -----------------------------------------

    quoteIdentifier(
        identifier: string
    ): string {

        return quoteMySQLIdentifier(
            identifier
        )
    }
}