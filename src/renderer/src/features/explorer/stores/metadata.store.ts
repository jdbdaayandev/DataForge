import { create } from 'zustand'

import {
    databaseService
} from '@/services/database.service'

import {
    useConnectionSessionStore
} from '@/features/connections/stores/connection-session.store'

import type {
    DatabaseInfo,
    TableInfo
} from '@shared/types/database.types'

export interface MetadataEntry<T> {

    data: T[]

    isLoading: boolean

    isLoaded: boolean

    error: string | null
}

export interface ConnectionMetadata {

    databases: MetadataEntry<DatabaseInfo>

    tables: Record<string, MetadataEntry<TableInfo>>
}

interface MetadataState {

    connections: Record<string, ConnectionMetadata>

    loadDatabases: (
        connectionId: string,
        force?: boolean
    ) => Promise<void>

    loadTables: (
        connectionId: string,
        databaseName: string,
        force?: boolean
    ) => Promise<void>

    clearConnection: (
        connectionId: string
    ) => void

    clearAll: () => void
}

function emptyEntry<T>(): MetadataEntry<T> {

    return {
        data: [],
        isLoading: false,
        isLoaded: false,
        error: null
    }
}

function emptyConnection(): ConnectionMetadata {

    return {
        databases: emptyEntry<DatabaseInfo>(),
        tables: {}
    }
}

const generations = new Map<string, number>()

function getGeneration(id: string): number {

    return generations.get(id) ?? 0
}

function invalidate(id: string): void {

    generations.set(
        id,
        getGeneration(id) + 1
    )
}

function isConnected(id: string): boolean {

    return useConnectionSessionStore
        .getState()
        .isConnected(id)
}

function isCurrent(
    id: string,
    generation: number
): boolean {

    return (
        getGeneration(id) === generation &&
        isConnected(id)
    )
}

function errorMessage(error: unknown): string {

    return error instanceof Error
        ? error.message
        : 'Unable to load database metadata.'
}

export const useMetadataStore =
    create<MetadataState>((set, get) => {

        function updateConnection(
            id: string,
            update: (
                metadata: ConnectionMetadata
            ) => ConnectionMetadata
        ): void {

            set(state => ({

                connections: {

                    ...state.connections,

                    [id]: update(
                        state.connections[id] ??
                        emptyConnection()
                    )
                }
            }))
        }

        return {

            connections: {},

            loadDatabases: async (
                connectionId,
                force = false
            ) => {

                if (!isConnected(connectionId)) return

                const current =
                    get().connections[connectionId]
                        ?.databases

                if (current?.isLoading) return

                if (current?.isLoaded && !force) return

                const generation =
                    getGeneration(connectionId)

                updateConnection(
                    connectionId,
                    metadata => ({

                        ...metadata,

                        databases: {

                            ...metadata.databases,

                            isLoading: true,

                            error: null
                        }
                    })
                )

                try {

                    const databases =
                        await databaseService.metadata
                            .databases(connectionId)

                    if (
                        !isCurrent(
                            connectionId,
                            generation
                        )
                    ) return

                    updateConnection(
                        connectionId,
                        metadata => ({

                            ...metadata,

                            databases: {

                                data: databases,

                                isLoading: false,

                                isLoaded: true,

                                error: null
                            },

                            tables: Object.fromEntries(

                                Object.entries(
                                    metadata.tables
                                ).filter(([name]) =>

                                    databases.some(
                                        database =>
                                            database.name === name
                                    )
                                )
                            )
                        })
                    )

                } catch (error) {

                    if (
                        !isCurrent(
                            connectionId,
                            generation
                        )
                    ) return

                    updateConnection(
                        connectionId,
                        metadata => ({

                            ...metadata,

                            databases: {

                                ...metadata.databases,

                                isLoading: false,

                                error: errorMessage(error)
                            }
                        })
                    )
                }
            },

            loadTables: async (
                connectionId,
                databaseName,
                force = false
            ) => {

                if (!isConnected(connectionId)) return

                const current =
                    get().connections[connectionId]
                        ?.tables[databaseName]

                if (current?.isLoading) return

                if (current?.isLoaded && !force) return

                const generation =
                    getGeneration(connectionId)

                function updateEntry(
                    update: (
                        entry: MetadataEntry<TableInfo>
                    ) => MetadataEntry<TableInfo>
                ): void {

                    updateConnection(
                        connectionId,
                        metadata => ({

                            ...metadata,

                            tables: {

                                ...metadata.tables,

                                [databaseName]: update(

                                    Object.hasOwn(
                                        metadata.tables,
                                        databaseName
                                    )

                                        ? metadata.tables[
                                            databaseName
                                        ]

                                        : emptyEntry<TableInfo>()
                                )
                            }
                        })
                    )
                }

                updateEntry(entry => ({

                    ...entry,

                    isLoading: true,

                    error: null
                }))

                try {

                    const tables =
                        await databaseService.metadata.tables(
                            connectionId,
                            databaseName
                        )

                    if (
                        !isCurrent(
                            connectionId,
                            generation
                        )
                    ) return

                    updateEntry(() => ({

                        data: tables,

                        isLoading: false,

                        isLoaded: true,

                        error: null
                    }))

                } catch (error) {

                    if (
                        !isCurrent(
                            connectionId,
                            generation
                        )
                    ) return

                    updateEntry(entry => ({

                        ...entry,

                        isLoading: false,

                        error: errorMessage(error)
                    }))
                }
            },

            clearConnection: connectionId => {

                invalidate(connectionId)

                set(state => {

                    const connections = {
                        ...state.connections
                    }

                    delete connections[connectionId]

                    return { connections }
                })
            },

            clearAll: () => {

                for (
                    const id of Object.keys(
                        get().connections
                    )
                ) {
                    invalidate(id)
                }

                set({ connections: {} })
            }
        }
    })