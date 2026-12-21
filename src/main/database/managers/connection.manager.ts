import type {
    ConnectionConfig,
    ConnectionTestResult,
    DatabaseInfo,
    SchemaInfo,
    TableInfo,
    TableReference,
    TableStructure,
    PaginationOptions,
    TableDataResult,
    QueryOptions,
    QueryResult
} from '../../../shared/types/database.types'

import type {
    MutationRequest,
    MutationResult
} from '../../../shared/types/mutation.types'

import { MutationError } from '../mutations/mutation.error'

import type {
    DatabaseDriver
} from '../drivers/database.driver'

import {
    driverRegistry
} from '../registry/driver.registry'

import {
    DatabaseError,
    normalizeDatabaseError
} from '../errors/database.error'

import {
    validateConnectionConfig
} from '../utils/connection.validator'

import type {
    ManagedConnection,
    ManagedConnectionInfo,
    ConnectionManagerOptions,
    ConnectionManagerStats,
    ConnectionStatusListener
} from './connection.manager.types'

const DEFAULT_OPTIONS: ConnectionManagerOptions = {

    healthCheckInterval: 30000,

    maxConnections: 20
}

export class ConnectionManager {

    private readonly connections = new Map<
        string,
        ManagedConnection
    >()

    private readonly listeners = new Set<
        ConnectionStatusListener
    >()

    private readonly queues = new Map<
        string,
        Promise<void>
    >()

    private readonly options: ConnectionManagerOptions

    private healthTimer: ReturnType<
        typeof setInterval
    > | null = null

    private checkingHealth = false

    private shuttingDown = false

    private lastConnectedAt = 0

    constructor(
        options: Partial<ConnectionManagerOptions> = {}
    ) {

        this.options = {
            ...DEFAULT_OPTIONS,
            ...options
        }
    }

    // -----------------------------------------
    // Operation queue
    // -----------------------------------------

    private enqueue<T>(
        connectionId: string,
        operation: () => Promise<T>
    ): Promise<T> {

        const previous =
            this.queues.get(connectionId) ??
            Promise.resolve()

        const result = previous.then(operation)

        const pending = result.then(
            () => undefined,
            () => undefined
        )

        this.queues.set(
            connectionId,
            pending
        )

        void pending.then(() => {

            if (
                this.queues.get(connectionId) ===
                pending
            ) {

                this.queues.delete(connectionId)
            }
        })

        return result
    }

    private ensureAvailable(): void {

        if (this.shuttingDown) {

            throw new DatabaseError(
                'UNSUPPORTED_OPERATION',
                'The connection manager is shutting down.'
            )
        }
    }

    // -----------------------------------------
    // Connection information
    // -----------------------------------------

    private toConnectionInfo(
        connection: ManagedConnection
    ): ManagedConnectionInfo {

        return {

            connectionId: connection.id,

            name: connection.name,

            engine: connection.engine,

            status: connection.status,

            serverVersion:
                connection.serverVersion,

            connectedAt:
                connection.connectedAt,

            lastActivityAt:
                connection.lastActivityAt,

            lastHealthCheckAt:
                connection.lastHealthCheckAt,

            lastError:
                connection.lastError
                    ? { ...connection.lastError }
                    : undefined
        }
    }

    private requireConnection(
        connectionId: string
    ): ManagedConnection {

        const connection =
            this.connections.get(connectionId)

        if (!connection) {

            throw new DatabaseError(
                'CONNECTION_NOT_FOUND',
                'The requested connection was not found.'
            )
        }

        return connection
    }

    // Main-process-only resolver for dedicated SQL execution.
    resolveExecutionConfig(connectionId: string, expectedConnectedAt: number): ConnectionConfig {
        this.ensureAvailable()
        const connection = this.requireConnection(connectionId)
        if (!Number.isSafeInteger(expectedConnectedAt) || expectedConnectedAt <= 0 || connection.connectedAt !== expectedConnectedAt) {
            throw new DatabaseError('NOT_CONNECTED', 'The database session has changed.')
        }
        const driver = this.requireDriver(connection)
        if ((connection.engine !== 'mysql' && connection.engine !== 'mariadb') || !('getExecutionConfig' in driver) || typeof driver.getExecutionConfig !== 'function') {
            throw new DatabaseError('UNSUPPORTED_OPERATION', 'Dedicated execution is not supported by this driver.')
        }
        return (driver as DatabaseDriver & { getExecutionConfig(): ConnectionConfig }).getExecutionConfig()
    }

