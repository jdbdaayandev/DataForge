import type {
    ExplorerNode
} from '@/features/explorer/types/explorer.types'

export type TabType =
    | 'home'
    | 'table'
    | 'query'
    | 'object'

interface BaseTab {
    id: string
    title: string
    closable: boolean
    dirty: boolean
}

export interface HomeTab extends BaseTab {
    type: 'home'
}

export interface TableTab extends BaseTab {
    type: 'table'
    node: ExplorerNode
}

export interface QueryTab extends BaseTab {
    type: 'query'
    sql: string
    connectionId?: string
    databaseName?: string
}

export interface ObjectTab extends BaseTab {
    type: 'object'
    node: ExplorerNode
}

export type WorkspaceTab =
    | HomeTab
    | TableTab
    | QueryTab
    | ObjectTab

export interface TabContextMenuState {
    tabId: string
    x: number
    y: number
}