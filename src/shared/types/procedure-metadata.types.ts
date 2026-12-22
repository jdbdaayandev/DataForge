export interface ProcedureParameterMetadata {
    ordinalPosition: number
    name: string | null
    mode: string | null
    dataType: string | null
}

export interface ProcedureMetadata {
    databaseName: string
    procedureName: string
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
    parameters: ProcedureParameterMetadata[]
}
