import { describe, expect, it } from 'vitest'
import { generateViewDDL, generateViewDropDDL, normalizeViewSelect } from '../../src/shared/utils/view-designer.utils'
import type { ViewDefinition } from '../../src/shared/types/view-designer.types'
const draft: ViewDefinition = { databaseName: 'db', viewName: 'active_users', selectSql: 'SELECT id FROM users;', algorithm: 'UNDEFINED', security: 'INVOKER', checkOption: 'NONE' }
describe('view designer', () => {
    it('creates qualified views', () => expect(generateViewDDL('create', draft)).toBe('CREATE ALGORITHM = UNDEFINED SQL SECURITY INVOKER VIEW `db`.`active_users` AS\nSELECT id FROM users;'))
    it('alters with check option', () => expect(generateViewDDL('alter', { ...draft, checkOption: 'LOCAL' })).toContain('WITH LOCAL CHECK OPTION;'))
    it('drops only views', () => expect(generateViewDropDDL('db', 'v')).toBe('DROP VIEW `db`.`v`;'))
    it('rejects system databases', () => expect(() => generateViewDropDDL('MYSQL', 'v')).toThrow())
    it('rejects invalid identifiers', () => expect(() => generateViewDDL('create', { ...draft, viewName: 'v; DROP' })).toThrow())
    it('rejects multiple statements', () => expect(() => normalizeViewSelect('SELECT 1; DROP TABLE users')).toThrow())
    it('rejects non-select', () => expect(() => normalizeViewSelect('DELETE FROM users')).toThrow())
    it('rejects comments', () => expect(() => normalizeViewSelect('SELECT 1 /*! UNION SELECT 2 */')).toThrow())
    it('rejects INTO', () => expect(() => normalizeViewSelect("SELECT 1 INTO OUTFILE 'x'")).toThrow())
    it('preserves quoted semicolons', () => expect(normalizeViewSelect("SELECT 'a;b' AS value;")).toBe("SELECT 'a;b' AS value"))
    it('rejects unclosed quotes', () => expect(() => normalizeViewSelect("SELECT 'a")).toThrow())
    it('rejects variables', () => expect(() => normalizeViewSelect('SELECT @x')).toThrow())
})
