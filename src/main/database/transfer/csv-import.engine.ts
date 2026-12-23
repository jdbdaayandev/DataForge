import type { ImportPreview, ImportSource } from '../../../shared/types/import.types'
import { IMPORT_LIMITS, readImportSource } from './import-source'

export interface CsvImportOptions {
    delimiter?: ',' | ';' | '\t'
    headers?: boolean
}

// Preserve strings (including leading zeroes and empty fields). Conversion belongs to mapping.
export function parseCsvImport(data: Uint8Array, options: CsvImportOptions = {}, previewLimit: number = IMPORT_LIMITS.previewRows): ImportPreview {
    const delimiter = options.delimiter ?? ','
    if (![',', ';', '\t'].includes(delimiter) || !Number.isInteger(previewLimit) || previewLimit < 1 || previewLimit > IMPORT_LIMITS.rows || (options.headers !== undefined && typeof options.headers !== 'boolean')) throw new Error('Invalid CSV options.')
    if (data.byteLength > IMPORT_LIMITS.bytes) throw new Error('CSV exceeds file size limit.')
    const text = new TextDecoder('utf-8', { fatal: true }).decode(data)
    let columns: string[] = [], row: string[] = [], field = '', state: 'start' | 'plain' | 'quoted' | 'closed' = 'start'
    const rows: string[][] = []
    let count = 0, width = 0, started = false
    function pushField(): void {
        if (row.length >= IMPORT_LIMITS.columns) throw new Error('CSV column limit exceeded.')
        row.push(field); field = ''; state = 'start'
    }
    function pushRow(): void {
        pushField()
        if (!width) {
            width = row.length
            columns = options.headers !== false ? row.map(v => v.trim()) : row.map((_, i) => `Column ${i + 1}`)
            if (columns.some(v => !v) || new Set(columns.map(v => v.toLowerCase())).size !== columns.length) throw new Error('CSV headers must be nonempty and unique.')
            if (options.headers !== false) { row = []; started = false; return }
        }
        if (row.length !== width) throw new Error(`CSV record ${count + 1} has an inconsistent column count.`)
        if (++count > IMPORT_LIMITS.rows || count * width > 2000000) throw new Error('CSV row limit exceeded.')
        if (rows.length < previewLimit) rows.push(row)
        row = []; started = false
    }
    for (let i = 0; i < text.length; i++) {
        const ch = text[i]
        started = true
        if (state === 'quoted') {
            if (ch === '"') {
                if (text[i + 1] === '"') { field += '"'; i++ } else state = 'closed'
            } else field += ch
            continue
        }
        if (ch === delimiter) { pushField(); continue }
        if (ch === '\r' || ch === '\n') { if (ch === '\r' && text[i + 1] === '\n') i++; pushRow(); continue }
        if (state === 'closed') throw new Error('Unexpected character after quoted CSV field.')
        if (ch === '"') { if (state !== 'start') throw new Error('Unexpected quote in CSV field.'); state = 'quoted' }
        else { field += ch; state = 'plain' }
    }
    if (state === 'quoted') throw new Error('Unterminated quoted CSV field.')
    if (started) pushRow()
    if (!width) throw new Error('CSV file is empty.')
    return { columns, rows, truncated: count > rows.length }
}

export async function previewCsvImport(owner: number, source: ImportSource, options?: CsvImportOptions, limit?: number): Promise<ImportPreview> {
    if (source.format !== 'csv') throw new Error('Expected CSV source.')
    return parseCsvImport(await readImportSource(owner, source), options, limit)
}
