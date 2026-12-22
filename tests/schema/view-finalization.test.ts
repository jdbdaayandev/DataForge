import { describe, expect, it } from 'vitest'
import { generateAlterViewDDL, generateViewDDL, generateViewDropDDL, normalizeViewSelect } from '../../src/shared/utils/view-designer.utils'
import { analyzeSqlRisk } from '../../src/shared/utils/sql-risk.utils'
import type { ViewDefinition } from '../../src/shared/types/view-designer.types'

const draft: ViewDefinition = { databaseName: 'db', viewName: 'v', selectSql: 'SELECT id FROM users', algorithm: 'UNDEFINED', security: 'INVOKER', checkOption: 'NONE' }
const original = 'CREATE ALGORITHM=UNDEFINED DEFINER=`owner`@`localhost` SQL SECURITY INVOKER VIEW `db`.`v` AS SELECT id FROM users'

describe('view management finalization', () => {
    it('preserves the verified definer', () => expect(generateAlterViewDDL(draft, original, 'owner@localhost')).toContain('DEFINER = `owner`@`localhost`'))
    it('rejects inconsistent definer metadata', () => expect(() => generateAlterViewDDL(draft, original, 'other@localhost')).toThrow())
    it('rejects missing definer metadata', () => expect(() => generateAlterViewDDL(draft, '', '')).toThrow())
    it('rejects unsupported account syntax', () => expect(() => generateAlterViewDDL(draft, original.replace('owner', 'a b'), 'a b@localhost')).toThrow())
    it('rejects ambiguous unquoted whitespace', () => expect(() => normalizeViewSelect('SELECT\u00a01')).toThrow())
    it('allows quoted Unicode', () => expect(normalizeViewSelect("SELECT 'José'")).toBe("SELECT 'José'"))
    it('requires review for create', () => expect(analyzeSqlRisk(generateViewDDL('create', draft))).toMatchObject({ level: 'high', statementCount: 1, requiresReview: true }))
    it('requires review for alter', () => expect(analyzeSqlRisk(generateAlterViewDDL(draft, original, 'owner@localhost'))).toMatchObject({ level: 'high', statementCount: 1, requiresReview: true }))
    it('requires critical review for drop', () => expect(analyzeSqlRisk(generateViewDropDDL('db', 'v'))).toMatchObject({ level: 'critical', statementCount: 1, requiresReview: true }))
    it('rejects injected additional statements', () => expect(() => generateViewDDL('create', { ...draft, selectSql: 'SELECT 1; DROP VIEW v' })).toThrow())
})
