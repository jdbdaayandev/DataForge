import mysql from 'mysql2/promise'

import { buildTableFilter } from '../../utils/table-filter.builder'
import { validateTableFilter } from '../../utils/table-filter.validator'

import { validateTableSort } from '../../utils/table-sort.validator'

import type {
    Connection,
    RowDataPacket,
    ResultSetHeader,
    FieldPacket
} from 'mysql2/promise'

import type {
    ConnectionConfig,
    ConnectionTestResult,
    DatabaseInfo,
    SchemaInfo,
    TableInfo,
    ColumnInfo,
    IndexInfo,
    ForeignKeyInfo,
    TableReference,
    TableStructure,
    TableDataResult,
    PaginationOptions,
    QueryOptions,
    QueryResult,
    QueryColumn,
    DriverCapabilities
} from '@shared/types/database.types'

import {
    MYSQL_SYSTEM_DATABASES,
    MAX_PAGE_SIZE,
    DEFAULT_QUERY_TIMEOUT
} from '@shared/constants/database.constants'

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

import {
    validateSQLParameters
} from '../../utils/sql-parameter.validator'

import {
    validateSQL,
    validateQueryTimeout
} from '../../utils/sql-query.validator'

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
    MYSQL_QUERIES
} from './mysql.queries'

import {
    createConnectionOptions,
    quoteMySQLIdentifier,
    qualifyTable,
    normalizeDatabaseValue,
    optionalNumber,
    optionalString
} from './mysql.utils'

import type {
    MutationRequest,
    MutationResult
} from '@shared/types/mutation.types'

import {
    executeDedicatedMutation
} from '../../mutations/mutation.connection'

