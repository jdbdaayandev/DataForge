import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const SIDEBAR_MIN_WIDTH = 200

export const SIDEBAR_MAX_WIDTH = 480

export const SIDEBAR_DEFAULT_WIDTH = 260

interface WorkspaceState {

    sidebarVisible: boolean

    sidebarWidth: number

    statusMessage: string

    aboutOpen: boolean

    toggleSidebar: () => void

    setSidebarVisible: (visible: boolean) => void

    setSidebarWidth: (width: number) => void

    resetSidebarWidth: () => void

    setStatusMessage: (message: string) => void

    setAboutOpen: (open: boolean) => void
}

export const useWorkspaceStore = create<WorkspaceState>()(

    persist(

        (set) => ({

            sidebarVisible: true,

            sidebarWidth: SIDEBAR_DEFAULT_WIDTH,

            statusMessage: 'Ready',

            aboutOpen: false,

            toggleSidebar: () => {

                set((state) => ({

                    sidebarVisible: !state.sidebarVisible
                }))
            },

            setSidebarVisible: (visible) => {

                set({
                    sidebarVisible: visible
                })
            },

            setSidebarWidth: (width) => {

                if (!Number.isFinite(width)) {
                    return
                }

                set({

                    sidebarWidth: Math.min(

                        SIDEBAR_MAX_WIDTH,

                        Math.max(
                            SIDEBAR_MIN_WIDTH,
                            width
                        )
                    )
                })
            },

            resetSidebarWidth: () => {

                set({

                    sidebarWidth: SIDEBAR_DEFAULT_WIDTH
                })
            },

            setStatusMessage: (message) => {

                set({
                    statusMessage: message
                })
            },

            setAboutOpen: (open) => {

                set({
                    aboutOpen: open
                })
            }
        }),

        {

            name: 'dataforge-workspace',

            partialize: (state) => ({

                sidebarVisible: state.sidebarVisible,

                sidebarWidth: state.sidebarWidth
            })
        }
    )
)