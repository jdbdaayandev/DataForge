export type DdlObjectKind = 'database' | 'table' | 'view' | 'procedure' | 'function' | 'trigger' | 'event'

export type DdlTarget =
    | { kind: 'database'; databaseName: string }
    | { kind: Exclude<DdlObjectKind, 'database'>; databaseName: string; objectName: string }

/** Server-returned definition, not an executable or portable migration. */
export interface DdlDefinition {
    target: DdlTarget
    sql: string
    sqlMode: string | null
    characterSetClient: string | null
    collationConnection: string | null
    databaseCollation: string | null
    timeZone: string | null
}
