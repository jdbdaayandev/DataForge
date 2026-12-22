export type TriggerTiming = 'BEFORE' | 'AFTER'
export type TriggerEvent = 'INSERT' | 'UPDATE' | 'DELETE'
export type TriggerValue =
    | { kind: 'integer'; value: string }
    | { kind: 'null' }
    | { kind: 'column'; row: 'OLD' | 'NEW'; column: string }
export interface TriggerDefinition {
    databaseName: string
    triggerName: string
    tableName: string
    timing: TriggerTiming
    event: TriggerEvent
    assignments: { column: string; value: TriggerValue }[]
}
