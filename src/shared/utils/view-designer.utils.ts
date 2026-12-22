import type { ViewDefinition } from '../types/view-designer.types'
import { parseSqlScript } from './sql-script.parser'

function target(database: string, view: string): string {
    for (const name of [database, view]) {
        if (!/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(name)) throw new Error('Invalid view or database identifier.')
    }
    if (['mysql', 'information_schema', 'performance_schema', 'sys', 'ndbinfo'].includes(database.toLowerCase())) throw new Error('System databases are protected.')
    return `\`${database}\`.\`${view}\``
}

export function normalizeViewSelect(source: string): string {
    if (/[^\x20-\x7e\t\r\n]/.test(source.replace(/'(?:''|[^'])*'|`(?:``|[^`])*`/g, ' '))) throw new Error('Unsupported characters outside quoted SQL.')
    const sql = source.trim()
    if (!/^SELECT\b/i.test(sql)) throw new Error('A view definition must begin with SELECT.')
    // Deliberately conservative until SQL-mode-aware parsing is available.
    if (/\/\*|--|#|\\|"|[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(sql)) throw new Error('Comments, double quotes, backslashes and control characters are not supported.')
    const statements = parseSqlScript(sql)
    if (statements.length !== 1 || statements[0].sql !== sql) throw new Error('Provide exactly one SELECT statement.')
    const body = sql.replace(/;$/, '').trimEnd()
    // Ignore quoted strings and identifiers when checking unsupported clauses.
    const tokens = body.replace(/'(?:''|[^'])*'|`(?:``|[^`])*`/g, ' ')
    if (/\b(?:INTO|OUTFILE|DUMPFILE|FOR\s+UPDATE|FOR\s+SHARE|LOCK\s+IN\s+SHARE\s+MODE|WITH\s+(?:LOCAL\s+|CASCADED\s+)?CHECK\s+OPTION)\b/i.test(tokens)) throw new Error('Unsupported clause in view definition.')
    if (/[@?]/.test(tokens)) throw new Error('Variables and parameter placeholders are not supported.')
    return body
}

export function generateViewDDL(mode: 'create' | 'alter', definition: ViewDefinition): string {
    if (mode !== 'create' && mode !== 'alter') throw new Error('Invalid view operation.')
    const { databaseName, viewName, selectSql, algorithm, security, checkOption } = definition
    if (!['UNDEFINED', 'MERGE', 'TEMPTABLE'].includes(algorithm)) throw new Error('Invalid algorithm.')
    if (!['INVOKER', 'DEFINER'].includes(security)) throw new Error('Invalid security mode.')
    if (!['NONE', 'LOCAL', 'CASCADED'].includes(checkOption)) throw new Error('Invalid check option.')
    const name = target(databaseName, viewName)
    const body = normalizeViewSelect(selectSql)
    const check = checkOption === 'NONE' ? '' : `\nWITH ${checkOption} CHECK OPTION`
    const sql = `${mode.toUpperCase()} ALGORITHM = ${algorithm} SQL SECURITY ${security} VIEW ${name} AS\n${body}${check};`
    if (parseSqlScript(sql).length !== 1) throw new Error('Invalid generated statement.')
    return sql
}

export function generateViewDropDDL(database: string, view: string): string {
    return `DROP VIEW ${target(database, view)};`
}

/** Preserve only a verified, conservatively supported server account. */
export function generateAlterViewDDL(definition: ViewDefinition, originalCreateSql: string, originalDefiner: string): string {
    const match = /^CREATE\s+ALGORITHM\s*=\s*(?:UNDEFINED|MERGE|TEMPTABLE)\s+DEFINER\s*=\s*(`([A-Za-z0-9_.%$-]+)`@`([A-Za-z0-9_.%:$-]+)`)\s+SQL\s+SECURITY\s+/i.exec(originalCreateSql)
    if (!match || `${match[2]}@${match[3]}` !== originalDefiner) throw new Error('Unsupported or inconsistent definer metadata; use a reviewed SQL script instead.')
    const sql = generateViewDDL('alter', definition).replace(' SQL SECURITY ', ` DEFINER = ${match[1]} SQL SECURITY `)
    if (parseSqlScript(sql).length !== 1) throw new Error('Invalid generated ALTER VIEW statement.')
    return sql
}
