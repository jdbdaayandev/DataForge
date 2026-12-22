import type { EventDefinition } from './event-designer.types'
export type EventWriteOutcome = { status: 'created' | 'altered' | 'enabled' | 'disabled' | 'dropped' | 'outcome-unknown'; message: string }
export type EventWriteRequest = { kind: 'create'; definition: EventDefinition } | { kind: 'comment'; database: string; name: string; expected: string; comment: string } | { kind: 'enable' | 'disable' | 'drop'; database: string; name: string; expected: string; confirmation: string }
