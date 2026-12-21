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

function createId(...parts: string[]): string {

    return JSON.stringify(parts)
}

function createTableNode(
    connection: ConnectionProfile,
    table: TableInfo
): ExplorerNode {

    return {

        id: createId(
            connection.id,
            table.databaseName,
            table.type,
            table.name
        ),

        name: table.name,

        type: table.type,

        engine: connection.engine,

        connectionId: connection.id,

        databaseName: table.databaseName,

        schemaName: table.schemaName
    }
}

function createDatabaseNode(
    connection: ConnectionProfile,
    database: DatabaseInfo,
    metadata?: ConnectionMetadata
): ExplorerNode {

    const entry =
        metadata?.tables[database.name]

    const objects = entry?.data ?? []

    const tables = objects.filter(
        object => object.type === 'table'
    )

    const views = objects.filter(
        object => object.type === 'view'
    )

    const loaded = entry?.isLoaded ?? false

    const databaseId = createId(
        connection.id,
        'database',
        database.name
    )

    const children: ExplorerNode[] = loaded
        ? [

            {
                id: createId(
                    databaseId,
                    'tables'
                ),

                name: `Tables (${tables.length})`,

                type: 'folder',

                folderType: 'tables',

                connectionId: connection.id,

                databaseName: database.name,

                children: tables.map(table =>
                    createTableNode(
                        connection,
                        table
                    )
                )
            },

            {
                id: createId(
                    databaseId,
                    'views'
                ),

                name: `Views (${views.length})`,

                type: 'folder',

                folderType: 'views',

                connectionId: connection.id,

                databaseName: database.name,

                children: views.map(view =>
                    createTableNode(
                        connection,
                        view
                    )
                )
            }
        ]
        : []

    return {

        id: databaseId,

        name: database.name,

        type: 'database',

        engine: connection.engine,

        connectionId: connection.id,

        databaseName: database.name,

        isSystem: database.isSystem,

        isLoading: entry?.isLoading ?? false,

        isLoaded: loaded,

        error: entry?.error ?? undefined,

        children
    }
}

export function buildExplorerTree(
    profiles: ConnectionProfile[],
    sessions: Record<string, DatabaseSessionInfo>,
    metadata: Record<string, ConnectionMetadata>,
    pendingIds: string[]
): ExplorerNode[] {

    return profiles.map(profile => {

        const session = sessions[profile.id]

        const connected =
            session?.status === 'connected'

        const pending =
            pendingIds.includes(profile.id)

        const connectionMetadata =
            metadata[profile.id]

        const databases =
            connectionMetadata?.databases

        return {

            id: profile.id,

            name: profile.name,

            type: 'connection',

            engine: profile.engine,

            connectionId: profile.id,

            status: pending && !connected
                ? 'connecting'
                : session?.status ?? 'disconnected',

            isLoading:
                connected &&
                Boolean(databases?.isLoading),

            isLoaded:
                connected &&
                Boolean(databases?.isLoaded),

            error: connected
                ? databases?.error ?? undefined
                : undefined,

            children: connected

                ? (databases?.data ?? []).map(
                    database =>
                        createDatabaseNode(
                            profile,
                            database,
                            connectionMetadata
                        )
                )

                : undefined
        }
    })
}