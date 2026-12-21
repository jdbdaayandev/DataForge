import { create } from 'zustand'

import type {
    ExplorerNode,
    ExplorerContextMenuState
} from '../types/explorer.types'

interface ExplorerState {
    nodes: ExplorerNode[]
    expandedIds: string[]
    selectedId: string | null
    search: string
    contextMenu: ExplorerContextMenuState | null

    setNodes: (nodes: ExplorerNode[]) => void
    toggleExpanded: (id: string) => void
    selectNode: (id: string | null) => void
    setSearch: (search: string) => void
    expandAll: () => void
    collapseAll: () => void

    openContextMenu: (
        node: ExplorerNode,
        x: number,
        y: number
    ) => void

    closeContextMenu: () => void
}

function collectNodeIds(
    nodes: ExplorerNode[]
): string[] {

    return nodes.flatMap(node => [
        node.id,
        ...collectNodeIds(node.children ?? [])
    ])
}

function collectExpandableIds(
    nodes: ExplorerNode[]
): string[] {

    return nodes.flatMap(node => [
        ...(node.children !== undefined
            ? [node.id]
            : []),

        ...collectExpandableIds(node.children ?? [])
    ])
}

function findNode(
    nodes: ExplorerNode[],
    id: string
): ExplorerNode | undefined {

    for (const node of nodes) {

        if (node.id === id) return node

        const child = findNode(
            node.children ?? [],
            id
        )

        if (child) return child
    }

    return undefined
}

export const useExplorerStore =
    create<ExplorerState>((set, get) => ({

        nodes: [],

        expandedIds: [],

        selectedId: null,

        search: '',

        contextMenu: null,

        setNodes: nodes => {

            const ids = new Set(
                collectNodeIds(nodes)
            )

            set(state => {

                const contextNode = state.contextMenu
                    ? findNode(
                        nodes,
                        state.contextMenu.node.id
                    )
                    : undefined

                return {

                    nodes,

                    expandedIds:
                        state.expandedIds.filter(
                            id => ids.has(id)
                        ),

                    selectedId:
                        state.selectedId &&
                        ids.has(state.selectedId)
                            ? state.selectedId
                            : null,

                    contextMenu:
                        state.contextMenu && contextNode
                            ? {
                                ...state.contextMenu,
                                node: contextNode
                            }
                            : null
                }
            })
        },

        toggleExpanded: id => {

            set(state => ({

                expandedIds:
                    state.expandedIds.includes(id)

                        ? state.expandedIds.filter(
                            item => item !== id
                        )

                        : [...state.expandedIds, id]
            }))
        },

        selectNode: id => {

            set({ selectedId: id })
        },

        setSearch: search => {

            set({ search })
        },

        expandAll: () => {

            set({

                expandedIds: collectExpandableIds(
                    get().nodes
                )
            })
        },

        collapseAll: () => {

            set({ expandedIds: [] })
        },

        openContextMenu: (node, x, y) => {

            set({

                selectedId: node.id,

                contextMenu: {
                    node,
                    x,
                    y
                }
            })
        },

        closeContextMenu: () => {

            set({ contextMenu: null })
        }
    }))