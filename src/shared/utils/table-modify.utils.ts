import type { ColumnInfo, TableStructure } from '../types/database.types'
import type { DesignerColumn } from '../types/table-designer.types'
import { validateTableDesign, renderDesignerColumn } from './table-designer.utils'

const identifier = (s: string): string => {
  if (!/^[A-Za-z_][A-Za-z0-9_$]{0,63}$/.test(s)) throw new Error('Unsupported identifier.')
  return '`' + s + '`'
}
const literal = (s: string): string => {
  if (/[\\\x00-\x1f\x7f]/.test(s)) throw new Error('Unsupported comment characters.')
  return "'" + s.replace(/'/g, "''") + "'"
}
const allowed = ['INT','BIGINT','DECIMAL','VARCHAR','CHAR']
export function editableColumn(c: ColumnInfo): DesignerColumn {
  const a = c.mysqlAttributes
  if (!a || a.extra !== '' || a.generationExpression !== '' && a.generationExpression !== null || c.autoIncrement || c.primaryKey || c.defaultValue !== null) throw new Error('Special attributes, primary keys and existing explicit defaults are not supported yet.')
  const m = /^(int|bigint|decimal|varchar|char)(?:\((\d+)(?:,(\d+))?\))?( unsigned)?$/i.exec(c.columnType)
  if (!m) throw new Error('Unsupported original column type.')
  const type = m[1].toUpperCase() as DesignerColumn['type']
  const sized = ['VARCHAR','CHAR','DECIMAL'].includes(type)
  if (sized && !m[2] || type === 'DECIMAL' && !m[3]) throw new Error('Missing original dimensions.')
  return {name:c.name,type,length:sized?Number(m[2]):undefined,scale:type==='DECIMAL'?Number(m[3]):undefined,nullable:c.nullable,unsigned:!!m[4],autoIncrement:false,defaultValue:{kind:'none'}}
}
export function generateModifyColumn(database: string, table: string, schema: TableStructure, draft: DesignerColumn, comment: string): string {
  const original = schema.columns.find(c=>c.name===draft.name)
  if (!original) throw new Error('Original column missing.')
  const before = editableColumn(original)
  if (schema.indexes.some(i=>i.columns.includes(draft.name)) || schema.foreignKeys.some(f=>f.columns.includes(draft.name))) throw new Error('Indexed or foreign-key columns are not supported in this stage.')
  if (!allowed.includes(draft.type) || draft.autoIncrement) throw new Error('Unsupported target type.')
  const text = (t:string):boolean => ['CHAR','VARCHAR'].includes(t)
  if (text(before.type)!==text(draft.type)) throw new Error('Text-to-numeric conversions are not supported yet.')
  const issues = validateTableDesign({databaseName:database,tableName:table,columns:[draft],primaryKey:[]})
  if (issues.length) throw new Error(issues.map(i=>i.message).join(' '))
  if (comment.length>1024) throw new Error('Comment too long.')
  if (JSON.stringify(before)===JSON.stringify(draft) && comment===(original.comment??'')) throw new Error('No changes.')
  let definition=renderDesignerColumn(draft)
  if (text(draft.type)) {
    const a=original.mysqlAttributes!
    if (!a.characterSet || !a.collation || !/^[A-Za-z0-9_]+$/.test(a.characterSet) || !/^[A-Za-z0-9_]+$/.test(a.collation)) throw new Error('Missing or unsupported character metadata.')
    const prefix=identifier(draft.name)+' '+draft.type+'('+draft.length+')'
    definition=prefix+' CHARACTER SET '+a.characterSet+' COLLATE '+a.collation+definition.slice(prefix.length)
  }
  return `ALTER TABLE ${identifier(database)}.${identifier(table)}\n  MODIFY COLUMN ${definition} COMMENT ${literal(comment)};`
}

/** Only enable AUTO_INCREMENT on a plain, single-column integer primary key. */
export function generateEnableAutoIncrement(database: string, table: string, schema: TableStructure, name: string): string {
  const c = schema.columns.find(column => column.name === name)
  const pk = schema.indexes.find(index => index.primary)
  if (!c || !c.primaryKey || c.nullable || c.autoIncrement || c.defaultValue !== null || !pk || pk.columns.length !== 1 || pk.columns[0] !== name) throw new Error('Requires a non-null single-column primary key without an explicit default.')
  if (schema.columns.some(column => column.autoIncrement) || schema.foreignKeys.some(f => f.columns.includes(name))) throw new Error('Existing AUTO_INCREMENT or foreign-key dependency is not supported.')
  const a = c.mysqlAttributes
  if (!a || a.extra !== '' || (a.generationExpression !== '' && a.generationExpression !== null)) throw new Error('Unsupported column attributes.')
  if (!/^(tinyint|smallint|mediumint|int|bigint)(?:\(\d{1,3}\))?(?: unsigned)?$/i.test(c.columnType)) throw new Error('Requires a plain integer column.')
  return `ALTER TABLE ${identifier(database)}.${identifier(table)} MODIFY COLUMN ${identifier(name)} ${c.columnType} NOT NULL AUTO_INCREMENT COMMENT ${literal(c.comment ?? '')};`
}
