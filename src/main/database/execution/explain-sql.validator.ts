/** Conservative first-release grammar. Not a general SQL parser. */
export function buildExplainSql(source: string): string {
    if (source.length > 32768 || /[^\x20-\x7e\t\r\n]/.test(source)) {
        throw new Error('Unsupported SQL for execution plan preview.')
    }
    const sql = source.trim().replace(/;$/, '').trim()
    const id = '(?:[A-Za-z_][A-Za-z0-9_]*|`[A-Za-z_][A-Za-z0-9_]*`)'
    const column = `${id}(?:\\.${id})?`
    const table = `${id}(?:\\.${id})?`
    const columns = `(?:\\*|${column}(?:\\s*,\\s*${column})*)`
    const value = "(?:-?[0-9]{1,15}(?:\\.[0-9]{1,10})?|'[A-Za-z0-9 _.-]{0,128}')"
    const condition = `${column}\\s*(?:<=|>=|<>|!=|=|<|>)\\s*${value}`
    const pattern = new RegExp(`^SELECT\\s+${columns}\\s+FROM\\s+${table}(?:\\s+WHERE\\s+${condition}(?:\\s+AND\\s+${condition}){0,15})?(?:\\s+ORDER\\s+BY\\s+${column}(?:\\s+(?:ASC|DESC))?)?(?:\\s+LIMIT\\s+[0-9]{1,9})?$`, 'i')
    if (!pattern.test(sql)) {
        throw new Error('Execution plan preview currently supports simple single-table SELECT statements only.')
    }
    return `EXPLAIN ${sql}`
}
