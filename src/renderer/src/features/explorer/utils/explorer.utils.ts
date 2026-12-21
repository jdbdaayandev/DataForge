import {
    Database,
    Folder,
    FolderOpen,
    Table2,
    Eye,
    FunctionSquare,
    FileCode,
    Zap,
    CalendarClock,
    ListTree,
    Columns3,
    Link2
} from 'lucide-react'

import type {
    LucideIcon
} from 'lucide-react'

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
        case 'database':
        case 'schema':
            return Database

        case 'folder':
            return expanded
                ? FolderOpen
                : Folder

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
            return CalendarClock

        case 'index':
            return ListTree

        case 'column':
            return Columns3

        case 'foreignKey':
            return Link2

        default:
            return FileCode
    }
}

export function getNodeColor(
    type: ExplorerNodeType
): string {

    switch (type) {

        case 'connection':
        case 'database':
        case 'schema':
        case 'table':
            return 'text-primary'

        case 'folder':
        case 'trigger':
            return 'text-warning'

        case 'view':
        case 'function':
        case 'procedure':
            return 'text-primary'

        default:
            return 'text-muted'
    }
}

export function findExplorerNode(
    nodes: ExplorerNode[],
    id: string
): ExplorerNode | undefined {

    for (const node of nodes) {

        if (node.id === id) {

            return node
        }

        if (node.children) {

            const found = findExplorerNode(
                node.children,
                id
            )

            if (found) return found
        }
    }

    return undefined
}

export function filterExplorerNodes(
    nodes: ExplorerNode[],
    search: string
): ExplorerNode[] {

    const keyword =
        search.trim().toLowerCase()

    if (!keyword) return nodes

    const result: ExplorerNode[] = []

    for (const node of nodes) {

        const matches =

            node.name
                .toLowerCase()
                .includes(keyword) ||

            Boolean(
                node.column?.columnType
                    .toLowerCase()
                    .includes(keyword)
            )

        if (matches) {

            result.push(node)

            continue
        }

        const children =
            node.children

                ? filterExplorerNodes(
                    node.children,
                    keyword
                )

                : []

        if (children.length > 0) {

            result.push({

                ...node,

                children
            })
        }
    }

    return result
}