export interface FunctionParameterMetadata {
    ordinalPosition: number
    name: string | null
    dataType: string | null
}

export interface FunctionMetadata {
    databaseName: string
    functionName: string
    returnDataType: string | null
    body: string | null
    createSql: string | null
    definer: string | null
    security: string | null
    dataAccess: string | null
    deterministic: boolean | null
    sqlMode: string | null
    comment: string | null
    characterSetClient: string | null
    collationConnection: string | null
    databaseCollation: string | null
    parameters: FunctionParameterMetadata[]
}
