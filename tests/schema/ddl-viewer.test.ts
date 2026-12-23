import { describe, expect, it } from 'vitest'
import { buildShowCreateSQL, extractDdlDefinition } from '../../src/shared/utils/ddl-viewer.utils'
import type { DdlTarget } from '../../src/shared/types/ddl-viewer.types'
const table: DdlTarget = { kind: 'table', databaseName: 'inventory', objectName: 'items' }
describe('DDL viewer foundation', () => {
    it('generates database SQL', () => expect(buildShowCreateSQL({ kind: 'database', databaseName: 'inventory' })).toBe('SHOW CREATE DATABASE `inventory`'))
    it('generates table SQL', () => expect(buildShowCreateSQL(table)).toBe('SHOW CREATE TABLE `inventory`.`items`'))
    it('supports other object kinds', () => {
        for (const kind of ['view', 'procedure', 'function', 'trigger', 'event'] as const) expect(buildShowCreateSQL({ ...table, kind })).toBe(`SHOW CREATE ${kind.toUpperCase()} \`inventory\`.\`items\``)
    })
    it('escapes embedded backticks', () => expect(buildShowCreateSQL({ ...table, objectName: 'a`b' })).toBe('SHOW CREATE TABLE `inventory`.`a``b`'))
    it('supports spaces and Unicode', () => expect(buildShowCreateSQL({ ...table, objectName: 'mga tala ñ' })).toContain('`mga tala ñ`'))
    it('rejects invalid names', () => { for (const objectName of ['', ' ', 'a\0b', 'a'.repeat(65)]) expect(() => buildShowCreateSQL({ ...table, objectName })).toThrow() })
    it('rejects unsupported kinds', () => expect(() => buildShowCreateSQL({ ...table, kind: 'index' } as unknown as DdlTarget)).toThrow())
    it('preserves raw SQL and context', () => {
        const sql = 'CREATE PROCEDURE p() BEGIN SELECT 1; SELECT 2; END'
        const result = extractDdlDefinition({ ...table, kind: 'procedure' }, [{ 'Create Procedure': sql, sql_mode: 'STRICT_TRANS_TABLES' }])
        expect(result.sql).toBe(sql)
        expect(result.sqlMode).toBe('STRICT_TRANS_TABLES')
        expect(result.timeZone).toBeNull()
    })
    it('reads trigger original statement', () => expect(extractDdlDefinition({ ...table, kind: 'trigger' }, [{ 'SQL Original Statement': 'CREATE TRIGGER t ...' }]).sql).toBe('CREATE TRIGGER t ...'))
    it('rejects missing or ambiguous definitions', () => { for (const rows of [[], [{ 'Create Table': null }], [{ 'Create Table': '' }], [{}, {}]]) expect(() => extractDdlDefinition(table, rows)).toThrow() })
})
