import type {
    DatabaseEngine,
    ConnectionStatus,
    ColumnInfo,
    IndexInfo,
    ForeignKeyInfo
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
    | 'foreignKey'

export type ExplorerFolderType =
    | 'tables'
    | 'views'
    | 'functions'
    | 'procedures'
    | 'triggers'
    | 'events'
    | 'columns'
    | 'indexes'
    | 'foreignKeys'

export interface ExplorerNode {
    id: string
    name: string
    type: ExplorerNodeType

    engine?: DatabaseEngine
    status?: ConnectionStatus

    connectionId?: string
    databaseName?: string
    schemaName?: string
    tableName?: string

    folderType?: ExplorerFolderType

    column?: ColumnInfo
    index?: IndexInfo
    foreignKey?: ForeignKeyInfo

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