import { analyzeSqlRisk } from '@shared/utils/sql-risk.utils'
import type { QueryExecutionRequest } from '@shared/types/query-execution.types'

/** Review gate, not an authorization boundary. Never trust a renderer risk score. */
export function enforceQueryGuardian(request: QueryExecutionRequest, batch: boolean): void {
    const report = analyzeSqlRisk(request.sql)
    if (!report.statementCount || report.level === 'unknown') {
        throw new Error('Query Guardian: SQL cannot be reliably split or inspected.')
    }
    if (!batch && report.statementCount !== 1) {
        throw new Error('Query Guardian: Run requires exactly one statement.')
    }
    if (report.requiresReview && request.guardianReviewed !== true) {
        throw new Error(`Query Guardian: ${report.level.toUpperCase()} risk requires explicit review before execution.`)
    }
}
