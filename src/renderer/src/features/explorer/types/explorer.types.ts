import type {
    DatabaseEngine,
    ConnectionStatus
} from '@shared/types/database.types'

export type {
    DatabaseEngine,
    ConnectionStatus
}

export type ExplorerNodeType =
    | 'connection'
    | 'database'
    | 'schema'
    | 'folder'
    | 'table'
    | 'view'
    | 'function'
    | 'procedure'
    | 'trigger'
    | 'event'
    | 'index'
    | 'column'

export type ExplorerFolderType =
    | 'tables'
    | 'views'
    | 'functions'
    | 'procedures'
    | 'triggers'
    | 'events'

export interface ExplorerNode {

    id: string

    name: string

    type: ExplorerNodeType

    engine?: DatabaseEngine

    status?: ConnectionStatus

    connectionId?: string

    databaseName?: string

    schemaName?: string

    folderType?: ExplorerFolderType

    isSystem?: boolean

    isLoading?: boolean

    isLoaded?: boolean

    error?: string

    children?: ExplorerNode[]
}

export interface ExplorerContextMenuState {

    node: ExplorerNode

    x: number

    y: number
}