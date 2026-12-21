import type {
    TableReference
} from '@shared/types/database.types'

import type {
    ExplorerNode
} from '@/features/explorer/types/explorer.types'

export function getTableReference(
    node: ExplorerNode
): TableReference {

    if (
        node.type !== 'table' &&
        node.type !== 'view'
    ) {

        throw new Error(
            'The selected object is not a table or view.'
        )
    }

    if (!node.databaseName) {

        throw new Error(
            'Database name is missing.'
        )
    }

    return {

        databaseName: node.databaseName,

        schemaName: node.schemaName,

        tableName: node.name
    }
}

export function getQualifiedTableName(
    table: TableReference
): string {

    return [
        table.databaseName,
        table.schemaName,
        table.tableName
    ]
        .filter(Boolean)
        .join('.')
}

export function formatDefaultValue(
    value: string | null
): string {

    if (value === null) {

        return 'NULL'
    }

    if (value === '') {

        return "''"
    }

    return value
}