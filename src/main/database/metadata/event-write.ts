import mysql, { type RowDataPacket } from 'mysql2/promise'
import type { ConnectionConfig } from '@shared/types/database.types'
import { generateEventDDL, generateEventDropDDL } from '@shared/utils/event-designer.utils'
import { createConnectionOptions } from '../drivers/mysql/mysql.utils'

import type { EventWriteOutcome, EventWriteRequest } from '@shared/types/event-write.types'

export async function writeEvent(resolve: () => ConnectionConfig, request: EventWriteRequest): Promise<EventWriteOutcome> {
    if (!request || typeof request !== 'object') throw new Error('Invalid event request.')
    let database: string, name: string, sql: string
    if (request.kind === 'create') {
        sql = generateEventDDL(request.definition)
        database = request.definition.databaseName; name = request.definition.eventName
    } else if (request.kind === 'comment') {
        database = request.database; name = request.name
        const qualified = generateEventDropDDL(database, name).slice('DROP EVENT '.length, -1)
        if (typeof request.expected !== 'string' || !request.expected || request.expected.length > 1000000) throw new Error('Original definition required.')
        if (typeof request.comment !== 'string' || !/^[A-Za-z0-9 .,_-]{0,64}$/.test(request.comment)) throw new Error('Comment must contain at most 64 simple ASCII characters.')
        sql = `ALTER EVENT ${qualified} COMMENT '${request.comment}'`
    } else if (request.kind === 'enable' || request.kind === 'disable' || request.kind === 'drop') {
        database = request.database; name = request.name
        const drop = generateEventDropDDL(database, name)
        const qualified = drop.slice('DROP EVENT '.length, -1)
        if (request.confirmation !== name) throw new Error('Exact event name confirmation required.')
        if (typeof request.expected !== 'string' || !request.expected || request.expected.length > 1000000) throw new Error('Original definition required.')
        sql = request.kind === 'drop' ? drop : `ALTER EVENT ${qualified} ${request.kind === 'enable' ? 'ENABLE' : 'DISABLE'}`
    } else throw new Error('Unsupported event operation.')
    const config = resolve()
    if (!['mysql', 'mariadb'].includes(config.engine)) throw new Error('Unsupported database engine.')
    const connection = await mysql.createConnection({ ...createConnectionOptions(config), database, multipleStatements: false })
    const timer = setTimeout(() => connection.destroy(), config.queryTimeout * 1000)
    let dispatched = false
    try {
        resolve()
        const [rows] = await connection.query<RowDataPacket[]>('SELECT EVENT_NAME, STATUS, DEFINER, EVENT_DEFINITION, TIME_ZONE, @@session.time_zone AS sessionZone, CURRENT_USER() AS account FROM information_schema.EVENTS WHERE EVENT_SCHEMA = ? AND LOWER(EVENT_NAME) = LOWER(?)', [database, name])
        if (request.kind === 'create') {
            if (rows.length) throw new Error('Event already exists.')
            const dates = request.definition.schedule.kind === 'once' ? [request.definition.schedule.at] : [request.definition.schedule.starts, ...(request.definition.schedule.ends ? [request.definition.schedule.ends] : [])]
            for (const date of dates) {
                const [check] = await connection.query<RowDataPacket[]>('SELECT CAST(? AS DATETIME) > NOW() AS future', [date])
                if (Number(check[0]?.future) !== 1) throw new Error('Schedule dates must be in the future in the server session time zone.')
            }
        } else {
            if (rows.length !== 1 || rows[0].EVENT_NAME !== name || rows[0].DEFINER !== rows[0].account) throw new Error('Only events owned by the current account can be modified.')
            const row = rows[0]
            if (row.STATUS !== (request.kind === 'disable' ? 'ENABLED' : 'DISABLED')) throw new Error('Unexpected event status. Reload metadata; disable before dropping.')
            if (request.kind !== 'drop' && row.TIME_ZONE !== row.sessionZone) throw new Error('Event and session time zones differ. Use a matching session time zone.')
            if (request.kind === 'enable' && !/^SET\s+@dataforge_event_noop\s*=\s*1\s*;?$/i.test(String(row.EVENT_DEFINITION ?? '').trim())) throw new Error('Only the supported placeholder event body can be enabled.')
            const [definitions] = await connection.query<RowDataPacket[]>(`SHOW CREATE EVENT \`${database}\`.\`${name}\``)
            if (definitions.length !== 1 || definitions[0]['Create Event'] !== request.expected) throw new Error('Event definition changed. Reload before modifying.')
        }
        resolve()
        dispatched = true
        await connection.query(sql)
        return { status: request.kind === 'create' ? 'created' : request.kind === 'enable' ? 'enabled' : request.kind === 'disable' ? 'disabled' : request.kind === 'drop' ? 'dropped' : 'altered', message: 'Event saved successfully. Reload metadata to verify.' }
    } catch (error) {
        if (!dispatched) throw error
        return { status: 'outcome-unknown', message: 'Save could not be confirmed. Inspect the server before retrying. ' + (error instanceof Error ? error.message : String(error)) }
    } finally { clearTimeout(timer); connection.destroy() }
}
