import type {
    MutationColumnValue,
    MutationColumnChange,
    MutationRequest,
    MutationValue,
    RecordMutation
} from '../../../shared/types/mutation.types'

import type {
    TableReference
} from '../../../shared/types/database.types'

import {
    DatabaseError
} from '../errors/database.error'

export const MAX_MUTATION_OPERATIONS = 1000

export const MAX_MUTATION_COLUMNS = 1024

export const MAX_MUTATION_VALUE_LENGTH = 1048576

function invalid(message: string): never {
    throw new DatabaseError(
        'INVALID_CONFIGURATION',
        message
    )
}

function validateObject(
    value: unknown,
    label: string
): Record<string, unknown> {
    if (
        typeof value !== 'object' ||
        value === null ||
        Array.isArray(value)
    ) {
        invalid(`${label} must be an object.`)
    }

    return value as Record<string, unknown>
}

function validateText(
    value: unknown,
    label: string,
    maxLength = 255
): string {
    if (
        typeof value !== 'string' ||
        value.length === 0 ||
        value.length > maxLength ||
        value.includes('\0')
    ) {
        invalid(`${label} is invalid.`)
    }

    return value
}

export function validateMutationValue(
    value: unknown
): MutationValue {
    if (value === null) {
        return null
    }

    if (typeof value === 'boolean') {
        return value
    }

    if (typeof value === 'number') {
        if (!Number.isFinite(value)) {
            invalid('Numeric value must be finite.')
        }

        if (
            Number.isInteger(value) &&
            !Number.isSafeInteger(value)
        ) {
            invalid(
                'Large integer values must be supplied as strings.'
            )
        }

        return value
    }

    if (typeof value === 'string') {
        if (
            value.length >
            MAX_MUTATION_VALUE_LENGTH
        ) {
            invalid('Mutation value is too large.')
        }

        return value
    }

    invalid('Unsupported mutation value.')
}

function validateArray(
    value: unknown,
    label: string,
    maximum: number,
    allowEmpty = false
): unknown[] {
    if (!Array.isArray(value)) {
        invalid(`${label} must be an array.`)
    }

    if (
        (!allowEmpty && value.length === 0) ||
        value.length > maximum
    ) {
        invalid(`${label} has an invalid length.`)
    }

    return value
}

function validateColumnValues(
    value: unknown,
    label: string,
    allowEmpty = false
): MutationColumnValue[] {
    const entries = validateArray(
        value,
        label,
        MAX_MUTATION_COLUMNS,
        allowEmpty
    )

    const names = new Set<string>()

    return entries.map(entry => {
        const item = validateObject(
            entry,
            label
        )

        const columnName = validateText(
            item.columnName,
            'Column name'
        )

        const normalizedName =
            columnName.toLowerCase()

        if (names.has(normalizedName)) {
            invalid(
                `Duplicate column: ${columnName}`
            )
        }

        names.add(normalizedName)

        return {
            columnName,

            value: validateMutationValue(
                item.value
            )
        }
    })
}

function validateColumnChanges(
    value: unknown
): MutationColumnChange[] {
    const entries = validateArray(
        value,
        'Column changes',
        MAX_MUTATION_COLUMNS
    )

    const names = new Set<string>()

    return entries.map(entry => {
        const item = validateObject(
            entry,
            'Column change'
        )

        const columnName = validateText(
            item.columnName,
            'Column name'
        )

        const normalizedName =
            columnName.toLowerCase()

        if (names.has(normalizedName)) {
            invalid(
                `Duplicate changed column: ${columnName}`
            )
        }

        names.add(normalizedName)

        return {
            columnName,

            originalValue:
                validateMutationValue(
                    item.originalValue
                ),

            newValue:
                validateMutationValue(
                    item.newValue
                )
        }
    })
}

function validatePrimaryKeys(
    value: unknown
): MutationColumnValue[] {
    const keys = validateColumnValues(
        value,
        'Primary keys'
    )

    for (const key of keys) {
        if (key.value === null) {
            invalid(
                `Primary key cannot be NULL: ${key.columnName}`
            )
        }
    }

    return keys
}

function validateTable(
    value: unknown
): TableReference {
    const table = validateObject(
        value,
        'Table reference'
    )

    return {
        databaseName: validateText(
            table.databaseName,
            'Database name'
        ),

        tableName: validateText(
            table.tableName,
            'Table name'
        ),

        schemaName:
            table.schemaName === undefined
                ? undefined
                : validateText(
                    table.schemaName,
                    'Schema name'
                )
    }
}

function validateOperation(
    value: unknown
): RecordMutation {
    const operation = validateObject(
        value,
        'Mutation operation'
    )

    const id = validateText(
        operation.id,
        'Operation ID',
        128
    )

    switch (operation.type) {
        case 'insert':
            return {
                id,

                type: 'insert',

                values: validateColumnValues(
                    operation.values,
                    'Insert values',
                    true
                )
            }

        case 'update':
            return {
                id,

                type: 'update',

                primaryKeys:
                    validatePrimaryKeys(
                        operation.primaryKeys
                    ),

                changes:
                    validateColumnChanges(
                        operation.changes
                    )
            }

        case 'delete':
            return {
                id,

                type: 'delete',

                primaryKeys:
                    validatePrimaryKeys(
                        operation.primaryKeys
                    ),

                originalValues:
                    validateColumnValues(
                        operation.originalValues,
                        'Original values'
                    )
            }

        default:
            invalid('Unsupported mutation operation.')
    }
}

export function validateMutationRequest(
    value: unknown
): MutationRequest {
    const request = validateObject(
        value,
        'Mutation request'
    )

    const table = validateTable(
        request.table
    )

    const entries = validateArray(
        request.operations,
        'Mutation operations',
        MAX_MUTATION_OPERATIONS
    )

    const operations = entries.map(
        validateOperation
    )

    const ids = new Set<string>()

    for (const operation of operations) {
        if (ids.has(operation.id)) {
            invalid(
                `Duplicate operation ID: ${operation.id}`
            )
        }

        ids.add(operation.id)
    }

    return {
        table,
        operations
    }
}