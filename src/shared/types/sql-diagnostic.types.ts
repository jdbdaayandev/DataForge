export interface SqlDiagnostic {
    code: string
    severity: 'error' | 'warning' | 'info'
    message: string
    start: number
    end: number
}
export interface SqlDiagnosticReport {
    diagnostics: SqlDiagnostic[]
    coverage: 'heuristic' | 'unsupported'
}
