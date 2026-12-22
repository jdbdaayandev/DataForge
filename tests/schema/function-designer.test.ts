import { describe, expect, it } from 'vitest'
import type { FunctionDefinition } from '../../src/shared/types/function-designer.types'
import { generateFunctionDDL, generateFunctionDropDDL } from '../../src/shared/utils/function-designer.utils'
const base: FunctionDefinition = { databaseName: 'inventory', functionName: 'identity_value', parameters: [{ name: 'amount', dataType: 'INT' }], returnType: 'INT', security: 'INVOKER', deterministic: true, returnValue: { kind: 'parameter', name: 'amount' } }
describe('function designer', () => {
    it('generates qualified function SQL', () => expect(generateFunctionDDL(base)).toBe('CREATE FUNCTION `inventory`.`identity_value`(`amount` INT)\nRETURNS INT\nDETERMINISTIC\nNO SQL\nSQL SECURITY INVOKER\nRETURN `amount`;'))
    it('supports integer returns', () => expect(generateFunctionDDL({ ...base, returnValue: { kind: 'integer', value: '-42' } })).toContain('RETURN -42;'))
    it('supports NULL returns', () => expect(generateFunctionDDL({ ...base, returnValue: { kind: 'null' } })).toContain('RETURN NULL;'))
    it('rejects duplicate parameters', () => expect(() => generateFunctionDDL({ ...base, parameters: [...base.parameters, { name: 'AMOUNT', dataType: 'INT' }] })).toThrow())
    it('rejects unknown parameters', () => expect(() => generateFunctionDDL({ ...base, returnValue: { kind: 'parameter', name: 'missing' } })).toThrow())
    it('rejects injected literals', () => expect(() => generateFunctionDDL({ ...base, returnValue: { kind: 'integer', value: '1; DROP TABLE x' } })).toThrow())
    it('rejects injected identifiers', () => expect(() => generateFunctionDDL({ ...base, functionName: 'x`; DROP TABLE x' })).toThrow())
    it('rejects invalid return types', () => expect(() => generateFunctionDDL({ ...base, returnType: 'INT; SELECT 1' })).toThrow())
    it('protects system databases', () => expect(() => generateFunctionDDL({ ...base, databaseName: 'MYSQL' })).toThrow())
    it('generates qualified drop SQL', () => expect(generateFunctionDropDDL('inventory', 'identity_value')).toBe('DROP FUNCTION `inventory`.`identity_value`;'))
    it('protects system databases on drop', () => expect(() => generateFunctionDropDDL('sys', 'x')).toThrow())
})
