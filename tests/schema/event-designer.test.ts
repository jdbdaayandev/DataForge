import { describe, expect, it } from 'vitest'
import type { EventDefinition } from '../../src/shared/types/event-designer.types'
import { generateEventDDL, generateEventDropDDL } from '../../src/shared/utils/event-designer.utils'
const draft: EventDefinition = { databaseName: 'inventory', eventName: 'daily_job', schedule: { kind: 'once', at: '2027-01-01 08:00:00' }, preserve: true, body: { kind: 'noop' } }
describe('event designer', () => {
    it('generates a disabled one-time event', () => expect(generateEventDDL(draft)).toContain("ON SCHEDULE AT '2027-01-01 08:00:00'\nON COMPLETION PRESERVE\nDISABLE"))
    it('generates recurring schedules', () => expect(generateEventDDL({ ...draft, schedule: { kind: 'recurring', interval: 1, unit: 'DAY', starts: '2027-01-01 08:00:00' } })).toContain('EVERY 1 DAY STARTS'))
    it('supports end dates', () => expect(generateEventDDL({ ...draft, schedule: { kind: 'recurring', interval: 2, unit: 'HOUR', starts: '2027-01-01 08:00:00', ends: '2027-01-02 08:00:00' } })).toContain("ENDS '2027-01-02 08:00:00'"))
    it('rejects invalid dates', () => expect(() => generateEventDDL({ ...draft, schedule: { kind: 'once', at: '2027-02-30 08:00:00' } })).toThrow())
    it('rejects reversed schedules', () => expect(() => generateEventDDL({ ...draft, schedule: { kind: 'recurring', interval: 1, unit: 'DAY', starts: '2027-01-02 08:00:00', ends: '2027-01-01 08:00:00' } })).toThrow())
    it('rejects zero intervals', () => expect(() => generateEventDDL({ ...draft, schedule: { kind: 'recurring', interval: 0, unit: 'DAY', starts: '2027-01-01 08:00:00' } })).toThrow())
    it('rejects injected identifiers', () => expect(() => generateEventDDL({ ...draft, eventName: 'x; DROP TABLE x' })).toThrow())
    it('protects system schemas', () => expect(() => generateEventDropDDL('mysql', 'job')).toThrow())
    it('generates drop SQL', () => expect(generateEventDropDDL('inventory', 'daily_job')).toBe('DROP EVENT `inventory`.`daily_job`;'))
    it('supports non-preservation', () => expect(generateEventDDL({ ...draft, preserve: false })).toContain('ON COMPLETION NOT PRESERVE'))
})
