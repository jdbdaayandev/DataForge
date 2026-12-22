export interface ProcedureCallRequest {
    database: string
    procedure: string
    expected: string
    values: (string | null)[]
}
export interface ProcedureCallResult {
    status: 'completed' | 'outcome-unknown'
    message: string
    results: string
}
