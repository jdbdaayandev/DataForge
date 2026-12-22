import mysql, { type RowDataPacket } from 'mysql2/promise'
import type { ConnectionConfig } from '@shared/types/database.types'
import type { EventMetadata } from '@shared/types/event-metadata.types'
import { createConnectionOptions } from '../drivers/mysql/mysql.utils'

const value = (row: RowDataPacket, key: string): string | null => row[key] == null ? null : String(row[key])
const quote = (name: string): string => '`' + name.replace(/`/g, '``') + '`'

export async function loadEventMetadata(resolve: () => ConnectionConfig, database: string, eventName: string): Promise<EventMetadata> {
    for (const name of [database, eventName]) {
        if (typeof name !== 'string' || !name.length || name.length > 255 || name.includes('\0')) throw new Error('Invalid event identifier.')
    }
    const config = resolve()
    if (config.engine !== 'mysql' && config.engine !== 'mariadb') throw new Error('Unsupported database engine.')
    const connection = await mysql.createConnection({ ...createConnectionOptions(config), database: undefined, multipleStatements: false, dateStrings: true })
    const timer = setTimeout(() => connection.destroy(), config.queryTimeout * 1000)
    try {
        resolve()
        const [rows] = await connection.query<RowDataPacket[]>(`SELECT EVENT_TYPE AS \`eventType\`, EXECUTE_AT AS \`executeAt\`, INTERVAL_VALUE AS \`intervalValue\`, INTERVAL_FIELD AS \`intervalField\`, STARTS AS \`starts\`, ENDS AS \`ends\`, STATUS AS \`status\`, ON_COMPLETION AS \`onCompletion\`, DEFINER AS \`definer\`, EVENT_DEFINITION AS \`body\`, SQL_MODE AS \`sqlMode\`, TIME_ZONE AS \`timeZone\`, CREATED AS \`created\`, LAST_ALTERED AS \`lastAltered\`, LAST_EXECUTED AS \`lastExecuted\`, EVENT_COMMENT AS \`comment\`, CHARACTER_SET_CLIENT AS \`characterSetClient\`, COLLATION_CONNECTION AS \`collationConnection\`, DATABASE_COLLATION AS \`databaseCollation\` FROM information_schema.EVENTS WHERE BINARY EVENT_SCHEMA = BINARY ? AND BINARY EVENT_NAME = BINARY ?`, [database, eventName])
        resolve()
        if (rows.length !== 1) throw new Error('Event not found or not accessible.')
        const row = rows[0]
        let createSql: string | null = null
        try {
            const [definitions] = await connection.query<RowDataPacket[]>(`SHOW CREATE EVENT ${quote(database)}.${quote(eventName)}`)
            if (definitions.length === 1) createSql = value(definitions[0], 'Create Event')
        } catch (error) {
            const code = (error as { code?: string }).code
            if (code !== 'ER_TABLEACCESS_DENIED_ERROR' && code !== 'ER_SPECIFIC_ACCESS_DENIED_ERROR' && code !== 'ER_DBACCESS_DENIED_ERROR') throw error
        }
        resolve()
        const [scheduler] = await connection.query<RowDataPacket[]>('SELECT @@GLOBAL.event_scheduler AS schedulerStatus')
        resolve()
        return {
            databaseName: database, eventName, createSql,
            schedulerStatus: scheduler.length === 1 ? value(scheduler[0], 'schedulerStatus') : null,
            eventType: value(row, 'eventType'),
            executeAt: value(row, 'executeAt'),
            intervalValue: value(row, 'intervalValue'),
            intervalField: value(row, 'intervalField'),
            starts: value(row, 'starts'),
            ends: value(row, 'ends'),
            status: value(row, 'status'),
            onCompletion: value(row, 'onCompletion'),
            definer: value(row, 'definer'),
            body: value(row, 'body'),
            sqlMode: value(row, 'sqlMode'),
            timeZone: value(row, 'timeZone'),
            created: value(row, 'created'),
            lastAltered: value(row, 'lastAltered'),
            lastExecuted: value(row, 'lastExecuted'),
            comment: value(row, 'comment'),
            characterSetClient: value(row, 'characterSetClient'),
            collationConnection: value(row, 'collationConnection'),
            databaseCollation: value(row, 'databaseCollation'),
        }
    } finally { clearTimeout(timer); connection.destroy() }
}
