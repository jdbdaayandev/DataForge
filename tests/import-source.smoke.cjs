// Run with node tests/import-source.smoke.cjs (requires project TypeScript).
const ts = require('typescript')
const fs = require('node:fs')
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText, filename)
const assert = require('node:assert/strict')
const os = require('node:os')
const path = require('node:path')
const {grantTransferFile} = require('../src/main/database/transfer/transfer-file.registry.ts')
const {readImportSource} = require('../src/main/database/transfer/import-source.ts')
;(async () => {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(),'df-import-'))
 try {
  const file = path.join(dir,'test.csv'); fs.writeFileSync(file,'id,name\n1,A')
  const token = grantTransferFile({owner:1,path:file,direction:'import',format:'csv'})
  assert.equal((await readImportSource(1,{fileToken:token,format:'csv'})).toString(),'id,name\n1,A')
  await assert.rejects(readImportSource(2,{fileToken:token,format:'csv'}))
  await assert.rejects(readImportSource(1,{fileToken:token,format:'json'}))
  await assert.rejects(readImportSource(1,{fileToken:token,format:'sql'}))
  fs.truncateSync(file,100*1024*1024+1)
  await assert.rejects(readImportSource(1,{fileToken:token,format:'csv'}))
  console.log('5 import source checks passed')
 } finally { fs.rmSync(dir,{recursive:true,force:true}) }
})().catch(e=>{console.error(e);process.exitCode=1})