    private requireDriver(
        connection: ManagedConnection
    ): DatabaseDriver {

        if (
            connection.status !== 'connected' ||
            !connection.driver
        ) {

            throw new DatabaseError(
                'NOT_CONNECTED',
                'The database connection is not active.'
            )
        }

        if (!connection.driver.isConnected()) {

            const error = new DatabaseError(
                'NOT_CONNECTED',
                'The database session is no longer available.'
            )

            connection.status = 'error'

            connection.lastError = error.toJSON()

            this.emitStatus(connection)

            throw error
        }

        return connection.driver
    }

    // -----------------------------------------
    // Status events
    // -----------------------------------------

    private emitStatus(
        connection: ManagedConnection
    ): void {

        for (const listener of this.listeners) {

            try {

                listener(
                    this.toConnectionInfo(connection)
                )

            } catch {

                console.error(
                    'Connection status listener failed.'
                )
            }
        }
    }

    subscribe(
        listener: ConnectionStatusListener
    ): () => void {

        this.listeners.add(listener)

        return () => {

            this.listeners.delete(listener)
        }
    }

    // -----------------------------------------
    // Test connection
    // -----------------------------------------

    async testConnection(
        config: ConnectionConfig
    ): Promise<ConnectionTestResult> {

        const startedAt = performance.now()

        try {

            this.ensureAvailable()

            validateConnectionConfig(config)

            const driver =
                driverRegistry.create(config.engine)

            return await driver.testConnection(
                config
            )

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
        }
    }

    // -----------------------------------------
    // Connect
    // -----------------------------------------

    async connect(
        config: ConnectionConfig
    ): Promise<ManagedConnectionInfo> {

        this.ensureAvailable()

        validateConnectionConfig(config)

        return this.enqueue(config.id, async () => {

            this.ensureAvailable()

            const existing =
                this.connections.get(config.id)

            if (
                existing?.status === 'connected' &&
                existing.driver?.isConnected()
            ) {

                return this.toConnectionInfo(
                    existing
                )
            }

            const activeCount =
                this.getStats().connected +
                this.getStats().connecting

            if (
                activeCount >=
                this.options.maxConnections
            ) {

                throw new DatabaseError(
                    'CONNECTION_FAILED',
                    'Maximum active connections reached.'
                )
            }

            const driver =
                driverRegistry.create(config.engine)

            const connection: ManagedConnection = {

                id: config.id,

                name: config.name,

                engine: config.engine,

                status: 'connecting',

                driver
            }

            this.connections.set(
                config.id,
                connection
            )

            this.emitStatus(connection)

            try {

                if (existing?.driver) {

                    await existing.driver.disconnect()
                }

                await driver.connect(config)

                const serverVersion =
                    await driver.getServerVersion()

                const now = Date.now()

                connection.status = 'connected'

                connection.serverVersion =
                    serverVersion

                this.lastConnectedAt = Math.max(
                    now,
                    this.lastConnectedAt + 1
                )

                connection.connectedAt = this.lastConnectedAt

                connection.lastActivityAt = now

                connection.lastHealthCheckAt = now

                connection.lastError = undefined

                this.emitStatus(connection)

                return this.toConnectionInfo(
                    connection
                )

            } catch (error) {

                const normalized =
                    normalizeDatabaseError(error)

                try {

                    await driver.disconnect()

                } catch {

                    // Preserve the original error.
                }

                connection.driver = null

                connection.status = 'error'

                connection.lastError =
                    normalized.toJSON()

                this.emitStatus(connection)

                throw normalized
            }
        })
    }

    // -----------------------------------------
    // Disconnect
    // -----------------------------------------

    async disconnect(
        connectionId: string
    ): Promise<void> {

        return this.enqueue(
            connectionId,
            async () => {

                const connection =
                    this.connections.get(
                        connectionId
                    )

                if (!connection) {
                    return
                }

                try {

                    await connection.driver?.disconnect()

                } catch (error) {

                    const normalized =
                        normalizeDatabaseError(error)

                    connection.status = 'error'

                    connection.lastError =
                        normalized.toJSON()

                    this.emitStatus(connection)

                    throw normalized
                }

                connection.driver = null

                connection.status = 'disconnected'

                connection.connectedAt = undefined

                connection.lastHealthCheckAt =
                    undefined

                connection.lastError = undefined

                this.emitStatus(connection)
            }
        )
    }

