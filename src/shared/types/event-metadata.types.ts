export interface EventMetadata {
    databaseName: string
    eventName: string
    eventType: string | null
    executeAt: string | null
    intervalValue: string | null
    intervalField: string | null
    starts: string | null
    ends: string | null
    status: string | null
    onCompletion: string | null
    definer: string | null
    body: string | null
    sqlMode: string | null
    timeZone: string | null
    created: string | null
    lastAltered: string | null
    lastExecuted: string | null
    comment: string | null
    characterSetClient: string | null
    collationConnection: string | null
    databaseCollation: string | null
    createSql: string | null
    schedulerStatus: string | null
}
