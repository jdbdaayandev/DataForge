import type { DdlDefinition, DdlObjectKind, DdlTarget } from '../types/ddl-viewer.types'

const commands: Record<DdlObjectKind, readonly [string, string]> = {
    database: ['DATABASE', 'Create Database'],
    table: ['TABLE', 'Create Table'],
    view: ['VIEW', 'Create View'],
    procedure: ['PROCEDURE', 'Create Procedure'],
    function: ['FUNCTION', 'Create Function'],
    trigger: ['TRIGGER', 'SQL Original Statement'],
    event: ['EVENT', 'Create Event'],
}

function quoteIdentifier(name: string): string {
    if (typeof name !== 'string' || !name.trim() || Array.from(name).length > 64 || /[\u0000-\u001f\u007f]/.test(name)) {
        throw new Error('Invalid DDL object identifier.')
    }
    return '`' + name.replace(/`/g, '``') + '`'
}

function commandFor(kind: DdlObjectKind): readonly [string, string] {
    if (!Object.prototype.hasOwnProperty.call(commands, kind)) throw new Error('Unsupported DDL object kind.')
    return commands[kind]
}

/** Only fixed SHOW CREATE commands; never accept arbitrary SQL. */
export function buildShowCreateSQL(target: DdlTarget): string {
    const [command] = commandFor(target.kind)
    const database = quoteIdentifier(target.databaseName)
    const name = target.kind === 'database' ? database : `${database}.${quoteIdentifier(target.objectName)}`
    return `SHOW CREATE ${command} ${name}`
}

/** Preserve server text verbatim, including compound statements and definers. */
export function extractDdlDefinition(target: DdlTarget, rows: readonly Record<string, unknown>[]): DdlDefinition {
    buildShowCreateSQL(target)
    const [, field] = commandFor(target.kind)
    if (rows.length !== 1) throw new Error('DDL definition not found or not accessible.')
    const row = rows[0]
    const sql = row[field] ?? (target.kind === 'trigger' ? row['Create Trigger'] : undefined)
    if (typeof sql !== 'string' || !sql.trim()) throw new Error('DDL definition not available.')
    const optional = (key: string): string | null => typeof row[key] === 'string' ? row[key] as string : null
    return {
        target, sql,
        sqlMode: optional('sql_mode'),
        characterSetClient: optional('character_set_client'),
        collationConnection: optional('collation_connection'),
        databaseCollation: optional('Database Collation'),
        timeZone: optional('time_zone'),
    }
}
