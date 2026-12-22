import { describe, expect, it } from 'vitest'
import { generateTableDropDDL as generate } from '../../src/shared/utils/table-drop.utils'

describe('table dropping', () => {
    it('qualifies the target', () => expect(generate('db', 'users')).toBe('DROP TABLE `db`.`users`;'))
    it('rejects system databases', () => expect(() => generate('MYSQL', 'users')).toThrow())
    it('rejects empty identifiers', () => expect(() => generate('db', '')).toThrow())
    it('rejects injected SQL', () => expect(() => generate('db', 'users; DROP')).toThrow())
    it('rejects backticks', () => expect(() => generate('db`', 'users')).toThrow())
    it('rejects oversized identifiers', () => expect(() => generate('db', 'a'.repeat(65))).toThrow())
})
