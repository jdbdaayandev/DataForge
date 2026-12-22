import type { SqlOptimizationReport } from '../types/sql-optimization.types'
import { parseSqlScript } from './sql-script.parser'

/** Advisory only. Never executes SQL or promises an equivalent rewrite. */
export function optimizeSql(source: string): SqlOptimizationReport {
    const suggestions: SqlOptimizationReport['suggestions'] = []
    if (source.length > 100000) return { suggestions, coverage: 'unsupported' }
    let statements: ReturnType<typeof parseSqlScript>
    try { statements = parseSqlScript(source) } catch { return { suggestions, coverage: 'unsupported' } }
    for (const statement of statements) {
        const raw = source.slice(statement.start, statement.end)
        // Preserve offsets and hide quoted contents and comments.
        const masked = raw.replace(/'(?:''|[^'])*'|"(?:""|[^"])*"|`(?:``|[^`])*`|\/\*[\s\S]*?\*\/|#[^\r\n]*|--(?=[\x00-\x20\x7f]|$)[^\r\n]*/g, m => ' '.repeat(m.length))
        if (!/^\s*SELECT\b/i.test(masked)) continue
        const add = (code: string, message: string, rationale: string, start: number, length: number, suggestedSql?: string): void => {
            if (suggestions.length < 100) suggestions.push({ code, message, rationale, start: statement.start + start, end: statement.start + start + length, ...(suggestedSql ? { suggestedSql } : {}) })
        }
        const star = /^\s*SELECT\s+(?:DISTINCT\s+)?(\*)\s+FROM\b/i.exec(masked)
        if (star) add('SELECT_STAR', 'Select only required columns.', 'May reduce transfer and enable covering indexes.', star[0].indexOf('*'), 1)
        for (const m of masked.matchAll(/\b(?:WHERE|AND|OR)\s+((?:YEAR|MONTH|DATE|LOWER|UPPER)\s*\(\s*[A-Za-z_][\w$]*\s*\))/gi)) {
            add('FUNCTION_PREDICATE', 'Review function applied to a filtered column.', 'A normal index may not support this predicate efficiently. Check EXPLAIN and functional indexes.', m.index! + m[0].indexOf(m[1]), m[1].length)
        }
        // Narrow candidate only: simple single-table YEAR equality, no comments or quoted identifiers.
        const year = /^\s*SELECT\s+(?:\*|[A-Za-z_][\w$]*(?:\s*,\s*[A-Za-z_][\w$]*)*)\s+FROM\s+[A-Za-z_][\w$]*\s+WHERE\s+(YEAR\s*\(\s*([A-Za-z_][\w$]*)\s*\)\s*=\s*(\d{4}))\s*;?\s*$/i.exec(raw)
        if (year && statements.length === 1 && Number(year[3]) >= 1000 && Number(year[3]) <= 9998) {
            const start = raw.indexOf(year[1]); const column = year[2]; const y = Number(year[3])
            const candidate = raw.slice(0, start) + `${column} >= '${y}-01-01' AND ${column} < '${y + 1}-01-01'` + raw.slice(start + year[1].length)
            add('YEAR_RANGE', 'Consider a date range instead of YEAR().', 'Candidate only for a DATE/DATETIME column; verify data type, semantics and EXPLAIN before use.', start, year[1].length, candidate)
        }
        for (const m of masked.matchAll(/\bLIMIT\s+(?:\d+\s*,\s*\d+|\d+\s+OFFSET\s+\d+)/gi)) {
            const offset = /OFFSET\s+(\d+)/i.exec(m[0])?.[1] ?? /LIMIT\s+(\d+)/i.exec(m[0])?.[1]
            if (Number(offset) >= 10000) add('LARGE_OFFSET', 'Consider keyset pagination.', 'Large offsets may scan and discard many rows. Use a stable indexed ordering and cursor.', m.index!, m[0].length)
        }
        for (const m of masked.matchAll(/\bORDER\s+BY\s+RAND\s*\(\s*\)/gi)) add('RANDOM_SORT', 'Review random sorting.', 'Random ordering may require sorting many rows.', m.index!, m[0].length)
    }
    return { suggestions, coverage: 'heuristic' }
}
