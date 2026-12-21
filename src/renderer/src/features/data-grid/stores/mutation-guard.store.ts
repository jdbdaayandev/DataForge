import { create } from 'zustand'

interface MutationGuardState {

    activeConnections: string[]

    blockedConnections: Record<string, string>

    acquire: (
        connectionId: string
    ) => boolean

    release: (
        connectionId: string
    ) => void

    block: (
        connectionId: string,
        reason: string
    ) => void

    isBlocked: (
        connectionId: string
    ) => boolean
}

export const useMutationGuardStore =
    create<MutationGuardState>((set, get) => ({

        activeConnections: [],

        blockedConnections: {},

        // ---------------------------------
        // Acquire mutation lock
        // ---------------------------------

        acquire: connectionId => {

            const state = get()

            if (
                state.activeConnections.includes(
                    connectionId
                ) ||

                Object.prototype.hasOwnProperty.call(
                    state.blockedConnections,
                    connectionId
                )
            ) {
                return false
            }

            set({

                activeConnections: [
                    ...state.activeConnections,
                    connectionId
                ]
            })

            return true
        },

        // ---------------------------------
        // Release mutation lock
        // ---------------------------------

        release: connectionId => {

            set(state => ({

                activeConnections:
                    state.activeConnections.filter(
                        id => id !== connectionId
                    )
            }))
        },

        // ---------------------------------
        // Block uncertain transactions
        // ---------------------------------

        block: (connectionId, reason) => {

            set(state => ({

                blockedConnections: {

                    ...state.blockedConnections,

                    [connectionId]: reason
                }
            }))
        },

        // ---------------------------------
        // Check verification status
        // ---------------------------------

        isBlocked: connectionId => {

            return Object.prototype.hasOwnProperty.call(
                get().blockedConnections,
                connectionId
            )
        }
    }))