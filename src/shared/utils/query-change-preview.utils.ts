/** Restricted MySQL/MariaDB preview grammar. Never executes SQL. */
export interface QueryChangePreview {
    operation: 'update' | 'delete'
    table: string
    sampleSql: string
    estimateSql: string
    sampleLimit: number
    assignments: { column: string; literal: string }[]
}

const id = '(?:[A-Za-z_][A-Za-z0-9_]*|`[A-Za-z_][A-Za-z0-9_]*`)'
const table = `${id}(?:\\.${id})?`
const literal = "(?:-?[0-9]{1,15}(?:\\.[0-9]{1,10})?|'[A-Za-z0-9 _.-]{0,128}'|NULL)"
const condition = `${id}\\s*(?:(?:<=|>=|<>|!=|=|<|>)\\s*${literal}|IS\\s+(?:NOT\\s+)?NULL)`
const where = `${condition}(?:\\s+AND\\s+${condition}){0,15}`
const assignment = `${id}\\s*=\\s*${literal}`
const update = new RegExp(`^UPDATE\\s+(${table})\\s+SET\\s+(${assignment}(?:\\s*,\\s*${assignment}){0,15})\\s+WHERE\\s+(${where})$`, 'i')
const deletion = new RegExp(`^DELETE\\s+FROM\\s+(${table})\\s+WHERE\\s+(${where})$`, 'i')
const assignmentPattern = new RegExp(`^(${id})\\s*=\\s*(${literal})$`, 'i')

export function buildQueryChangePreview(source: string): QueryChangePreview {
    if (typeof source !== 'string' || source.length > 32768 || /[^\x20-\x7e\t\r\n]/.test(source)) {
        throw new Error('Unsupported preview input.')
    }
    const sql = source.trim().replace(/;$/, '').trim()
    const u = update.exec(sql)
    const d = deletion.exec(sql)
    if (!u && !d) throw new Error('Preview supports only simple single-table UPDATE or DELETE with explicit WHERE conditions.')
    const target = u ? u[1] : d![1]
    const predicate = u ? u[3] : d![2]
    const assignments: QueryChangePreview['assignments'] = []
    if (u) {
        const seen = new Set<string>()
        for (const item of u[2].split(',')) {
            const match = assignmentPattern.exec(item.trim())
            if (!match) throw new Error('Unsupported assignment.')
            const column = match[1].replace(/`/g, '')
            if (seen.has(column.toLowerCase())) throw new Error('Duplicate assignment.')
            seen.add(column.toLowerCase())
            assignments.push({ column, literal: match[2] })
        }
    }
    const select = `SELECT * FROM ${target} WHERE ${predicate}`
    return { operation: u ? 'update' : 'delete', table: target, sampleSql: `${select} LIMIT 100`, estimateSql: `EXPLAIN ${select}`, sampleLimit: 100, assignments }
}
