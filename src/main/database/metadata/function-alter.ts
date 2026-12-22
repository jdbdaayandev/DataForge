import mysql, { type RowDataPacket } from 'mysql2/promise'
import type { ConnectionConfig } from '@shared/types/database.types'
import { generateFunctionCommentDDL } from '@shared/utils/function-alter.utils'
import { createConnectionOptions } from '../drivers/mysql/mysql.utils'

export async function alterFunctionComment(resolve: () => ConnectionConfig, database: string, functionName: string, expected: string, comment: string): Promise<{status: 'altered' | 'outcome-unknown'; message: string}> {
    const sql = generateFunctionCommentDDL(database, functionName, comment)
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
        return { status: 'altered', message: 'Function comment updated. Reload to obtain the current definition.' }
    } catch (error) {
        if (!dispatched) throw error
        return { status: 'outcome-unknown', message: 'Update could not be confirmed. Verify the server before retrying.' }
    } finally { clearTimeout(timer); connection.destroy() }
}
