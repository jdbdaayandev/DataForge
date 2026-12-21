import type {
    DatabaseEngine,
    ConnectionStatus,
    ConnectionInfo,
    DatabaseErrorInfo
} from '../../../shared/types/database.types'

import type {
    DatabaseDriver
} from '../drivers/database.driver'

export interface ManagedConnection {

    id: string

    name: string

    engine: DatabaseEngine

    status: ConnectionStatus

    driver: DatabaseDriver | null

    serverVersion?: string

    connectedAt?: number

    lastActivityAt?: number

    lastHealthCheckAt?: number

    lastError?: DatabaseErrorInfo
}

export interface ManagedConnectionInfo
    extends ConnectionInfo {

    name: string

    lastActivityAt?: number

    lastHealthCheckAt?: number

    lastError?: DatabaseErrorInfo
}

export interface ConnectionManagerOptions {

    healthCheckInterval: number

    maxConnections: number
}

export interface ConnectionManagerStats {

    total: number

    connected: number

    disconnected: number

    connecting: number

    errors: number
}

export type ConnectionStatusListener = (
    connection: ManagedConnectionInfo
) => void