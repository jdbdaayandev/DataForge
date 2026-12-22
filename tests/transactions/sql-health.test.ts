import { describe, expect, it } from 'vitest'
import { analyzeSqlHealth, resolveSqlQuickFix } from '../../src/shared/utils/sql-health.utils'
const year = 'SELECT id FROM t WHERE YEAR(d)=2026;'
const candidate = "SELECT id FROM t WHERE d >= '2026-01-01' AND d < '2027-01-01';"
describe('SQL health', () => {
    it.each([
        ['', null], ['   ', null], ['SELECT id FROM t;', 100], ['SELECT * FROM t;', 95],
        ['DELETE FROM t;', 30], ['DROP TABLE t;', 30], ['UPDATE t SET x=1 WHERE id=2;', 70],
        [year, 85], ['SELECT id FROM t ORDER BY RAND();', 85], ['SELECT (id FROM t;', null],
        ['/*! SELECT 1 */', null], [' '.repeat(100001), null], ['SELECT 1; SELECT 2;', 70]
    ] as [string, number | null][])('scores %s', (sql, score) => expect(analyzeSqlHealth(sql).score).toBe(score))
    it('does not double count YEAR advice', () => expect(analyzeSqlHealth(year).penalties.performance).toBe(10))
    it('accepts current candidate', () => expect(resolveSqlQuickFix(year, year, candidate)).toBe(candidate))
    it('rejects stale candidate', () => expect(resolveSqlQuickFix(year + ' ', year, candidate)).toBeNull())
    it('rejects arbitrary replacement', () => expect(resolveSqlQuickFix(year, year, 'DROP TABLE t')).toBeNull())
    it('rejects batch candidates', () => expect(analyzeSqlHealth(year + ' SELECT 1;').candidates).toEqual([]))
    it('includes schema warnings', () => expect(analyzeSqlHealth('SELECT id FROM t;', [{code:'UNKNOWN_TABLE', severity:'warning', message:'Unknown table', start:15,end:16}]).score).toBe(88))
    it('rejects candidate when schema warning exists', () => expect(resolveSqlQuickFix(year,year,candidate,[{code:'UNKNOWN_COLUMN',severity:'warning',message:'Unknown column',start:7,end:9}])).toBeNull())
})
