import { describe, expect, it } from 'vitest'
import { analyzeSqlRisk } from '@shared/utils/sql-risk.utils'
import { enforceQueryGuardian } from '../../src/main/database/execution/query-guardian.guard'
import { validateQueryExecution } from '../../src/main/database/execution/query-execution.validator'
import type { QueryExecutionRequest } from '@shared/types/query-execution.types'

function request(sql: string, guardianReviewed = false): QueryExecutionRequest {
    return { requestId: '12345678-1234-4123-8123-123456789abc', connectionId: 'test', expectedConnectedAt: 123, sql, guardianReviewed }
}

describe('SQL risk classification', () => {
    it.each([
        ['SELECT * FROM users', 'low'],
        ['SELECT COUNT(*) FROM users', 'medium'],
        ['UPDATE users SET active=0 WHERE id=1', 'high'],
        ['UPDATE users SET active=0', 'critical'],
        ['DELETE FROM users', 'critical'],
        ['DROP TABLE users', 'critical'],
        ['TRUNCATE TABLE users', 'critical'],
        ["UPDATE users SET name='WHERE'", 'critical'],
        ['DELETE FROM users /* WHERE id=1 */', 'critical'],
        ['DELETE FROM users WHERE id=1', 'high'],
        ["SELECT 'DROP TABLE users; DELETE FROM users'", 'low'],
        ['SELECT * FROM users FOR UPDATE', 'high'],
        ['SELECT 1; SELECT 2', 'high'],
        ['/*!50000 SELECT 1 */', 'unknown'],
        ["SELECT 'unterminated", 'unknown'],
        ['CALL example()', 'unknown'],
        ['-- comment only', 'unknown'],
        ['SELECT (1', 'unknown'],
    ])('classifies %s as %s', (sql, level) => {
        expect(analyzeSqlRisk(sql).level).toBe(level)
    })
})

describe('backend Guardian review gate', () => {
    it('allows a low-risk statement without review', () => {
        expect(() => enforceQueryGuardian(request('SELECT 1'), false)).not.toThrow()
    })
    it('rejects risky SQL without review', () => {
        expect(() => enforceQueryGuardian(request('DELETE FROM users'), false)).toThrow(/review/i)
    })
    it('accepts reviewed critical SQL at the review gate only', () => {
        expect(() => enforceQueryGuardian(request('DELETE FROM users', true), false)).not.toThrow()
    })
    it.each(['CALL example()', 'SELECT (1', '/*!50000 SELECT 1 */', '-- comment only'])('blocks unknown SQL even with review: %s', sql => {
        expect(() => enforceQueryGuardian(request(sql, true), false)).toThrow(/Guardian/)
    })
    it('blocks multiple statements in single mode', () => {
        expect(() => enforceQueryGuardian(request('SELECT 1; SELECT 2', true), false)).toThrow(/exactly one/)
    })
    it('requires review for a batch', () => {
        expect(() => enforceQueryGuardian(request('SELECT 1; SELECT 2'), true)).toThrow(/review/i)
        expect(() => enforceQueryGuardian(request('SELECT 1; SELECT 2', true), true)).not.toThrow()
    })
    it('rejects a batch containing unknown SQL even with review', () => {
        expect(() => enforceQueryGuardian(request('SELECT 1; CALL example()', true), true)).toThrow(/Guardian/)
    })
    it('rejects nonboolean review flags', () => {
        expect(() => validateQueryExecution({ ...request('DELETE FROM users'), guardianReviewed: 'true' })).toThrow(/review flag/)
    })
    it('defaults omitted review to false', () => {
        expect(validateQueryExecution({ ...request('SELECT 1'), guardianReviewed: undefined }).guardianReviewed).toBe(false)
    })
})
