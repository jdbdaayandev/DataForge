import { parseSqlScript } from './sql-script.parser'

export type SqlRiskLevel = 'low' | 'medium' | 'high' | 'critical' | 'unknown'
export interface SqlRiskFinding {
    statement: number
    level: SqlRiskLevel
    code: string
    message: string
}
export interface SqlRiskReport {
    level: SqlRiskLevel
    statementCount: number
    findings: SqlRiskFinding[]
    requiresReview: boolean
}

const rank: Record<SqlRiskLevel, number> = { low: 0, medium: 1, high: 2, critical: 3, unknown: 4 }

/** Lexical inspection only; not a grammar, authorization check or proof of safety. */
export function analyzeSqlRisk(source: string): SqlRiskReport {
    const findings: SqlRiskFinding[] = []
    let statementCount = 0
    const add = (statement: number, level: SqlRiskLevel, code: string, message: string): void => {
        findings.push({ statement, level, code, message })
    }
    try {
        const statements = parseSqlScript(source)
        statementCount = statements.length
        if (!statementCount) add(0, 'unknown', 'EMPTY', 'No SQL statement found.')
        for (const statement of statements) {
            const n = statement.index + 1
            // Parser rejects ambiguous backslash escapes and executable comments first.
            const masked = statement.sql.replace(/'(?:''|[^'])*'|"(?:""|[^"])*"|`(?:``|[^`])*`|\/\*[\s\S]*?\*\/|#[^\r\n]*|--(?=[\x00-\x20\x7f]|$)[^\r\n]*/g, match => /^['"`]/.test(match) ? ' ? ' : ' ')
            if (/[^\x20-\x7e\t\r\n]/.test(masked)) {
                add(n, 'unknown', 'AMBIGUOUS', 'Unsupported characters outside quoted SQL; review manually.')
                continue
            }
            const tokens: string[] = masked.toUpperCase().match(/[A-Z_][A-Z0-9_$]*|[();?]|\S/g) ?? []
            let depth = 0
            const top: string[] = []
            for (const token of tokens) {
                if (token === '(') depth++
                else if (token === ')') depth--
                else if (depth === 0) top.push(token)
                if (depth < 0) break
            }
            if (depth !== 0) { add(n, 'unknown', 'PARENTHESES', 'Unbalanced parentheses.'); continue }
            const verb = top[0]
            if (verb === 'UPDATE' || verb === 'DELETE') {
                add(n, top.includes('WHERE') ? 'high' : 'critical', top.includes('WHERE') ? 'DATA_CHANGE' : 'MISSING_WHERE', top.includes('WHERE') ? 'Changes existing records. Verify the predicate and affected rows.' : 'No top-level WHERE detected. Many or all records may be affected.')
            } else if (['DROP', 'TRUNCATE'].includes(verb)) {
                add(n, 'critical', 'DESTRUCTIVE_DDL', 'May remove data or database objects; rollback may not be possible.')
            } else if (verb === 'ALTER' && top.some(t => ['DROP', 'MODIFY', 'CHANGE', 'RENAME'].includes(t))) {
                add(n, 'critical', 'DESTRUCTIVE_ALTER', 'May remove data, convert values or break dependencies. Rollback may not be possible.')
            } else if (['ALTER', 'RENAME', 'CREATE', 'GRANT', 'REVOKE'].includes(verb)) {
                add(n, 'high', 'SCHEMA_OR_ACCESS', 'Changes database structure or permissions; may implicitly commit.')
            } else if (['INSERT', 'REPLACE', 'LOAD'].includes(verb)) {
                add(n, 'high', 'DATA_WRITE', 'Writes data; review target and input.')
            } else if (verb === 'SELECT') {
                if (tokens.some(t => ['INTO', 'OUTFILE', 'DUMPFILE', 'LOCK', 'UPDATE'].includes(t))) add(n, 'high', 'SELECT_SIDE_EFFECT', 'SELECT may write output, acquire locks or change session state.')
                else if (tokens.includes('(')) add(n, 'medium', 'COMPLEX_SELECT', 'Expressions or nested queries may have side effects or resource costs.')
                else add(n, 'low', 'SELECT', 'No obvious destructive keyword detected; safety is not guaranteed.')
            } else {
                add(n, 'unknown', 'UNCLASSIFIED', 'Statement is not supported by the risk classifier. Review manually.')
            }
        }
        if (statementCount > 1) add(0, 'high', 'BATCH', 'Multiple statements may partially commit before a later failure.')
    } catch {
        add(0, 'unknown', 'PARSE_FAILED', 'SQL could not be reliably inspected. Manual review required.')
    }
    const level = findings.reduce<SqlRiskLevel>((max, f) => rank[f.level] > rank[max] ? f.level : max, 'low')
    return { level, statementCount, findings, requiresReview: level !== 'low' }
}
