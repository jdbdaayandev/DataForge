import { useTableDesigner } from '@/features/table-designer/TableDesignerDialog'
import {
    Plug,
    Unplug,
    FolderOpen,
    FileCode,
    Save,
    Settings,
    LogOut,
    Undo2,
    Redo2,
    Scissors,
    Copy,
    Clipboard,
    MousePointer2,
    PanelLeft,
    Sun,
    Moon,
    Monitor,
    RefreshCw,
    Table2,
    Network,
    Archive,
    ArchiveRestore,
    Upload,
    Download,
    Minus,
    Square,
    BookOpen,
    Info
} from 'lucide-react'

import type {
    Command,
    CommandId
} from './command.types'

import {
    useThemeStore
} from '@/stores/theme.store'

import {
    useWorkspaceStore
} from '@/stores/workspace.store'

import {
    useTabsStore
} from '@/features/workspace/stores/tabs.store'

import {
    notify
} from '@/features/notifications/stores/notification.store'

import {
    usePreferencesStore
} from '@/features/preferences/stores/preferences.store'

import {
    useConnectionDialogStore
} from '@/features/connections/stores/connection-dialog.store'

import {
    useConnectionSessionStore
} from '@/features/connections/stores/connection-session.store'

import {
    requestConnection,
    disconnectConnection
} from '@/features/connections/services/connection-actions'

import {
    useExplorerStore
} from '@/features/explorer/stores/explorer.store'

import {
    findExplorerNode
} from '@/features/explorer/utils/explorer.utils'

import {
    explorerService
} from '@/features/explorer/services/explorer.service'

function unavailable(): void {
    // Reserved for future implementation.
}

function setStatus(message: string): void {

    useWorkspaceStore
        .getState()
        .setStatusMessage(message)
}

function getSelectedNode() {

    const { nodes, selectedId } =
        useExplorerStore.getState()

    return selectedId
        ? findExplorerNode(nodes, selectedId)
        : undefined
}

function getSelectedConnectionId(): string | undefined {

    const node = getSelectedNode()

    if (!node) return undefined

    return node.connectionId ??
        (
            node.type === 'connection'
                ? node.id
                : undefined
        )
}

function requireSelectedConnection(): string {

    const id = getSelectedConnectionId()

    if (!id) {

        throw new Error(
            'Select a connection in the explorer first.'
        )
    }

    return id
}

