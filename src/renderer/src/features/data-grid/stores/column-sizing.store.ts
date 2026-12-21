import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import type {
    ColumnSizingState
} from '@tanstack/react-table'

interface ColumnSizingStore {
    layouts: Record<string, ColumnSizingState>

    setColumnSizing: (
        gridId: string,
        sizing: ColumnSizingState
    ) => void

    resetColumnSizing: (
        gridId: string
    ) => void

    resetAll: () => void
}

export const useColumnSizingStore =
    create<ColumnSizingStore>()(
        persist(
            set => ({
                layouts: {},

                setColumnSizing: (gridId, sizing) =>
                    set(state => ({
                        layouts: {
                            ...state.layouts,
                            [gridId]: sizing
                        }
                    })),

                resetColumnSizing: gridId =>
                    set(state => {
                        const layouts = {
                            ...state.layouts
                        }

                        delete layouts[gridId]

                        return { layouts }
                    }),

                resetAll: () =>
                    set({
                        layouts: {}
                    })
            }),
            {
                name: 'dataforge-column-sizing',
                version: 1
            }
        )
    )