    // -----------------------------------------
    // Remove connection session
    // -----------------------------------------

    async removeConnection(
        connectionId: string
    ): Promise<void> {

        this.ensureAvailable()

        return this.enqueue(
            connectionId,
            async () => {

                const connection =
                    this.connections.get(
                        connectionId
                    )

                if (!connection) {
                    return
                }

                await connection.driver?.disconnect()

                connection.driver = null

                connection.status = 'disconnected'

                connection.connectedAt = undefined

                this.emitStatus(connection)

                this.connections.delete(
                    connectionId
                )
            }
        )
    }

    // -----------------------------------------
    // Connection queries
    // -----------------------------------------

    hasConnection(
        connectionId: string
    ): boolean {

        return this.connections.has(
            connectionId
        )
    }

    isConnected(
        connectionId: string
    ): boolean {

        const connection =
            this.connections.get(connectionId)

        return (

            connection?.status === 'connected' &&

            connection.driver?.isConnected() === true
        )
    }

    getConnection(
        connectionId: string
    ): ManagedConnectionInfo | undefined {

        const connection =
            this.connections.get(connectionId)

        return connection

            ? this.toConnectionInfo(connection)

            : undefined
    }

    getConnections(): ManagedConnectionInfo[] {

        return Array.from(
            this.connections.values()
        ).map(connection =>

            this.toConnectionInfo(connection)
        )
    }

    getStats(): ConnectionManagerStats {

        const connections =
            this.getConnections()

        return {

            total: connections.length,

            connected: connections.filter(
                item => item.status === 'connected'
            ).length,

            disconnected: connections.filter(
                item => item.status === 'disconnected'
            ).length,

            connecting: connections.filter(
                item => item.status === 'connecting'
            ).length,

            errors: connections.filter(
                item => item.status === 'error'
            ).length
        }
    }

    // -----------------------------------------
    // Centralized database operations
    // -----------------------------------------

    private async withDriver<T>(
        connectionId: string,
        operation: (
            driver: DatabaseDriver
        ) => Promise<T>
    ): Promise<T> {

        this.ensureAvailable()

        return this.enqueue(
            connectionId,
            async () => {

                this.ensureAvailable()

                const connection =
                    this.requireConnection(
                        connectionId
                    )

                const driver =
                    this.requireDriver(connection)

                try {

                    const result =
                        await operation(driver)

                    connection.lastActivityAt =
                        Date.now()

                    return result

                } catch (error) {

                    const normalized =
                        normalizeDatabaseError(error)

                    if (!driver.isConnected()) {

                        connection.status = 'error'

                        connection.lastError =
                            normalized.toJSON()

                        connection.connectedAt =
                            undefined

                        this.emitStatus(connection)
                    }

                    throw error instanceof MutationError
                        ? error
                        : normalized
                }
            }
        )
    }

    // -----------------------------------------
    // Database metadata
    // -----------------------------------------

    async getServerVersion(
        connectionId: string
    ): Promise<string> {

        return this.withDriver(
            connectionId,
            driver => driver.getServerVersion()
        )
    }

    async getDatabases(
        connectionId: string
    ): Promise<DatabaseInfo[]> {

        return this.withDriver(
            connectionId,
            driver => driver.getDatabases()
        )
    }

    async getSchemas(
        connectionId: string,
        databaseName: string
    ): Promise<SchemaInfo[]> {

        return this.withDriver(
            connectionId,
            driver => driver.getSchemas(
                databaseName
            )
        )
    }

    async getTables(
        connectionId: string,
        databaseName: string,
        schemaName?: string
    ): Promise<TableInfo[]> {

        return this.withDriver(
            connectionId,
            driver => driver.getTables(
                databaseName,
                schemaName
            )
        )
    }

    async getTableStructure(
        connectionId: string,
        table: TableReference
    ): Promise<TableStructure> {

        return this.withDriver(
            connectionId,
            driver => driver.getTableStructure(
                table
            )
        )
    }

    async getTableData(
        connectionId: string,
        table: TableReference,
        pagination: PaginationOptions
    ): Promise<TableDataResult> {

        return this.withDriver(
            connectionId,
            driver => driver.getTableData(
                table,
                pagination
            )
        )
    }

