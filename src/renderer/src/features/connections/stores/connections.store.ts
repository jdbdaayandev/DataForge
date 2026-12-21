import { create } from 'zustand'

import { databaseService } from '@/services/database.service'

import type {
    ConnectionProfile
} from '@shared/types/database.types'

import type {
    CreateConnectionInput,
    UpdateConnectionInput
} from '@shared/types/connection-profile.types'

interface ConnectionsState {

    connections: ConnectionProfile[]

    isLoading: boolean

    error: string | null

    loadConnections: () => Promise<void>

    createConnection: (
        input: CreateConnectionInput
    ) => Promise<ConnectionProfile>

    updateConnection: (
        id: string,
        input: UpdateConnectionInput
    ) => Promise<ConnectionProfile>

    deleteConnection: (
        id: string
    ) => Promise<boolean>
}

function sortConnections(
    connections: ConnectionProfile[]
): ConnectionProfile[] {

    return [...connections].sort(
        (a, b) => a.name.localeCompare(b.name)
    )
}

let loadVersion = 0

export const useConnectionsStore =
    create<ConnectionsState>((set) => ({

        connections: [],

        isLoading: false,

        error: null,

        loadConnections: async () => {

            const version = ++loadVersion

            set({
                isLoading: true,
                error: null
            })

            try {

                const connections =
                    await databaseService.profiles.list()

                if (version !== loadVersion) return

                set({
                    connections: sortConnections(connections),
                    isLoading: false
                })

            } catch (error) {

                if (version !== loadVersion) return

                set({
                    isLoading: false,
                    error: error instanceof Error
                        ? error.message
                        : 'Unable to load connections.'
                })
            }
        },

        createConnection: async input => {

            const connection =
                await databaseService.profiles.create(input)

            ++loadVersion

            set(state => ({

                connections: sortConnections([
                    ...state.connections.filter(
                        item => item.id !== connection.id
                    ),
                    connection
                ]),

                isLoading: false,

                error: null
            }))

            return connection
        },

        updateConnection: async (id, input) => {

            const connection =
                await databaseService.profiles.update(
                    id,
                    input
                )

            ++loadVersion

            set(state => ({

                connections: sortConnections([
                    ...state.connections.filter(
                        item => item.id !== id
                    ),
                    connection
                ]),

                isLoading: false,

                error: null
            }))

            return connection
        },

        deleteConnection: async id => {

            const deleted =
                await databaseService.profiles.delete(id)

            if (deleted) {

                ++loadVersion

                set(state => ({

                    connections: state.connections.filter(
                        connection => connection.id !== id
                    ),

                    isLoading: false,

                    error: null
                }))
            }

            return deleted
        }
    }))