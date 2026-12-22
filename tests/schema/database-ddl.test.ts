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

describe('database DDL regression',()=>{
 it('rejects empty names',()=>expect(()=>generateDatabaseDDL('create','')).toThrow())
 it('rejects overlong names',()=>expect(()=>generateDatabaseDDL('create','a'.repeat(65))).toThrow())
 it('protects sys from alteration',()=>expect(()=>generateDatabaseDDL('alter','sys')).toThrow())
 it('accepts live server collations',()=>expect(generateDatabaseDDL('create','app','ascii','ascii_bin',[{name:'ascii',defaultCollation:'ascii_general_ci',collations:['ascii_general_ci','ascii_bin']}])).toContain('COLLATE ascii_bin'))
 it('rejects collation absent from live catalog',()=>expect(()=>generateDatabaseDDL('create','app','ascii','ascii_bin',[{name:'ascii',defaultCollation:'ascii_general_ci',collations:['ascii_general_ci']}])).toThrow())
})
