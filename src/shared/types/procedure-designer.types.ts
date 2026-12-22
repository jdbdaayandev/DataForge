export type ProcedureParameterMode = 'IN' | 'OUT' | 'INOUT'
export interface ProcedureParameter {
    name: string
    mode: ProcedureParameterMode
    dataType: string
}
export interface ProcedureDefinition {
    databaseName: string
    procedureName: string
    parameters: ProcedureParameter[]
    security: 'INVOKER' | 'DEFINER'
    dataAccess: 'CONTAINS SQL' | 'NO SQL' | 'READS SQL DATA' | 'MODIFIES SQL DATA'
    deterministic: boolean
    body: string
}