    // -----------------------------------------
    // SQL execution
    // -----------------------------------------

    async executeQuery(
        connectionId: string,
        sql: string,
        options?: QueryOptions
    ): Promise<QueryResult> {

        return this.withDriver(
            connectionId,
            driver => driver.executeQuery(
                sql,
                options
            )
        )
    }

    // -----------------------------------------
    // Record mutations
    // -----------------------------------------

    async saveMutations(
        connectionId: string,
        request: MutationRequest,
        expectedConnectedAt: number
    ): Promise<MutationResult> {

        return this.withDriver(
            connectionId,
            async driver => {

                const connection =
                    this.requireConnection(connectionId)

                if (
                    !Number.isSafeInteger(expectedConnectedAt) ||
                    expectedConnectedAt <= 0 ||
                    connection.connectedAt !== expectedConnectedAt
                ) {
                    throw new MutationError(
                        'RECORD_CONFLICT',
                        'The database session has changed. Refresh the table before saving.'
                    )
                }

                return driver.saveMutations(request)
            }
        )
    }

    // -----------------------------------------
    // Transactions
    // -----------------------------------------

    async beginTransaction(
        connectionId: string
    ): Promise<void> {

        return this.withDriver(
            connectionId,
            driver => driver.beginTransaction()
        )
    }

    async commit(
        connectionId: string
    ): Promise<void> {

        return this.withDriver(
            connectionId,
            driver => driver.commit()
        )
    }

    async rollback(
        connectionId: string
    ): Promise<void> {

        return this.withDriver(
            connectionId,
            driver => driver.rollback()
        )
    }

    // -----------------------------------------
    // Connection health checks
    // -----------------------------------------

    async ping(
        connectionId: string
    ): Promise<boolean> {

        this.ensureAvailable()

        return this.enqueue(
            connectionId,
            async () => {

                const connection =
                    this.connections.get(
                        connectionId
                    )

                if (
                    !connection ||
                    connection.status !== 'connected' ||
                    !connection.driver
                ) {

                    return false
                }

                let healthy = false

                try {

                    healthy =
                        await connection.driver.ping()

                } catch {

                    healthy = false
                }

                connection.lastHealthCheckAt =
                    Date.now()

                if (!healthy) {

                    const error = new DatabaseError(
                        'CONNECTION_FAILED',
                        'The database connection was lost.',
                        true
                    )

                    try {

                        await connection.driver.disconnect()

                    } catch {

                        // Best-effort cleanup.
                    }

                    connection.driver = null

                    connection.status = 'error'

                    connection.connectedAt = undefined

                    connection.lastError =
                        error.toJSON()

                    this.emitStatus(connection)
                }

                return healthy
            }
        )
    }

    private async checkHealth(): Promise<void> {

        if (
            this.checkingHealth ||
            this.shuttingDown
        ) {

            return
        }

        this.checkingHealth = true

        try {

            const connections =
                this.getConnections().filter(

                    connection =>
                        connection.status === 'connected' &&

                        !this.queues.has(
                            connection.connectionId
                        )
                )

            await Promise.allSettled(

                connections.map(connection =>

                    this.ping(
                        connection.connectionId
                    )
                )
            )

        } finally {

            this.checkingHealth = false
        }
    }

    startHealthMonitoring(): void {

        this.ensureAvailable()

        if (this.healthTimer) {
            return
        }

        this.healthTimer = setInterval(
            () => {

                void this.checkHealth()

            },
            this.options.healthCheckInterval
        )

        this.healthTimer.unref()
    }

    stopHealthMonitoring(): void {

        if (!this.healthTimer) {
            return
        }

        clearInterval(this.healthTimer)

        this.healthTimer = null
    }

    // -----------------------------------------
    // Application cleanup
    // -----------------------------------------

    async disconnectAll(): Promise<void> {

        const ids = Array.from(
            this.connections.keys()
        )

        await Promise.allSettled(

            ids.map(id => this.disconnect(id))
        )
    }

    async shutdown(): Promise<void> {

        this.shuttingDown = true

        this.stopHealthMonitoring()

        await Promise.allSettled(
            Array.from(this.queues.values())
        )

        await this.disconnectAll()

        this.connections.clear()

        this.listeners.clear()

        this.queues.clear()
    }
}

export const connectionManager =
    new ConnectionManager()