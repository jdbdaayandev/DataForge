import type { TriggerDefinition, TriggerValue } from '../types/trigger-designer.types'

function identifier(value: string): string {
    if (typeof value !== 'string' || !/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(value)) throw new Error('Invalid trigger identifier.')
    return `\`${value}\``
}
function target(database: string, name: string): string {
    const qualified = `${identifier(database)}.${identifier(name)}`
    if (['mysql', 'information_schema', 'performance_schema', 'sys', 'ndbinfo'].includes(database.toLowerCase())) throw new Error('System databases are protected.')
    return qualified
}
function expression(value: TriggerValue, event: TriggerDefinition['event']): string {
    switch (value.kind) {
        case 'null': return 'NULL'
        case 'integer':
            if (typeof value.value !== 'string' || !/^-?(0|[1-9][0-9]{0,17})$/.test(value.value)) throw new Error('Invalid integer literal.')
            return value.value
        case 'column':
            if (!['OLD', 'NEW'].includes(value.row) || (value.row === 'OLD' && event === 'INSERT') || (value.row === 'NEW' && event === 'DELETE')) throw new Error('Invalid row reference for trigger event.')
            return `${value.row}.${identifier(value.column)}`
        default: throw new Error('Unsupported trigger expression.')
    }
}
/** Narrow structured SET-only trigger generation. Not execution authorization. */
export function generateTriggerDDL(definition: TriggerDefinition): string {
    const { databaseName, triggerName, tableName, timing, event, assignments } = definition
    const name = target(databaseName, triggerName)
    const table = target(databaseName, tableName)
    if (!['BEFORE', 'AFTER'].includes(timing) || !['INSERT', 'UPDATE', 'DELETE'].includes(event)) throw new Error('Invalid trigger timing or event.')
    if (timing !== 'BEFORE' || event === 'DELETE') throw new Error('NEW assignments require BEFORE INSERT or BEFORE UPDATE.')
    if (!Array.isArray(assignments) || assignments.length === 0 || assignments.length > 128) throw new Error('Invalid trigger assignments.')
    const seen = new Set<string>()
    const statements = assignments.map(assignment => {
        const column = identifier(assignment.column)
        const key = assignment.column.toLowerCase()
        if (seen.has(key)) throw new Error('Duplicate target column.')
        seen.add(key)
        return `    SET NEW.${column} = ${expression(assignment.value, event)};`
    })
    return `CREATE TRIGGER ${name}\n${timing} ${event} ON ${table}\nFOR EACH ROW\nBEGIN\n${statements.join('\n')}\nEND;`
}
export function generateTriggerDropDDL(database: string, name: string): string {
    return `DROP TRIGGER ${target(database, name)};`
}
