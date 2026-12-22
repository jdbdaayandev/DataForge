import { describe, expect, it } from 'vitest'
import { generateCreateTable, validateTableDesign } from '../../src/shared/utils/table-designer.utils'
import type { TableDesign } from '../../src/shared/types/table-designer.types'
const design = (): TableDesign => ({ databaseName:'app',tableName:'users',columns:[{name:'id',type:'BIGINT',nullable:false,unsigned:true,autoIncrement:true,defaultValue:{kind:'none'}},{name:'name',type:'VARCHAR',length:100,nullable:false,unsigned:false,autoIncrement:false,defaultValue:{kind:'none'}}],primaryKey:['id'] })
describe('table designer',()=>{
 it('generates qualified DDL',()=>expect(generateCreateTable(design())).toContain('CREATE TABLE `app`.`users`'))
 it('generates primary key',()=>expect(generateCreateTable(design())).toContain('PRIMARY KEY (`id`)'))
 it('generates auto increment',()=>expect(generateCreateTable(design())).toContain('BIGINT UNSIGNED NOT NULL AUTO_INCREMENT'))
 it('rejects invalid identifiers',()=>{const d=design();d.tableName='x; DROP TABLE y';expect(()=>generateCreateTable(d)).toThrow()})
 it('rejects duplicate columns',()=>{const d=design();d.columns[1].name='ID';expect(validateTableDesign(d).length).toBeGreaterThan(0)})
 it('rejects empty columns',()=>{const d=design();d.columns=[];expect(()=>generateCreateTable(d)).toThrow()})
 it('rejects invalid length',()=>{const d=design();d.columns[1].length=0;expect(()=>generateCreateTable(d)).toThrow()})
 it('rejects missing primary key reference',()=>{const d=design();d.primaryKey=['missing'];expect(()=>generateCreateTable(d)).toThrow()})
 it('rejects nullable primary key',()=>{const d=design();d.columns[0].nullable=true;expect(()=>generateCreateTable(d)).toThrow()})
 it('escapes quotes in defaults',()=>{const d=design();d.columns[1].defaultValue={kind:'literal',value:"O'Brien"};expect(generateCreateTable(d)).toContain("DEFAULT 'O''Brien'")})
 it('rejects backslash defaults',()=>{const d=design();d.columns[1].defaultValue={kind:'literal',value:'a\\b'};expect(()=>generateCreateTable(d)).toThrow()})
 it('rejects invalid decimal scale',()=>{const d=design();d.columns[1].type='DECIMAL';d.columns[1].length=4;d.columns[1].scale=5;expect(()=>generateCreateTable(d)).toThrow()})
 it('supports timestamp defaults',()=>{const d=design();d.columns[1].type='TIMESTAMP';delete d.columns[1].length;d.columns[1].defaultValue={kind:'current-timestamp'};expect(generateCreateTable(d)).toContain('DEFAULT CURRENT_TIMESTAMP')})
 it('rejects unsupported auto increment type',()=>{const d=design();d.columns[0].type='TEXT';expect(()=>generateCreateTable(d)).toThrow()})
})
