import { useManualTransactionStore } from '@/features/sql-editor/stores/manual-transaction.store'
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

import {
    HOME_TAB_ID
} from '../utils/tab.utils'

import {
    validateTabClosure
} from '../utils/workspace-lock.utils'

// =========================================
// Types
// =========================================

interface QueryOptions {
    schemaReview?: QueryTab["schemaReview"]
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

    setQueryContext: (id: string, connectionId?: string, databaseName?: string) => void

    setDirty: (id: string, dirty: boolean) => void

    openContextMenu: (
        tabId: string,
        x: number,
        y: number
    ) => void

    closeContextMenu: () => void
}

// =========================================
// Default home tab
// =========================================

const homeTab: HomeTab = {

    id: HOME_TAB_ID,

    type: 'home',

    title: 'Home',

    closable: false,

    dirty: false
}

// =========================================
// Workspace closure protection
// =========================================

function verifyTabClosure(
    tabs: WorkspaceTab[]
): boolean {

    const transactionState = useManualTransactionStore.getState()
    if (tabs.some(tab => tab.type === 'query' && (transactionState.busy || !transactionState.synchronized || transactionState.transactions[tab.id]))) {
        window.alert('Finish active transactions or refresh transaction status before closing query tabs.')
        return false
    }

    const result = validateTabClosure(
        tabs.map(tab => tab.id)
    )

    if (result.allowed) {
        return true
    }

    const blockedNames = tabs

        .filter(tab =>
            result.blockedTabIds.includes(tab.id)
        )

        .map(tab => tab.title)

        .join(', ')

    window.alert(
        `Cannot close: ${blockedNames}\n\n` +
        (
            result.message ??
            'A workspace operation is currently running.'
        )
    )

    return false
}

// =========================================
// Tabs store
// =========================================