export const commands: Record<CommandId, Command> = {

    'connection.new': {
        id: 'connection.new',
        label: 'New Connection',
        icon: Plug,
        shortcut: 'Ctrl+Shift+N',
        enabled: true,
        execute: () => {
            useConnectionDialogStore.getState().open()
        }
    },

    'connection.open': {
        id: 'connection.open',
        label: 'Open Connection',
        icon: FolderOpen,
        shortcut: 'Ctrl+O',
        enabled: false,
        execute: unavailable
    },

    'connection.connect': {
        id: 'connection.connect',
        label: 'Connect',
        icon: Plug,
        enabled: true,
        execute: async () => {
            await requestConnection(
                requireSelectedConnection()
            )
        }
    },

    'connection.disconnect': {
        id: 'connection.disconnect',
        label: 'Disconnect',
        icon: Unplug,
        enabled: true,
        execute: async () => {

            const id = requireSelectedConnection()

            if (
                !useConnectionSessionStore
                    .getState()
                    .isConnected(id)
            ) {
                throw new Error(
                    'The selected connection is not connected.'
                )
            }

            await disconnectConnection(id)
        }
    },

    'query.new': {
        id: 'query.new',
        label: 'New Query',
        icon: FileCode,
        shortcut: 'Ctrl+N',
        enabled: true,
        execute: () => {

            const node = getSelectedNode()

            const id = getSelectedConnectionId()

            const connected = id
                ? useConnectionSessionStore
                    .getState()
                    .isConnected(id)
                : false

            useTabsStore.getState().openQuery({
                connectionId: connected ? id : undefined,
                databaseName: connected
                    ? node?.databaseName
                    : undefined
            })

            setStatus('New query opened')
        }
    },

    'file.save': {
        id: 'file.save',
        label: 'Save',
        icon: Save,
        shortcut: 'Ctrl+S',
        enabled: false,
        execute: unavailable
    },

    'app.preferences': {
        id: 'app.preferences',
        label: 'Preferences',
        icon: Settings,
        shortcut: 'Ctrl+,',
        enabled: true,
        execute: () => {
            usePreferencesStore
                .getState()
                .openPreferences()
        }
    },

    'app.exit': {
        id: 'app.exit',
        label: 'Exit',
        icon: LogOut,
        shortcut: 'Alt+F4',
        enabled: true,
        execute: () => {
            return window.dataforge.window.close()
        }
    },

    'edit.undo': {
        id: 'edit.undo',
        label: 'Undo',
        icon: Undo2,
        shortcut: 'Ctrl+Z',
        enabled: false,
        execute: unavailable
    },

    'edit.redo': {
        id: 'edit.redo',
        label: 'Redo',
        icon: Redo2,
        shortcut: 'Ctrl+Y',
        enabled: false,
        execute: unavailable
    },

    'edit.cut': {
        id: 'edit.cut',
        label: 'Cut',
        icon: Scissors,
        shortcut: 'Ctrl+X',
        enabled: false,
        execute: unavailable
    },

    'edit.copy': {
        id: 'edit.copy',
        label: 'Copy',
        icon: Copy,
        shortcut: 'Ctrl+C',
        enabled: false,
        execute: unavailable
    },

    'edit.paste': {
        id: 'edit.paste',
        label: 'Paste',
        icon: Clipboard,
        shortcut: 'Ctrl+V',
        enabled: false,
        execute: unavailable
    },

    'edit.selectAll': {
        id: 'edit.selectAll',
        label: 'Select All',
        icon: MousePointer2,
        shortcut: 'Ctrl+A',
        enabled: false,
        execute: unavailable
    },

    'view.toggleSidebar': {
        id: 'view.toggleSidebar',
        label: 'Toggle Sidebar',
        icon: PanelLeft,
        shortcut: 'Ctrl+B',
        enabled: true,
        execute: () => {
            useWorkspaceStore
                .getState()
                .toggleSidebar()
        }
    },

    'view.lightTheme': {
        id: 'view.lightTheme',
        label: 'Light Theme',
        icon: Sun,
        enabled: true,
        execute: () => {
            useThemeStore.getState().setTheme('light')
            setStatus('Light theme enabled')
        }
    },

    'view.darkTheme': {
        id: 'view.darkTheme',
        label: 'Dark Theme',
        icon: Moon,
        enabled: true,
        execute: () => {
            useThemeStore.getState().setTheme('dark')
            setStatus('Dark theme enabled')
        }
    },

    'view.systemTheme': {
        id: 'view.systemTheme',
        label: 'System Theme',
        icon: Monitor,
        enabled: true,
        execute: () => {
            useThemeStore.getState().setTheme('system')
            setStatus('System theme enabled')
        }
    },

    'database.refresh': {
        id: 'database.refresh',
        label: 'Refresh',
        icon: RefreshCw,
        shortcut: 'F5',
        enabled: true,
        execute: () => {
            return explorerService.refreshSelected()
        }
    },

    'table.new': {
        id: 'table.new',
        label: 'New Table',
        icon: Table2,
        enabled: true,
        execute: () => {
            const node = getSelectedNode()
            const id = requireSelectedConnection()
            const state = useConnectionSessionStore.getState()
            const session = state.sessions[id]
            if (!node?.databaseName || !session || session.status !== 'connected' || state.pendingIds.includes(id) || typeof session.connectedAt !== 'number') throw new Error('Select a database in a connected session first.')
            if (session.engine !== 'mysql' && session.engine !== 'mariadb') throw new Error('Table designer currently supports MySQL and MariaDB only.')
            if (!useTableDesigner.getState().target) useTableDesigner.getState().open({ connectionId: id, databaseName: node.databaseName, connectedAt: session.connectedAt })
        }
    },

    'tools.erd': {
        id: 'tools.erd',
        label: 'ERD Designer',
        icon: Network,
        enabled: false,
        execute: unavailable
    },

    'tools.backup': {
        id: 'tools.backup',
        label: 'Backup Database',
        icon: Archive,
        enabled: false,
        execute: unavailable
    },

    'tools.restore': {
        id: 'tools.restore',
        label: 'Restore Database',
        icon: ArchiveRestore,
        enabled: false,
        execute: unavailable
    },

    'tools.import': {
        id: 'tools.import',
        label: 'Import Data',
        icon: Upload,
        enabled: false,
        execute: unavailable
    },

    'tools.export': {
        id: 'tools.export',
        label: 'Export Data',
        icon: Download,
        enabled: false,
        execute: unavailable
    },

    'window.minimize': {
        id: 'window.minimize',
        label: 'Minimize',
        icon: Minus,
        enabled: true,
        execute: () => {
            return window.dataforge.window.minimize()
        }
    },

    'window.maximize': {
        id: 'window.maximize',
        label: 'Maximize / Restore',
        icon: Square,
        enabled: true,
        execute: async () => {
            await window.dataforge.window.maximize()
        }
    },

    'help.documentation': {
        id: 'help.documentation',
        label: 'Documentation',
        icon: BookOpen,
        enabled: false,
        execute: unavailable
    },

    'help.about': {
        id: 'help.about',
        label: 'About DataForge',
        icon: Info,
        enabled: true,
        execute: () => {
            useWorkspaceStore
                .getState()
                .setAboutOpen(true)
        }
    }
}

export function getCommand(
    id: CommandId
): Command {

    return commands[id]
}

export async function executeCommand(
    id: CommandId
): Promise<void> {

    const command = getCommand(id)

    if (!command || command.enabled === false) {

        return
    }

    try {

        await command.execute()

    } catch (error) {

        const message = error instanceof Error
            ? error.message
            : 'Command execution failed.'

        setStatus(message)

        notify({

            type: 'error',

            title: `${command.label} failed`,

            message
        })
    }
}