import { create } from 'zustand'

import type {
    TableReference,
    TableStructure
} from '@shared/types/database.types'

import {
    databaseService
} from '@/services/database.service'

import {
    useConnectionSessionStore
} from '@/features/connections/stores/connection-session.store'

export interface StructureEntry {

    connectionId: string

    table: TableReference

    data: TableStructure | null

    isLoading: boolean

    isLoaded: boolean

    error: string | null
}

interface StructureState {

    entries: Record<string, StructureEntry>

    loadStructure: (
        connectionId: string,
        table: TableReference,
        force?: boolean
    ) => Promise<void>

    clearConnection: (
        connectionId: string
    ) => void

    clearAll: () => void
}

const requests = new Map<
    string,
    Promise<void>
>()

const tokens = new Map<
    string,
    symbol
>()

export function getStructureKey(
    connectionId: string,
    table: TableReference
): string {

    return JSON.stringify([

        connectionId,

        table.databaseName,

        table.schemaName ?? '',

        table.tableName
    ])
}

export const useStructureStore =
    create<StructureState>((set, get) => ({

        entries: {},

        loadStructure: async (
            connectionId,
            table,
            force = false
        ) => {

            const sessionState =
                useConnectionSessionStore.getState()

            const session =
                sessionState.sessions[connectionId]

            if (
                session?.status !== 'connected' ||
                sessionState.pendingIds.includes(connectionId)
            ) {

                return
            }

            const key = getStructureKey(
                connectionId,
                table
            )

            const existingRequest =
                requests.get(key)

            if (existingRequest) {

                return existingRequest
            }

            const existing =
                get().entries[key]

            if (
                existing?.isLoaded &&
                !force
            ) {

                return
            }

            const token = Symbol(key)

            tokens.set(key, token)

            const connectedAt =
                session.connectedAt

            function isCurrent(): boolean {

                const current =
                    useConnectionSessionStore
                        .getState()
                        .sessions[connectionId]

                return (

                    tokens.get(key) === token &&

                    current?.status === 'connected' &&

                    current.connectedAt === connectedAt
                )
            }

            set(state => ({

                entries: {

                    ...state.entries,

                    [key]: {

                        connectionId,

                        table,

                        data: existing?.data ?? null,

                        isLoading: true,

                        isLoaded:
                            existing?.isLoaded ?? false,

                        error: null
                    }
                }
            }))

            const task = Promise.resolve().then(
                async () => {

                    try {

                        const data =
                            await databaseService
                                .metadata
                                .structure(
                                    connectionId,
                                    table
                                )

                        if (!isCurrent()) return

                        set(state => ({

                            entries: {

                                ...state.entries,

                                [key]: {

                                    connectionId,

                                    table,

                                    data,

                                    isLoading: false,

                                    isLoaded: true,

                                    error: null
                                }
                            }
                        }))

                    } catch (error) {

                        if (!isCurrent()) return

                        set(state => ({

                            entries: {

                                ...state.entries,

                                [key]: {

                                    connectionId,

                                    table,

                                    data: null,

                                    isLoading: false,

                                    isLoaded: false,

                                    error:
                                        error instanceof Error

                                            ? error.message

                                            : 'Unable to load table structure.'
                                }
                            }
                        }))

                    } finally {

                        if (tokens.get(key) === token) {

                            requests.delete(key)

                            tokens.delete(key)
                        }
                    }
                }
            )

            requests.set(key, task)

            return task
        },

        clearConnection: connectionId => {

            const entries = {
                ...get().entries
            }

            for (
                const [key, entry]
                of Object.entries(entries)
            ) {

                if (
                    entry.connectionId === connectionId
                ) {

                    tokens.delete(key)

                    requests.delete(key)

                    delete entries[key]
                }
            }

            set({ entries })
        },

        clearAll: () => {

            tokens.clear()

            requests.clear()

            set({
                entries: {}
            })
        }
    }))