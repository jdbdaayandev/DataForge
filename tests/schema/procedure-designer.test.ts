import { describe, expect, it } from 'vitest'
import { generateProcedureDDL, generateProcedureDropDDL, normalizeProcedureBody, normalizeProcedureType } from '../../src/shared/utils/procedure-designer.utils'
import type { ProcedureDefinition } from '../../src/shared/types/procedure-designer.types'
const draft: ProcedureDefinition = { databaseName: 'db', procedureName: 'p', parameters: [{ name: 'n', mode: 'INOUT', dataType: 'INT' }], security: 'INVOKER', dataAccess: 'CONTAINS SQL', deterministic: false, body: 'BEGIN\nSET n = n + 1;\nSELECT n;\nEND' }
describe('procedure designer foundation', () => {
    it('generates qualified create', () => expect(generateProcedureDDL(draft)).toContain('CREATE PROCEDURE `db`.`p`(INOUT `n` INT)'))
    it('generates drop', () => expect(generateProcedureDropDDL('db','p')).toBe('DROP PROCEDURE `db`.`p`;'))
    it('blocks system databases', () => expect(() => generateProcedureDropDDL('MYSQL','p')).toThrow())
    it('blocks invalid names', () => expect(() => generateProcedureDropDDL('db','p;')).toThrow())
    it('blocks duplicate parameters', () => expect(() => generateProcedureDDL({...draft, parameters: [...draft.parameters, {...draft.parameters[0], name:'N'}]})).toThrow())
    it('normalizes decimal', () => expect(normalizeProcedureType('decimal(12, 2)')).toBe('DECIMAL(12,2)'))
    it('rejects invalid scale', () => expect(() => normalizeProcedureType('DECIMAL(2,3)')).toThrow())
    it('rejects type injection', () => expect(() => normalizeProcedureType('INT); DROP TABLE t')).toThrow())
    it('preserves quoted semicolons', () => expect(normalizeProcedureBody("BEGIN SELECT 'a;b'; END;")).toBe("BEGIN SELECT 'a;b'; END"))
    it('rejects appended statements', () => expect(() => normalizeProcedureBody('BEGIN SELECT 1; END; DROP TABLE t;')).toThrow())
    it('rejects incomplete statements', () => expect(() => normalizeProcedureBody('BEGIN SELECT 1 END')).toThrow())
    it('rejects nested blocks', () => expect(() => normalizeProcedureBody('BEGIN BEGIN SELECT 1; END; END')).toThrow())
    it('rejects executable comments', () => expect(() => normalizeProcedureBody('BEGIN SELECT 1 /*! + 2 */; END')).toThrow())
    it('rejects unclosed quotes', () => expect(() => normalizeProcedureBody("BEGIN SELECT 'a; END")).toThrow())
})
