import { describe, expect, it } from 'vitest'
import { analyzeSqlDiagnostics } from '../../src/shared/utils/sql-diagnostics.utils'
const codes = (sql: string) => analyzeSqlDiagnostics(sql).diagnostics.map(d => d.code)
describe('SQL diagnostics', () => {
    it.each([
        ['SELECT id FROM users;', []],
        ['SELECT * FROM users;', ['SELECT_STAR']],
        ['SELECT (1;', ['UNCLOSED_PAREN']],
        ['SELECT 1);', ['UNMATCHED_CLOSE']],
        ['SELECT id FROM;', ['POSSIBLY_INCOMPLETE']],
        ['SELECT id FROM users WHERE id =;', ['POSSIBLY_INCOMPLETE']],
        ['DELETE FROM users;', ['MISSING_WHERE']],
        ['UPDATE users SET id = 1;', ['MISSING_WHERE']],
        ['DELETE FROM users WHERE id = 1;', []],
        ['DROP TABLE users;', ['DESTRUCTIVE_DDL']],
        ["SELECT '(', ')';", []],
        ['SELECT 1 /* ) */;', []],
        ['SELECT COUNT(*) FROM users;', []],
        ['SELECT 1; SELECT * FROM users;', ['SELECT_STAR']],
        ['', []],
        ["SELECT 'unfinished", ['INSPECTION_LIMIT']],
    ] as [string, string[]][])('analyzes %s', (sql, expected) => expect(codes(sql)).toEqual(expected))
    it('preserves source offsets', () => {
        const sql = 'SELECT 1;\n  SELECT * FROM users;'
        const d = analyzeSqlDiagnostics(sql).diagnostics[0]
        expect(sql.slice(d.start, d.end)).toBe('*')
    })
    it('reports unsupported inspection rather than claiming valid syntax', () => {
        expect(analyzeSqlDiagnostics('/*! SELECT 1 */').coverage).toBe('unsupported')
    })
})
