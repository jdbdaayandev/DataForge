import { randomUUID } from 'node:crypto'

import type {
    ConnectionConfig,
    ConnectionProfile,
    ConnectionTestResult,
    SSLConfig
} from '../../../shared/types/database.types'

import type {
    CreateConnectionInput,
    UpdateConnectionInput,
    ConnectionCredentials
} from '../../../shared/types/connection-profile.types'

import type {
    StoredConnection,
    StoredCredentials
} from '../types/connection-storage.types'

import type {
    ManagedConnectionInfo
} from '../managers/connection.manager.types'

import {
    connectionRepository
} from '../repositories/connection.repository'

import {
    credentialService
} from './credential.service'

import {
    connectionManager
} from '../managers/connection.manager'

import {
    driverRegistry
} from '../registry/driver.registry'

import {
    DatabaseError
} from '../errors/database.error'

import {
    validateConnectionConfig
} from '../utils/connection.validator'

export class ConnectionProfileService {

    private queue: Promise<void> = Promise.resolve()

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

    private ensureSupported(
        engine: ConnectionConfig['engine']
    ): void {

        if (!driverRegistry.has(engine)) {

            throw new DatabaseError(

                'UNSUPPORTED_ENGINE',

                'The selected database engine is not supported.'
            )
        }
    }

    private validateCredentialInput(
        value: unknown
    ): void {

        if (
            value !== undefined &&
            typeof value !== 'string'
        ) {

            throw new DatabaseError(

                'INVALID_CONFIGURATION',

                'Invalid credential.'
            )
        }
    }

    private async requireStored(
        id: string
    ): Promise<StoredConnection> {

        const connection =

            await connectionRepository.find(id)

        if (!connection) {

            throw new DatabaseError(

                'CONNECTION_NOT_FOUND',

                'Saved connection was not found.'
            )
        }

        return connection
    }

    private ensureInactive(id: string): void {

        const connection =

            connectionManager.getConnection(id)

        if (
            connection?.status === 'connected' ||
            connection?.status === 'connecting'
        ) {

            throw new DatabaseError(

                'UNSUPPORTED_OPERATION',

                'Disconnect the connection before modifying it.'
            )
        }
    }

    private buildProfile(
        config: ConnectionConfig,

        credentials: StoredCredentials,

        createdAt: number,

        updatedAt: number
    ): ConnectionProfile {

        return {

            id: config.id,

            name: config.name,

            engine: config.engine,

            host: config.host,

            port: config.port,

            username: config.username,

            database: config.database,

            filePath: config.filePath,

            connectionTimeout:
                config.connectionTimeout,

            queryTimeout:
                config.queryTimeout,

            ssl: {

                enabled: config.ssl.enabled,

                rejectUnauthorized:
                    config.ssl.rejectUnauthorized,

                ca: config.ssl.ca,

                cert: config.ssl.cert
            },

            hasSavedPassword:

                credentials.password !== undefined,

            createdAt,

            updatedAt
        }
    }

    private buildConfig(
        input: CreateConnectionInput,

        id: string
    ): ConnectionConfig {

        const config: ConnectionConfig = {

            id,

            name: input.name.trim(),

            engine: input.engine,

            host: input.host.trim(),

            port: input.port,

            username: input.username,

            password: input.password ?? '',

            database:

                input.database?.trim() || undefined,

            filePath:

                input.filePath?.trim() || undefined,

            connectionTimeout:
                input.connectionTimeout,

            queryTimeout:
                input.queryTimeout,

            ssl: {

                ...input.ssl
            }
        }

        validateConnectionConfig(config)

        this.ensureSupported(config.engine)

        return config
    }

    // -----------------------------------------
    // Retrieve saved profiles
    // -----------------------------------------

    async getAll(): Promise<ConnectionProfile[]> {

        const connections =

            await connectionRepository.getAll()

        return connections

            .map(item => item.profile)

            .sort((a, b) =>

                a.name.localeCompare(b.name)
            )
    }

