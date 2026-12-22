import type { EventDefinition, EventSchedule } from '../types/event-designer.types'

function identifier(value: string): string {
    if (typeof value !== 'string' || !/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(value)) throw new Error('Invalid event identifier.')
    return `\`${value}\``
}
function target(database: string, name: string): string {
    const qualified = `${identifier(database)}.${identifier(name)}`
    if (['mysql', 'information_schema', 'performance_schema', 'sys', 'ndbinfo'].includes(database.toLowerCase())) throw new Error('System databases are protected.')
    return qualified
}
function timestamp(value: string): string {
    if (typeof value !== 'string' || !/^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$/.test(value)) throw new Error('Invalid event timestamp.')
    const date = new Date(value.replace(' ', 'T') + 'Z')
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 19).replace('T', ' ') !== value) throw new Error('Invalid calendar date.')
    return `'${value}'`
}
function scheduleSQL(schedule: EventSchedule): string {
    if (schedule.kind === 'once') return `AT ${timestamp(schedule.at)}`
    if (schedule.kind !== 'recurring') throw new Error('Unsupported schedule.')
    if (!Number.isSafeInteger(schedule.interval) || schedule.interval < 1 || schedule.interval > 10000) throw new Error('Invalid event interval.')
    if (!['MINUTE', 'HOUR', 'DAY', 'WEEK', 'MONTH', 'YEAR'].includes(schedule.unit)) throw new Error('Invalid interval unit.')
    const starts = timestamp(schedule.starts)
    const ends = schedule.ends === undefined ? '' : timestamp(schedule.ends)
    if (ends && schedule.ends! <= schedule.starts) throw new Error('End must follow start.')
    return `EVERY ${schedule.interval} ${schedule.unit} STARTS ${starts}${ends ? ` ENDS ${ends}` : ''}`
}
/** Draft-only generation. Never authorizes execution. Dates use server session time zone. */
export function generateEventDDL(definition: EventDefinition): string {
    const name = target(definition.databaseName, definition.eventName)
    if (typeof definition.preserve !== 'boolean' || definition.body?.kind !== 'noop') throw new Error('Unsupported event definition.')
    return `CREATE EVENT ${name}\nON SCHEDULE ${scheduleSQL(definition.schedule)}\nON COMPLETION ${definition.preserve ? 'PRESERVE' : 'NOT PRESERVE'}\nDISABLE\nDO SET @dataforge_event_noop = 1;`
}
export function generateEventDropDDL(database: string, name: string): string {
    return `DROP EVENT ${target(database, name)};`
}
