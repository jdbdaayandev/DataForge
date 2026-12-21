import { DatabaseError } from '../errors/database.error'
import { validateTableFilter } from './table-filter.validator'

export function buildTableFilter(
    input: unknown,
    available: ReadonlySet<string>,
    quoteIdentifier: (name: string) => string
): { sql: string; parameters: string[] } {
    const filter = validateTableFilter(input)
    const parameters: string[] = []
    const clauses = filter.conditions.map(condition => {
        if (!available.has(condition.columnName)) {
            throw new DatabaseError('INVALID_CONFIGURATION', 'Unknown filter column.')
        }
        const column = quoteIdentifier(condition.columnName)
        const op = condition.operator
        if (op === 'isNull') return `${column} IS NULL`
        if (op === 'isNotNull') return `${column} IS NOT NULL`
        const value = condition.value!
        if (op === 'contains' || op === 'startsWith' || op === 'endsWith') {
            const escaped = value.replace(/[!%_]/g, char => `!${char}`)
            parameters.push(`${op === 'startsWith' ? '' : '%'}${escaped}${op === 'endsWith' ? '' : '%'}`)
            return `${column} LIKE ? ESCAPE '!'`
        }
        const symbols = { eq: '=', ne: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=' } as const
        parameters.push(value)
        return `${column} ${symbols[op]} ?`
    })
    return {
        sql: clauses.length ? ` WHERE (${clauses.join(filter.match === 'all' ? ' AND ' : ' OR ')})` : '',
        parameters
    }
}
