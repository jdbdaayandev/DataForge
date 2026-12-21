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
