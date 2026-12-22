import { describe, expect, it } from 'vitest'
import type { TriggerDefinition } from '../../src/shared/types/trigger-designer.types'
import { generateTriggerDDL, generateTriggerDropDDL } from '../../src/shared/utils/trigger-designer.utils'
const base: TriggerDefinition = { databaseName: 'inventory', triggerName: 'set_quantity', tableName: 'items', timing: 'BEFORE', event: 'INSERT', assignments: [{ column: 'quantity', value: { kind: 'integer', value: '1' } }] }
describe('trigger designer', () => {
    it('generates qualified trigger SQL', () => expect(generateTriggerDDL(base)).toBe('CREATE TRIGGER `inventory`.`set_quantity`\nBEFORE INSERT ON `inventory`.`items`\nFOR EACH ROW\nBEGIN\n    SET NEW.`quantity` = 1;\nEND;'))
    it('supports OLD on update', () => expect(generateTriggerDDL({ ...base, event: 'UPDATE', assignments: [{ column: 'quantity', value: { kind: 'column', row: 'OLD', column: 'quantity' } }] })).toContain('OLD.`quantity`'))
    it('supports NEW references', () => expect(generateTriggerDDL({ ...base, assignments: [{ column: 'quantity', value: { kind: 'column', row: 'NEW', column: 'other' } }] })).toContain('NEW.`other`'))
    it('supports NULL', () => expect(generateTriggerDDL({ ...base, assignments: [{ column: 'quantity', value: { kind: 'null' } }] })).toContain('= NULL;'))
    it('rejects OLD on insert', () => expect(() => generateTriggerDDL({ ...base, assignments: [{ column: 'quantity', value: { kind: 'column', row: 'OLD', column: 'quantity' } }] })).toThrow())
    it('rejects AFTER assignments', () => expect(() => generateTriggerDDL({ ...base, timing: 'AFTER' })).toThrow())
    it('rejects DELETE assignments', () => expect(() => generateTriggerDDL({ ...base, event: 'DELETE' })).toThrow())
    it('rejects duplicate targets', () => expect(() => generateTriggerDDL({ ...base, assignments: [...base.assignments, { column: 'QUANTITY', value: { kind: 'null' } }] })).toThrow())
    it('rejects empty assignments', () => expect(() => generateTriggerDDL({ ...base, assignments: [] })).toThrow())
    it('rejects injected identifiers', () => expect(() => generateTriggerDDL({ ...base, tableName: 'x`; DROP TABLE x' })).toThrow())
    it('rejects injected literals', () => expect(() => generateTriggerDDL({ ...base, assignments: [{ column: 'quantity', value: { kind: 'integer', value: '1; DROP TABLE x' } }] })).toThrow())
    it('protects system databases', () => expect(() => generateTriggerDDL({ ...base, databaseName: 'mysql' })).toThrow())
    it('generates drop SQL', () => expect(generateTriggerDropDDL('inventory', 'set_quantity')).toBe('DROP TRIGGER `inventory`.`set_quantity`;'))
    it('protects system databases on drop', () => expect(() => generateTriggerDropDDL('sys', 'x')).toThrow())
})
