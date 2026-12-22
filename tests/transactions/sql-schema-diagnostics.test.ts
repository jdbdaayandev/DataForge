import { describe, expect, it } from 'vitest'
import { analyzeSchemaDiagnostics, extractSchemaReferences } from '../../src/shared/utils/sql-schema-diagnostics.utils'
const snapshot = { tables: ['users'], columns: new Map([['users', ['id', 'name']]]) }
describe('schema diagnostics', () => {
    it('accepts known columns', () => expect(analyzeSchemaDiagnostics('SELECT id, name FROM users;', snapshot)).toEqual([]))
    it('reports unknown table', () => expect(analyzeSchemaDiagnostics('SELECT * FROM usres;', snapshot)[0].code).toBe('UNKNOWN_TABLE'))
    it('reports unknown column', () => expect(analyzeSchemaDiagnostics('SELECT missing FROM users;', snapshot)[0].code).toBe('UNKNOWN_COLUMN'))
    it('preserves offsets', () => { const sql = '\nSELECT `missing` FROM users;'; const d = analyzeSchemaDiagnostics(sql, snapshot)[0]; expect(sql.slice(d.start,d.end)).toBe('`missing`') })
    it('accepts case variants conservatively', () => expect(analyzeSchemaDiagnostics('SELECT ID FROM USERS;', snapshot)).toEqual([]))
    it('skips missing column metadata', () => expect(analyzeSchemaDiagnostics('SELECT missing FROM users;', {tables:['users'],columns:new Map()})).toEqual([]))
    it('skips joins', () => expect(extractSchemaReferences('SELECT id FROM users JOIN other ON 1=1')).toEqual([]))
    it('skips expressions', () => expect(extractSchemaReferences('SELECT COUNT(*) FROM users')).toEqual([]))
    it('skips cross database queries', () => expect(extractSchemaReferences('SELECT id FROM other.users')).toEqual([]))
    it('skips malformed scripts', () => expect(extractSchemaReferences("SELECT 'broken")).toEqual([]))
    it('handles multiple statements', () => expect(analyzeSchemaDiagnostics('SELECT id FROM users; SELECT * FROM missing;', snapshot)).toHaveLength(1))
    it('accepts limit', () => expect(extractSchemaReferences('SELECT id FROM users LIMIT 10')).toHaveLength(1))
    it('skips reserved expressions', () => expect(extractSchemaReferences('SELECT CURRENT_DATE FROM users')).toEqual([]))
    it('skips aliases', () => expect(extractSchemaReferences('SELECT id AS x FROM users')).toEqual([]))
})
