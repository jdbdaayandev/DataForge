import type { SqlDiagnostic, SqlDiagnosticReport } from '../types/sql-diagnostic.types'
import { parseSqlScript } from './sql-script.parser'
import { analyzeSqlRisk } from './sql-risk.utils'

/** Offsets are zero-based UTF-16, end exclusive. Not a complete SQL grammar. */
export function analyzeSqlDiagnostics(source: string): SqlDiagnosticReport {
    const diagnostics: SqlDiagnostic[] = []
    const add = (code: string, severity: SqlDiagnostic['severity'], message: string, start: number, end: number): void => {
        if (diagnostics.length < 200) diagnostics.push({ code, severity, message, start, end })
    }
    let statements: ReturnType<typeof parseSqlScript>
    try { statements = parseSqlScript(source) } catch (error) {
        add('INSPECTION_LIMIT', 'info', error instanceof Error ? error.message : 'SQL inspection unavailable.', 0, Math.min(source.length, 1))
        return { diagnostics, coverage: 'unsupported' }
    }
    for (const statement of statements) {
        const offset = statement.start
        const raw = source.slice(offset, statement.end)
        // Preserve offsets, hide comments and quoted contents. A quoted value remains one token.
        const masked = raw.replace(/'(?:''|[^'])*'|"(?:""|[^"])*"|`(?:``|[^`])*`|\/\*[\s\S]*?\*\/|#[^\r\n]*|--(?=[\x00-\x20\x7f]|$)[^\r\n]*/g, m => /^['"`]/.test(m) ? '?' + ' '.repeat(m.length - 1) : ' '.repeat(m.length))
        const tokens = Array.from(masked.matchAll(/[A-Za-z_][A-Za-z0-9_$]*|\d+|\S/g), m => ({ text: m[0].toUpperCase(), start: offset + m.index!, end: offset + m.index! + m[0].length }))
        const stack: typeof tokens = []
        for (const t of tokens) {
            if (t.text === '(') stack.push(t)
            if (t.text === ')') {
                if (!stack.length) add('UNMATCHED_CLOSE', 'error', 'Unexpected closing parenthesis.', t.start, t.end)
                else stack.pop()
            }
        }
        for (const t of stack) add('UNCLOSED_PAREN', 'error', 'Missing closing parenthesis.', t.start, t.end)
        const first = tokens[0]
        if (!first) continue
        const last = tokens[tokens.length - 1].text === ';' ? tokens[tokens.length - 2] : tokens[tokens.length - 1]
        if (last && ['SELECT', 'FROM', 'WHERE', 'JOIN', 'SET', 'AND', 'OR', '=', ','].includes(last.text)) {
            add('POSSIBLY_INCOMPLETE', 'warning', `Statement may be incomplete after ${last.text}.`, last.start, last.end)
        }
        if (first.text === 'SELECT' && tokens[1]?.text === '*') {
            add('SELECT_STAR', 'info', 'Consider selecting only the columns you need.', tokens[1].start, tokens[1].end)
        }
        for (const finding of analyzeSqlRisk(statement.sql).findings) {
            if (['MISSING_WHERE', 'DESTRUCTIVE_DDL', 'SELECT_SIDE_EFFECT'].includes(finding.code)) {
                add(finding.code, 'warning', finding.message, first.start, first.end)
            }
        }
    }
    return { diagnostics, coverage: 'heuristic' }
}