    async get(
        id: string
    ): Promise<ConnectionProfile> {

        const connection =

            await this.requireStored(id)

        return connection.profile
    }

    // -----------------------------------------
    // Create saved connection
    // -----------------------------------------

    async create(
        input: CreateConnectionInput
    ): Promise<ConnectionProfile> {

        return this.enqueue(async () => {

            if (
                typeof input.savePassword !== 'boolean'
            ) {

                throw new DatabaseError(

                    'INVALID_CONFIGURATION',

                    'Invalid save password option.'
                )
            }

            this.validateCredentialInput(
                input.password
            )

            const config = this.buildConfig(

                input,

                randomUUID()
            )

            const credentials: StoredCredentials = {}

            if (input.savePassword) {

                credentials.password =

                    credentialService.encrypt(

                        config.password
                    )
            }

            if (config.ssl.enabled && config.ssl.key) {

                credentials.sslKey =

                    credentialService.encrypt(

                        config.ssl.key
                    )
            }

            const now = Date.now()

            const profile = this.buildProfile(

                config,

                credentials,

                now,

                now
            )

            await connectionRepository.create({

                profile,

                credentials
            })

            return profile
        })
    }

    // -----------------------------------------
    // Update saved connection
    // -----------------------------------------

    async update(
        id: string,

        input: UpdateConnectionInput
    ): Promise<ConnectionProfile> {

        return this.enqueue(async () => {

            this.ensureInactive(id)

            this.validateCredentialInput(
                input.password
            )

            this.validateCredentialInput(
                input.ssl?.key
            )

            for (const flag of [

                input.savePassword,

                input.clearPassword,

                input.clearSSLKey

            ]) {

                if (
                    flag !== undefined &&
                    typeof flag !== 'boolean'
                ) {

                    throw new DatabaseError(

                        'INVALID_CONFIGURATION',

                        'Invalid credential option.'
                    )
                }
            }

            const updated =

                await connectionRepository.update(

                    id,

                    current => {

                        const previous = current.profile

                        const credentials = {

                            ...current.credentials
                        }

                        const ssl: SSLConfig = {

                            ...previous.ssl,

                            ...input.ssl
                        }

                        const config: ConnectionConfig = {

                            id,

                            name:

                                input.name?.trim() ??
                                previous.name,

                            engine:

                                input.engine ??
                                previous.engine,

                            host:

                                input.host?.trim() ??
                                previous.host,

                            port:

                                input.port ??
                                previous.port,

                            username:

                                input.username ??
                                previous.username,

                            password:

                                input.password ?? '',

                            database:

                                input.database !== undefined

                                    ? input.database.trim() ||
                                        undefined

                                    : previous.database,

                            filePath:

                                input.filePath !== undefined

                                    ? input.filePath.trim() ||
                                        undefined

                                    : previous.filePath,

                            connectionTimeout:

                                input.connectionTimeout ??
                                previous.connectionTimeout,

                            queryTimeout:

                                input.queryTimeout ??
                                previous.queryTimeout,

                            ssl
                        }

                        validateConnectionConfig(config)

                        this.ensureSupported(config.engine)

                        const identityChanged =

                            config.engine !== previous.engine ||

                            config.host !== previous.host ||

                            config.port !== previous.port ||

                            config.username !== previous.username

                        // Do not reuse old credentials when
                        // the connection identity changes.

                        if (identityChanged) {

                            delete credentials.password

                            delete credentials.sslKey
                        }

                        if (
                            input.clearPassword ||
                            input.savePassword === false
                        ) {

                            delete credentials.password

                        } else if (

                            input.password !== undefined &&

                            (
                                input.savePassword === true ||

                                credentials.password !== undefined
                            )

                        ) {

                            credentials.password =

                                credentialService.encrypt(

                                    input.password
                                )

                        } else if (

                            input.savePassword === true &&

                            credentials.password === undefined

                        ) {

                            throw new DatabaseError(

                                'INVALID_CONFIGURATION',

                                'Enter a password before enabling password storage.'
                            )
                        }

                        if (
                            input.clearSSLKey ||
                            !ssl.enabled
                        ) {

                            delete credentials.sslKey

                        } else if (

                            input.ssl?.key !== undefined

                        ) {

                            if (input.ssl.key === '') {

                                delete credentials.sslKey

                            } else {

                                credentials.sslKey =

                                    credentialService.encrypt(

                                        input.ssl.key
                                    )
                            }
                        }

                        return {

                            profile: this.buildProfile(

                                config,

                                credentials,

                                previous.createdAt,

                                Date.now()
                            ),

                            credentials
                        }
                    }
                )

            return updated.profile
        })
    }

