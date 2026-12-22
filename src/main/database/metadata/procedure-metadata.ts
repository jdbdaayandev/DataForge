import mysql, { type RowDataPacket } from 'mysql2/promise'
import type { ConnectionConfig } from '@shared/types/database.types'
import type { ProcedureMetadata } from '@shared/types/procedure-metadata.types'
import { createConnectionOptions } from '../drivers/mysql/mysql.utils'

const value = (row: RowDataPacket, key: string): string | null => row[key] == null ? null : String(row[key])
const quote = (name: string): string => '`' + name.replace(/`/g, '``') + '`'

export async function loadProcedureMetadata(resolve: () => ConnectionConfig, database: string, procedure: string): Promise<ProcedureMetadata> {
    const config = resolve()
    if (config.engine !== 'mysql' && config.engine !== 'mariadb') throw new Error('Unsupported database engine.')
    const connection = await mysql.createConnection({ ...createConnectionOptions(config), database: undefined, multipleStatements: false })
    const timer = setTimeout(() => connection.destroy(), config.queryTimeout * 1000)
    try {
        resolve()
        const [rows] = await connection.query<RowDataPacket[]>(`SELECT ROUTINE_DEFINITION AS body, DEFINER AS definer, SECURITY_TYPE AS security, SQL_DATA_ACCESS AS dataAccess, IS_DETERMINISTIC AS deterministic, SQL_MODE AS sqlMode, ROUTINE_COMMENT AS comment, CHARACTER_SET_CLIENT AS characterSetClient, COLLATION_CONNECTION AS collationConnection, DATABASE_COLLATION AS databaseCollation FROM information_schema.ROUTINES WHERE ROUTINE_TYPE = 'PROCEDURE' AND BINARY ROUTINE_SCHEMA = BINARY ? AND BINARY ROUTINE_NAME = BINARY ?`, [database, procedure])
        resolve()
        if (rows.length !== 1) throw new Error('Procedure not found or not accessible.')
        const row = rows[0]
        const [parameters] = await connection.query<RowDataPacket[]>(`SELECT ORDINAL_POSITION AS ordinalPosition, PARAMETER_NAME AS name, PARAMETER_MODE AS mode, DTD_IDENTIFIER AS dataType FROM information_schema.PARAMETERS WHERE ROUTINE_TYPE = 'PROCEDURE' AND BINARY SPECIFIC_SCHEMA = BINARY ? AND BINARY SPECIFIC_NAME = BINARY ? ORDER BY ORDINAL_POSITION`, [database, procedure])
        resolve()
        let createSql: string | null = null
        try {
            const [definitions] = await connection.query<RowDataPacket[]>(`SHOW CREATE PROCEDURE ${quote(database)}.${quote(procedure)}`)
            if (definitions.length === 1) createSql = value(definitions[0], 'Create Procedure')
        } catch (error) {
            const code = (error as { code?: string }).code
            if (code !== 'ER_PROCACCESS_DENIED_ERROR' && code !== 'ER_SPECIFIC_ACCESS_DENIED_ERROR' && code !== 'ER_DBACCESS_DENIED_ERROR') throw error
        }
        resolve()
        const deterministic = value(row, 'deterministic')
        return {
            databaseName: database, procedureName: procedure, body: value(row, 'body'), createSql,
            definer: value(row, 'definer'), security: value(row, 'security'), dataAccess: value(row, 'dataAccess'),
            deterministic: deterministic === 'YES' ? true : deterministic === 'NO' ? false : null,
            sqlMode: value(row, 'sqlMode'), comment: value(row, 'comment'), characterSetClient: value(row, 'characterSetClient'),
            collationConnection: value(row, 'collationConnection'), databaseCollation: value(row, 'databaseCollation'),
            parameters: parameters.map(parameter => {
                const ordinalPosition = Number(parameter.ordinalPosition)
                if (!Number.isSafeInteger(ordinalPosition) || ordinalPosition < 1) throw new Error('Invalid procedure parameter metadata.')
                return { ordinalPosition, name: value(parameter, 'name'), mode: value(parameter, 'mode'), dataType: value(parameter, 'dataType') }
            })
        }
    } finally { clearTimeout(timer); connection.destroy() }
}
