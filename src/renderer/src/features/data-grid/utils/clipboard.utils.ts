import type { DatabaseValue } from '@shared/types/database.types'

export type ClipboardFormat = 'tsv' | 'csv' | 'json'

export function cellText(value: DatabaseValue): string {
    if (value === null) return 'NULL'
    return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

// Prevent spreadsheet formula execution in exported text cells.
function spreadsheetText(value: string): string {
    return /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(value) ? "'" + value : value
}

export function serializeRecords(
    names: string[], rows: DatabaseValue[][],
    format: ClipboardFormat, headers = true
): string {
    if (format === 'json') {
        if (new Set(names).size !== names.length) {
            throw new Error('JSON requires unique column names.')
        }
        return JSON.stringify(rows.map(row => Object.fromEntries(
            names.map((name, index) => [name, row[index]])
        )), null, 2)
    }
    const delimiter = format === 'csv' ? ',' : '\t'
    const escape = (value: string): string => {
        const safe = spreadsheetText(value)
        return safe.includes(delimiter) || /["\r\n]/.test(safe)
            ? '"' + safe.replace(/"/g, '""') + '"' : safe
    }
    const lines = rows.map(row => row.map(value => escape(cellText(value))).join(delimiter))
    if (headers) lines.unshift(names.map(escape).join(delimiter))
    return lines.join('\r\n')
}

export async function writeClipboard(text: string): Promise<void> {
    if (new TextEncoder().encode(text).length > 16 * 1024 * 1024) {
        throw new Error('Clipboard content exceeds 16 MiB. Copy fewer records.')
    }
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard is unavailable.')
    await navigator.clipboard.writeText(text)
}

export interface SqlClipboardTarget {
    databaseName: string
    tableName: string
    schemaName?: string
}

function quoteIdentifier(name: string): string {
    if (!name || name.includes('\0')) throw new Error('Invalid SQL identifier.')
    return '`' + name.replace(/`/g, '``') + '`'
}

function sqlValue(value: DatabaseValue): string {
    if (value === null) return 'NULL'
    if (typeof value === 'boolean') return value ? '1' : '0'
    if (typeof value === 'number') {
        if (!Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value))) {
            throw new Error('Cannot safely serialize this number.')
        }
        return String(value)
    }
    if (typeof value !== 'string') throw new Error('SQL copy does not support binary or structured values.')
    // Hex encoding avoids SQL-mode-dependent quote and backslash escaping.
    const hex = Array.from(new TextEncoder().encode(value), byte => byte.toString(16).padStart(2, '0')).join('')
    return `CONVERT(X'${hex}' USING utf8mb4)`
}

export function serializeSqlInserts(target: SqlClipboardTarget, names: string[], rows: DatabaseValue[][]): string {
    if (!names.length || new Set(names).size !== names.length || !rows.length) throw new Error('SQL copy requires records and unique columns.')
    if (target.schemaName && target.schemaName !== target.databaseName) throw new Error('Unsupported MySQL schema.')
    const table = `${quoteIdentifier(target.databaseName)}.${quoteIdentifier(target.tableName)}`
    const prefix = `INSERT INTO ${table} (${names.map(quoteIdentifier).join(', ')}) VALUES (`
    const statements: string[] = []
    let size = 0
    const encoder = new TextEncoder()
    for (const row of rows) {
        if (row.length !== names.length) throw new Error('Record shape does not match columns.')
        const statement = prefix + row.map(sqlValue).join(', ') + ');'
        size += encoder.encode(statement).length + 1
        if (size > 16 * 1024 * 1024) throw new Error('SQL clipboard exceeds 16 MiB.')
        statements.push(statement)
    }
    return statements.join('\n')
}
