import { create } from 'zustand'

import { databaseService } from '@/services/database.service'

import type {
    DatabaseSessionInfo
} from '@shared/types/database-api.types'

import type {
    ConnectionStatus
} from '@shared/types/database.types'

import type {
    ConnectionCredentials
} from '@shared/types/connection-profile.types'

interface ConnectionSessionState {

    sessions: Record<string, DatabaseSessionInfo>

    pendingIds: string[]

    isLoading: boolean

    error: string | null

    loadSessions: () => Promise<void>

    updateSession: (
        session: DatabaseSessionInfo
    ) => void

    connect: (
        id: string,
        credentials?: ConnectionCredentials
    ) => Promise<void>

    disconnect: (
        id: string
    ) => Promise<void>

    getStatus: (
        id: string
    ) => ConnectionStatus

    isConnected: (
        id: string
    ) => boolean
}

let eventVersion = 0

let loadVersion = 0

export const useConnectionSessionStore =
    create<ConnectionSessionState>((set, get) => ({

        sessions: {},

        pendingIds: [],

        isLoading: false,

        error: null,

        loadSessions: async () => {

            const requestVersion = ++loadVersion

            const startedVersion = eventVersion

            set({
                isLoading: true,
                error: null
            })

            try {

                const sessions =
                    await databaseService.connection.list()

                if (requestVersion !== loadVersion) return

                const mappedSessions = Object.fromEntries(
                    sessions.map(session => [
                        session.connectionId,
                        session
                    ])
                )

                set(state => ({

                    sessions:
                        startedVersion === eventVersion

                            ? mappedSessions

                            : {
                                ...mappedSessions,
                                ...state.sessions
                            },

                    isLoading: false
                }))

            } catch (error) {

                if (requestVersion !== loadVersion) return

                set({

                    isLoading: false,

                    error: error instanceof Error
                        ? error.message
                        : 'Unable to load database sessions.'
                })
            }
        },

        updateSession: session => {

            eventVersion++

            set(state => ({

                sessions: {

                    ...state.sessions,

                    [session.connectionId]: session
                }
            }))
        },

        connect: async (id, credentials) => {

            if (get().pendingIds.includes(id)) return

            if (get().isConnected(id)) return

            set(state => ({

                pendingIds: [
                    ...state.pendingIds,
                    id
                ]
            }))

            try {

                const session =
                    await databaseService.connection.connect(
                        id,
                        credentials
                    )

                get().updateSession(session)

            } finally {

                set(state => ({

                    pendingIds: state.pendingIds.filter(
                        item => item !== id
                    )
                }))
            }
        },

        disconnect: async id => {

            if (get().pendingIds.includes(id)) return

            set(state => ({

                pendingIds: [
                    ...state.pendingIds,
                    id
                ]
            }))

            try {

                await databaseService.connection.disconnect(id)

                await get().loadSessions()

            } finally {

                set(state => ({

                    pendingIds: state.pendingIds.filter(
                        item => item !== id
                    )
                }))
            }
        },

        getStatus: id => {

            return get().sessions[id]?.status
                ?? 'disconnected'
        },

        isConnected: id => {

            return get().getStatus(id) === 'connected'
        }
    }))