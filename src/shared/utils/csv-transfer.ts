import type { CsvExportInput, CsvOptions, CsvPreview } from '../types/data-transfer.types'
import type { DatabaseValue } from '../types/database.types'

export const DEFAULT_CSV_OPTIONS: Readonly<CsvOptions> = Object.freeze({
    delimiter: ',', includeHeader: true, nullToken: '', protectFormulas: true
})

function validateOptions(options: CsvOptions): void {
    if (![',', ';', '\t'].includes(options.delimiter)) throw new Error('Invalid CSV delimiter')
    if (typeof options.nullToken !== 'string' || typeof options.includeHeader !== 'boolean' || typeof options.protectFormulas !== 'boolean') throw new Error('Invalid CSV options')
}

function encode(value: DatabaseValue, options: CsvOptions): string {
    let text = value === null ? options.nullToken : typeof value === 'object' ? JSON.stringify(value) : String(value)
    // Spreadsheet-safe mode intentionally changes formula-like text, not numeric values.
    if (options.protectFormulas && (typeof value === 'string' || value === null) && /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(text)) text = "'" + text
    return text.includes(options.delimiter) || /["\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text
}

export function serializeCsv(input: CsvExportInput): string {
    validateOptions(input.options)
    if (!input.columns.length) throw new Error('CSV requires at least one column')
    const lines: string[] = []
    if (input.options.includeHeader) lines.push(input.columns.map(value => encode(value, input.options)).join(input.options.delimiter))
    for (const row of input.rows) {
        if (row.length !== input.columns.length) throw new Error('CSV row width does not match columns')
        lines.push(row.map(value => encode(value, input.options)).join(input.options.delimiter))
    }
    return lines.length ? lines.join('\r\n') + '\r\n' : ''
}

/** Bounded preview only. Full imports will use a streaming parser. */
export function previewCsv(source: string, options: CsvOptions, maxRows = 100): CsvPreview {
    validateOptions(options)
    if (!Number.isInteger(maxRows) || maxRows < 1 || maxRows > 1000) throw new Error('Invalid preview row limit')
    if (source.length > 2_000_000) throw new Error('CSV preview exceeds size limit')
    const text = source.replace(/^\uFEFF/, '')
    const records: string[][] = []
    const limit = maxRows + (options.includeHeader ? 1 : 0)
    let row: string[] = [], field = '', quoted = false, closed = false, started = false, truncated = false
    const pushField = (): void => { row.push(field); field = ''; closed = false; started = false }
    const pushRow = (): void => { pushField(); records.push(row); row = [] }
    for (let i = 0; i < text.length; i++) {
        if (records.length >= limit) { truncated = true; break }
        const c = text[i]
        if (quoted) {
            if (c === '"') {
                if (text[i + 1] === '"') { field += '"'; i++ }
                else { quoted = false; closed = true }
            } else field += c
        } else if (c === options.delimiter) pushField()
        else if (c === '\r' || c === '\n') {
            if (c === '\r' && text[i + 1] === '\n') i++
            pushRow()
        } else if (closed) throw new Error('Unexpected character after quoted CSV field')
        else if (c === '"') {
            if (started) throw new Error('Unexpected quote in CSV field')
            quoted = true; started = true
        } else { field += c; started = true }
    }
    if (quoted) throw new Error('Unclosed quoted CSV field')
    if (!truncated && (row.length || started || closed)) pushRow()
    const columns = options.includeHeader ? records.shift() ?? [] : (records[0] ?? []).map((_, i) => `Column ${i + 1}`)
    if (records.some(record => record.length !== columns.length)) throw new Error('Inconsistent CSV column count')
    return { columns, rows: records, truncated }
}
