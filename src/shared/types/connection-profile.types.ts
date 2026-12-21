import type {
    ConnectionConfig,
    ConnectionProfile,
    DatabaseEngine,
    SSLConfig
} from './database.types'

export interface CreateConnectionInput {

    name: string

    engine: DatabaseEngine

    host: string

    port: number

    username: string

    password?: string

    savePassword: boolean

    database?: string

    filePath?: string

    connectionTimeout: number

    queryTimeout: number

    ssl: SSLConfig
}

export interface UpdateConnectionInput
    extends Partial<
        Omit<CreateConnectionInput, 'ssl'>
    > {

    ssl?: Partial<SSLConfig>

    clearPassword?: boolean

    clearSSLKey?: boolean
}

export interface ConnectionCredentials {

    password?: string

    sslKey?: string
}

export interface CredentialStorageStatus {

    available: boolean

    message: string
}

export type SavedConnection = ConnectionProfile

export type ResolvedConnection = ConnectionConfig