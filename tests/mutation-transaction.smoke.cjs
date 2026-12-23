// Run with a TypeScript require hook (see README in the patch).
const assert = require('node:assert/strict')
const { executeMutationTransaction } = require('../src/main/database/mutations/mutation.executor.ts')
const request = { table: { databaseName: 'db_test', tableName: 'users' }, operations: [1,2].map(n => ({id: `op${n}`, type:'insert', values:[{columnName:'name',value:`test${n}`}]})) }
function mock({failSecond=false, failCommit=false, failRollback=false, engine='InnoDB', trigger=false}={}) {
  const calls=[]; let inserts=0;
  const connection={calls,
    async query(sql) { if(sql.includes('@@SESSION.sql_mode')) return [[{sqlMode:''}]]; if(sql==='SHOW GRANTS') return [[{grant:'GRANT ALL PRIVILEGES ON *.* TO test'}]]; return [[]]; },
    async execute(sql) {
      if(sql.includes('information_schema.TABLES')) return [[{TABLE_TYPE:'BASE TABLE',ENGINE:engine}]];
      if(sql.includes('information_schema.COLUMNS')) return [[{COLUMN_NAME:'id',DATA_TYPE:'int',COLUMN_TYPE:'int(11)',IS_NULLABLE:'NO',COLUMN_DEFAULT:null,EXTRA:'auto_increment',PRIVILEGES:'select,insert,update'},{COLUMN_NAME:'name',DATA_TYPE:'varchar',COLUMN_TYPE:'varchar(100)',IS_NULLABLE:'NO',COLUMN_DEFAULT:null,EXTRA:'',PRIVILEGES:'select,insert,update'}]];
      if(sql.includes('information_schema.TRIGGERS')) return [trigger?[{TRIGGER_NAME:'t',EVENT_MANIPULATION:'INSERT',ACTION_TIMING:'BEFORE'}]:[]];
      if(sql.includes('information_schema.REFERENTIAL_CONSTRAINTS')) return [[]];
      if(sql.includes('information_schema.KEY_COLUMN_USAGE')) return [[{COLUMN_NAME:'id'}]];
      if(/^INSERT/i.test(sql.trim())) {calls.push('insert'); if(++inserts===2 && failSecond) throw {code:'ER_DUP_ENTRY'}; return [{affectedRows:1,warningStatus:0,insertId:inserts}];}
      if(sql.startsWith('SET SESSION')) return [{}];
      throw Error('Unexpected SQL: '+sql);
    },
    async beginTransaction(){calls.push('begin')}, async commit(){calls.push('commit');if(failCommit) throw Error('lost connection')}, async rollback(){calls.push('rollback');if(failRollback) throw Error('lost connection')}, destroy(){calls.push('destroy')}
  }; return connection;
}
(async()=>{
  let c=mock(); assert.equal((await executeMutationTransaction(c,request)).summary.inserted,2); assert.deepEqual(c.calls,['begin','insert','insert','commit','destroy']);
  for(const [opts,code,expected] of [
    [{failSecond:true},'RECORD_CONFLICT',['begin','insert','insert','rollback','destroy']],
    [{failCommit:true},'COMMIT_UNKNOWN',['begin','insert','insert','commit','destroy']],
    [{failSecond:true,failRollback:true},'ROLLBACK_FAILED',['begin','insert','insert','rollback','destroy']],
    [{engine:'MyISAM'},'UNSUPPORTED_TABLE',['begin','rollback','destroy']],
    [{trigger:true},'UNSUPPORTED_TABLE',['begin','rollback','destroy']]
  ]) {c=mock(opts); await assert.rejects(executeMutationTransaction(c,request),{code});assert.deepEqual(c.calls,expected);}
  console.log('6 transaction smoke tests passed');
})().catch(e=>{console.error(e);process.exitCode=1});
