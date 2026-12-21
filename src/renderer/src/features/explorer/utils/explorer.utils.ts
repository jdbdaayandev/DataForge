import {
    Database,
    Server,
    Folder,
    FolderOpen,
    Table2,
    Eye,
    FunctionSquare,
    FileCode,
    Zap,
    Clock,
    KeyRound,
    Columns3,
    Layers
} from 'lucide-react'

import type { LucideIcon } from 'lucide-react'

import type {
    ExplorerNode,
    ExplorerNodeType
} from '../types/explorer.types'

export function getNodeIcon(
    type: ExplorerNodeType,
    expanded = false
): LucideIcon {

    switch (type) {

        case 'connection':
            return Server

        case 'database':
            return Database

        case 'schema':
            return Layers

        case 'folder':
            return expanded ? FolderOpen : Folder

        case 'table':
            return Table2

        case 'view':
            return Eye

        case 'function':
            return FunctionSquare

        case 'procedure':
            return FileCode

        case 'trigger':
            return Zap

        case 'event':
            return Clock

        case 'index':
            return KeyRound

        case 'column':
            return Columns3

        default:
            return Database
    }
}

export function getNodeColor(
    type: ExplorerNodeType
): string {

    switch (type) {

        case 'connection':
            return 'text-primary'

        case 'database':
        case 'folder':
            return 'text-amber-500'

        case 'schema':
            return 'text-indigo-500'

        case 'table':
            return 'text-blue-500'

        case 'view':
            return 'text-teal-500'

        case 'function':
        case 'procedure':
            return 'text-violet-500'

        case 'trigger':
        case 'event':
            return 'text-orange-500'

        default:
            return 'text-muted'
    }
}

export function filterExplorerNodes(
    nodes: ExplorerNode[],
    search: string
): ExplorerNode[] {

    const keyword = search.trim().toLowerCase()

    if (!keyword) {
        return nodes
    }

    return nodes.flatMap((node) => {

        const matches = node.name
            .toLowerCase()
            .includes(keyword)

        if (matches) {
            return [node]
        }

        const children = filterExplorerNodes(
            node.children ?? [],
            keyword
        )

        if (children.length > 0) {

            return [{
                ...node,
                children
            }]
        }

        return []
    })
}

export function findExplorerNode(
    nodes: ExplorerNode[],
    id: string
): ExplorerNode | undefined {

    for (const node of nodes) {

        if (node.id === id) {
            return node
        }

        const child = findExplorerNode(
            node.children ?? [],
            id
        )

        if (child) {
            return child
        }
    }

    return undefined
}