import mysql, { type RowDataPacket } from 'mysql2/promise'
import type { ConnectionConfig } from '@shared/types/database.types'
import type { TriggerMetadata } from '@shared/types/trigger-metadata.types'
import { createConnectionOptions } from '../drivers/mysql/mysql.utils'

const value = (row: RowDataPacket, key: string): string | null => row[key] == null ? null : String(row[key])
const quote = (name: string): string => '`' + name.replace(/`/g, '``') + '`'

export async function loadTriggerMetadata(resolve: () => ConnectionConfig, database: string, triggerName: string): Promise<TriggerMetadata> {
    for (const name of [database, triggerName]) {
        if (typeof name !== 'string' || !name.length || name.length > 255 || name.includes('\0')) throw new Error('Invalid trigger identifier.')
    }
    const config = resolve()
    if (config.engine !== 'mysql' && config.engine !== 'mariadb') throw new Error('Unsupported database engine.')
    const connection = await mysql.createConnection({ ...createConnectionOptions(config), database: undefined, multipleStatements: false, dateStrings: true })
    const timer = setTimeout(() => connection.destroy(), config.queryTimeout * 1000)
    try {
        resolve()
        const [rows] = await connection.query<RowDataPacket[]>(`SELECT EVENT_OBJECT_TABLE AS tableName, EVENT_OBJECT_SCHEMA AS tableSchema, ACTION_TIMING AS timing, EVENT_MANIPULATION AS event, ACTION_ORDER AS actionOrder, ACTION_STATEMENT AS body, DEFINER AS definer, SQL_MODE AS sqlMode, CHARACTER_SET_CLIENT AS characterSetClient, COLLATION_CONNECTION AS collationConnection, DATABASE_COLLATION AS databaseCollation, CREATED AS created FROM information_schema.TRIGGERS WHERE BINARY TRIGGER_SCHEMA = BINARY ? AND BINARY TRIGGER_NAME = BINARY ?`, [database, triggerName])
        resolve()
        if (rows.length !== 1) throw new Error('Trigger not found or not accessible.')
        const row = rows[0]
        let createSql: string | null = null
        try {
            const [definitions] = await connection.query<RowDataPacket[]>(`SHOW CREATE TRIGGER ${quote(database)}.${quote(triggerName)}`)
            if (definitions.length === 1) createSql = value(definitions[0], 'SQL Original Statement')
        } catch (error) {
            const code = (error as { code?: string }).code
            if (code !== 'ER_TABLEACCESS_DENIED_ERROR' && code !== 'ER_SPECIFIC_ACCESS_DENIED_ERROR' && code !== 'ER_DBACCESS_DENIED_ERROR') throw error
        }
        resolve()
        const order = Number(row.actionOrder)
        return {
            databaseName: database, triggerName, tableName: value(row, 'tableName'), tableSchema: value(row, 'tableSchema'),
            timing: value(row, 'timing'), event: value(row, 'event'), actionOrder: row.actionOrder != null && Number.isSafeInteger(order) && order > 0 ? order : null,
            body: value(row, 'body'), createSql, definer: value(row, 'definer'), sqlMode: value(row, 'sqlMode'),
            characterSetClient: value(row, 'characterSetClient'), collationConnection: value(row, 'collationConnection'),
            databaseCollation: value(row, 'databaseCollation'), created: value(row, 'created')
        }
    } finally { clearTimeout(timer); connection.destroy() }
}
