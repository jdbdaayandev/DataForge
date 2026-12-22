export type EventIntervalUnit = 'MINUTE' | 'HOUR' | 'DAY' | 'WEEK' | 'MONTH' | 'YEAR'
export type EventSchedule =
    | { kind: 'once'; at: string }
    | { kind: 'recurring'; interval: number; unit: EventIntervalUnit; starts: string; ends?: string }
export interface EventDefinition {
    databaseName: string
    eventName: string
    schedule: EventSchedule
    preserve: boolean
    body: { kind: 'noop' }
}
