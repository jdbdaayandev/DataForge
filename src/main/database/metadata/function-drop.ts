import mysql, { type RowDataPacket } from 'mysql2/promise'
import type { ConnectionConfig } from '@shared/types/database.types'
import { generateFunctionDropDDL } from '@shared/utils/function-designer.utils'
import { createConnectionOptions } from '../drivers/mysql/mysql.utils'

export async function dropFunction(resolve: () => ConnectionConfig, database: string, functionName: string, expected: string, confirmation: string): Promise<{status: 'dropped' | 'outcome-unknown'; message: string}> {
    if (typeof database !== 'string' || typeof functionName !== 'string' || confirmation !== functionName) throw new Error('Exact function name confirmation required.')
    const sql = generateFunctionDropDDL(database, functionName)
    if (typeof expected !== 'string' || !expected.length || expected.length > 1000000) throw new Error('Original definition required.')
    const config = resolve()
    if (!['mysql', 'mariadb'].includes(config.engine)) throw new Error('Unsupported database engine.')
    const connection = await mysql.createConnection({ ...createConnectionOptions(config), database, multipleStatements: false })
    const timer = setTimeout(() => connection.destroy(), config.queryTimeout * 1000)
    let dispatched = false
    try {
        resolve()
        const [rows] = await connection.query<RowDataPacket[]>(`SHOW CREATE FUNCTION \`${database}\`.\`${functionName}\``)
        if (rows.length !== 1 || rows[0]['Create Function'] !== expected) throw new Error('Function changed or definition unavailable. Reload before saving.')
        resolve()
        dispatched = true
        await connection.query(sql)
        return { status: 'dropped', message: 'Function dropped. Refresh the explorer.' }
    } catch (error) {
        if (!dispatched) throw error
        return { status: 'outcome-unknown', message: 'Drop could not be confirmed. Verify the server before retrying.' }
    } finally { clearTimeout(timer); connection.destroy() }
}
