import {
    useExplorerStore
} from '@/features/explorer/stores/explorer.store'

import {
    findExplorerNode
} from '@/features/explorer/utils/explorer.utils'

import {
    useTabsStore
} from '@/features/workspace/stores/tabs.store'

import {
    useConnectionsStore
} from '@/features/connections/stores/connections.store'

import {
    useConnectionSessionStore
} from '@/features/connections/stores/connection-session.store'

import {
    useNotificationStore
} from '@/features/notifications/stores/notification.store'

import {
    useWorkspaceStore
} from '@/stores/workspace.store'

import type {
    ConnectionStatus
} from '@shared/types/database.types'

export function useStatusBar() {

    const nodes = useExplorerStore(
        state => state.nodes
    )

    const selectedId = useExplorerStore(
        state => state.selectedId
    )

    const tabs = useTabsStore(
        state => state.tabs
    )

    const activeTabId = useTabsStore(
        state => state.activeTabId
    )

    const profiles = useConnectionsStore(
        state => state.connections
    )

    const sessions = useConnectionSessionStore(
        state => state.sessions
    )

    const pendingIds = useConnectionSessionStore(
        state => state.pendingIds
    )

    const statusMessage = useWorkspaceStore(
        state => state.statusMessage
    )

    const unreadCount = useNotificationStore(
        state => state.notifications.filter(
            notification => !notification.read
        ).length
    )

    const selectedNode = selectedId
        ? findExplorerNode(nodes, selectedId)
        : undefined

    const activeTab = tabs.find(
        tab => tab.id === activeTabId
    )

    let connectionId: string | undefined

    let databaseName: string | undefined

    if (activeTab?.type === 'query') {

        connectionId = activeTab.connectionId

        databaseName = activeTab.databaseName

    } else if (
        activeTab?.type === 'table' ||
        activeTab?.type === 'object'
    ) {

        connectionId =
            activeTab.node.connectionId

        databaseName =
            activeTab.node.databaseName
    }

    if (!connectionId && selectedNode) {

        connectionId =
            selectedNode.connectionId ??
            (
                selectedNode.type === 'connection'
                    ? selectedNode.id
                    : undefined
            )

        databaseName =
            selectedNode.databaseName
    }

    const connection = profiles.find(
        profile => profile.id === connectionId
    )

    const session = connectionId
        ? sessions[connectionId]
        : undefined

    const isPending = connectionId
        ? pendingIds.includes(connectionId)
        : false

    const connectionStatus: ConnectionStatus =
        isPending && session?.status !== 'connected'
            ? 'connecting'
            : session?.status ?? 'disconnected'

    const dirtyCount = tabs.filter(
        tab => tab.dirty
    ).length

    return {

        connection,

        connectionStatus,

        databaseName,

        activeTab,

        selectedNode,

        session,

        isPending,

        dirtyCount,

        tabCount: tabs.length,

        unreadCount,

        statusMessage
    }
}