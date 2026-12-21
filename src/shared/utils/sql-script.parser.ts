/** Conservative MySQL/MariaDB statement boundary scanner, not a SQL grammar. */
export interface SqlStatement {
    index: number
    sql: string
    start: number
    end: number
}

export function parseSqlScript(source: string): SqlStatement[] {
    if (source.length > 1024 * 1024 || source.includes('\0')) {
        throw new Error('SQL script exceeds the size limit or contains NUL.')
    }
    const statements: SqlStatement[] = []
    let start = 0
    let quote = ''
    let line = false
    let block = false
    let content = false
    const unsupported = new Set(['DELIMITER', 'PROCEDURE', 'FUNCTION', 'TRIGGER', 'EVENT', 'BEGIN', 'DECLARE'])
    function finish(end: number): void {
        if (content) {
            if (statements.length >= 100) throw new Error('Maximum 100 statements per script.')
            statements.push({ index: statements.length, sql: source.slice(start, end).trim(), start, end })
        }
        start = end
        content = false
    }
    for (let i = 0; i < source.length; i++) {
        const c = source[i], next = source[i + 1]
        if (line) {
            if (c === '\n' || c === '\r') line = false
            continue
        }
        if (block) {
            if (c === '*' && next === '/') { block = false; i++ }
            continue
        }
        if (quote) {
            if (c === '\\') throw new Error('Backslashes in quoted SQL require SQL-mode-aware parsing.')
            if (c === quote) {
                if (next === quote) i++
                else quote = ''
            }
            continue
        }
        if (c === '#' || (c === '-' && next === '-' && /[\x00-\x20\x7f]/.test(source[i + 2] ?? ' '))) {
            line = true
            continue
        }
        if (c === '/' && next === '*') {
            if (/^\/\*(?:!|M!)/i.test(source.slice(i, i + 5))) throw new Error('Executable comments are not supported in scripts.')
            block = true
            i++
            continue
        }
        if (c === ';') { finish(i + 1); continue }
        if (/\s/.test(c)) continue
        content = true
        if (c === "'" || c === '"' || c === '`') { quote = c; continue }
        if (c === '\\') throw new Error('Client commands and unquoted backslashes are not supported.')
        if (/[a-zA-Z_]/.test(c)) {
            let end = i + 1
            while (end < source.length && /[a-zA-Z0-9_$]/.test(source[end])) end++
            const token = source.slice(i, end).toUpperCase()
            if (unsupported.has(token)) throw new Error(`Unsupported script token: ${token}. Execute complex SQL separately.`)
            i = end - 1
        }
    }
    if (quote || block) throw new Error('Unclosed SQL string, identifier or comment.')
    finish(source.length)
    return statements
}
