import type { ProcedureDefinition } from '../types/procedure-designer.types'

function identifier(name: string): string {
    if (!/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(name)) throw new Error('Invalid procedure identifier.')
    return `\`${name}\``
}
function target(database: string, procedure: string): string {
    if (['mysql', 'information_schema', 'performance_schema', 'sys', 'ndbinfo'].includes(database.toLowerCase())) throw new Error('System databases are protected.')
    return `${identifier(database)}.${identifier(procedure)}`
}
export function normalizeProcedureType(value: string): string {
    const type = value.trim().toUpperCase()
    if (/^(TINYINT|SMALLINT|MEDIUMINT|INT|BIGINT)( UNSIGNED)?$/.test(type) || /^(BOOLEAN|DATE|DATETIME|TIMESTAMP|TIME|TEXT|BLOB|FLOAT|DOUBLE)$/.test(type)) return type
    const length = /^(VARCHAR|CHAR|VARBINARY|BINARY)\(([1-9]\d{0,4})\)$/.exec(type)
    if (length && Number(length[2]) <= (['CHAR','BINARY'].includes(length[1]) ? 255 : 65535)) return type
    const decimal = /^DECIMAL\(([1-9]\d?),\s*(\d{1,2})\)( UNSIGNED)?$/.exec(type)
    if (decimal && Number(decimal[1]) <= 65 && Number(decimal[2]) <= Math.min(30, Number(decimal[1]))) return `DECIMAL(${Number(decimal[1])},${Number(decimal[2])})${decimal[3] ?? ''}`
    throw new Error('Unsupported parameter data type.')
}
/** Conservative initial subset; not a SQL grammar or an execution authorization. */
export function normalizeProcedureBody(source: string): string {
    if (source.length > 100000 || /[\\"#\x00-\x08\x0b\x0c\x0e-\x1f\x7f]|\/\*|--/.test(source)) throw new Error('Unsupported procedure body characters or comments.')
    const body = source.trim().replace(/;$/, '').trimEnd()
    const match = /^BEGIN\s+([\s\S]+)\s+END$/i.exec(body)
    if (!match) throw new Error('Provide a BEGIN ... END body.')
    const inner = match[1]
    const statements: string[] = []
    let token = '', quote = ''
    for (let i = 0; i < inner.length; i++) {
        const ch = inner[i]
        if (quote) {
            if (ch === quote) {
                if (inner[i + 1] === quote) { i++; continue }
                quote = ''
            }
            continue
        }
        if (ch === "'" || ch === '`') { quote = ch; token += ' Q '; continue }
        if (ch === ';') { statements.push(token.trim()); token = ''; continue }
        if (!/[\x20-\x7e\t\r\n]/.test(ch)) throw new Error('Unsupported unquoted character.')
        token += ch
    }
    if (quote || token.trim() || !statements.length || statements.length > 100) throw new Error('Incomplete or unsupported procedure statements.')
    for (const statement of statements) {
        if (!/^(SELECT|SET)\s/i.test(statement) || /\b(BEGIN|END|DELIMITER|CREATE|ALTER|DROP|TRUNCATE|CALL|PREPARE|EXECUTE|DEALLOCATE|INTO|OUTFILE|DUMPFILE|COMMIT|ROLLBACK|LOCK|UNLOCK|GRANT|REVOKE|UPDATE|INSERT|DELETE|REPLACE|LOAD)\b/i.test(statement) || /[@?]/.test(statement)) throw new Error('Only simple SELECT and SET statements are supported in this foundation.')
    }
    return body
}
export function generateProcedureDDL(definition: ProcedureDefinition): string {
    const { databaseName, procedureName, parameters, security, dataAccess, deterministic, body } = definition
    if (!['INVOKER','DEFINER'].includes(security) || !['CONTAINS SQL','NO SQL','READS SQL DATA','MODIFIES SQL DATA'].includes(dataAccess) || typeof deterministic !== 'boolean') throw new Error('Invalid routine characteristics.')
    if (parameters.length > 128) throw new Error('Too many parameters.')
    const seen = new Set<string>()
    const args = parameters.map(parameter => {
        const name = identifier(parameter.name)
        const key = parameter.name.toLowerCase()
        if (seen.has(key) || !['IN','OUT','INOUT'].includes(parameter.mode)) throw new Error('Invalid or duplicate parameter.')
        seen.add(key)
        return `${parameter.mode} ${name} ${normalizeProcedureType(parameter.dataType)}`
    })
    return `CREATE PROCEDURE ${target(databaseName, procedureName)}(${args.join(', ')})\n${deterministic ? 'DETERMINISTIC' : 'NOT DETERMINISTIC'}\n${dataAccess}\nSQL SECURITY ${security}\n${normalizeProcedureBody(body)};`
}
export function generateProcedureDropDDL(database: string, procedure: string): string {
    return `DROP PROCEDURE ${target(database, procedure)};`
}
