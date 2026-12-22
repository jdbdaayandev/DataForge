export interface FunctionParameter {
    name: string
    dataType: string
}
export type FunctionReturnValue =
    | { kind: 'parameter'; name: string }
    | { kind: 'integer'; value: string }
    | { kind: 'null' }
export interface FunctionDefinition {
    databaseName: string
    functionName: string
    parameters: FunctionParameter[]
    returnType: string
    security: 'INVOKER' | 'DEFINER'
    deterministic: boolean
    returnValue: FunctionReturnValue
}
