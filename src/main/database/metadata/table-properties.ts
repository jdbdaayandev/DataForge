import mysql, { type RowDataPacket } from 'mysql2/promise'
import type { ConnectionConfig } from '@shared/types/database.types'
import type { TableProperties } from '@shared/types/table-properties.types'
import { createConnectionOptions } from '../drivers/mysql/mysql.utils'

export async function loadTableProperties(resolve: () => ConnectionConfig, database: string, table: string): Promise<TableProperties> {
    const config = resolve()
    if (config.engine !== 'mysql' && config.engine !== 'mariadb') throw new Error('Unsupported database engine.')
    const connection = await mysql.createConnection({ ...createConnectionOptions(config), database: undefined, multipleStatements: false, supportBigNumbers: true, bigNumberStrings: true, dateStrings: true })
    const timer = setTimeout(() => connection.destroy(), config.queryTimeout * 1000)
    try {
        resolve()
        const [rows] = await connection.query<RowDataPacket[]>(`SELECT TABLE_NAME AS name, ENGINE AS engine, TABLE_COLLATION AS collation, ROW_FORMAT AS rowFormat, CAST(TABLE_ROWS AS CHAR) AS estimatedRows, CAST(DATA_LENGTH AS CHAR) AS dataBytes, CAST(INDEX_LENGTH AS CHAR) AS indexBytes, CAST(DATA_FREE AS CHAR) AS freeBytes, CAST(AUTO_INCREMENT AS CHAR) AS autoIncrement, CAST(CREATE_TIME AS CHAR) AS createdAt, CAST(UPDATE_TIME AS CHAR) AS updatedAt, TABLE_COMMENT AS comment FROM information_schema.TABLES WHERE BINARY TABLE_SCHEMA = BINARY ? AND BINARY TABLE_NAME = BINARY ? AND TABLE_TYPE IN ('BASE TABLE', 'SYSTEM VERSIONED')`, [database, table])
        resolve()
        if (rows.length !== 1) throw new Error('Table not found or not accessible.')
        const row = rows[0]
        const value = (key: string): string | null => row[key] == null ? null : String(row[key])
        return { name: String(row.name), engine: value('engine'), collation: value('collation'), rowFormat: value('rowFormat'), estimatedRows: value('estimatedRows'), dataBytes: value('dataBytes'), indexBytes: value('indexBytes'), freeBytes: value('freeBytes'), autoIncrement: value('autoIncrement'), createdAt: value('createdAt'), updatedAt: value('updatedAt'), comment: value('comment') }
    } finally { clearTimeout(timer); connection.destroy() }
}
