import mysql, { type RowDataPacket } from 'mysql2/promise'
import type { ConnectionConfig } from '@shared/types/database.types'
import { generateProcedureDropDDL } from '@shared/utils/procedure-designer.utils'
import { createConnectionOptions } from '../drivers/mysql/mysql.utils'

export async function dropProcedure(resolve: () => ConnectionConfig, database: string, procedure: string, expected: string, confirmation: string): Promise<{status: 'dropped' | 'outcome-unknown'; message: string}> {
    if (typeof database !== 'string' || typeof procedure !== 'string' || confirmation !== procedure) throw new Error('Exact procedure name confirmation required.')
    const sql = generateProcedureDropDDL(database, procedure)
    if (typeof expected !== 'string' || !expected.length || expected.length > 1000000) throw new Error('Original definition required.')
    const config = resolve()
    if (!['mysql', 'mariadb'].includes(config.engine)) throw new Error('Unsupported database engine.')
    const connection = await mysql.createConnection({ ...createConnectionOptions(config), database, multipleStatements: false })
    const timer = setTimeout(() => connection.destroy(), config.queryTimeout * 1000)
    let dispatched = false
    try {
        resolve()
        const [rows] = await connection.query<RowDataPacket[]>(`SHOW CREATE PROCEDURE \`${database}\`.\`${procedure}\``)
        if (rows.length !== 1 || rows[0]['Create Procedure'] !== expected) throw new Error('Procedure changed or definition unavailable. Reload before saving.')
        resolve()
        dispatched = true
        await connection.query(sql)
        return { status: 'dropped', message: 'Procedure dropped. Refresh the explorer.' }
    } catch (error) {
        if (!dispatched) throw error
        return { status: 'outcome-unknown', message: 'Drop could not be confirmed. Verify the server before retrying.' }
    } finally { clearTimeout(timer); connection.destroy() }
}
