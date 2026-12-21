import {
    ChevronRight,
    ChevronDown,
    LoaderCircle,
    RefreshCw,
    AlertCircle,
    KeyRound
} from 'lucide-react'

import { cn } from '@/lib/utils'

import {
    useExplorerStore
} from '../stores/explorer.store'

import {
    useMetadataStore
} from '../stores/metadata.store'

import {
    useStructureStore
} from '../stores/structure.store'

import {
    getNodeIcon,
    getNodeColor
} from '../utils/explorer.utils'

import {
    useConnectionSessionStore
} from '@/features/connections/stores/connection-session.store'

import {
    requestConnection
} from '@/features/connections/services/connection-actions'

import {
    useTabsStore
} from '@/features/workspace/stores/tabs.store'

import {
    useWorkspaceStore
} from '@/stores/workspace.store'

import type {
    ExplorerNode
} from '../types/explorer.types'

interface ExplorerTreeNodeProps {

    node: ExplorerNode

    depth?: number

    level?: number

    isSearching?: boolean

    searching?: boolean
}

export default function ExplorerTreeNode({

    node,

    depth,

    level,

    isSearching,

    searching

}: ExplorerTreeNodeProps): React.JSX.Element {

    const currentDepth =
        depth ?? level ?? 0

    const searchMode =
        isSearching ?? searching ?? false

    const expandedIds =
        useExplorerStore(
            state => state.expandedIds
        )

    const selectedId =
        useExplorerStore(
            state => state.selectedId
        )

    const selectNode =
        useExplorerStore(
            state => state.selectNode
        )

    const toggleExpanded =
        useExplorerStore(
            state => state.toggleExpanded
        )

    const openContextMenu =
        useExplorerStore(
            state => state.openContextMenu
        )

    const connectionId =
        node.connectionId

    const session =
        useConnectionSessionStore(
            state => connectionId
                ? state.sessions[connectionId]
                : undefined
        )

    const pending =
        useConnectionSessionStore(
            state => connectionId
                ? state.pendingIds.includes(
                    connectionId
                )
                : false
        )

    const connected =
        session?.status === 'connected'

    const expandable =
        node.children !== undefined

    const expanded =

        expandable &&

        (

            searchMode ||

            expandedIds.includes(node.id)
        )

    const selected =
        selectedId === node.id

    const Icon =

        node.column?.primaryKey

            ? KeyRound

            : getNodeIcon(
                node.type,
                expanded
            )

    const canRefresh =

        connected &&

        !pending &&

        (

            node.type === 'connection' ||

            node.type === 'database' ||

            node.type === 'table' ||

            node.type === 'view'
        )

    async function loadMetadata(
        force = false
    ): Promise<void> {

        if (
            !connectionId ||
            !connected ||
            pending
        ) return

        switch (node.type) {

            case 'connection':

                await useMetadataStore
                    .getState()
                    .loadDatabases(
                        connectionId,
                        force
                    )

                break

            case 'database':

                if (node.databaseName) {

                    await useMetadataStore
                        .getState()
                        .loadTables(

                            connectionId,

                            node.databaseName,

                            force
                        )
                }

                break

            case 'table':
            case 'view':

                if (node.databaseName) {

                    await useStructureStore
                        .getState()
                        .loadStructure(

                            connectionId,

                            {

                                databaseName:
                                    node.databaseName,

                                schemaName:
                                    node.schemaName,

                                tableName:
                                    node.tableName ??
                                    node.name
                            },

                            force
                        )
                }

                break
        }
    }

    function handleSelect(): void {

        selectNode(node.id)

        const message =
            node.column

                ? `${node.column.name}: ${node.column.columnType}`

                : node.name

        useWorkspaceStore
            .getState()
            .setStatusMessage(message)
    }

    function handleExpand(): void {

        if (!expandable) return

        if (
            node.type === 'connection' &&
            !connected
        ) {

            if (connectionId && !pending) {

                void requestConnection(
                    connectionId
                )
            }

            return
        }

        if (pending) return

        toggleExpanded(node.id)

        if (!expanded) {

            void loadMetadata()
        }
    }

    function handleActivate(): void {

        if (
            node.type === 'connection' ||
            node.type === 'database' ||
            node.type === 'schema' ||
            node.type === 'folder'
        ) {

            handleExpand()

            return
        }

        if (
            node.type === 'column' ||
            node.type === 'index' ||
            node.type === 'foreignKey'
        ) {

            return
        }

        if (connected && !pending) {

            useTabsStore
                .getState()
                .openObject(node)
        }
    }

    const statusColor =

        node.status === 'connected'

            ? 'bg-success'

            : node.status === 'error'

                ? 'bg-danger'

                : node.status === 'connecting'

                    ? 'bg-warning'

                    : 'bg-muted'

    return (

        <div
            role="treeitem"
            aria-selected={selected}
            aria-expanded={
                expandable
                    ? expanded
                    : undefined
            }
        >

            <div
                tabIndex={0}
                onClick={handleSelect}
                onDoubleClick={handleActivate}
                onContextMenu={event => {

                    event.preventDefault()

                    event.stopPropagation()

                    openContextMenu(

                        node,

                        event.clientX,

                        event.clientY
                    )
                }}
                onKeyDown={event => {

                    if (
                        event.target !==
                        event.currentTarget
                    ) return

                    if (event.key === 'Enter') {

                        event.preventDefault()

                        handleActivate()
                    }

                    if (
                        event.key === 'ArrowRight' &&
                        !expanded
                    ) {

                        event.preventDefault()

                        handleExpand()
                    }

                    if (
                        event.key === 'ArrowLeft' &&
                        expanded
                    ) {

                        event.preventDefault()

                        handleExpand()
                    }
                }}
                title={

                    node.column

                        ? `${node.name}: ${node.column.columnType}`

                        : node.name
                }
                style={{
                    paddingLeft:
                        currentDepth * 14 + 4
                }}
                className={cn(

                    'group flex h-7 cursor-default select-none items-center gap-1 pr-2 text-xs outline-none',

                    selected

                        ? 'bg-selection text-selection-text'

                        : 'hover:bg-secondary'
                )}
            >

                {/* Expand Arrow */}

                {expandable ? (

                    <button
                        type="button"
                        aria-label={
                            expanded
                                ? 'Collapse'
                                : 'Expand'
                        }
                        onClick={event => {

                            event.stopPropagation()

                            handleExpand()
                        }}
                        onDoubleClick={event =>
                            event.stopPropagation()
                        }
                        className="flex size-4 shrink-0 items-center justify-center rounded hover:bg-border"
                    >

                        {expanded ? (

                            <ChevronDown size={13}/>

                        ) : (

                            <ChevronRight size={13}/>

                        )}

                    </button>

                ) : (

                    <span className="size-4 shrink-0"/>

                )}

                {/* Object Icon */}

                {node.isLoading ? (

                    <LoaderCircle
                        size={14}
                        className="shrink-0 animate-spin text-primary"
                    />

                ) : (

                    <Icon
                        size={14}
                        className={cn(

                            'shrink-0',

                            node.column?.primaryKey

                                ? 'text-warning'

                                : getNodeColor(node.type)
                        )}
                    />

                )}

                {/* Object Name */}

                <span className="min-w-0 truncate">

                    {node.name}

                </span>

                {/* Column Data Type */}

                {node.column && (

                    <span className="min-w-0 truncate font-mono text-[10px] text-muted">

                        {node.column.columnType}

                    </span>

                )}

                <span className="flex-1"/>

                {/* Refresh */}

                {canRefresh && (

                    <button
                        type="button"
                        title="Refresh metadata"
                        disabled={node.isLoading}
                        onClick={event => {

                            event.stopPropagation()

                            void loadMetadata(true)
                        }}
                        onDoubleClick={event =>
                            event.stopPropagation()
                        }
                        className="shrink-0 rounded p-1 opacity-0 hover:bg-border focus:opacity-100 group-hover:opacity-100 disabled:opacity-40"
                    >

                        <RefreshCw size={12}/>

                    </button>

                )}

                {/* Connection Status */}

                {node.type === 'connection' && (

                    <span
                        className={cn(

                            'size-2 shrink-0 rounded-full',

                            statusColor
                        )}
                    />

                )}

            </div>

            {/* Child Nodes */}

            {expanded && (

                <div role="group">

                    {node.isLoading ? (

                        <div
                            style={{
                                paddingLeft:
                                    (currentDepth + 1) *
                                    14 + 20
                            }}
                            className="flex h-7 items-center gap-2 text-xs text-muted"
                        >

                            <LoaderCircle
                                size={12}
                                className="animate-spin"
                            />

                            Loading...

                        </div>

                    ) : node.error ? (

                        <div
                            style={{
                                paddingLeft:
                                    (currentDepth + 1) *
                                    14 + 20
                            }}
                            className="flex flex-col gap-1 py-2 pr-2 text-xs"
                        >

                            <div className="flex items-start gap-1 text-danger">

                                <AlertCircle
                                    size={13}
                                    className="shrink-0"
                                />

                                <span className="break-words">

                                    {node.error}

                                </span>

                            </div>

                            <button
                                type="button"
                                onClick={() =>
                                    void loadMetadata(true)
                                }
                                className="self-start text-primary hover:underline"
                            >

                                Retry

                            </button>

                        </div>

                    ) : node.children?.length ? (

                        node.children.map(child => (

                            <ExplorerTreeNode
                                key={child.id}
                                node={child}
                                depth={currentDepth + 1}
                                isSearching={searchMode}
                            />

                        ))

                    ) : (

                        <div
                            style={{
                                paddingLeft:
                                    (currentDepth + 1) *
                                    14 + 20
                            }}
                            className="py-1.5 text-xs text-muted"
                        >

                            {node.isLoaded ? (

                                'No objects'

                            ) : connected ? (

                                <button
                                    type="button"
                                    onClick={() =>
                                        void loadMetadata()
                                    }
                                    className="text-primary hover:underline"
                                >

                                    Load objects

                                </button>

                            ) : (

                                'Disconnected'

                            )}

                        </div>

                    )}

                </div>

            )}

        </div>
    )
}