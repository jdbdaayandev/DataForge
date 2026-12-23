import DdlViewer, { type DdlViewerTarget } from '@/features/ddl-viewer/DdlViewer'
import EventDesigner, { type EventTarget } from '@/features/event-designer/EventDesigner'
import TriggerDesigner, { type TriggerTarget } from '@/features/trigger-designer/TriggerDesigner'
import FunctionDesigner, { type FunctionTarget } from '@/features/function-designer/FunctionDesigner'
import ProcedureDesigner, { type ProcedureTarget } from '@/features/procedure-designer/ProcedureDesigner'
import DropViewDialog, { type DropViewTarget } from '@/features/view-designer/DropViewDialog'
import ViewPropertiesDialog from '@/features/view-designer/ViewPropertiesDialog'
import AlterViewDesigner, { type AlterViewTarget } from '@/features/view-designer/AlterViewDesigner'
import CreateViewDesigner, { type CreateViewTarget } from '@/features/view-designer/CreateViewDesigner'
import DropTableDialog, { type DropTableTarget } from '@/features/table-management/DropTableDialog'
import TablePropertiesDialog, { type TablePropertiesTarget } from '@/features/table-management/TablePropertiesDialog'
import TruncateTableDialog, { type TruncateTableTarget } from '@/features/table-management/TruncateTableDialog'
import DuplicateTableDialog, { type DuplicateTableTarget } from '@/features/table-management/DuplicateTableDialog'
import RenameTableDialog, { type RenameTableTarget } from '@/features/table-management/RenameTableDialog'
import DatabasePropertiesDialog, { type PropertiesTarget } from '@/features/database-management/DatabasePropertiesDialog'
import { Info } from 'lucide-react'
import DatabaseDesigner, { type DatabaseTarget } from '@/features/database-management/DatabaseDesigner'
import ExistingTableDesigner from '@/features/table-designer/ExistingTableDesigner'
import { useTableDesigner } from '@/features/table-designer/TableDesignerDialog'
import { Database, DatabaseZap } from 'lucide-react'
import {
    useEffect,
    useLayoutEffect,
    useRef,
    useState
} from 'react'

import { createPortal } from 'react-dom'

import {
    Plug,
    Unplug,
    Pencil,
    Trash2,
    Copy,
    RefreshCw,
    FileCode,
    Table2,
    FolderOpen,
    ChevronRight
} from 'lucide-react'

import type { LucideIcon } from 'lucide-react'

import { cn } from '@/lib/utils'

import {
    useConnectionsStore
} from '@/features/connections/stores/connections.store'

import {
    useConnectionSessionStore
} from '@/features/connections/stores/connection-session.store'

import {
    useConnectionDialogStore
} from '@/features/connections/stores/connection-dialog.store'

import {
    requestConnection,
    disconnectConnection
} from '@/features/connections/services/connection-actions'

import {
    useTabsStore
} from '@/features/workspace/stores/tabs.store'

import {
    notify
} from '@/features/notifications/stores/notification.store'

import {
    useWorkspaceStore
} from '@/stores/workspace.store'

import {
    useExplorerStore
} from '../stores/explorer.store'

import {
    explorerService
} from '../services/explorer.service'

import type {
    ExplorerNode
} from '../types/explorer.types'

interface ContextMenuItem {

    label: string

    icon?: LucideIcon

    disabled?: boolean

    danger?: boolean

    separator?: boolean

    action?: () => void | Promise<void>
}

function separator(): ContextMenuItem {

    return {
        label: '',
        separator: true
    }
}

function ensureInactive(id: string): void {

    const store =
        useConnectionSessionStore.getState()

    if (
        store.pendingIds.includes(id) ||
        store.getStatus(id) === 'connected' ||
        store.getStatus(id) === 'connecting'
    ) {

        throw new Error(
            'Disconnect the database connection first.'
        )
    }
}

