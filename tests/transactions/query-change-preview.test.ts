import { describe, expect, it } from 'vitest'
import { buildQueryChangePreview } from '@shared/utils/query-change-preview.utils'
describe('change preview grammar', () => {
    it('generates bounded update sample', () => { const p = buildQueryChangePreview("UPDATE users SET active=0 WHERE id=1"); expect(p.sampleSql).toBe('SELECT * FROM users WHERE id=1 LIMIT 100'); expect(p.assignments).toEqual([{column:'active',literal:'0'}]) })
    it('generates delete sample', () => { expect(buildQueryChangePreview('DELETE FROM users WHERE id IS NULL;').sampleSql).toBe('SELECT * FROM users WHERE id IS NULL LIMIT 100') })
    it.each(['DELETE FROM users','UPDATE users SET active=0','DELETE FROM users WHERE id=1; SELECT 1','UPDATE users SET active=NOW() WHERE id=1','DELETE FROM users WHERE id IN (SELECT id FROM t)','DELETE FROM users WHERE id=1 OR id=2','UPDATE users SET active=0, active=1 WHERE id=1','DELETE FROM users WHERE id=1 /* comment */'])('rejects %s', sql => { expect(() => buildQueryChangePreview(sql)).toThrow() })
})
