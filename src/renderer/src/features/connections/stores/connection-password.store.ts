import { create } from 'zustand'

import type {
    ConnectionProfile
} from '@shared/types/database.types'

interface ConnectionPasswordState {

    isOpen: boolean

    connection: ConnectionProfile | null

    open: (
        connection: ConnectionProfile
    ) => void

    close: () => void
}

export const useConnectionPasswordStore =
    create<ConnectionPasswordState>(set => ({

        isOpen: false,

        connection: null,

        open: connection => {

            set({

                isOpen: true,

                connection
            })
        },

        close: () => {

            set({

                isOpen: false,

                connection: null
            })
        }
    }))