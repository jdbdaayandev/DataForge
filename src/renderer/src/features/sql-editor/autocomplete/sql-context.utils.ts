export const SQL_KEYWORDS = 'SELECT FROM WHERE JOIN LEFT RIGHT INNER OUTER CROSS ON AS GROUP BY HAVING ORDER ASC DESC LIMIT OFFSET DISTINCT UNION ALL INSERT INTO VALUES UPDATE SET DELETE CREATE ALTER DROP TABLE DATABASE INDEX VIEW SHOW DESCRIBE EXPLAIN WITH RECURSIVE CASE WHEN THEN ELSE END AND OR NOT NULL IS IN BETWEEN LIKE EXISTS TRUE FALSE BEGIN COMMIT ROLLBACK'.split(' ')
export const SQL_FUNCTIONS = 'COUNT SUM AVG MIN MAX CONCAT COALESCE IFNULL NULLIF NOW CURRENT_DATE DATE_FORMAT ROUND ABS LENGTH LOWER UPPER TRIM SUBSTRING REPLACE JSON_EXTRACT'.split(' ')
export function quoteIdentifier(name: string): string {
    return /^[A-Za-z_][A-Za-z0-9_]*$/.test(name) && !SQL_KEYWORDS.includes(name.toUpperCase()) ? name : '`' + name.replace(/`/g, '``') + '`'
}
// Lightweight lexer: mask strings/comments, preserve offsets and quoted identifiers.
export function getSqlContext(sql: string, offset: number) {
    const masked = sql.replace(/'(?:''|\\[\s\S]|[^'\\])*(?:'|$)|"(?:""|\\[\s\S]|[^"\\])*(?:"|$)|--(?=\s)[^\r\n]*|#[^\r\n]*|\/\*[\s\S]*?(?:\*\/|$)/g, s => ' '.repeat(s.length))
    const blocked = offset > 0 && masked[offset-1] === ' ' && sql[offset-1] !== ' ' && !/\s/.test(sql[offset-1])
    const start = masked.lastIndexOf(';', offset-1)+1
    const end = masked.indexOf(';', offset)
    const statement = masked.slice(start, end < 0 ? undefined : end)
    const before = masked.slice(start, offset)
    const qualifier = before.match(/([A-Za-z_][\w$]*)\s*\.\s*[\w$]*$/)?.[1]
    const tablePosition = /\b(?:FROM|JOIN|UPDATE|INTO|TABLE)\s+(?:[\w$]+\.)?[\w$]*$/i.test(before)
    const aliases = new Map<string,string>()
    const pattern = /\b(?:FROM|JOIN|UPDATE|INTO)\s+(`(?:``|[^`])+`|[\w$]+)(?:\s+(?:AS\s+)?(`(?:``|[^`])+`|[\w$]+))?/gi
    const unquote = (s: string) => s.startsWith('`') ? s.slice(1,-1).replace(/``/g,'`') : s
    for (const match of statement.matchAll(pattern)) {
        const table = unquote(match[1])
        aliases.set(table.toLowerCase(), table)
        if (match[2] && !SQL_KEYWORDS.includes(match[2].toUpperCase())) aliases.set(unquote(match[2]).toLowerCase(), table)
    }
    return { blocked, qualifier, tablePosition, aliases }
}
