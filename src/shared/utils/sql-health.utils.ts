import type { SqlDiagnostic } from '../types/sql-diagnostic.types'
import type { SqlHealthReport } from '../types/sql-health.types'
import { analyzeSqlDiagnostics } from './sql-diagnostics.utils'
import { analyzeSqlRisk } from './sql-risk.utils'
import { optimizeSql } from './sql-optimizer.utils'

/** Advisory score only. Schema findings must belong to the exact current SQL snapshot. */
export function analyzeSqlHealth(source: string, schemaFindings: readonly SqlDiagnostic[] = []): SqlHealthReport {
    const blank: SqlHealthReport = { score: null, status: 'empty', risk: 'unknown', diagnostics: [], suggestions: [], candidates: [], penalties: { diagnostics: 0, safety: 0, performance: 0 } }
    if (source.length > 100000) return { ...blank, status: 'limited' }
    if (!source.trim()) return blank
    const syntax = analyzeSqlDiagnostics(source)
    const risk = analyzeSqlRisk(source)
    const optimization = optimizeSql(source)
    const diagnostics = [...syntax.diagnostics, ...schemaFindings.filter(d => ['UNKNOWN_TABLE', 'UNKNOWN_COLUMN'].includes(d.code) && Number.isInteger(d.start) && Number.isInteger(d.end) && d.start >= 0 && d.end > d.start && d.end <= source.length).slice(0, 100)]
    const unique = new Map(diagnostics.map(d => [`${d.code}:${d.start}:${d.end}`, d]))
    const report = { ...blank, risk: risk.level, diagnostics: [...unique.values()], suggestions: optimization.suggestions }
    if (!risk.statementCount && risk.findings.every(f => f.code === 'EMPTY')) return report
    if (syntax.coverage === 'unsupported' || optimization.coverage === 'unsupported' || risk.level === 'unknown') return { ...report, status: 'limited' }
    const safetyCodes = new Set(['MISSING_WHERE', 'DESTRUCTIVE_DDL', 'SELECT_SIDE_EFFECT'])
    const diagnosticPenalty = Math.min(60, report.diagnostics.reduce((sum, d) => sum + (safetyCodes.has(d.code) ? 0 : d.severity === 'error' ? 30 : d.severity === 'warning' ? 12 : 0), 0))
    const safety = { low: 0, medium: 5, high: 30, critical: 70 }[risk.level]
    const performanceCodes = new Set(optimization.suggestions.map(s => s.code === 'YEAR_RANGE' ? 'FUNCTION_PREDICATE' : s.code))
    const performance = Math.min(30, [...performanceCodes].reduce((sum, code) => sum + (code === 'SELECT_STAR' ? 5 : 10), 0))
    const candidates = report.diagnostics.some(d => d.severity === 'error' || d.severity === 'warning') || risk.statementCount !== 1 || !['low', 'medium'].includes(risk.level) ? [] : optimization.suggestions.filter(s => typeof s.suggestedSql === 'string' && s.suggestedSql !== source)
    return { ...report, status: 'analyzed', score: Math.max(0, 100 - diagnosticPenalty - safety - performance), penalties: { diagnostics: diagnosticPenalty, safety, performance }, candidates }
}

/** Reject stale or unrecognized candidates; caller must still confirm before editing. */
export function resolveSqlQuickFix(currentSql: string, analyzedSql: string, candidateSql: string, schemaFindings: readonly SqlDiagnostic[] = []): string | null {
    if (currentSql !== analyzedSql) return null
    return analyzeSqlHealth(currentSql, schemaFindings).candidates.some(c => c.suggestedSql === candidateSql) ? candidateSql : null
}
