import { describe, expect, it } from 'vitest'
import { generateTableRenameDDL } from '../../src/shared/utils/table-rename.utils'
describe('table rename DDL', () => {
    it('qualifies both table names', () => expect(generateTableRenameDDL('inventory', 'items', 'products')).toBe('RENAME TABLE `inventory`.`items` TO `inventory`.`products`;'))
    it('rejects unchanged names', () => expect(() => generateTableRenameDDL('inventory', 'items', 'items')).toThrow())
    it('rejects case-only renames', () => expect(() => generateTableRenameDDL('inventory', 'items', 'ITEMS')).toThrow())
    it('rejects system schemas', () => expect(() => generateTableRenameDDL('MYSQL', 'items', 'products')).toThrow())
    it('rejects injected destination', () => expect(() => generateTableRenameDDL('inventory', 'items', 'x`; DROP TABLE y')).toThrow())
    it('rejects invalid source', () => expect(() => generateTableRenameDDL('inventory', 'a.b', 'products')).toThrow())
    it('rejects cross-schema input', () => expect(() => generateTableRenameDDL('a.b', 'items', 'products')).toThrow())
    it('rejects overlong names', () => expect(() => generateTableRenameDDL('inventory', 'items', 'a'.repeat(65))).toThrow())
})
