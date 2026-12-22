export type DesignerDataType = 'INT' | 'BIGINT' | 'VARCHAR' | 'CHAR' | 'TEXT' | 'DECIMAL' | 'DATE' | 'DATETIME' | 'TIMESTAMP' | 'BOOLEAN' | 'BLOB'
export type DesignerDefault = { kind: 'none' } | { kind: 'null' } | { kind: 'literal'; value: string } | { kind: 'current-timestamp' }
export interface DesignerColumn {
  name: string
  type: DesignerDataType
  length?: number
  scale?: number
  nullable: boolean
  unsigned: boolean
  autoIncrement: boolean
  defaultValue: DesignerDefault
}
export interface TableDesign {
  databaseName: string
  tableName: string
  columns: DesignerColumn[]
  primaryKey: string[]
  indexes?: DesignerIndex[]
  foreignKeys?: DesignerForeignKey[]
}
export interface DesignIssue { path: string; message: string }

export interface DesignerIndex { name: string; unique: boolean; columns: string[] }
export type ReferentialAction = 'RESTRICT' | 'CASCADE' | 'SET NULL' | 'NO ACTION'
export interface DesignerForeignKey { name: string; columns: string[]; referencedTable: string; referencedColumns: string[]; onDelete: ReferentialAction; onUpdate: ReferentialAction }
