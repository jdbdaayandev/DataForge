import type { DatabaseValue } from '../types/database.types'

/** Preserve column names, including __proto__, without prototype mutation. */
export function serializeJsonRow(columns: string[], row: DatabaseValue[], pretty: boolean): string {
    if (columns.length !== row.length || new Set(columns).size !== columns.length) throw new Error('Invalid JSON row shape.')
    const record = Object.fromEntries(columns.map((name, index) => [name, row[index]]))
    const text = JSON.stringify(record, null, pretty ? 2 : undefined)
    return pretty ? text.split('\n').map(line => '  ' + line).join('\n') : text
}