export const useTabsStore = create<TabsState>(
    (set, get) => ({

        tabs: [homeTab],

        activeTabId: HOME_TAB_ID,

        queryCounter: 1,

        contextMenu: null,

        // =================================
        // Activate tab
        // =================================

        setActiveTab: (id) => {

            if (
                get().tabs.some(
                    tab => tab.id === id
                )
            ) {

                set({
                    activeTabId: id
                })
            }
        },

        // =================================
        // Open database object
        // =================================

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

        // =================================
        // Open query editor
        // =================================

        openQuery: (options = {}) => {

            const counter =
                get().queryCounter

            const tab: QueryTab = {

                id: `query:${counter}`,

                type: 'query',

                title: `Query ${counter}`,

                closable: true,

                dirty: Boolean(options.sql),

                sql: options.sql ?? '',
                schemaReview: options.schemaReview,

                connectionId:
                    options.connectionId,

                databaseName:
                    options.databaseName
            }

            set(state => ({

                tabs: [...state.tabs, tab],

                activeTabId: tab.id,

                queryCounter: counter + 1
            }))
        },

        // =================================
        // Close multiple tabs
        // =================================

        closeTabs: (ids) => {

            const state = get()

            const requestedIds =
                new Set(ids)

            const targets =
                state.tabs.filter(tab =>

                    tab.closable &&
                    requestedIds.has(tab.id)
                )

            if (targets.length === 0) {
                return
            }

            // -----------------------------
            // 1. Verify workspace locks
            // -----------------------------

            if (!verifyTabClosure(targets)) {

                set({
                    contextMenu: null
                })

                return
            }

            // -----------------------------
            // 2. Check unsaved changes
            // -----------------------------

            const dirtyTabs =
                targets.filter(
                    tab => tab.dirty
                )

            if (dirtyTabs.length > 0) {

                const names = dirtyTabs

                    .map(tab => tab.title)

                    .join(', ')

                const confirmed =
                    window.confirm(
                        `Discard unsaved changes in ${names}?`
                    )

                if (!confirmed) {
                    return
                }
            }

            // -----------------------------
            // 3. Read current workspace
            // -----------------------------

            const latestState = get()

            const targetIds = new Set(
                targets.map(tab => tab.id)
            )

            const latestTargets =
                latestState.tabs.filter(tab =>

                    tab.closable &&
                    targetIds.has(tab.id)
                )

            if (latestTargets.length === 0) {
                return
            }

            // -----------------------------
            // 4. Revalidate workspace locks
            // -----------------------------

            if (!verifyTabClosure(latestTargets)) {

                set({
                    contextMenu: null
                })

                return
            }

            // Reject closure if a target tab
            // changed while confirmation was open.

            const targetsChanged =
                latestTargets.length !== targets.length ||
                latestTargets.some(tab =>
                    !targets.includes(tab)
                )

            if (targetsChanged) {

                window.alert(
                    'The workspace changed during confirmation. Please try closing the tabs again.'
                )

                return
            }

            // -----------------------------
            // 5. Determine remaining tabs
            // -----------------------------

            const closingIds = new Set(
                latestTargets.map(tab => tab.id)
            )

            const remaining =
                latestState.tabs.filter(

                    tab => !closingIds.has(tab.id)
                )

            let activeTabId =
                latestState.activeTabId

            // -----------------------------
            // 6. Resolve next active tab
            // -----------------------------

            if (closingIds.has(activeTabId)) {

                const previousIndex =
                    latestState.tabs.findIndex(
                        tab => tab.id === activeTabId
                    )

                const nextTab =
                    latestState.tabs

                        .slice(previousIndex + 1)

                        .find(tab =>
                            !closingIds.has(tab.id)
                        )

                const previousTab =
                    latestState.tabs

                        .slice(0, previousIndex)

                        .reverse()

                        .find(tab =>
                            !closingIds.has(tab.id)
                        )

                activeTabId =
                    nextTab?.id ??
                    previousTab?.id ??
                    HOME_TAB_ID
            }

            // -----------------------------
            // 7. Apply workspace changes
            // -----------------------------

            set({

                tabs: remaining,

                activeTabId,

                contextMenu: null
            })
        },

        // =================================
        // Close one tab
        // =================================

        closeTab: (id) => {

            get().closeTabs([id])
        },

        // =================================
        // Close other tabs
        // =================================

        closeOtherTabs: (id) => {

            const ids = get().tabs

                .filter(tab =>

                    tab.closable &&
                    tab.id !== id
                )

                .map(tab => tab.id)

            get().closeTabs(ids)
        },

        // =================================
        // Close all tabs
        // =================================

        closeAllTabs: () => {

            const ids = get().tabs

                .filter(tab =>
                    tab.closable
                )

                .map(tab => tab.id)

            get().closeTabs(ids)
        },

        // =================================
        // Update SQL query
        // =================================

        setQueryContext: (id, connectionId, databaseName) => {
            const transactionState = useManualTransactionStore.getState()
            if (transactionState.busy || !transactionState.synchronized || transactionState.transactions[id]) return
            if (!validateTabClosure([id]).allowed) return

            set(state => ({
                tabs: state.tabs.map(tab => {
                    if (tab.id !== id || tab.type !== 'query') return tab
                    if (tab.schemaReview || (tab.connectionId === connectionId && tab.databaseName === databaseName)) return tab
                    return { ...tab, connectionId, databaseName: connectionId ? databaseName : undefined }
                })
            }))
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

        // =================================
        // Update dirty state
        // =================================

        setDirty: (id, dirty) => {

            set(state => ({

                tabs: state.tabs.map(tab =>

                    tab.id === id &&
                    tab.dirty !== dirty

                        ? { ...tab, dirty }

                        : tab
                )
            }))
        },

        // =================================
        // Open context menu
        // =================================

        openContextMenu: (tabId, x, y) => {

            set({

                contextMenu: {
                    tabId,
                    x,
                    y
                }
            })
        },

        // =================================
        // Close context menu
        // =================================

        closeContextMenu: () => {

            set({
                contextMenu: null
            })
        }
    })
)