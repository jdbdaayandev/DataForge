import type {
    TableReference
} from '../../../shared/types/database.types'

import type {
    DeleteMutation,
    InsertMutation,
    MutationColumnValue,
    MutationStatement,
    MutationValue,
    RecordMutation,
    UpdateMutation
} from '../../../shared/types/mutation.types'

import {
    DatabaseError
} from '../errors/database.error'

interface SqlCondition {
    sql: string
    parameters: MutationValue[]
}

function quoteIdentifier(
    identifier: string
): string {
    if (
        typeof identifier !== 'string' ||
        identifier.length === 0 ||
        identifier.includes('\0')
    ) {
        throw new DatabaseError(
            'INVALID_CONFIGURATION',
            'Invalid SQL identifier.'
        )
    }

    return `\`${identifier.replace(/`/g, '``')}\``
}

function qualifyTable(
    table: TableReference
): string {
    if (
        table.schemaName &&
        table.schemaName !== table.databaseName
    ) {
        throw new DatabaseError(
            'INVALID_CONFIGURATION',
            'Unsupported MySQL schema reference.'
        )
    }

    return [
        quoteIdentifier(table.databaseName),
        quoteIdentifier(table.tableName)
    ].join('.')
}

function buildConditions(
    values: MutationColumnValue[]
): SqlCondition {
    if (values.length === 0) {
        throw new DatabaseError(
            'INVALID_CONFIGURATION',
            'Mutation conditions cannot be empty.'
        )
    }

    return {
        sql: values.map(
            item =>
                `${quoteIdentifier(item.columnName)} <=> ?`
        ).join(' AND '),

        parameters: values.map(
            item => item.value
        )
    }
}

function buildInsert(
    table: TableReference,
    operation: InsertMutation
): MutationStatement {
    const tableName = qualifyTable(table)

    // MySQL default-only insertion.
    if (operation.values.length === 0) {
        return {
            id: operation.id,

            type: 'insert',

            sql: `INSERT INTO ${tableName} () VALUES ()`,

            parameters: []
        }
    }

    const columns = operation.values.map(
        item =>
            quoteIdentifier(item.columnName)
    )

    const placeholders = operation.values.map(
        () => '?'
    )

    const sql = [
        `INSERT INTO ${tableName}`,
        `(${columns.join(', ')})`,
        `VALUES (${placeholders.join(', ')})`
    ].join(' ')

    return {
        id: operation.id,

        type: 'insert',

        sql,

        parameters: operation.values.map(
            item => item.value
        )
    }
}

function buildUpdate(
    table: TableReference,
    operation: UpdateMutation
): MutationStatement {
    if (
        operation.changes.length === 0 ||
        operation.primaryKeys.length === 0
    ) {
        throw new DatabaseError(
            'INVALID_CONFIGURATION',
            'Update requires changes and primary keys.'
        )
    }

    const tableName = qualifyTable(table)

    const assignments = operation.changes.map(
        change =>
            `${quoteIdentifier(change.columnName)} = ?`
    )

    const originalValues =
        operation.changes.map(change => ({
            columnName: change.columnName,

            value: change.originalValue
        }))

    const conditions = buildConditions([
        ...operation.primaryKeys,
        ...originalValues
    ])

    const sql = [
        `UPDATE ${tableName}`,
        `SET ${assignments.join(', ')}`,
        `WHERE ${conditions.sql}`,
        'LIMIT 1'
    ].join(' ')

    return {
        id: operation.id,

        type: 'update',

        sql,

        parameters: [
            ...operation.changes.map(
                change => change.newValue
            ),

            ...conditions.parameters
        ]
    }
}

function buildDelete(
    table: TableReference,
    operation: DeleteMutation
): MutationStatement {
    if (
        operation.primaryKeys.length === 0 ||
        operation.originalValues.length === 0
    ) {
        throw new DatabaseError(
            'INVALID_CONFIGURATION',
            'Delete requires primary keys and original values.'
        )
    }

    const tableName = qualifyTable(table)

    const conditions = buildConditions([
        ...operation.primaryKeys,
        ...operation.originalValues
    ])

    const sql = [
        `DELETE FROM ${tableName}`,
        `WHERE ${conditions.sql}`,
        'LIMIT 1'
    ].join(' ')

    return {
        id: operation.id,

        type: 'delete',

        sql,

        parameters: conditions.parameters
    }
}

export function buildMutationStatement(
    table: TableReference,
    operation: RecordMutation
): MutationStatement {
    switch (operation.type) {
        case 'insert':
            return buildInsert(
                table,
                operation
            )

        case 'update':
            return buildUpdate(
                table,
                operation
            )

        case 'delete':
            return buildDelete(
                table,
                operation
            )
    }
}

export function buildMutationStatements(
    table: TableReference,
    operations: RecordMutation[]
): MutationStatement[] {
    return operations.map(
        operation =>
            buildMutationStatement(
                table,
                operation
            )
    )
}