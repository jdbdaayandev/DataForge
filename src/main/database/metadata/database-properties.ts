import mysql, { type RowDataPacket } from 'mysql2/promise'
import type { ConnectionConfig } from '@shared/types/database.types'
import type { DatabaseProperties } from '@shared/types/database-properties.types'
import { createConnectionOptions } from '../drivers/mysql/mysql.utils'

export async function loadDatabaseProperties(resolve: () => ConnectionConfig, name: string): Promise<DatabaseProperties> {
    const config = resolve()
    const connection = await mysql.createConnection({ ...createConnectionOptions(config), database: undefined, multipleStatements: false, supportBigNumbers: true, bigNumberStrings: true })
    const timer = setTimeout(() => connection.destroy(), config.queryTimeout * 1000)
    try {
        resolve()
        const [schemas] = await connection.query<RowDataPacket[]>(`SELECT SCHEMA_NAME AS name, DEFAULT_CHARACTER_SET_NAME AS charset, DEFAULT_COLLATION_NAME AS collation FROM information_schema.SCHEMATA WHERE BINARY SCHEMA_NAME = BINARY ?`, [name])
        if (schemas.length !== 1) throw new Error('Database not found or not accessible.')
        const [rows] = await connection.query<RowDataPacket[]>(`SELECT TABLE_TYPE AS kind, ENGINE AS engine, COUNT(*) AS total, CAST(COALESCE(SUM(DATA_LENGTH),0) AS CHAR) AS dataBytes, CAST(COALESCE(SUM(INDEX_LENGTH),0) AS CHAR) AS indexBytes FROM information_schema.TABLES WHERE BINARY TABLE_SCHEMA = BINARY ? GROUP BY TABLE_TYPE, ENGINE`, [name])
        resolve()
        let tables = 0, views = 0, data = BigInt(0), indexes = BigInt(0)
        const engines: DatabaseProperties['engines'] = []
        for (const row of rows) {
            if (row.kind === 'VIEW') views += Number(row.total)
            if (row.kind === 'BASE TABLE' || row.kind === 'SYSTEM VERSIONED') {
                tables += Number(row.total)
                data += BigInt(row.dataBytes)
                indexes += BigInt(row.indexBytes)
                engines.push({ name: String(row.engine ?? 'Unknown'), tables: Number(row.total) })
            }
        }
        return { name: schemas[0].name, charset: schemas[0].charset, collation: schemas[0].collation, tables, views, dataBytes: data.toString(), indexBytes: indexes.toString(), engines }
    } finally { clearTimeout(timer); connection.destroy() }
}
