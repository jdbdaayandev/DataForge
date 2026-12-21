import {
    ChevronRight,
    ChevronDown,
    LoaderCircle,
    RefreshCw,
    AlertCircle
} from 'lucide-react'

import { cn } from '@/lib/utils'

import {
    useWorkspaceStore
} from '@/stores/workspace.store'

import {
    useTabsStore
} from '@/features/workspace/stores/tabs.store'

import {
    requestConnection
} from '@/features/connections/services/connection-actions'

import {
    useConnectionSessionStore
} from '@/features/connections/stores/connection-session.store'

import {
    useExplorerStore
} from '../stores/explorer.store'

import {
    useMetadataStore
} from '../stores/metadata.store'

import {
    getNodeIcon,
    getNodeColor
} from '../utils/explorer.utils'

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

    isSearching = false,

    searching = false

}: ExplorerTreeNodeProps): React.JSX.Element {

    const currentDepth =
        depth ?? level ?? 0

    const expandedIds = useExplorerStore(
        state => state.expandedIds
    )

    const selectedId = useExplorerStore(
        state => state.selectedId
    )

    const search = useExplorerStore(
        state => state.search
    )

    const selectNode = useExplorerStore(
        state => state.selectNode
    )

    const toggleExpanded = useExplorerStore(
        state => state.toggleExpanded
    )

    const openContextMenu = useExplorerStore(
        state => state.openContextMenu
    )

    const connectionId =
        node.connectionId ?? node.id

    const pending = useConnectionSessionStore(
        state =>
            state.pendingIds.includes(connectionId)
    )

    const isSearchActive =
        isSearching ||
        searching ||
        Boolean(search.trim())

    const expandable =
        node.children !== undefined

    const expanded =
        isSearchActive ||
        expandedIds.includes(node.id)

    const selected =
        selectedId === node.id

    const isConnection =
        node.type === 'connection'

    const isDatabase =
        node.type === 'database'

    const status =
        node.status ?? 'disconnected'

    const Icon =
        getNodeIcon(node.type, expanded)

    const iconColor =
        getNodeColor(node.type)

    const loading =
        Boolean(node.isLoading)

    function handleSelect(): void {

        selectNode(node.id)

        useWorkspaceStore
            .getState()
            .setStatusMessage(

                isConnection

                    ? `${node.name} — ${status}`

                    : node.name
            )
    }

    async function loadMetadata(
        force = false
    ): Promise<void> {

        const store =
            useMetadataStore.getState()

        if (isConnection) {

            if (status !== 'connected') return

            await store.loadDatabases(
                connectionId,
                force
            )

            return
        }

        if (isDatabase && node.databaseName) {

            await store.loadTables(
                connectionId,
                node.databaseName,
                force
            )
        }
    }

    function handleExpand(): void {

        if (!expandable || isSearchActive) return

        const opening = !expanded

        toggleExpanded(node.id)

        if (opening) {

            void loadMetadata()
        }
    }

    function handleActivate(): void {

        handleSelect()

        if (isConnection) {

            if (
                pending ||
                status === 'connecting'
            ) return

            if (status !== 'connected') {

                void requestConnection(connectionId)

                return
            }

            handleExpand()

            return
        }

        if (
            isDatabase ||
            node.type === 'schema' ||
            node.type === 'folder'
        ) {

            handleExpand()

            return
        }

        useTabsStore
            .getState()
            .openObject(node)
    }

    function getStatusLabel(): string {

        if (pending) {

            return status === 'connected'

                ? 'Disconnecting...'

                : 'Connecting...'
        }

        switch (status) {

            case 'connected':
                return 'Connected'

            case 'connecting':
                return 'Connecting...'

            case 'error':
                return 'Connection failed'

            default:
                return 'Disconnected'
        }
    }

    return (

        <div>

            <div
                role="treeitem"
                tabIndex={0}
                aria-selected={selected}
                aria-expanded={
                    expandable
                        ? expanded
                        : undefined
                }
                title={
                    isConnection

                        ? `${node.name} — ${getStatusLabel()}`

                        : node.name
                }
                onClick={handleSelect}
                onDoubleClick={handleActivate}
                onKeyDown={event => {

                    if (event.key === 'Enter') {

                        event.preventDefault()

                        handleActivate()
                    }

                    if (
                        event.key === 'ArrowRight' &&
                        expandable &&
                        !expanded
                    ) {

                        event.preventDefault()

                        handleExpand()
                    }

                    if (
                        event.key === 'ArrowLeft' &&
                        expandable &&
                        expanded &&
                        !isSearchActive
                    ) {

                        event.preventDefault()

                        handleExpand()
                    }
                }}
                onContextMenu={event => {

                    event.preventDefault()

                    event.stopPropagation()

                    openContextMenu(
                        node,
                        event.clientX,
                        event.clientY
                    )
                }}
                style={{
                    paddingLeft:
                        8 + currentDepth * 16
                }}
                className={cn(

                    'group flex h-7 cursor-default select-none items-center gap-1.5 pr-3 text-xs',

                    selected

                        ? 'bg-selection text-selection-text'

                        : 'hover:bg-secondary'
                )}
            >

                {expandable ? (

                    <button
                        type="button"
                        tabIndex={-1}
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
                        className="flex size-4 shrink-0 items-center justify-center"
                    >

                        {expanded

                            ? <ChevronDown size={13} />

                            : <ChevronRight size={13} />
                        }

                    </button>

                ) : (

                    <span className="size-4 shrink-0" />

                )}

                {loading || (
                    isConnection &&
                    (
                        pending ||
                        status === 'connecting'
                    )
                ) ? (

                    <LoaderCircle
                        size={16}
                        className="shrink-0 animate-spin text-primary"
                    />

                ) : (

                    <Icon
                        size={16}
                        className={cn(
                            'shrink-0',
                            iconColor
                        )}
                    />

                )}

                <span
                    className={cn(

                        'min-w-0 flex-1 truncate',

                        node.isSystem &&
                        !selected &&
                        'text-muted'
                    )}
                >

                    {node.name}

                </span>

                {(isDatabase || (
                    isConnection &&
                    status === 'connected'
                )) && (

                    <button
                        type="button"
                        tabIndex={-1}
                        title="Refresh metadata"
                        aria-label={
                            `Refresh ${node.name}`
                        }
                        disabled={loading || pending}
                        onClick={event => {

                            event.stopPropagation()

                            void loadMetadata(true)
                        }}
                        onDoubleClick={event =>
                            event.stopPropagation()
                        }
                        className="flex size-5 shrink-0 items-center justify-center rounded opacity-0 hover:bg-background group-hover:opacity-100 group-focus-within:opacity-100 disabled:opacity-30"
                    >

                        <RefreshCw
                            size={12}
                            className={
                                loading
                                    ? 'animate-spin'
                                    : undefined
                            }
                        />

                    </button>

                )}

                {isConnection && (

                    <span
                        role="img"
                        aria-label={getStatusLabel()}
                        title={getStatusLabel()}
                        className={cn(

                            'size-2 shrink-0 rounded-full',

                            pending ||
                            status === 'connecting'

                                ? 'animate-pulse bg-warning'

                                : status === 'connected'

                                    ? 'bg-success'

                                    : status === 'error'

                                        ? 'bg-danger'

                                        : 'bg-muted/50'
                        )}
                    />

                )}

            </div>

            {expandable && expanded && (

                <div role="group">

                    {loading && (

                        <div
                            style={{
                                paddingLeft:
                                    30 + currentDepth * 16
                            }}
                            className="flex items-center gap-2 py-2 text-xs text-muted"
                        >

                            <LoaderCircle
                                size={13}
                                className="animate-spin"
                            />

                            Loading objects...

                        </div>

                    )}

                    {node.error && (

                        <div
                            style={{
                                paddingLeft:
                                    30 + currentDepth * 16
                            }}
                            className="space-y-1 py-2 pr-2"
                        >

                            <div className="flex items-start gap-1 text-xs text-danger">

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
                                onClick={() => {

                                    void loadMetadata(true)
                                }}
                                className="text-xs text-primary hover:underline"
                            >

                                Retry

                            </button>

                        </div>

                    )}

                    {node.children?.map(child => (

                        <ExplorerTreeNode
                            key={child.id}
                            node={child}
                            depth={currentDepth + 1}
                            isSearching={isSearchActive}
                        />

                    ))}

                    {!loading &&
                        !node.error &&
                        node.children?.length === 0 && (

                        <div
                            style={{
                                paddingLeft:
                                    30 + currentDepth * 16
                            }}
                            className="py-1 text-xs text-muted"
                        >

                            {(isConnection || isDatabase) &&
                            !node.isLoaded ? (

                                <button
                                    type="button"
                                    onClick={() => {

                                        void loadMetadata()
                                    }}
                                    className="text-primary hover:underline"
                                >

                                    Load objects

                                </button>

                            ) : (

                                'No objects'

                            )}

                        </div>

                    )}

                </div>

            )}

        </div>
    )
}