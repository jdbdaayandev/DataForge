import type { DesignerColumn } from '../types/table-designer.types'
import { validateTableDesign, renderDesignerColumn } from './table-designer.utils'

/** Additive-only preview. Existing definitions are never reconstructed from partial metadata. */
export function generateAddColumns(databaseName: string, tableName: string, existingNames: readonly string[], columns: DesignerColumn[]): string {
  if (!existingNames.length) throw new Error('Existing schema is unavailable.')
  const issues = validateTableDesign({ databaseName, tableName, columns, primaryKey: [] })
  if (issues.length) throw new Error(issues.map(i => i.message).join(' '))
  const names = new Set(existingNames.map(n => n.toLowerCase()))
  for (const c of columns) {
    if (names.has(c.name.toLowerCase())) throw new Error('Column already exists: ' + c.name)
    if (!c.nullable || c.autoIncrement || c.defaultValue.kind !== 'none') throw new Error('Only nullable columns without explicit defaults are supported in this stage.')
    names.add(c.name.toLowerCase())
  }
  return `ALTER TABLE \`${databaseName}\`.\`${tableName}\` (PLACEHOLDER);`.replace(' (PLACEHOLDER)', '\n  ' + columns.map(c => 'ADD COLUMN ' + renderDesignerColumn(c)).join(',\n  '))
}
