import { describe, expect, it } from 'vitest'
import { optimizeSql } from '../../src/shared/utils/sql-optimizer.utils'
const codes = (sql: string) => optimizeSql(sql).suggestions.map(s => s.code)
describe('SQL optimizer', () => {
    it.each([
        ['SELECT id FROM users;', []],
        ['SELECT * FROM users;', ['SELECT_STAR']],
        ['SELECT COUNT(*) FROM users;', []],
        ['SELECT DISTINCT * FROM users;', ['SELECT_STAR']],
        ['SELECT id FROM t WHERE YEAR(d)=2026;', ['FUNCTION_PREDICATE','YEAR_RANGE']],
        ['SELECT id FROM t WHERE LOWER(name)=\'a\';', ['FUNCTION_PREDICATE']],
        ['SELECT id FROM t LIMIT 10000, 20;', ['LARGE_OFFSET']],
        ['SELECT id FROM t LIMIT 20 OFFSET 10000;', ['LARGE_OFFSET']],
        ['SELECT id FROM t LIMIT 20 OFFSET 10;', []],
        ['SELECT id FROM t ORDER BY RAND();', ['RANDOM_SORT']],
        ["SELECT 'ORDER BY RAND()';", []],
        ['SELECT id FROM t /* ORDER BY RAND() */;', []],
        ['DELETE FROM t;', []],
        ['SELECT id FROM t WHERE YEAR(d)=9999;', ['FUNCTION_PREDICATE']],
        ['SELECT id FROM t WHERE YEAR(d)=2026; SELECT 1;', ['FUNCTION_PREDICATE']],
    ] as [string,string[]][])('analyzes %s', (sql, expected) => expect(codes(sql)).toEqual(expected))
    it('returns a candidate without modifying input', () => {
        const sql = 'SELECT id FROM t WHERE YEAR(d)=2026;'
        const s = optimizeSql(sql).suggestions.find(s => s.code === 'YEAR_RANGE')!
        expect(s.suggestedSql).toBe("SELECT id FROM t WHERE d >= '2026-01-01' AND d < '2027-01-01';")
        expect(sql.slice(s.start,s.end)).toBe('YEAR(d)=2026')
    })
    it('rejects executable comments', () => expect(optimizeSql('/*! SELECT 1 */').coverage).toBe('unsupported'))
    it('limits input size', () => expect(optimizeSql(' '.repeat(100001)).coverage).toBe('unsupported'))
})
