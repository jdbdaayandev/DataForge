import type { SqlDiagnostic } from './sql-diagnostic.types'
import type { SqlOptimization } from './sql-optimization.types'
import type { SqlRiskLevel } from '../utils/sql-risk.utils'
export interface SqlHealthReport {
    score: number | null
    status: 'empty' | 'limited' | 'analyzed'
    risk: SqlRiskLevel
    diagnostics: SqlDiagnostic[]
    suggestions: SqlOptimization[]
    penalties: { diagnostics: number; safety: number; performance: number }
    candidates: SqlOptimization[]
}
