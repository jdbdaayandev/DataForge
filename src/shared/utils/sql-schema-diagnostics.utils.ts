import type { SqlDiagnostic } from '../types/sql-diagnostic.types'
import { parseSqlScript } from './sql-script.parser'

export interface SchemaReference { name: string; start: number; end: number }
export interface SimpleSelectReference { table: SchemaReference; columns: SchemaReference[] }
export interface SchemaSnapshot { tables: readonly string[]; columns: ReadonlyMap<string, readonly string[]> }

// Intentionally limited to SELECT col, col FROM table [LIMIT integer].
// Unsupported statements are skipped rather than guessed at.
export function extractSchemaReferences(source: string): SimpleSelectReference[] {
    if (source.length > 65536) return []
    try {
        const result: SimpleSelectReference[] = []
        const identifier = '(?:`(?:[A-Za-z_][A-Za-z0-9_$]*)`|[A-Za-z_][A-Za-z0-9_$]*)'
        const pattern = new RegExp(`^\\s*SELECT\\s+(\\*|${identifier}(?:\\s*,\\s*${identifier})*)\\s+FROM\\s+(${identifier})(?:\\s+LIMIT\\s+\\d+)?\\s*;?\\s*$`, 'i')
        const reserved = /^(SELECT|FROM|WHERE|JOIN|LIMIT|ORDER|GROUP|HAVING|UNION|INTO|AS|DISTINCT|ALL|NULL|TRUE|FALSE|CURRENT_DATE|CURRENT_TIME|CURRENT_TIMESTAMP|LOCALTIME|LOCALTIMESTAMP|UTC_DATE|UTC_TIME|UTC_TIMESTAMP|DEFAULT|CURRENT_USER|SESSION_USER|SYSTEM_USER)$/i
        for (const statement of parseSqlScript(source)) {
            const raw = source.slice(statement.start, statement.end)
            const match = pattern.exec(raw)
            if (!match) continue
            const projectionStart = /^\s*SELECT\s+/i.exec(raw)![0].length
            const tableStart = projectionStart + match[1].length + /^\s+FROM\s+/i.exec(raw.slice(projectionStart + match[1].length))![0].length
            const ref = (token: string, offset: number): SchemaReference => ({ name: token.replace(/^`|`$/g, ''), start: statement.start + offset, end: statement.start + offset + token.length })
            const columns = match[1] === '*' ? [] : Array.from(match[1].matchAll(new RegExp(identifier, 'g')), m => ref(m[0], projectionStart + m.index!))
            if (reserved.test(match[2]) || columns.some(c => reserved.test(source.slice(c.start, c.end)))) continue
            result.push({ table: ref(match[2], tableStart), columns })
        }
        return result
    } catch { return [] }
}

export function analyzeSchemaDiagnostics(source: string, snapshot: SchemaSnapshot): SqlDiagnostic[] {
    const diagnostics: SqlDiagnostic[] = []
    const add = (code: string, ref: SchemaReference, message: string) => {
        if (diagnostics.length < 100) diagnostics.push({ code, severity: 'warning', message, start: ref.start, end: ref.end })
    }
    for (const { table, columns } of extractSchemaReferences(source)) {
        // MySQL table case sensitivity varies by server. Avoid false positives.
        const candidates = snapshot.tables.filter(t => t.toLowerCase() === table.name.toLowerCase())
        if (!candidates.length) {
            add('UNKNOWN_TABLE', table, `Table ${table.name} was not found in the available metadata.`)
            continue
        }
        const actual = candidates.find(t => t === table.name) ?? (candidates.length === 1 ? candidates[0] : undefined)
        if (!actual) continue
        const known = snapshot.columns.get(actual)
        if (!known) continue
        const names = new Set(known.map(c => c.toLowerCase()))
        for (const column of columns) if (!names.has(column.name.toLowerCase())) add('UNKNOWN_COLUMN', column, `Column ${column.name} was not found in metadata for ${actual}.`)
    }
    return diagnostics
}
