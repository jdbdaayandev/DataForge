import { describe, expect, it } from 'vitest'
import { generateTableDuplicateDDL as generate } from '../../src/shared/utils/table-duplicate.utils'

describe('table duplication', () => {
    it('creates structure only by default', () => expect(generate('db', 'users', 'users_copy')).toEqual(['CREATE TABLE `db`.`users_copy` LIKE `db`.`users`;']))
    it('adds data copy only when requested', () => expect(generate('db', 'users', 'copy', true)).toEqual(['CREATE TABLE `db`.`copy` LIKE `db`.`users`;', 'INSERT INTO `db`.`copy` SELECT * FROM `db`.`users`;']))
    it('rejects identical names', () => expect(() => generate('db', 'users', 'users')).toThrow())
    it('rejects case-only names', () => expect(() => generate('db', 'users', 'Users')).toThrow())
    it('rejects system databases', () => expect(() => generate('mysql', 'users', 'copy')).toThrow())
    it('rejects unsafe identifiers', () => expect(() => generate('db', 'users', 'copy; DROP')).toThrow())
})
