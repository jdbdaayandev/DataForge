import type { ImportCell, ImportPreview } from '../../../shared/types/import.types'
import { IMPORT_LIMITS } from './import-source'
export function parseJsonImport(data: Uint8Array): ImportPreview {
    const raw: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(data))
    if (!Array.isArray(raw) || !raw.length || raw.length > IMPORT_LIMITS.rows) throw new Error('Expected a nonempty JSON array of records within the row limit.')
    const first = raw[0]
    if (!first || typeof first !== 'object' || Array.isArray(first)) throw new Error('Expected JSON objects.')
    const columns = Object.keys(first)
    if (!columns.length || columns.length > IMPORT_LIMITS.columns || columns.length * raw.length > 2000000) throw new Error('JSON column or cell limit exceeded.')
    const rows = raw.map((record: unknown) => {
        if (!record || typeof record !== 'object' || Array.isArray(record) || Object.keys(record).length !== columns.length || columns.some(c => !Object.prototype.hasOwnProperty.call(record,c))) throw new Error('Inconsistent JSON record columns.')
        return columns.map(c => validateCell((record as Record<string, unknown>)[c]))
    })
    return { columns, rows, truncated: false }
}
export function validateCell(value: unknown): ImportCell {
    if (value === null || typeof value === 'string' || typeof value === 'boolean') return value
    if (typeof value === 'number' && Number.isFinite(value) && (!Number.isInteger(value) || Number.isSafeInteger(value))) return value
    throw new Error('Unsupported cell value; use strings for large integers and nested data.')
}
