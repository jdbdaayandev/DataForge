import { parseSqlScript } from '@shared/utils/sql-script.parser'

export { parseSqlScript }
export type { SqlStatement } from '@shared/utils/sql-script.parser'

/** Offsets use UTF-16 code units, matching Monaco's getOffsetAt(). */
export function currentStatement(sql: string, offset: number): string {
    const statements = parseSqlScript(sql)
    if (!Number.isInteger(offset) || offset < 0 || offset > sql.length) {
        throw new Error('Invalid SQL cursor offset.')
    }
    const statement = statements.find(item => offset >= item.start && offset < item.end)
    if (statement) return statement.sql
    if (offset === sql.length) return statements.find(item => item.end === offset)?.sql ?? ''
    return ''
}
