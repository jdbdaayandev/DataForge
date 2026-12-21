import type {
    TableSortColumn
} from '@shared/types/table-sort.types'

import {
    DatabaseError
} from '../errors/database.error'

export function validateTableSort(
    input: unknown
): TableSortColumn[] {

    if (input === undefined) {

        return []
    }

    const invalid = (): never => {

        throw new DatabaseError(
            'INVALID_CONFIGURATION',
            'Invalid table sorting options.'
        )
    }

    if (
        !Array.isArray(input) ||
        input.length > 16
    ) {

        return invalid()
    }

    const seen = new Set<string>()

    const result: TableSortColumn[] = []

    for (const item of input) {

        if (
            typeof item !== 'object' ||
            item === null ||
            Array.isArray(item)
        ) {

            return invalid()
        }

        const {
            columnName,
            direction
        } = item as Record<string, unknown>

        if (
            typeof columnName !== 'string' ||
            !columnName.length ||
            columnName.length > 255 ||
            columnName.includes('\0')
        ) {

            return invalid()
        }

        if (
            direction !== 'asc' &&
            direction !== 'desc'
        ) {

            return invalid()
        }

        if (seen.has(columnName)) {

            return invalid()
        }

        seen.add(columnName)

        result.push({
            columnName,
            direction
        })
    }

    return result
}