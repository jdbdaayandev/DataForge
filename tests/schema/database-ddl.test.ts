import { describe, it, expect } from 'vitest'
import { generateDatabaseDDL } from '../../src/shared/utils/database-ddl.utils'
describe('database DDL',()=>{
 it('creates a database',()=>expect(generateDatabaseDDL('create','app')).toBe('CREATE DATABASE `app` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;'))
 it('alters defaults',()=>expect(generateDatabaseDDL('alter','app','latin1','latin1_bin')).toBe('ALTER DATABASE `app` CHARACTER SET latin1 COLLATE latin1_bin;'))
 it('drops a database',()=>expect(generateDatabaseDDL('drop','app')).toBe('DROP DATABASE `app`;'))
 it('rejects injection',()=>expect(()=>generateDatabaseDDL('drop','app`; DROP DATABASE x')).toThrow())
 it('protects system databases',()=>expect(()=>generateDatabaseDDL('drop','MYSQL')).toThrow())
 it('rejects mismatched collations',()=>expect(()=>generateDatabaseDDL('create','app','latin1','utf8mb4_bin')).toThrow())
})
