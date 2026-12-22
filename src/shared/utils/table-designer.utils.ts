import type { DesignerColumn, DesignIssue, TableDesign } from '../types/table-designer.types'

const TYPES = new Set(['INT','BIGINT','VARCHAR','CHAR','TEXT','DECIMAL','DATE','DATETIME','TIMESTAMP','BOOLEAN','BLOB'])
const INTEGER = new Set(['INT','BIGINT'])
const NUMERIC = new Set(['INT','BIGINT','DECIMAL'])
// Deliberately conservative identifiers; broaden only with dialect-specific tests.
const validName = (name: string): boolean => typeof name === 'string' && /^[A-Za-z_][A-Za-z0-9_$]{0,63}$/.test(name)
const quote = (name: string): string => '`' + name + '`'
const integerBetween = (n: number | undefined, min: number, max: number): boolean => n !== undefined && Number.isInteger(n) && n >= min && n <= max

export function validateTableDesign(design: TableDesign): DesignIssue[] {
  const issues: DesignIssue[] = []
  const add = (path: string, message: string): void => { issues.push({ path, message }) }
  if (!validName(design.databaseName)) add('databaseName','Use a simple identifier of 1–64 characters.')
  if (!validName(design.tableName)) add('tableName','Use a simple identifier of 1–64 characters.')
  if (!design.columns.length || design.columns.length > 256) add('columns','Provide 1–256 columns.')
  const names = new Set<string>()
  let autoCount = 0
  design.columns.forEach((c, i) => {
    const p = `columns.${i}`
    if (!validName(c.name)) add(p+'.name','Invalid column name.')
    const key = c.name.toLowerCase()
    if (names.has(key)) add(p+'.name','Duplicate column name.')
    names.add(key)
    if (!TYPES.has(c.type)) add(p+'.type','Unsupported data type.')
    if (c.type === 'VARCHAR' || c.type === 'CHAR') {
      if (!integerBetween(c.length,1,c.type === 'CHAR' ? 255 : 4096)) add(p+'.length','Invalid character length.')
    } else if (c.type === 'DECIMAL') {
      if (!integerBetween(c.length,1,65) || !integerBetween(c.scale,0,Math.min(c.length ?? 0,30))) add(p+'.length','Invalid DECIMAL precision or scale.')
    } else if (c.length !== undefined) add(p+'.length','Length is not supported for this type.')
    if (c.type !== 'DECIMAL' && c.scale !== undefined) add(p+'.scale','Scale is only supported for DECIMAL.')
    if (c.unsigned && !NUMERIC.has(c.type)) add(p+'.unsigned','UNSIGNED requires a numeric type.')
    if (c.autoIncrement) {
      autoCount++
      if (!INTEGER.has(c.type) || c.nullable || design.primaryKey[0] !== c.name || c.defaultValue.kind !== 'none') add(p+'.autoIncrement','AUTO_INCREMENT requires a non-null integer, first in the primary key, without a default.')
    }
    const d = c.defaultValue
    switch (d.kind) {
      case 'none': break
      case 'null': if (!c.nullable || ['TEXT','BLOB'].includes(c.type)) add(p+'.defaultValue','NULL default not supported here.'); break
      case 'current-timestamp': if (!['DATETIME','TIMESTAMP'].includes(c.type)) add(p+'.defaultValue','CURRENT_TIMESTAMP requires DATETIME or TIMESTAMP.'); break
      case 'literal':
        if (NUMERIC.has(c.type) || c.type === 'BOOLEAN') {
          const pattern = c.type === 'DECIMAL' ? /^-?\d+(?:\.\d+)?$/ : /^-?\d+$/
          if (!pattern.test(d.value) || d.value.length > 80 || (c.unsigned && d.value.startsWith('-')) || (c.type === 'BOOLEAN' && !['0','1'].includes(d.value))) add(p+'.defaultValue','Invalid numeric default.')
          else if (INTEGER.has(c.type)) {
            const n = BigInt(d.value); const bits = c.type === 'INT' ? 32n : 64n
            const min = c.unsigned ? 0n : -(1n << (bits-1n)); const max = (1n << (c.unsigned ? bits : bits-1n))-1n
            if (n < min || n > max) add(p+'.defaultValue','Integer default out of range.')
          } else if (c.type === 'DECIMAL') {
            const [whole, fraction = ''] = d.value.replace(/^-/,'').split('.')
            if (whole.replace(/^0+/,'').length > (c.length ?? 0)-(c.scale ?? 0) || fraction.length > (c.scale ?? 0)) add(p+'.defaultValue','Decimal default exceeds precision or scale.')
          }
        } else if (['VARCHAR','CHAR'].includes(c.type)) {
          // Avoid SQL-mode-dependent escaping; reject backslash and control characters.
          if (typeof d.value !== 'string' || /[\\\x00-\x1f\x7f]/.test(d.value) || [...d.value].length > (c.length ?? 0)) add(p+'.defaultValue','Unsupported or oversized text default.')
        } else add(p+'.defaultValue','Literal defaults are not supported for this type yet.')
        break
      default: add(p+'.defaultValue','Unknown default kind.')
    }
  })
  if (autoCount > 1) add('columns','Only one AUTO_INCREMENT column is allowed.')
  const pk = new Set<string>()
  for (const name of design.primaryKey) {
    const c = design.columns.find(column => column.name === name)
    if (!c || c.nullable || ['TEXT','BLOB'].includes(c.type)) add('primaryKey','Primary key must reference existing non-null indexable columns.')
    if (pk.has(name)) add('primaryKey','Duplicate primary key column.')
    pk.add(name)
  }
  const indexes = design.indexes ?? []
  const foreignKeys = design.foreignKeys ?? []
  if (indexes.length > 32 || foreignKeys.length > 32) add('keys','Maximum 32 indexes and 32 foreign keys.')
  const indexNames = new Set(['primary'])
  const constraintNames = new Set<string>()
  const checkColumns = (columns: string[], path: string): void => {
    if (!columns.length || columns.length > 16 || new Set(columns.map(n => n.toLowerCase())).size !== columns.length) add(path,'Select 1–16 distinct columns.')
    for (const name of columns) {
      const c = design.columns.find(col => col.name === name)
      if (!c || ['TEXT','BLOB'].includes(c.type)) add(path,'Use existing indexable columns.')
    }
  }
  indexes.forEach((idx,i) => {
    const p = `indexes.${i}`
    if (!validName(idx.name) || indexNames.has(idx.name.toLowerCase())) add(p,'Invalid or duplicate index name.')
    indexNames.add(idx.name.toLowerCase())
    checkColumns(idx.columns,p)
  })
  foreignKeys.forEach((fk,i) => {
    const p = `foreignKeys.${i}`
    if (!validName(fk.name) || constraintNames.has(fk.name.toLowerCase())) add(p,'Invalid or duplicate constraint name.')
    constraintNames.add(fk.name.toLowerCase())
    checkColumns(fk.columns,p)
    if (!validName(fk.referencedTable) || fk.referencedColumns.length !== fk.columns.length || fk.referencedColumns.some(n => !validName(n)) || new Set(fk.referencedColumns.map(n => n.toLowerCase())).size !== fk.referencedColumns.length) add(p,'Provide a referenced table and matching distinct columns.')
    const actions = ['RESTRICT','CASCADE','SET NULL','NO ACTION']
    if (!actions.includes(fk.onDelete) || !actions.includes(fk.onUpdate)) add(p,'Unsupported referential action.')
    if ([fk.onDelete,fk.onUpdate].includes('SET NULL') && fk.columns.some(n => !design.columns.find(c => c.name === n)?.nullable)) add(p,'SET NULL requires nullable local columns.')
  })
  return issues
}

