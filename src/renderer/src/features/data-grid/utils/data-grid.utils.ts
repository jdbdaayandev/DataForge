import type {
    DatabaseValue,
    QueryColumn
} from '@shared/types/database.types'

import type {
    BinaryValue,
    DataGridDensity
} from '../types/data-grid.types'

export const ROW_NUMBER_WIDTH = 56

export const GRID_HEADER_HEIGHT = 32

export const GRID_ROW_HEIGHTS: Record<
    DataGridDensity,
    number
> = {
    compact: 25,
    comfortable: 32,
    spacious: 40
}

export function isBinaryValue(
    value: DatabaseValue
): value is DatabaseValue & BinaryValue {
    return (
        typeof value === 'object' &&
        value !== null &&
        !Array.isArray(value) &&
        value.type === 'binary' &&
        value.encoding === 'base64' &&
        typeof value.data === 'string'
    )
}

export function getBinarySize(
    base64: string
): number {
    const padding = base64.endsWith('==')
        ? 2
        : base64.endsWith('=')
            ? 1
            : 0

    return Math.max(
        0,
        Math.floor(base64.length * 3 / 4) - padding
    )
}

export function formatCellValue(
    value: DatabaseValue | undefined
): string {
    if (value === undefined || value === null) {
        return 'NULL'
    }

    if (isBinaryValue(value)) {
        return `[BINARY: ${getBinarySize(value.data).toLocaleString()} bytes]`
    }

    if (typeof value === 'boolean') {
        return value ? 'TRUE' : 'FALSE'
    }

    if (typeof value === 'object') {
        try {
            return JSON.stringify(value)
        } catch {
            return '[OBJECT]'
        }
    }

    return String(value)
}

export function getColumnWidth(
    column: QueryColumn
): number {
    const name = column.name.toLowerCase()
    const type = column.dataType.toLowerCase()

    if (
        name === 'id' ||
        name.endsWith('_id')
    ) {
        return 110
    }

    if (
        type.includes('int') ||
        type.includes('decimal') ||
        type.includes('float') ||
        type.includes('double')
    ) {
        return 130
    }

    if (
        type.includes('date') ||
        type.includes('time')
    ) {
        return 190
    }

    if (
        type.includes('text') ||
        type.includes('json') ||
        type.includes('blob')
    ) {
        return 280
    }

    if (name.includes('email')) {
        return 240
    }

    return Math.min(
        320,
        Math.max(
            160,
            column.name.length * 9 + 32
        )
    )
}

export function normalizePageSize(
    pageSize: number
): number {
    if (!Number.isFinite(pageSize)) {
        return 1000
    }

    return Math.min(
        10000,
        Math.max(1, Math.floor(pageSize))
    )
}