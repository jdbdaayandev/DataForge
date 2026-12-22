import { generateTableRenameDDL } from './table-rename.utils'

export function generateTableDuplicateDDL(database: string, source: string, destination: string, withData = false): string[] {
    // Reuse identifier and system database validation; never execute the rename SQL.
    generateTableRenameDDL(database, source, destination)
    const from = `\`${database}\`.\`${source}\``
    const to = `\`${database}\`.\`${destination}\``
    const statements = [`CREATE TABLE ${to} LIKE ${from};`]
    if (withData) statements.push(`INSERT INTO ${to} SELECT * FROM ${from};`)
    return statements
}
