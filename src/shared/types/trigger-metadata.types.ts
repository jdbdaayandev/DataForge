export interface TriggerMetadata {
    databaseName: string
    triggerName: string
    tableName: string | null
    tableSchema: string | null
    timing: string | null
    event: string | null
    actionOrder: number | null
    body: string | null
    createSql: string | null
    definer: string | null
    sqlMode: string | null
    characterSetClient: string | null
    collationConnection: string | null
    databaseCollation: string | null
    created: string | null
}
