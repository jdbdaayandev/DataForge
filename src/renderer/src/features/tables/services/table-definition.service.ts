import { databaseService } from '@/services/database.service'

import type {
    ExplorerNode
} from '@/features/explorer/types/explorer.types'

function quoteIdentifier(
    identifier: string
): string {

    if (
        !identifier ||
        identifier.includes('\0')
    ) {
        throw new Error(
            'Invalid database identifier.'
        )
    }

    return `\`${identifier.replace(/`/g, '``')}\``
}

async function getDefinition(
    node: ExplorerNode
): Promise<string> {

    if (
        !node.connectionId ||
        !node.databaseName
    ) {
        throw new Error(
            'Invalid database object.'
        )
    }

    if (
        node.engine !== 'mysql' &&
        node.engine !== 'mariadb'
    ) {
        throw new Error(
            'SQL definitions are not supported for this engine.'
        )
    }

    if (
        node.type !== 'table' &&
        node.type !== 'view'
    ) {
        throw new Error(
            'Unsupported database object type.'
        )
    }

    const databaseName =
        quoteIdentifier(node.databaseName)

    const tableName =
        quoteIdentifier(
            node.tableName ?? node.name
        )

    const qualifiedName =
        `${databaseName}.${tableName}`

    const command =
        node.type === 'view'
            ? 'SHOW CREATE VIEW'
            : 'SHOW CREATE TABLE'

    const result =
        await databaseService.query.execute(
            node.connectionId,
            `${command} ${qualifiedName}`
        )

    const columnName =
        node.type === 'view'
            ? 'Create View'
            : 'Create Table'

    const columnIndex =
        result.columns.findIndex(
            column =>
                column.name.toLowerCase() ===
                columnName.toLowerCase()
        )

    if (
        columnIndex < 0 ||
        result.rows.length === 0
    ) {
        throw new Error(
            'The database did not return an SQL definition.'
        )
    }

    const definition =
        result.rows[0][columnIndex]

    if (
        typeof definition !== 'string' ||
        !definition.trim()
    ) {
        throw new Error(
            'Invalid SQL definition returned by the database.'
        )
    }

    const sql = definition.trim()

    return sql.endsWith(';')
        ? sql
        : `${sql};`
}

export const tableDefinitionService = {
    getDefinition
}