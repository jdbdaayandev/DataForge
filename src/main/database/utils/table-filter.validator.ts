import type { TableFilter, TableFilterOperator } from '@shared/types/table-filter.types'
import { DatabaseError } from '../errors/database.error'

const operators = new Set<string>([
    'eq', 'ne', 'gt', 'gte', 'lt', 'lte',
    'contains', 'startsWith', 'endsWith', 'isNull', 'isNotNull'
])

export function validateTableFilter(input: unknown): TableFilter {
    const invalid = (): never => {
        throw new DatabaseError('INVALID_CONFIGURATION', 'Invalid table filter.')
    }
    if (input === undefined) return { match: 'all', conditions: [] }
    if (!input || typeof input !== 'object' || Array.isArray(input)) return invalid()
    const { match, conditions } = input as Record<string, unknown>
    if (match !== 'all' && match !== 'any') return invalid()
    if (!Array.isArray(conditions) || conditions.length > 32) return invalid()
    return {
        match,
        conditions: conditions.map(item => {
            if (!item || typeof item !== 'object' || Array.isArray(item)) return invalid()
            const { columnName, operator, value } = item as Record<string, unknown>
            if (typeof columnName !== 'string' || !columnName.length || columnName.length > 255 || columnName.includes('\0')) return invalid()
            if (typeof operator !== 'string' || !operators.has(operator)) return invalid()
            const op = operator as TableFilterOperator
            if (op === 'isNull' || op === 'isNotNull') {
                if (value !== undefined) return invalid()
                return { columnName, operator: op }
            }
            if (typeof value !== 'string' || value.length > 4096) return invalid()
            return { columnName, operator: op, value }
        })
    }
}
