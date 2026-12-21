import type {
    ColumnInfo,
    DatabaseValue,
    QueryColumn
} from '@shared/types/database.types'

import type {
    CellValidationResult,
    PrimaryKeyValue
} from '../types/data-edit.types'

import {
    isBinaryValue
} from './data-grid.utils'

const INTEGER_TYPES = [
    'tinyint',
    'smallint',
    'mediumint',
    'int',
    'integer',
    'bigint'
]

const DECIMAL_TYPES = [
    'decimal',
    'numeric',
    'float',
    'double',
    'real'
]

const TEXT_TYPES = [
    'char',
    'varchar',
    'tinytext',
    'text',
    'mediumtext',
    'longtext'
]

const INTEGER_BITS: Record<string, number> = {
    tinyint: 8,
    smallint: 16,
    mediumint: 24,
    int: 32,
    integer: 32,
    bigint: 64
}

export function getCellKey(
    rowIndex: number,
    columnIndex: number
): string {
    return `${rowIndex}:${columnIndex}`
}

export function valuesEqual(
    first: DatabaseValue,
    second: DatabaseValue
): boolean {
    if (Object.is(first, second)) {
        return true
    }

    if (
        typeof first === 'object' &&
        typeof second === 'object'
    ) {
        return JSON.stringify(first) ===
            JSON.stringify(second)
    }

    return false
}

export function getPrimaryKeys(
    row: DatabaseValue[],
    columns: QueryColumn[],
    metadata: ColumnInfo[]
): PrimaryKeyValue[] {
    const primaryColumns = metadata.filter(
        column => column.primaryKey
    )

    if (primaryColumns.length === 0) {
        return []
    }

    const keys: PrimaryKeyValue[] = []

    for (const column of primaryColumns) {
        const index = columns.findIndex(
            item => item.name === column.name
        )

        if (index === -1) {
            return []
        }

        const value = row[index]

        if (
            value === null ||
            value === undefined ||
            typeof value === 'object'
        ) {
            return []
        }

        keys.push({
            columnName: column.name,
            value
        })
    }

    return keys
}

export function isEditableColumn(
    column: ColumnInfo,
    writableColumns: ReadonlySet<string>
): boolean {
    if (
        column.primaryKey ||
        column.autoIncrement ||
        !writableColumns.has(column.name)
    ) {
        return false
    }

    const type = column.dataType.toLowerCase()

    return (
        INTEGER_TYPES.includes(type) ||
        DECIMAL_TYPES.includes(type) ||
        TEXT_TYPES.includes(type)
    )
}

export function canEditValue(
    value: DatabaseValue | undefined
): boolean {
    if (value === undefined) {
        return false
    }

    if (value === null) {
        return true
    }

    return (
        !isBinaryValue(value) &&
        typeof value !== 'object'
    )
}

export function toEditorValue(
    value: DatabaseValue
): string {
    if (value === null) {
        return ''
    }

    if (typeof value === 'object') {
        return JSON.stringify(value)
    }

    return String(value)
}

function invalid(
    error: string
): CellValidationResult {
    return {
        valid: false,
        error
    }
}

function valid(
    value: DatabaseValue
): CellValidationResult {
    return {
        valid: true,
        value
    }
}

export function validateCellValue(
    input: string,
    column: ColumnInfo,
    originalValue: DatabaseValue,
    setNull = false
): CellValidationResult {
    if (setNull) {
        if (!column.nullable) {
            return invalid(
                'This column does not allow NULL.'
            )
        }

        return valid(null)
    }

    const type = column.dataType.toLowerCase()

    const columnType =
        column.columnType.toLowerCase()

    if (
        originalValue !== null &&
        input === toEditorValue(originalValue)
    ) {
        return valid(originalValue)
    }

    if (INTEGER_TYPES.includes(type)) {
        const value = input.trim()

        if (!/^[+-]?\d+$/.test(value)) {
            return invalid(
                'Enter a valid integer.'
            )
        }

        try {
            const parsed = BigInt(value)

            const bits = BigInt(
                INTEGER_BITS[type]
            )

            const unsigned =
                columnType.includes('unsigned')

            const minimum = unsigned
                ? 0n
                : -(2n ** (bits - 1n))

            const maximum = unsigned
                ? (2n ** bits) - 1n
                : (2n ** (bits - 1n)) - 1n

            if (
                parsed < minimum ||
                parsed > maximum
            ) {
                return invalid(
                    'Integer is outside the allowed range.'
                )
            }

            if (
                typeof originalValue === 'string' ||
                type === 'bigint'
            ) {
                return valid(parsed.toString())
            }

            return valid(Number(parsed))
        } catch {
            return invalid(
                'Invalid integer value.'
            )
        }
    }

    if (DECIMAL_TYPES.includes(type)) {
        const value = input.trim()

        if (
            !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)
        ) {
            return invalid(
                'Enter a valid decimal number.'
            )
        }

        if (
            columnType.includes('unsigned') &&
            value.startsWith('-')
        ) {
            return invalid(
                'Negative values are not allowed.'
            )
        }

        if (
            type === 'decimal' ||
            type === 'numeric'
        ) {
            const match =
                columnType.match(/\((\d+),\s*(\d+)\)/)

            if (match) {
                const precision = Number(match[1])
                const scale = Number(match[2])

                const normalized =
                    value.replace(/^[+-]/, '')

                const [
                    integerPart,
                    fractionalPart = ''
                ] = normalized.split('.')

                const integerDigits =
                    integerPart.replace(/^0+/, '').length

                if (
                    integerDigits > precision - scale ||
                    fractionalPart.length > scale
                ) {
                    return invalid(
                        `Maximum precision: ${precision}, scale: ${scale}.`
                    )
                }
            }

            return valid(value)
        }

        const parsed = Number(value)

        if (!Number.isFinite(parsed)) {
            return invalid(
                'Number is outside the supported range.'
            )
        }

        return valid(parsed)
    }

    if (TEXT_TYPES.includes(type)) {
        const lengthMatch =
            columnType.match(/\((\d+)\)/)

        if (
            lengthMatch &&
            (
                type === 'char' ||
                type === 'varchar'
            )
        ) {
            const maxLength =
                Number(lengthMatch[1])

            if (
                Array.from(input).length >
                maxLength
            ) {
                return invalid(
                    `Maximum length is ${maxLength} characters.`
                )
            }
        }

        return valid(input)
    }

    return invalid(
        'Editing this data type is not supported yet.'
    )
}