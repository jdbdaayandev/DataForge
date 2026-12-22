import { format } from 'sql-formatter'

/** Format locally; never execute or send SQL to the database. */
export function formatSql(sql: string, tabSize: number): string {
    if (!sql.trim()) return sql
    if (sql.length > 1024 * 1024) {
        throw new Error('SQL is too large to format (maximum 1 Mi characters).')
    }
    return format(sql, {
        language: 'mysql',
        tabWidth: Math.max(1, Math.min(8, Math.trunc(tabSize) || 4)),
        useTabs: false,
        keywordCase: 'upper',
        linesBetweenQueries: 2
    })
}