function getItems(
    node: ExplorerNode,
    openDatabase: (target: DatabaseTarget) => void,
    openProperties: (target: PropertiesTarget) => void,
    openExisting: (target: React.ComponentProps<typeof ExistingTableDesigner>["target"]) => void,
    openRename: (target: RenameTableTarget) => void,
    openDuplicate: (target: DuplicateTableTarget) => void,
    openTruncate: (target: TruncateTableTarget) => void,
    openTableProperties: (target: TablePropertiesTarget) => void,
    openDrop: (target: DropTableTarget) => void,
    openView: (target: CreateViewTarget) => void,
    openAlterView: (target: AlterViewTarget) => void,
    openDropView: (target: DropViewTarget) => void,
    openViewProperties: (target: DropViewTarget) => void,
    openProcedure: (target: ProcedureTarget) => void,
    openFunction: (target: FunctionTarget) => void,
    openTrigger: (target: TriggerTarget) => void,
    openEvent: (target: EventTarget) => void,
    openDdl: (target: DdlViewerTarget) => void
): ContextMenuItem[] {

    const connectionId =
        node.connectionId ??
        (
            node.type === 'connection'
                ? node.id
                : undefined
        )

    const sessionStore =
        useConnectionSessionStore.getState()

    const connected = connectionId
        ? sessionStore.isConnected(connectionId)
        : false

    const busy = connectionId
        ? sessionStore.pendingIds.includes(connectionId) ||
            sessionStore.getStatus(connectionId) === 'connecting'
        : false

    const session = connectionId ? sessionStore.sessions[connectionId] : undefined
    const ready = connected && !busy && typeof session?.connectedAt === 'number' && (session.engine === 'mysql' || session.engine === 'mariadb')
    function requireTarget() {
        const state = useConnectionSessionStore.getState()
        const current = connectionId ? state.sessions[connectionId] : undefined
        if (!connectionId || state.pendingIds.includes(connectionId) || current?.status !== 'connected' || typeof current.connectedAt !== 'number' || current.connectedAt !== session?.connectedAt || (current.engine !== 'mysql' && current.engine !== 'mariadb')) throw new Error('Connection changed. Reopen the context menu.')
        return { connectionId, connectedAt: current.connectedAt }
    }
    function databaseAction(action: DatabaseTarget['action']): void {
        if (action !== 'create' && (node.type !== 'database' || !node.databaseName || node.isSystem)) return
        openDatabase({ ...requireTarget(), action, databaseName: action === 'create' ? undefined : node.databaseName })
    }

    const generateSql: ContextMenuItem = {
        label: 'Generate SQL', icon: FileCode,
        disabled: !ready || !node.databaseName,
        action: () => {
            const databaseName = node.databaseName
            if (!databaseName) return
            const kind = node.type
            if (kind === 'database') openDdl({ ...requireTarget(), object: { kind, databaseName } })
            else if (kind === 'table' || kind === 'view' || kind === 'procedure' || kind === 'function' || kind === 'trigger' || kind === 'event') {
                const objectName = kind === 'table' || kind === 'view' ? node.tableName ?? node.name : node.name
                openDdl({ ...requireTarget(), object: { kind, databaseName, objectName } })
            }
        }
    }

    const copyName: ContextMenuItem = {

        label: 'Copy Name',

        icon: Copy,

        action: async () => {

            await navigator.clipboard.writeText(
                node.name
            )

            useWorkspaceStore
                .getState()
                .setStatusMessage('Name copied')
        }
    }

    const newQuery: ContextMenuItem = {

        label: 'New Query',

        icon: FileCode,

        disabled: !connected || busy,

        action: () => {

            useTabsStore.getState().openQuery({

                connectionId,

                databaseName: node.databaseName
            })
        }
    }

    const openObject: ContextMenuItem = {

        label: 'Open',

        icon: FolderOpen,

        disabled: !connected || busy,

        action: () => {

            useTabsStore.getState().openObject(node)
        }
    }

    const refresh: ContextMenuItem = {

        label: 'Refresh',

        icon: RefreshCw,

        disabled:
            busy ||
            Boolean(node.isLoading) ||
            (
                node.type !== 'connection' &&
                !connected
            ),

        action: async () => {

            await explorerService.refreshNode(node)

            useWorkspaceStore
                .getState()
                .setStatusMessage(
                    `${node.name} refreshed`
                )
        }
    }

    if (node.type === 'connection') {

        const id = node.connectionId ?? node.id

        const profile = useConnectionsStore
            .getState()
            .connections
            .find(item => item.id === id)

        return [

            {
                label: 'Connect',
                icon: Plug,
                disabled: !profile || connected || busy,
                action: () => requestConnection(id)
            },

            {
                label: 'Disconnect',
                icon: Unplug,
                disabled: !connected || busy,
                action: () => disconnectConnection(id)
            },

            separator(),

            { label: 'New Database', icon: Database, disabled: !ready, action: () => databaseAction('create') },

            newQuery,

            refresh,

            separator(),

            {
                label: 'Edit Connection',
                icon: Pencil,
                disabled: !profile || connected || busy,
                action: () => {

                    ensureInactive(id)

                    if (profile) {

                        useConnectionDialogStore
                            .getState()
                            .openEdit(profile)
                    }
                }
            },

            copyName,

            separator(),

            {
                label: 'Delete Connection',
                icon: Trash2,
                danger: true,
                disabled: !profile || connected || busy,
                action: async () => {

                    if (!profile) return

                    ensureInactive(id)

                    const confirmed = window.confirm(
                        `Delete "${profile.name}"?\n\n` +
                        'This removes the saved profile and credentials. ' +
                        'The actual database will not be deleted.'
                    )

                    if (!confirmed) return

                    ensureInactive(id)

                    const deleted =
                        await useConnectionsStore
                            .getState()
                            .deleteConnection(id)

                    if (!deleted) {

                        throw new Error(
                            'Connection profile was not found.'
                        )
                    }

                    await useConnectionSessionStore
                        .getState()
                        .loadSessions()

                    notify({

                        type: 'success',

                        title: 'Connection deleted',

                        message:
                            `${profile.name} was removed.`
                    })

                    useWorkspaceStore
                        .getState()
                        .setStatusMessage(
                            'Connection deleted'
                        )
                }
            }
        ]
    }

    if (
        node.type === 'database' ||
        node.type === 'schema'
    ) {

        return [

            newQuery,

            refresh,

            separator(),

            {
                label: 'New Table',
                icon: Table2,
                disabled: !ready || !node.databaseName || Boolean(node.isSystem),
                action: () => { if (node.databaseName && !node.isSystem && !useTableDesigner.getState().target) useTableDesigner.getState().open({ ...requireTarget(), databaseName: node.databaseName }) }
            },

            { label: 'Procedure Designer', icon: FileCode, disabled: !ready || !node.databaseName || Boolean(node.isSystem), action: () => { if (node.databaseName && !node.isSystem) openProcedure({ ...requireTarget(), databaseName: node.databaseName }) } },
            { label: 'Function Designer', icon: FileCode, disabled: !ready || !node.databaseName || Boolean(node.isSystem), action: () => { if (node.databaseName && !node.isSystem) openFunction({ ...requireTarget(), databaseName: node.databaseName }) } },
            { label: 'Trigger Designer', icon: FileCode, disabled: !ready || !node.databaseName || Boolean(node.isSystem), action: () => { if (node.databaseName && !node.isSystem) openTrigger({ ...requireTarget(), databaseName: node.databaseName }) } },
            { label: 'Event Designer', icon: FileCode, disabled: !ready || !node.databaseName || Boolean(node.isSystem), action: () => { if (node.databaseName && !node.isSystem) openEvent({ ...requireTarget(), databaseName: node.databaseName }) } },

            { label: 'New View', icon: FileCode, disabled: !ready || !node.databaseName || Boolean(node.isSystem), action: () => { if (node.databaseName && !node.isSystem) openView({ ...requireTarget(), databaseName: node.databaseName }) } },

            ...(node.type === 'database' ? [
                { label: 'Alter Database', icon: DatabaseZap, disabled: !ready || !node.databaseName || Boolean(node.isSystem), action: () => databaseAction('alter') },
                { label: 'Drop Database', icon: Trash2, danger: true, disabled: !ready || !node.databaseName || Boolean(node.isSystem), action: () => databaseAction('drop') }
            ] : []),
            {
                label: 'Database Properties',
                icon: Info,
                disabled: !ready || node.type !== 'database' || !node.databaseName,
                action: () => { if (node.type === 'database' && node.databaseName) openProperties({ ...requireTarget(), databaseName: node.databaseName }) }
            },

            ...(node.type === 'database' ? [generateSql] : []),
            copyName
        ]
    }

    if (
        node.type === 'table' ||
        node.type === 'view'
    ) {

        return [

            openObject,

            newQuery,

            refresh,

            separator(),

            {
                label: node.type === 'table'
                    ? 'Design Table'
                    : 'Design View',

                icon: Pencil,

                disabled: !ready || !node.databaseName || Boolean(node.isSystem),
                action: () => { if (!node.databaseName || node.isSystem) return; if (node.type === 'table') openExisting({ ...requireTarget(), databaseName: node.databaseName, tableName: node.tableName ?? node.name }); else openAlterView({ ...requireTarget(), databaseName: node.databaseName, viewName: node.tableName ?? node.name }) }
            },

            ...(node.type === 'table' ? [{
                label: 'Rename Table', icon: Pencil,
                disabled: !ready || !node.databaseName || Boolean(node.isSystem),
                action: () => { if (node.databaseName && !node.isSystem) openRename({ ...requireTarget(), databaseName: node.databaseName, tableName: node.tableName ?? node.name }) }
            }, {
                label: 'Duplicate Table', icon: Copy,
                disabled: !ready || !node.databaseName || Boolean(node.isSystem),
                action: () => { if (node.databaseName && !node.isSystem) openDuplicate({ ...requireTarget(), databaseName: node.databaseName, tableName: node.tableName ?? node.name }) }
            }, {
                label: 'Truncate Table', icon: Trash2, danger: true,
                disabled: !ready || !node.databaseName || Boolean(node.isSystem),
                action: () => { if (node.databaseName && !node.isSystem) openTruncate({ ...requireTarget(), databaseName: node.databaseName, tableName: node.tableName ?? node.name }) }
            }, {
                label: 'Table Properties', icon: Info,
                disabled: !ready || !node.databaseName,
                action: () => { if (node.databaseName) openTableProperties({ ...requireTarget(), databaseName: node.databaseName, tableName: node.tableName ?? node.name }) }
            }] : [{
                label: 'View Properties', icon: Info,
                disabled: !ready || !node.databaseName,
                action: () => { if (node.databaseName) openViewProperties({ ...requireTarget(), databaseName: node.databaseName, viewName: node.tableName ?? node.name }) }
            }]),
            generateSql,

            copyName,

            separator(),

            {
                label: node.type === 'table'
                    ? 'Drop Table'
                    : 'Drop View',

                icon: Trash2,

                danger: true,

                disabled: !ready || !node.databaseName || Boolean(node.isSystem),
                action: () => { if (!node.databaseName || node.isSystem) return; if (node.type === 'table') openDrop({ ...requireTarget(), databaseName: node.databaseName, tableName: node.tableName ?? node.name }); else openDropView({ ...requireTarget(), databaseName: node.databaseName, viewName: node.tableName ?? node.name }) }
            }
        ]
    }

    if (node.type === 'folder') {

        return [
            ...(node.folderType === 'views' ? [{ label: 'New View', icon: FileCode, disabled: !ready || !node.databaseName || Boolean(node.isSystem), action: () => { if (node.databaseName && !node.isSystem) openView({ ...requireTarget(), databaseName: node.databaseName }) } },] : []),

            {
                label: 'Expand / Collapse',
                icon: ChevronRight,
                action: () => {

                    useExplorerStore
                        .getState()
                        .toggleExpanded(node.id)
                }
            },

            refresh,

            copyName
        ]
    }

    return [

        openObject,

        ...(['procedure', 'function', 'trigger', 'event'].includes(node.type) ? [generateSql] : []),

        refresh,

        copyName
    ]
}