import {
    MutationError
} from '../../mutations/mutation.error'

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

    private activeConfig: ConnectionConfig | null = null

    // Main process only. Never expose this through IPC.
    getExecutionConfig(): ConnectionConfig {
        if (!this.activeConfig || !this.isConnected()) {
            throw new DatabaseError('NOT_CONNECTED', 'The database session is not active.')
        }
        return { ...this.activeConfig, ssl: { ...this.activeConfig.ssl } }
    }


    private queryTimeout = DEFAULT_QUERY_TIMEOUT

    private queue: Promise<void> = Promise.resolve()

    constructor(engine: MySQLEngine = 'mysql') {

        this.engine = engine
    }

    // =========================================
    // QUEUE MANAGEMENT
    // =========================================

    private enqueue<T>(
        operation: () => Promise<T>
    ): Promise<T> {

        const task = this.queue.then(
            operation,
            operation
        )

        this.queue = task.then(
            () => undefined,
            () => undefined
        )

        return task
    }

    // =========================================
    // CONNECTION HELPERS
    // =========================================

    private requireConnection(): Connection {

        if (!this.connection) {

            throw new DatabaseError(
                'NOT_CONNECTED',
                'Database connection is not active.'
            )
        }

        return this.connection
    }

    private invalidateConnection(): void {

        const connection = this.connection

        this.connection = null
        this.activeConfig = null

        if (connection) {

            try {

                connection.destroy()

            } catch {

                // Connection is already unavailable.
            }
        }
    }

    private handleError(
        error: unknown
    ): DatabaseError {

        const normalized =
            normalizeDatabaseError(error)

        const fatal =
            typeof error === 'object' &&
            error !== null &&
            'fatal' in error &&
            error.fatal === true

        if (
            fatal ||
            normalized.code === 'CONNECTION_FAILED' ||
            normalized.code === 'CONNECTION_TIMEOUT' ||
            normalized.code === 'QUERY_TIMEOUT' ||
            normalized.code === 'NOT_CONNECTED'
        ) {

            this.invalidateConnection()
        }

        return normalized
    }

    private async closeConnection(): Promise<void> {

        const connection = this.connection

        this.connection = null
        this.activeConfig = null

        if (!connection) return

        try {

            await connection.end()

        } catch {

            connection.destroy()
        }
    }

    // =========================================
    // CONNECT
    // =========================================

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

                this.activeConfig = {
                    ...config,
                    ssl: { ...config.ssl }
                }

                this.queryTimeout =
                    config.queryTimeout

                connection.on('error', error => {

                    if (this.connection !== connection) {

                        return
                    }

                    this.handleError(error)
                })

            } catch (error) {

                throw this.handleError(error)
            }
        })
    }

    // =========================================
    // DISCONNECT
    // =========================================

    async disconnect(): Promise<void> {

        return this.enqueue(async () => {

            await this.closeConnection()
        })
    }

    // =========================================
    // CONNECTION STATUS
    // =========================================

    isConnected(): boolean {

        return this.connection !== null
    }

    // =========================================
    // PING
    // =========================================

    async ping(): Promise<boolean> {

        return this.enqueue(async () => {

            if (!this.connection) {

                return false
            }

            try {

                await this.connection.query({

                    sql: 'SELECT 1',

                    timeout:
                        this.queryTimeout * 1000
                })

                return true

            } catch (error) {

                this.handleError(error)

                this.invalidateConnection()

                return false
            }
        })
    }

    // =========================================
    // TEST CONNECTION
    // =========================================

    async testConnection(
        config: ConnectionConfig
    ): Promise<ConnectionTestResult> {

        const startedAt = Date.now()

        let connection: Connection | null = null

        try {

            validateConnectionConfig(config)

            if (config.engine !== this.engine) {

                throw new DatabaseError(
                    'INVALID_CONFIGURATION',
                    'Connection engine does not match the driver.'
                )
            }

            connection =
                await mysql.createConnection(
                    createConnectionOptions(config)
                )

            const [rows] =
                await connection.query<VersionRow[]>({

                    sql: MYSQL_QUERIES.SERVER_VERSION,

                    timeout:
                        config.queryTimeout * 1000
                })

            return {

                success: true,

                message:
                    'Database connection established successfully.',

                duration:
                    Date.now() - startedAt,

                serverVersion:
                    rows[0]?.version
            }

        } catch (error) {

            const normalized =
                normalizeDatabaseError(error)

            return {

                success: false,

                message: normalized.message,

                errorCode: normalized.code,

                duration:
                    Date.now() - startedAt
            }

        } finally {

            if (connection) {

                connection.destroy()
            }
        }
    }

    // =========================================
    // IDENTIFIER QUOTING
    // =========================================

    quoteIdentifier(
        identifier: string
    ): string {

        return quoteMySQLIdentifier(identifier)
    }

    // =========================================
    // SECURE METADATA QUERY
    // =========================================

    private async metadataQuery<
        T extends RowDataPacket
    >(
        sql: string,
        parameters: unknown[] = []
    ): Promise<T[]> {

        validateSQL(sql)

        const bindings =
            validateSQLParameters(parameters)

        const connection =
            this.requireConnection()

        try {

            const [rows] =
                await connection.execute<T[]>(

                    {
                        sql,

                        timeout:
                            this.queryTimeout * 1000
                    },

                    bindings
                )

            return rows

        } catch (error) {

            const rawCode = typeof error === 'object' && error !== null && 'code' in error
                ? String(error.code) : 'UNKNOWN_ERROR'
            const code = /^[A-Z0-9_]{1,80}$/.test(rawCode) ? rawCode : 'UNKNOWN_ERROR'
            // Older servers may not expose GENERATION_EXPRESSION.
            // Retry only the column query, and only for an unknown field.
            if (sql === MYSQL_QUERIES.COLUMNS && code === 'ER_BAD_FIELD_ERROR') {
                return this.metadataQuery<T>(MYSQL_QUERIES.COLUMNS_LEGACY, parameters)
            }
            const operation = Object.entries(MYSQL_QUERIES).find(([, query]) => query === sql)?.[0] ?? 'METADATA'
            console.warn('[DataForge] Metadata query failed:', operation, code)
            const normalized = this.handleError(error)
            throw new DatabaseError(normalized.code, `${normalized.message} [${operation}: ${code}]`, normalized.retryable)
        }
    }

    // =========================================
    // SERVER VERSION
    // =========================================

    async getServerVersion(): Promise<string> {

        return this.enqueue(async () => {

            const rows =
                await this.metadataQuery<VersionRow>(
                    MYSQL_QUERIES.SERVER_VERSION
                )

            return rows[0]?.version ?? 'Unknown'
        })
    }

    // =========================================
    // DATABASES
    // =========================================

    async getDatabases(): Promise<DatabaseInfo[]> {

        return this.enqueue(async () => {

            const rows =
                await this.metadataQuery<DatabaseRow>(
                    MYSQL_QUERIES.DATABASES
                )

            return rows.map(row => ({

                name: row.SCHEMA_NAME,

                charset:
                    row.DEFAULT_CHARACTER_SET_NAME,

                collation:
                    row.DEFAULT_COLLATION_NAME,

                isSystem:
                    MYSQL_SYSTEM_DATABASES.some(
                        name => name === row.SCHEMA_NAME
                    )
            }))
        })
    }

    // =========================================
    // SCHEMAS
    // =========================================

    async getSchemas(
        _databaseName: string
    ): Promise<SchemaInfo[]> {

        return this.enqueue(async () => {

            this.requireConnection()

            // MySQL databases serve as schemas.
            // Separate schema nodes are not required.

            return []
        })
    }

    // =========================================
    // TABLE MAPPING
    // =========================================

    private mapTable(
        row: TableRow,
        databaseName: string
    ): TableInfo {

        return {

            name: row.TABLE_NAME,

            databaseName,

            type:
                row.TABLE_TYPE === 'VIEW'
                    ? 'view'
                    : 'table',

            engine:
                optionalString(row.ENGINE),

            rowCount:
                optionalNumber(row.TABLE_ROWS),

            dataSize:
                optionalNumber(row.DATA_LENGTH),

            indexSize:
                optionalNumber(row.INDEX_LENGTH),

            comment:
                optionalString(row.TABLE_COMMENT),

            createdAt:
                optionalString(row.CREATE_TIME),

            updatedAt:
                optionalString(row.UPDATE_TIME)
        }
    }

    // =========================================
    // TABLES AND VIEWS
    // =========================================

    async getTables(
        databaseName: string,
        _schemaName?: string
    ): Promise<TableInfo[]> {

        return this.enqueue(async () => {

            const rows =
                await this.metadataQuery<TableRow>(

                    MYSQL_QUERIES.TABLES,

                    [databaseName]
                )

            return rows.map(row =>
                this.mapTable(
                    row,
                    databaseName
                )
            )
        })
    }

    // =========================================
    // TABLE INFORMATION
    // =========================================

    private async getTableInfo(
        table: TableReference
    ): Promise<TableInfo> {

        const rows =
            await this.metadataQuery<TableRow>(

                MYSQL_QUERIES.TABLES,

                [table.databaseName]
            )

        const row = rows.find(
            item =>
                item.TABLE_NAME === table.tableName
        )

        if (!row) {

            throw new DatabaseError(
                'TABLE_NOT_FOUND',
                'The requested table was not found.'
            )
        }

        return this.mapTable(
            row,
            table.databaseName
        )
    }

    // =========================================
    // TABLE COLUMNS
    // =========================================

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

        // Keep structure browsing independent of optional privilege inspection.
        const privileges = new Map<string, string>()
        try {
            const connection = this.requireConnection()
            const [fields] = await connection.query<RowDataPacket[]>({
                sql: `SHOW FULL COLUMNS FROM ${qualifyTable(table)}`,
                timeout: this.queryTimeout * 1000
            })
            for (const field of fields) {
                if (typeof field.Field === 'string' && typeof field.Privileges === 'string') {
                    privileges.set(field.Field, field.Privileges)
                }
            }
        } catch (error) {
            // Fail closed for editing, but retain readable table metadata.
            const code = typeof error === 'object' && error !== null && 'code' in error
                ? String(error.code) : 'UNKNOWN_ERROR'
            console.warn('[DataForge] Column privilege inspection failed:', code)
        }

        return rows.map(row => ({

            name: row.COLUMN_NAME,

            dataType: row.DATA_TYPE,

            columnType: row.COLUMN_TYPE,

            nullable:
                row.IS_NULLABLE === 'YES',

            primaryKey:
                row.COLUMN_KEY === 'PRI',

            autoIncrement:
                row.EXTRA
                    .toLowerCase()
                    .includes('auto_increment'),

            defaultValue:
                row.COLUMN_DEFAULT == null
                    ? null
                    : String(row.COLUMN_DEFAULT),

            ordinalPosition:
                Number(row.ORDINAL_POSITION),

            mysqlAttributes: {
                extra: row.EXTRA,
                characterSet: row.CHARACTER_SET_NAME,
                collation: row.COLLATION_NAME,
                generationExpression: row.GENERATION_EXPRESSION,
                privileges: privileges.get(row.COLUMN_NAME)
            },

            comment:
                optionalString(row.COLUMN_COMMENT)
        }))
    }

    // =========================================
    // TABLE INDEXES
    // =========================================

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

        const sortedRows = [...rows].sort(
            (a, b) =>
                Number(a.SEQ_IN_INDEX) -
                Number(b.SEQ_IN_INDEX)
        )

        for (const row of sortedRows) {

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

                    type:
                        optionalString(row.INDEX_TYPE)
                }

                indexes.set(
                    row.INDEX_NAME,
                    index
                )
            }

            if (row.COLUMN_NAME != null) {

                index.columns.push(
                    row.COLUMN_NAME
                )
            }
        }

        return Array.from(indexes.values())
    }

    // =========================================
    // FOREIGN KEYS
    // =========================================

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

        const sortedRows = [...rows].sort(
            (a, b) =>
                Number(a.ORDINAL_POSITION) -
                Number(b.ORDINAL_POSITION)
        )

        for (const row of sortedRows) {

            let foreignKey =
                foreignKeys.get(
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

                    onUpdate:
                        optionalString(row.UPDATE_RULE),

                    onDelete:
                        optionalString(row.DELETE_RULE)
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

    // =========================================
    // TABLE STRUCTURE
    // =========================================

    async getTableStructure(
    table: TableReference
): Promise<TableStructure> {

    return this.enqueue(async () => {

        await this.getTableInfo(table)

        const columns =
            await this.getColumns(table)

        const indexes =
            await this.getIndexes(table)

        const foreignKeys =
            await this.getForeignKeys(table)

        return {

            table: {
                databaseName: table.databaseName,
                schemaName: table.schemaName,
                tableName: table.tableName
            },

            columns,

            indexes,

            foreignKeys
        }
    })
}

    // =========================================
    // QUERY FIELD MAPPING
    // =========================================

    private mapFields(
        fields: FieldPacket[]
    ): QueryColumn[] {

        return fields.map(field => ({

            name: field.name,

            dataType:
                String(
                    field.columnType ?? 'unknown'
                ),

            tableName:
                field.table || undefined,

            databaseName:
                field.db || undefined
        }))
    }

    // =========================================
    // SECURE QUERY EXECUTION
    // =========================================

    private async runQuery(
        sql: string,
        options: QueryOptions = {}
    ): Promise<QueryResult> {

        validateSQL(sql)

        const timeout =
            options.timeout ?? this.queryTimeout

        validateQueryTimeout(timeout)

        const parameters =
            validateSQLParameters(
                options.parameters ?? []
            )

        const connection =
            this.requireConnection()

        const startedAt = Date.now()

        try {

            // Set the requested database context.

            if (options.databaseName) {

                const database =
                    this.quoteIdentifier(
                        options.databaseName
                    )

                await connection.query({

                    sql: `USE ${database}`,

                    timeout: timeout * 1000
                })
            }

            const queryOptions = {

                sql,

                timeout: timeout * 1000,

                rowsAsArray: true as const
            }

            // Parameterized statements use server-side
            // prepared statements.
            //
            // Raw SQL remains supported for database
            // administration commands.

            const [result, fields] =
                parameters.length > 0

                    ? await connection.execute(
                        queryOptions,
                        parameters
                    )

                    : await connection.query(
                        queryOptions
                    )

            const duration =
                Date.now() - startedAt

            // INSERT, UPDATE, DELETE and DDL results.

            if (!Array.isArray(result)) {

                const header =
                    result as ResultSetHeader

                return {

                    columns: [],

                    rows: [],

                    rowCount: 0,

                    affectedRows:
                        header.affectedRows ?? 0,

                    insertId:
                        header.insertId
                            ? String(header.insertId)
                            : undefined,

                    duration,

                    warnings: []
                }
            }

            // Reject unsupported multiple result sets.

            if (
                !fields ||
                fields.some(field =>
                    Array.isArray(field)
                ) ||
                result.some(row =>
                    !Array.isArray(row)
                )
            ) {

                throw new DatabaseError(
                    'UNSUPPORTED_OPERATION',
                    'Multiple result sets are not supported.'
                )
            }

            const columns =
                this.mapFields(fields)

            const rows = (
                result as unknown as unknown[][]
            ).map(row =>

                row.map(value =>
                    normalizeDatabaseValue(value)
                )
            )

            return {

                columns,

                rows,

                rowCount: rows.length,

                affectedRows: 0,

                duration,

                warnings: []
            }

        } catch (error) {

            throw this.handleError(error)
        }
    }

    // =========================================
    // EXECUTE QUERY
    // =========================================

    async executeQuery(
        sql: string,
        options: QueryOptions = {}
    ): Promise<QueryResult> {

        return this.enqueue(async () => {

            return this.runQuery(
                sql,
                options
            )
        })
    }

    // =========================================
    // TABLE DATA WITH PAGINATION
    // =========================================

    async getTableData(
        table: TableReference,
        pagination: PaginationOptions
    ): Promise<TableDataResult> {

        return this.enqueue(async () => {

            const {
                page,
                pageSize
            } = pagination

            if (
                !Number.isInteger(page) ||
                page < 1
            ) {

                throw new DatabaseError(
                    'INVALID_CONFIGURATION',
                    'Page must be a positive integer.'
                )
            }

            if (
                !Number.isInteger(pageSize) ||
                pageSize < 1 ||
                pageSize > MAX_PAGE_SIZE
            ) {

                throw new DatabaseError(
                    'INVALID_CONFIGURATION',
                    `Page size must be between 1 and ${MAX_PAGE_SIZE}.`
                )
            }

            const offset =
                (page - 1) * pageSize

            if (!Number.isSafeInteger(offset)) {

                throw new DatabaseError(
                    'INVALID_CONFIGURATION',
                    'Pagination offset exceeds the supported range.'
                )
            }

            const tableName =
                qualifyTable(table)

            // Determine primary key columns for
            // consistent pagination where possible.

            const indexes =
                await this.getIndexes(table)

            const primaryIndex =
                indexes.find(index =>
                    index.primary
                )

            const primaryColumns =
                primaryIndex?.columns ?? []

            const sorting = validateTableSort(pagination.sort)
            const filter = validateTableFilter(pagination.filter)
            const columns = sorting.length || filter.conditions.length ? await this.getColumns(table) : []
            const available = new Set(columns.map(column => column.name))
            const where = buildTableFilter(filter, available, name => this.quoteIdentifier(name))
            const ordered = new Set<string>()
            const clauses: string[] = []

            for (const item of sorting) {
                if (!available.has(item.columnName)) {
                    throw new DatabaseError(
                        'INVALID_CONFIGURATION',
                        'Unknown sorting column.'
                    )
                }
                ordered.add(item.columnName)
                clauses.push(`${this.quoteIdentifier(item.columnName)} ${item.direction === 'desc' ? 'DESC' : 'ASC'}`)
            }

            for (const column of primaryColumns) {
                if (!ordered.has(column)) {
                    clauses.push(`${this.quoteIdentifier(column)} ASC`)
                }
            }

            const orderBy = clauses.length ? ` ORDER BY ${clauses.join(', ')}` : ''

            // Retrieve one additional record to
            // determine whether another page exists.

            const sql =
                `SELECT * FROM ${tableName}` +
                where.sql +
                orderBy +
                ' LIMIT ? OFFSET ?'

            const result =
                await this.runQuery(sql, {

                    parameters: [
                        ...where.parameters,
                        pageSize + 1,
                        offset
                    ]
                })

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

    // =========================================
    // RECORD MUTATIONS
    // =========================================

    async saveMutations(
        request: MutationRequest
    ): Promise<MutationResult> {
        return this.enqueue(async () => {
            const connection = this.requireConnection()

            // DO 0 returns an OK packet with the server's session status.
            // Run inside the driver queue to prevent intervening SQL.
            let status: number

            try {
                const [result] = await connection.query<ResultSetHeader>({
                    sql: 'DO 0',
                    timeout: this.queryTimeout * 1000
                })

                status = result.serverStatus
            } catch (error) {
                this.handleError(error)
                throw new MutationError(
                    'TRANSACTION_FAILED',
                    'The primary session transaction state could not be verified.'
                )
            }

            const SERVER_STATUS_IN_TRANS = 0x0001
            const SERVER_STATUS_AUTOCOMMIT = 0x0002
            const SERVER_STATUS_IN_TRANS_READONLY = 0x2000

            if (!Number.isInteger(status) || status < 0 || status > 0xffff) {
                throw new MutationError(
                    'TRANSACTION_FAILED',
                    'The primary session returned an unknown transaction state.'
                )
            }

            if (
                (status & SERVER_STATUS_IN_TRANS) !== 0 ||
                (status & SERVER_STATUS_IN_TRANS_READONLY) !== 0 ||
                (status & SERVER_STATUS_AUTOCOMMIT) === 0
            ) {
                throw new MutationError(
                    'TRANSACTION_FAILED',
                    'Finish the manual transaction and enable autocommit before saving grid changes.'
                )
            }

            const config = this.activeConfig

            if (!config) {
                throw new MutationError(
                    'TRANSACTION_FAILED',
                    'The authenticated connection configuration is unavailable. Reconnect before saving.'
                )
            }

            // Do not route mutation errors through handleError():
            // the dedicated connection is independent of this.connection.
            return executeDedicatedMutation(config, request)
        })
    }

    // =========================================
    // TRANSACTIONS
    // =========================================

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
}