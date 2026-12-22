export type ColumnChange = { kind: 'rename'; name: string; newName: string } | { kind: 'drop'; name: string }
const valid = (name: string): boolean => /^[A-Za-z_][A-Za-z0-9_$]{0,63}$/.test(name)
const quote = (name: string): string => { if (!valid(name)) throw new Error('Unsupported identifier: '+name); return '`'+name+'`' }
/** One operation per preview; never reconstruct an existing column definition. */
export function generateColumnChange(database: string, table: string, names: readonly string[], change: ColumnChange): string {
  const target = quote(database)+'.'+quote(table)
  if (!names.includes(change.name)) throw new Error('Original column not found.')
  const original = quote(change.name)
  if (change.kind === 'rename') {
    const next = quote(change.newName)
    if (names.some(n=>n.toLowerCase()===change.newName.toLowerCase())) throw new Error('Column name already exists.')
    return `ALTER TABLE ${target}\n  RENAME COLUMN ${original} TO ${next};`
  }
  if (change.kind !== 'drop') throw new Error('Unsupported operation.')
  if (names.length <= 1) throw new Error('Cannot drop the last column.')
  return `ALTER TABLE ${target}\n  DROP COLUMN ${original};`
}