export default function ExplorerContextMenu(): React.JSX.Element | null {

    const contextMenu = useExplorerStore(
        state => state.contextMenu
    )

    const close = useExplorerStore(
        state => state.closeContextMenu
    )

    useConnectionSessionStore(
        state => state.sessions
    )

    useConnectionSessionStore(
        state => state.pendingIds
    )

    useConnectionsStore(
        state => state.connections
    )

    const menuRef =
        useRef<HTMLDivElement>(null)

    const [position, setPosition] = useState({

        x: 0,

        y: 0
    })

    useLayoutEffect(() => {

        if (!contextMenu || !menuRef.current) return

        const rect =
            menuRef.current.getBoundingClientRect()

        setPosition({

            x: Math.max(
                4,
                Math.min(
                    contextMenu.x,
                    window.innerWidth - rect.width - 4
                )
            ),

            y: Math.max(
                4,
                Math.min(
                    contextMenu.y,
                    window.innerHeight - rect.height - 4
                )
            )
        })

    }, [contextMenu])

    useEffect(() => {

        if (!contextMenu) return

        function handlePointerDown(
            event: PointerEvent
        ): void {

            if (
                event.target instanceof Node &&
                !menuRef.current?.contains(event.target)
            ) {

                close()
            }
        }

        function handleKeyDown(
            event: KeyboardEvent
        ): void {

            if (event.key === 'Escape') {

                close()
            }
        }

        window.addEventListener(
            'pointerdown',
            handlePointerDown
        )

        window.addEventListener(
            'keydown',
            handleKeyDown
        )

        window.addEventListener('blur', close)

        window.addEventListener('resize', close)

        return () => {

            window.removeEventListener(
                'pointerdown',
                handlePointerDown
            )

            window.removeEventListener(
                'keydown',
                handleKeyDown
            )

            window.removeEventListener('blur', close)

            window.removeEventListener('resize', close)
        }

    }, [contextMenu, close])

    const [databaseTarget, setDatabaseTarget] = useState<DatabaseTarget | null>(null)
    const [existingTarget, setExistingTarget] = useState<React.ComponentProps<typeof ExistingTableDesigner>['target'] | null>(null)
    const [propertiesTarget, setPropertiesTarget] = useState<PropertiesTarget | null>(null)
    const [renameTarget, setRenameTarget] = useState<RenameTableTarget | null>(null)
    const [duplicateTarget, setDuplicateTarget] = useState<DuplicateTableTarget | null>(null)
    const [truncateTarget, setTruncateTarget] = useState<TruncateTableTarget | null>(null)
    const [tablePropertiesTarget, setTablePropertiesTarget] = useState<TablePropertiesTarget | null>(null)
    const [dropTarget, setDropTarget] = useState<DropTableTarget | null>(null)
    const [viewTarget, setViewTarget] = useState<CreateViewTarget | null>(null)
    const [alterViewTarget, setAlterViewTarget] = useState<AlterViewTarget | null>(null)
    const [dropViewTarget, setDropViewTarget] = useState<DropViewTarget | null>(null)
    const [viewPropertiesTarget, setViewPropertiesTarget] = useState<DropViewTarget | null>(null)
    const [procedureTarget, setProcedureTarget] = useState<ProcedureTarget | null>(null)
    const [functionTarget, setFunctionTarget] = useState<FunctionTarget | null>(null)
    const [triggerTarget, setTriggerTarget] = useState<TriggerTarget | null>(null)
    const [eventTarget, setEventTarget] = useState<EventTarget | null>(null)
    const [ddlTarget, setDdlTarget] = useState<DdlViewerTarget | null>(null)
    const dialogs = <>{ddlTarget && <DdlViewer target={ddlTarget} onClose={() => setDdlTarget(null)} />}{eventTarget && <EventDesigner target={eventTarget} onClose={() => setEventTarget(null)} />}{triggerTarget && <TriggerDesigner target={triggerTarget} onClose={() => setTriggerTarget(null)} />}{functionTarget && <FunctionDesigner target={functionTarget} onClose={() => setFunctionTarget(null)} />}{procedureTarget && <ProcedureDesigner target={procedureTarget} onClose={() => setProcedureTarget(null)} />}{dropViewTarget && <DropViewDialog target={dropViewTarget} onClose={() => setDropViewTarget(null)} />}{viewPropertiesTarget && <ViewPropertiesDialog target={viewPropertiesTarget} onClose={() => setViewPropertiesTarget(null)} />}{alterViewTarget && <AlterViewDesigner target={alterViewTarget} onClose={() => setAlterViewTarget(null)} />}{viewTarget && <CreateViewDesigner target={viewTarget} onClose={() => setViewTarget(null)} />}{dropTarget && <DropTableDialog target={dropTarget} onClose={() => setDropTarget(null)} />}{tablePropertiesTarget && <TablePropertiesDialog target={tablePropertiesTarget} onClose={() => setTablePropertiesTarget(null)} />}{truncateTarget && <TruncateTableDialog target={truncateTarget} onClose={() => setTruncateTarget(null)} />}{duplicateTarget && <DuplicateTableDialog target={duplicateTarget} onClose={() => setDuplicateTarget(null)} />}{renameTarget && <RenameTableDialog target={renameTarget} onClose={() => setRenameTarget(null)} />}{propertiesTarget && <DatabasePropertiesDialog target={propertiesTarget} onClose={() => setPropertiesTarget(null)} />}{databaseTarget && <DatabaseDesigner target={databaseTarget} onClose={() => setDatabaseTarget(null)} />}{existingTarget && <ExistingTableDesigner target={existingTarget} onClose={() => setExistingTarget(null)} />}</>
    if (!contextMenu) return dialogs

    const items = getItems(contextMenu.node, setDatabaseTarget, setPropertiesTarget, setExistingTarget, setRenameTarget, setDuplicateTarget, setTruncateTarget, setTablePropertiesTarget, setDropTarget, setViewTarget, setAlterViewTarget, setDropViewTarget, setViewPropertiesTarget, setProcedureTarget, setFunctionTarget, setTriggerTarget, setEventTarget, setDdlTarget)

    async function handleAction(
        item: ContextMenuItem
    ): Promise<void> {

        if (item.disabled) return

        close()

        try {

            await item.action?.()

        } catch (error) {

            notify({

                type: 'error',

                title: `${item.label} failed`,

                message: error instanceof Error
                    ? error.message
                    : 'Unable to complete the operation.'
            })
        }
    }

    return <>{dialogs}{createPortal(

        <div
            ref={menuRef}
            role="menu"
            style={{
                left: position.x,
                top: position.y
            }}
            className="fixed z-[100] min-w-[210px] rounded-md border border-border bg-background p-1 shadow-xl"
        >

            {items.map((item, index) => {

                if (item.separator) {

                    return (

                        <div
                            key={`separator-${index}`}
                            className="my-1 border-t border-border"
                        />

                    )
                }

                const Icon = item.icon

                return (

                    <button
                        key={`${item.label}-${index}`}
                        type="button"
                        role="menuitem"
                        disabled={item.disabled}
                        onClick={() => {
                            void handleAction(item)
                        }}
                        className={cn(

                            'flex w-full items-center gap-2',

                            'rounded px-3 py-2 text-left text-xs',

                            'hover:bg-secondary',

                            'disabled:opacity-40',

                            item.danger && 'text-danger'
                        )}
                    >

                        {Icon

                            ? <Icon size={15} />

                            : <span className="size-[15px]" />
                        }

                        {item.label}

                    </button>

                )
            })}

        </div>,

        document.body
    )}</>
}