    // -----------------------------------------
    // Delete saved connection
    // -----------------------------------------

    async delete(id: string): Promise<boolean> {

        return this.enqueue(async () => {

            await connectionManager.removeConnection(id)

            return connectionRepository.delete(id)
        })
    }

    // -----------------------------------------
    // Resolve encrypted credentials
    // Main process only
    // -----------------------------------------

    private async resolve(
        id: string,

        overrides: ConnectionCredentials = {}
    ): Promise<ConnectionConfig> {

        this.validateCredentialInput(
            overrides.password
        )

        this.validateCredentialInput(
            overrides.sslKey
        )

        const stored = await this.requireStored(id)

        const { profile, credentials } = stored

        const password =

            overrides.password !== undefined

                ? overrides.password

                : credentials.password !== undefined

                    ? credentialService.decrypt(

                        credentials.password
                    )

                    : undefined

        if (password === undefined) {

            throw new DatabaseError(

                'INVALID_CONFIGURATION',

                'Enter the database password to connect.'
            )
        }

        const sslKey = profile.ssl.enabled

            ? (

                overrides.sslKey !== undefined

                    ? overrides.sslKey

                    : credentials.sslKey !== undefined

                        ? credentialService.decrypt(

                            credentials.sslKey
                        )

                        : undefined
            )

            : undefined

        const {

            hasSavedPassword: _hasSavedPassword,

            createdAt: _createdAt,

            updatedAt: _updatedAt,

            ...connection

        } = profile

        const config: ConnectionConfig = {

            ...connection,

            password,

            ssl: {

                ...profile.ssl,

                key: sslKey
            }
        }

        validateConnectionConfig(config)

        return config
    }

    // -----------------------------------------
    // Connect using saved profile
    // -----------------------------------------

    async connect(
        id: string,

        overrides: ConnectionCredentials = {}
    ): Promise<ManagedConnectionInfo> {

        return this.enqueue(async () => {

            const existing =

                connectionManager.getConnection(id)

            if (
                existing &&
                connectionManager.isConnected(id)
            ) {

                return existing
            }

            const config =

                await this.resolve(id, overrides)

            return connectionManager.connect(config)
        })
    }

    // -----------------------------------------
    // Test saved connection
    // -----------------------------------------

    async test(
        id: string,

        overrides: ConnectionCredentials = {}
    ): Promise<ConnectionTestResult> {

        const config =

            await this.resolve(id, overrides)

        return connectionManager.testConnection(
            config
        )
    }

    // -----------------------------------------
    // Test unsaved connection
    // -----------------------------------------

    async testUnsaved(
        input: CreateConnectionInput
    ): Promise<ConnectionTestResult> {

        const config = this.buildConfig(

            input,

            randomUUID()
        )

        return connectionManager.testConnection(
            config
        )
    }

    // -----------------------------------------
    // Disconnect
    // -----------------------------------------

    async disconnect(id: string): Promise<void> {

        return this.enqueue(async () => {

            await connectionManager.disconnect(id)
        })
    }
}

export const connectionProfileService =
    new ConnectionProfileService()