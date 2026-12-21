import { create } from 'zustand'

import type {
    ConnectionProfile
} from '@shared/types/database.types'

import type {
    SupportedEngine,
    ConnectionDialogMode
} from '../types/connection-form.types'

interface ConnectionDialogState {

    isOpen: boolean

    mode: ConnectionDialogMode

    initialEngine: SupportedEngine

    editingConnection: ConnectionProfile | null

    open: (engine?: SupportedEngine) => void

    openEdit: (connection: ConnectionProfile) => void

    close: () => void
}

export const useConnectionDialogStore =
    create<ConnectionDialogState>(set => ({

        isOpen: false,

        mode: 'create',

        initialEngine: 'mysql',

        editingConnection: null,

        open: (engine = 'mysql') => {

            set({
                isOpen: true,
                mode: 'create',
                initialEngine: engine,
                editingConnection: null
            })
        },

        openEdit: connection => {

            if (
                connection.engine !== 'mysql' &&
                connection.engine !== 'mariadb'
            ) {
                return
            }

            set({
                isOpen: true,
                mode: 'edit',
                initialEngine: connection.engine,
                editingConnection: connection
            })
        },

        close: () => {

            set({
                isOpen: false,
                mode: 'create',
                editingConnection: null
            })
        }
    }))