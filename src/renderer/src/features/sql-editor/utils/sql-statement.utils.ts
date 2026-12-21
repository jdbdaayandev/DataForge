// Conservative boundary scanner for ordinary MySQL SQL. Ambiguous scripts
// must be explicitly selected; this is not a full SQL parser.
export function currentStatement(sql: string, offset: number): string {
    if (/\b(?:delimiter|procedure|function|trigger|event)\b/i.test(sql) || sql.includes('\\') || sql.includes('/*!') || sql.includes('/*M!')) {
        throw new Error('Select the exact SQL to execute for complex scripts or escaped strings.')
    }
    let start = 0
    let quote = ''
    let line = false
    let block = false
    const ranges: Array<[number, number]> = []
    for (let i = 0; i < sql.length; i++) {
        const c = sql[i], next = sql[i + 1]
        if (line) { if (c === '\n' || c === '\r') line = false; continue }
        if (block) { if (c === '*' && next === '/') { block = false; i++ }; continue }
        if (quote) { if (c === quote) { if (next === quote) i++; else quote = '' }; continue }
        if (c === "'" || c === '"' || c === '`') { quote = c; continue }
        if (c === '#' || (c === '-' && next === '-' && /\s/.test(sql[i + 2] ?? ' '))) { line = true; continue }
        if (c === '/' && next === '*') { block = true; i++; continue }
        if (c === ';') { ranges.push([start, i + 1]); start = i + 1 }
    }
    if (quote || block) throw new Error('Unclosed SQL string or comment.')
    ranges.push([start, sql.length])
    const [a, b] = ranges.find(([a,b]) => offset >= a && offset < b) ?? ranges[ranges.length - 1]
    return sql.slice(a, b).trim()
}
