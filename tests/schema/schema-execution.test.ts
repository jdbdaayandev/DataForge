import { describe, expect, it } from 'vitest'
import { analyzeSqlRisk } from '../../src/shared/utils/sql-risk.utils'
import { enforceQueryGuardian } from '../../src/main/database/execution/query-guardian.guard'
import type { QueryExecutionRequest } from '../../src/shared/types/query-execution.types'

const request = (sql: string, guardianReviewed = false): QueryExecutionRequest => ({
    requestId: '12345678-1234-4123-8123-123456789abc',
    connectionId: 'dev', expectedConnectedAt: 1, databaseName: 'app', sql, guardianReviewed
})

describe('Schema execution review', () => {
    it.each([
        ['CREATE TABLE `app`.`users` (`id` INT)', 'high'],
        ['ALTER TABLE `app`.`users` ADD COLUMN `name` VARCHAR(100)', 'high'],
        ['ALTER TABLE `app`.`users` ADD INDEX `idx` (`id`)', 'high'],
        ['ALTER TABLE `app`.`users` MODIFY COLUMN `name` VARCHAR(10)', 'critical'],
        ['ALTER TABLE `app`.`users` RENAME COLUMN `name` TO `full_name`', 'critical'],
        ['ALTER TABLE `app`.`users` DROP COLUMN `name`', 'critical'],
        ['DROP TABLE `app`.`users`', 'critical'],
        ['ALTER TABLE `app`.`users` ADD COLUMN `drop` INT', 'high'],
        ['ALTER TABLE `app`.`users` ADD COLUMN `name` VARCHAR(20) COMMENT \'DROP\'', 'high']
    ])('classifies %s as %s', (sql, level) => {
        expect(analyzeSqlRisk(sql).level).toBe(level)
        expect(() => enforceQueryGuardian(request(sql), false)).toThrow(/review/i)
        expect(() => enforceQueryGuardian(request(sql, true), false)).not.toThrow()
    })
    it('rejects multiple statements in single execution even when reviewed', () => {
        expect(() => enforceQueryGuardian(request('CREATE TABLE t (id INT); DROP TABLE t;', true), false)).toThrow()
    })
    it('rejects executable comments even when reviewed', () => {
        expect(() => enforceQueryGuardian(request('/*! DROP TABLE t */', true), false)).toThrow()
    })
    it('rejects unbalanced definitions even when reviewed', () => {
        expect(() => enforceQueryGuardian(request('CREATE TABLE t (id INT', true), false)).toThrow()
    })
})
