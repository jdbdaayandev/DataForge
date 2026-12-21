import { create } from 'zustand'

import type {
    WorkspaceTab,
    HomeTab,
    QueryTab,
    TabContextMenuState
} from '../types/tab.types'

import type {
    ExplorerNode
} from '@/features/explorer/types/explorer.types'

import { HOME_TAB_ID } from '../utils/tab.utils'

interface QueryOptions {
    connectionId?: string
    databaseName?: string
    sql?: string
}

interface TabsState {

    tabs: WorkspaceTab[]

    activeTabId: string

    queryCounter: number

    contextMenu: TabContextMenuState | null

    setActiveTab: (id: string) => void

    openObject: (node: ExplorerNode) => void

    openQuery: (options?: QueryOptions) => void

    closeTab: (id: string) => void

    closeOtherTabs: (id: string) => void

    closeAllTabs: () => void

    closeTabs: (ids: string[]) => void

    updateQuery: (id: string, sql: string) => void

    setDirty: (id: string, dirty: boolean) => void

    openContextMenu: (
        tabId: string,
        x: number,
        y: number
    ) => void

    closeContextMenu: () => void
}

const homeTab: HomeTab = {

    id: HOME_TAB_ID,

    type: 'home',

    title: 'Home',

    closable: false,

    dirty: false
}

export const useTabsStore = create<TabsState>(
    (set, get) => ({

        tabs: [homeTab],

        activeTabId: HOME_TAB_ID,

        queryCounter: 1,

        contextMenu: null,

        setActiveTab: (id) => {

            if (get().tabs.some(tab => tab.id === id)) {

                set({
                    activeTabId: id
                })
            }
        },

        openObject: (node) => {

            if (
                node.type === 'connection' ||
                node.type === 'database' ||
                node.type === 'schema' ||
                node.type === 'folder'
            ) {
                return
            }

            const id = `object:${node.id}`

            const existing = get().tabs.find(
                tab => tab.id === id
            )

            if (existing) {

                set({
                    activeTabId: id
                })

                return
            }

            const tab: WorkspaceTab = {

                id,

                type: node.type === 'table'
                    ? 'table'
                    : 'object',

                title: node.name,

                closable: true,

                dirty: false,

                node
            }

            set(state => ({

                tabs: [...state.tabs, tab],

                activeTabId: id
            }))
        },

        openQuery: (options = {}) => {

            const counter = get().queryCounter

            const tab: QueryTab = {

                id: `query:${counter}`,

                type: 'query',

                title: `Query ${counter}`,

                closable: true,

                dirty: Boolean(options.sql),

                sql: options.sql ?? '',

                connectionId: options.connectionId,

                databaseName: options.databaseName
            }

            set(state => ({

                tabs: [...state.tabs, tab],

                activeTabId: tab.id,

                queryCounter: counter + 1
            }))
        },

        closeTabs: (ids) => {

            const state = get()

            const targets = state.tabs.filter(tab =>

                tab.closable &&
                ids.includes(tab.id)
            )

            if (targets.length === 0) {
                return
            }

            const dirtyTabs = targets.filter(
                tab => tab.dirty
            )

            if (dirtyTabs.length > 0) {

                const names = dirtyTabs
                    .map(tab => tab.title)
                    .join(', ')

                const confirmed = window.confirm(

                    `Discard unsaved changes in ${names}?`
                )

                if (!confirmed) {
                    return
                }
            }

            const targetIds = new Set(
                targets.map(tab => tab.id)
            )

            const remaining = state.tabs.filter(

                tab => !targetIds.has(tab.id)
            )

            let activeTabId = state.activeTabId

            if (targetIds.has(activeTabId)) {

                const previousIndex =
                    state.tabs.findIndex(
                        tab => tab.id === activeTabId
                    )

                const nextTab =
                    state.tabs
                        .slice(previousIndex + 1)
                        .find(tab => !targetIds.has(tab.id))

                const previousTab =
                    state.tabs
                        .slice(0, previousIndex)
                        .reverse()
                        .find(tab => !targetIds.has(tab.id))

                activeTabId =
                    nextTab?.id ??
                    previousTab?.id ??
                    HOME_TAB_ID
            }

            set({

                tabs: remaining,

                activeTabId,

                contextMenu: null
            })
        },

        closeTab: (id) => {

            get().closeTabs([id])
        },

        closeOtherTabs: (id) => {

            const ids = get().tabs

                .filter(tab =>
                    tab.closable && tab.id !== id
                )

                .map(tab => tab.id)

            get().closeTabs(ids)
        },

        closeAllTabs: () => {

            const ids = get().tabs

                .filter(tab => tab.closable)

                .map(tab => tab.id)

            get().closeTabs(ids)
        },

        updateQuery: (id, sql) => {

            set(state => ({

                tabs: state.tabs.map(tab => {

                    if (
                        tab.id !== id ||
                        tab.type !== 'query'
                    ) {
                        return tab
                    }

                    return {

                        ...tab,

                        sql,

                        dirty: true
                    }
                })
            }))
        },

        setDirty: (id, dirty) => {

            set(state => ({

                tabs: state.tabs.map(tab =>

                    tab.id === id

                        ? { ...tab, dirty }

                        : tab
                )
            }))
        },

        openContextMenu: (tabId, x, y) => {

            set({

                contextMenu: {
                    tabId,
                    x,
                    y
                }
            })
        },

        closeContextMenu: () => {

            set({
                contextMenu: null
            })
        }
    })
)