import { describe, expect, it } from 'vitest'
import { generateTableTruncateDDL as generate } from '../../src/shared/utils/table-truncate.utils'

describe('table truncation', () => {
    it('qualifies the target', () => expect(generate('db', 'users')).toBe('TRUNCATE TABLE `db`.`users`;'))
    it('rejects system databases', () => expect(() => generate('MYSQL', 'users')).toThrow())
    it('rejects empty identifiers', () => expect(() => generate('db', '')).toThrow())
    it('rejects injected SQL', () => expect(() => generate('db', 'users; DROP')).toThrow())
    it('rejects backticks', () => expect(() => generate('db`', 'users')).toThrow())
    it('rejects oversized identifiers', () => expect(() => generate('db', 'a'.repeat(65))).toThrow())
})
