import type {
    ConnectionProfile,
    DatabaseInfo,
    TableInfo
} from '@shared/types/database.types'

import type {
    DatabaseSessionInfo
} from '@shared/types/database-api.types'

import type {
    ExplorerNode
} from '../types/explorer.types'

import type {
    ConnectionMetadata
} from '../stores/metadata.store'

import {
    getStructureKey
} from '../stores/structure.store'

import type {
    StructureEntry
} from '../stores/structure.store'

import {
    sortIndexes
} from '@/features/tables/utils/index.utils'

import {
    sortForeignKeys
} from '@/features/tables/utils/foreign-key.utils'

function createTableNode(
    connection: ConnectionProfile,
    table: TableInfo,
    structures: Record<string, StructureEntry>
): ExplorerNode {

    const id = JSON.stringify([
        connection.id,
        table.databaseName,
        table.type,
        table.name
    ])

    const reference = {
        databaseName: table.databaseName,
        schemaName: table.schemaName,
        tableName: table.name
    }

    const context = {
        connectionId: connection.id,
        engine: connection.engine,
        ...reference
    }

    const structureKey = getStructureKey(
        connection.id,
        reference
    )

    const entry = structures[structureKey]

    const columns =
        entry?.data?.columns ?? []

    const indexes =
        entry?.data?.indexes ?? []

    const foreignKeys =
        entry?.data?.foreignKeys ?? []

    // Columns

    const columnNodes: ExplorerNode[] =
        [...columns]
            .sort(
                (a, b) =>
                    a.ordinalPosition -
                    b.ordinalPosition
            )
            .map(column => ({

                id: JSON.stringify([
                    id,
                    'column',
                    column.name
                ]),

                name: column.name,

                type: 'column',

                ...context,

                column
            }))

    // Indexes

    const indexNodes: ExplorerNode[] =
        sortIndexes(indexes).map(index => ({

            id: JSON.stringify([
                id,
                'index',
                index.name
            ]),

            name: index.name,

            type: 'index',

            ...context,

            index
        }))

    // Foreign Keys

    const foreignKeyNodes: ExplorerNode[] =
        sortForeignKeys(foreignKeys).map(
            foreignKey => ({

                id: JSON.stringify([
                    id,
                    'foreignKey',
                    foreignKey.name
                ]),

                name: foreignKey.name,

                type: 'foreignKey',

                ...context,

                foreignKey
            })
        )

    const children: ExplorerNode[] = []

    if (entry?.isLoaded) {

        children.push({

            id: JSON.stringify([
                id,
                'columns'
            ]),

            name: `Columns (${columns.length})`,

            type: 'folder',

            folderType: 'columns',

            ...context,

            isLoaded: true,

            children: columnNodes
        })

        if (table.type === 'table') {

            children.push({

                id: JSON.stringify([
                    id,
                    'indexes'
                ]),

                name: `Indexes (${indexes.length})`,

                type: 'folder',

                folderType: 'indexes',

                ...context,

                isLoaded: true,

                children: indexNodes
            })

            children.push({

                id: JSON.stringify([
                    id,
                    'foreignKeys'
                ]),

                name:
                    `Foreign Keys (${foreignKeys.length})`,

                type: 'folder',

                folderType: 'foreignKeys',

                ...context,

                isLoaded: true,

                children: foreignKeyNodes
            })
        }
    }

    return {

        id,

        name: table.name,

        type: table.type,

        ...context,

        isLoading:
            entry?.isLoading ?? false,

        isLoaded:
            entry?.isLoaded ?? false,

        error:
            entry?.error ?? undefined,

        children
    }
}

function createDatabaseNode(
    connection: ConnectionProfile,
    database: DatabaseInfo,
    metadata: ConnectionMetadata | undefined,
    structures: Record<string, StructureEntry>
): ExplorerNode {

    const id = JSON.stringify([
        connection.id,
        'database',
        database.name
    ])

    const entry =
        metadata &&
        Object.hasOwn(
            metadata.tables,
            database.name
        )
            ? metadata.tables[database.name]
            : undefined

    const tables =
        entry?.data.filter(
            table => table.type === 'table'
        ) ?? []

    const views =
        entry?.data.filter(
            table => table.type === 'view'
        ) ?? []

    const children: ExplorerNode[] =
        entry?.isLoaded
            ? [
                {
                    id: JSON.stringify([
                        id,
                        'tables'
                    ]),

                    name: `Tables (${tables.length})`,

                    type: 'folder',

                    folderType: 'tables',

                    connectionId: connection.id,

                    databaseName: database.name,

                    isLoaded: true,

                    children: tables.map(table =>
                        createTableNode(
                            connection,
                            table,
                            structures
                        )
                    )
                },
                {
                    id: JSON.stringify([
                        id,
                        'views'
                    ]),

                    name: `Views (${views.length})`,

                    type: 'folder',

                    folderType: 'views',

                    connectionId: connection.id,

                    databaseName: database.name,

                    isLoaded: true,

                    children: views.map(view =>
                        createTableNode(
                            connection,
                            view,
                            structures
                        )
                    )
                }
            ]
            : []

    return {

        id,

        name: database.name,

        type: 'database',

        engine: connection.engine,

        connectionId: connection.id,

        databaseName: database.name,

        isSystem: database.isSystem,

        isLoading:
            entry?.isLoading ?? false,

        isLoaded:
            entry?.isLoaded ?? false,

        error:
            entry?.error ?? undefined,

        children
    }
}

export function buildExplorerTree(
    profiles: ConnectionProfile[],
    sessions: Record<string, DatabaseSessionInfo>,
    metadata: Record<string, ConnectionMetadata>,
    pendingIds: string[] = [],
    structures: Record<string, StructureEntry> = {}
): ExplorerNode[] {

    return profiles.map(connection => {

        const session =
            sessions[connection.id]

        const connected =
            session?.status === 'connected'

        const pending =
            pendingIds.includes(connection.id)

        const connectionMetadata =
            metadata[connection.id]

        const databases =
            connectionMetadata?.databases

        return {

            id: connection.id,

            name: connection.name,

            type: 'connection',

            engine: connection.engine,

            connectionId: connection.id,

            status:

                pending && !connected

                    ? 'connecting'

                    : session?.status ??
                      'disconnected',

            isLoading:

                pending ||

                (databases?.isLoading ?? false),

            isLoaded:

                connected &&
                (databases?.isLoaded ?? false),

            error:

                connected

                    ? databases?.error ?? undefined

                    : undefined,

            children:

                connected

                    ? (databases?.data ?? []).map(
                        database =>

                            createDatabaseNode(
                                connection,
                                database,
                                connectionMetadata,
                                structures
                            )
                    )

                    : []
        }
    })
}