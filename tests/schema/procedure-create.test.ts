import { describe, expect, it } from 'vitest'
import { generateProtectedProcedureDDL } from '../../src/shared/utils/procedure-create.utils'
import type { ProcedureDefinition } from '../../src/shared/types/procedure-designer.types'
const base: ProcedureDefinition = { databaseName: 'testdb', procedureName: 'sample', parameters: [], security: 'INVOKER', dataAccess: 'READS SQL DATA', deterministic: false, body: 'BEGIN\n SELECT 1;\nEND' }
describe('protected procedure creation', () => {
    it('generates simple CREATE', () => expect(generateProtectedProcedureDDL(base)).toContain('CREATE PROCEDURE'))
    it('allows simple column selection', () => expect(generateProtectedProcedureDDL({...base, body:'BEGIN SELECT id, name FROM employees WHERE id = 1; END'})).toContain('SELECT id'))
    it('rejects definer security', () => expect(() => generateProtectedProcedureDDL({...base, security:'DEFINER'})).toThrow())
    it('rejects function calls', () => expect(() => generateProtectedProcedureDDL({...base, body:'BEGIN SELECT SLEEP(10); END'})).toThrow())
    it('rejects writes', () => expect(() => generateProtectedProcedureDDL({...base, body:'BEGIN DELETE FROM employees; END'})).toThrow())
    it('rejects system databases', () => expect(() => generateProtectedProcedureDDL({...base, databaseName:'mysql'})).toThrow())
})