export function renderDesignerColumn(c: DesignerColumn): string {
  let sql = `${quote(c.name)} ${c.type}`
  if (c.type === 'DECIMAL') sql += `(${c.length},${c.scale})`
  else if (c.type === 'VARCHAR' || c.type === 'CHAR') sql += `(${c.length})`
  if (c.unsigned) sql += ' UNSIGNED'
  sql += c.nullable ? ' NULL' : ' NOT NULL'
  const d = c.defaultValue
  if (d.kind === 'null') sql += ' DEFAULT NULL'
  if (d.kind === 'current-timestamp') sql += ' DEFAULT CURRENT_TIMESTAMP'
  if (d.kind === 'literal') sql += ' DEFAULT ' + (NUMERIC.has(c.type) || c.type === 'BOOLEAN' ? d.value : "'" + d.value.replace(/'/g,"''") + "'")
  if (c.autoIncrement) sql += ' AUTO_INCREMENT'
  return sql
}

export function generateCreateTable(design: TableDesign): string {
  const issues = validateTableDesign(design)
  if (issues.length) throw new Error(issues.map(i => `${i.path}: ${i.message}`).join('\n'))
  const lines = design.columns.map(renderDesignerColumn)
  if (design.primaryKey.length) lines.push(`PRIMARY KEY (${design.primaryKey.map(quote).join(', ')})`)
  for (const idx of design.indexes ?? []) lines.push(`${idx.unique ? 'UNIQUE ' : ''}KEY ${quote(idx.name)} (${idx.columns.map(quote).join(', ')})`)
  for (const fk of design.foreignKeys ?? []) lines.push(`CONSTRAINT ${quote(fk.name)} FOREIGN KEY (${fk.columns.map(quote).join(', ')}) REFERENCES ${quote(design.databaseName)}.${quote(fk.referencedTable)} (${fk.referencedColumns.map(quote).join(', ')}) ON DELETE ${fk.onDelete} ON UPDATE ${fk.onUpdate}`)
  return `CREATE TABLE ${quote(design.databaseName)}.${quote(design.tableName)} (\n  ${lines.join(',\n  ')}\n) ENGINE=InnoDB;`
}
