import type {
    ConnectionProfile
} from '../../../shared/types/database.types'

export interface StoredCredentials {

    password?: string

    sslKey?: string
}

export interface StoredConnection {

    profile: ConnectionProfile

    credentials: StoredCredentials
}

export interface ConnectionStorageData {

    version: 1

    connections: StoredConnection[]
}

export const STORAGE_VERSION = 1

export function createEmptyStorage():
    ConnectionStorageData {

    return {

        version: STORAGE_VERSION,

        connections: []
    }
}