export interface SqlOptimization {
    code: string
    message: string
    rationale: string
    start: number
    end: number
    suggestedSql?: string
}
export interface SqlOptimizationReport {
    suggestions: SqlOptimization[]
    coverage: 'heuristic' | 'unsupported'
}
