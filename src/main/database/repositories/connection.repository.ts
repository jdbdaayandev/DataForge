import { app } from 'electron'

import { promises as fs } from 'node:fs'

import { join } from 'node:path'

import { randomUUID } from 'node:crypto'

import {
    DatabaseError
} from '../errors/database.error'

import {
    createEmptyStorage,
    STORAGE_VERSION
} from '../types/connection-storage.types'

import type {
    ConnectionStorageData,
    StoredConnection
} from '../types/connection-storage.types'

import {
    validateConnectionConfig
} from '../utils/connection.validator'

export class ConnectionRepository {

    private data: ConnectionStorageData | null = null

    private queue: Promise<void> = Promise.resolve()

    private get directory(): string {

        return join(

            app.getPath('userData'),

            'database'
        )
    }

    private get filePath(): string {

        return join(

            this.directory,

            'connections.json'
        )
    }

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

    private validateStorage(
        value: unknown
    ): asserts value is ConnectionStorageData {

        if (
            typeof value !== 'object' ||
            value === null ||
            !('version' in value) ||
            !('connections' in value) ||
            value.version !== STORAGE_VERSION ||
            !Array.isArray(value.connections)
        ) {

            throw new DatabaseError(

                'INVALID_CONFIGURATION',

                'Invalid connection storage format.'
            )
        }

        const ids = new Set<string>()

        for (const item of value.connections) {

            if (
                !item ||
                typeof item !== 'object' ||
                !item.profile ||
                !item.credentials ||
                typeof item.credentials !== 'object' ||
                Array.isArray(item.credentials)
            ) {

                throw new DatabaseError(

                    'INVALID_CONFIGURATION',

                    'Invalid stored connection.'
                )
            }

            const profile = item.profile

            validateConnectionConfig({

                ...profile,

                password: ''
            })

            if (
                'password' in profile ||
                'key' in profile.ssl ||
                typeof profile.hasSavedPassword !==
                    'boolean' ||
                !Number.isFinite(profile.createdAt) ||
                !Number.isFinite(profile.updatedAt)
            ) {

                throw new DatabaseError(

                    'INVALID_CONFIGURATION',

                    'Invalid connection profile.'
                )
            }

            for (const key of ['password', 'sslKey']) {

                const credential = item.credentials[key]

                if (
                    credential !== undefined &&
                    typeof credential !== 'string'
                ) {

                    throw new DatabaseError(

                        'INVALID_CONFIGURATION',

                        'Invalid encrypted credential.'
                    )
                }
            }

            if (
                profile.hasSavedPassword !==
                    (item.credentials.password !== undefined)
            ) {

                throw new DatabaseError(

                    'INVALID_CONFIGURATION',

                    'Inconsistent saved password state.'
                )
            }

            if (ids.has(profile.id)) {

                throw new DatabaseError(

                    'INVALID_CONFIGURATION',

                    'Duplicate connection ID in storage.'
                )
            }

            ids.add(profile.id)
        }
    }

    private async load(): Promise<ConnectionStorageData> {

        if (this.data) {

            return this.data
        }

        await fs.mkdir(

            this.directory,

            { recursive: true }
        )

        let content: string

        try {

            content = await fs.readFile(

                this.filePath,

                'utf8'
            )

        } catch (error) {

            if (
                typeof error === 'object' &&
                error !== null &&
                'code' in error &&
                error.code === 'ENOENT'
            ) {

                this.data = createEmptyStorage()

                return this.data
            }

            throw new DatabaseError(

                'UNKNOWN_ERROR',

                'Unable to read connection storage.'
            )
        }

        let parsed: unknown

        try {

            parsed = JSON.parse(content)

        } catch {

            throw new DatabaseError(

                'INVALID_CONFIGURATION',

                'Connection storage is corrupted.'
            )
        }

        this.validateStorage(parsed)

        this.data = parsed

        return this.data
    }

    private async persist(
        data: ConnectionStorageData
    ): Promise<void> {

        this.validateStorage(data)

        await fs.mkdir(

            this.directory,

            { recursive: true }
        )

        const temporaryPath =

            `${this.filePath}.${randomUUID()}.tmp`

        try {

            const content = JSON.stringify(

                data,

                null,

                4
            )

            const file = await fs.open(

                temporaryPath,

                'wx',

                0o600
            )

            try {

                await file.writeFile(

                    content,

                    'utf8'
                )

                await file.sync()

            } finally {

                await file.close()
            }

            await fs.rename(

                temporaryPath,

                this.filePath
            )

            // Update memory only after successful write.

            this.data = data

        } catch {

            await fs.unlink(temporaryPath)

                .catch(() => undefined)

            throw new DatabaseError(

                'UNKNOWN_ERROR',

                'Unable to save connection storage.'
            )
        }
    }

    async initialize(): Promise<void> {

        return this.enqueue(async () => {

            await this.load()
        })
    }

    async getAll(): Promise<StoredConnection[]> {

        return this.enqueue(async () => {

            const data = await this.load()

            return structuredClone(

                data.connections
            )
        })
    }

    async find(
        id: string
    ): Promise<StoredConnection | undefined> {

        return this.enqueue(async () => {

            const data = await this.load()

            const connection = data.connections.find(

                item => item.profile.id === id
            )

            return connection

                ? structuredClone(connection)

                : undefined
        })
    }

    async create(
        connection: StoredConnection
    ): Promise<void> {

        return this.enqueue(async () => {

            const data = await this.load()

            const exists = data.connections.some(

                item =>

                    item.profile.id ===
                    connection.profile.id
            )

            if (exists) {

                throw new DatabaseError(

                    'INVALID_CONFIGURATION',

                    'Connection ID already exists.'
                )
            }

            const next = structuredClone(data)

            next.connections.push(

                structuredClone(connection)
            )

            await this.persist(next)
        })
    }

    async update(
        id: string,

        updater: (
            current: StoredConnection
        ) => StoredConnection
    ): Promise<StoredConnection> {

        return this.enqueue(async () => {

            const data = await this.load()

            const index = data.connections.findIndex(

                item => item.profile.id === id
            )

            if (index === -1) {

                throw new DatabaseError(

                    'CONNECTION_NOT_FOUND',

                    'Saved connection was not found.'
                )
            }

            const next = structuredClone(data)

            const updated = updater(

                next.connections[index]
            )

            if (updated.profile.id !== id) {

                throw new DatabaseError(

                    'INVALID_CONFIGURATION',

                    'Connection ID cannot be changed.'
                )
            }

            next.connections[index] =

                structuredClone(updated)

            await this.persist(next)

            return structuredClone(updated)
        })
    }

    async delete(id: string): Promise<boolean> {

        return this.enqueue(async () => {

            const data = await this.load()

            const next = structuredClone(data)

            next.connections = next.connections.filter(

                item => item.profile.id !== id
            )

            if (
                next.connections.length ===
                data.connections.length
            ) {

                return false
            }

            await this.persist(next)

            return true
        })
    }
}

export const connectionRepository =
    new ConnectionRepository()