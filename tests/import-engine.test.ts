import { describe, expect, it } from 'vitest'
import { parseJsonImport } from '../src/main/database/transfer/import-parser'
import { parseCsvImport } from '../src/main/database/transfer/csv-import.engine'
import { validateImportMapping } from '../src/main/database/transfer/transfer.validator'
const bytes=(s:string)=>new TextEncoder().encode(s)
describe('import parsers and mapping',()=>{
    it('preserves JSON primitive values and leading zeros',()=>expect(parseJsonImport(bytes('[{"id":"001","active":true,"note":null}]')).rows).toEqual([['001',true,null]]))
    it('rejects inconsistent JSON columns',()=>expect(()=>parseJsonImport(bytes('[{"a":1},{"b":2}]'))).toThrow())
    it('rejects unsafe integers',()=>expect(()=>parseJsonImport(bytes('[{"a":9007199254740993}]'))).toThrow())
    it('rejects nested objects',()=>expect(()=>parseJsonImport(bytes('[{"a":{}}]'))).toThrow())
    it('preserves quoted CSV strings',()=>expect(parseCsvImport(bytes('id,name\n001,"a,b"')).rows).toEqual([['001','a,b']]))
    it('rejects malformed CSV',()=>expect(()=>parseCsvImport(bytes('a,b\n1'))).toThrow())
    it('rejects duplicate destination mapping',()=>expect(()=>validateImportMapping([{sourceIndex:0,targetColumn:'a'},{sourceIndex:1,targetColumn:'a'}],2,['a'])).toThrow())
    it('rejects unknown destination columns',()=>expect(()=>validateImportMapping([{sourceIndex:0,targetColumn:'x'}],1,['a'])).toThrow())
})
