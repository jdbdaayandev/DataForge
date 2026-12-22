import mysql, { type RowDataPacket } from 'mysql2/promise'
import type { ConnectionConfig } from '@shared/types/database.types'
import type { FunctionDefinition } from '@shared/types/function-designer.types'
import { generateFunctionDDL } from '@shared/utils/function-designer.utils'
import { createConnectionOptions } from '../drivers/mysql/mysql.utils'

export type FunctionCreateOutcome = { status: 'created' | 'outcome-unknown'; message: string }
export async function createFunction(resolve: () => ConnectionConfig, definition: FunctionDefinition): Promise<FunctionCreateOutcome> {
    const sql = generateFunctionDDL(definition)
    const config = resolve()
    if (!['mysql', 'mariadb'].includes(config.engine)) throw new Error('Unsupported database engine.')
    const connection = await mysql.createConnection({ ...createConnectionOptions(config), database: definition.databaseName, multipleStatements: false })
    const timer = setTimeout(() => connection.destroy(), config.queryTimeout * 1000)
    let dispatched = false
    try {
        resolve()
        const [rows] = await connection.query<RowDataPacket[]>("SELECT ROUTINE_NAME FROM information_schema.ROUTINES WHERE ROUTINE_TYPE = 'FUNCTION' AND ROUTINE_SCHEMA = ? AND LOWER(ROUTINE_NAME) = LOWER(?)", [definition.databaseName, definition.functionName])
        if (rows.length) throw new Error('A function with this name already exists.')
        resolve()
        dispatched = true
        await connection.query(sql)
        return { status: 'created', message: 'Function created successfully.' }
    } catch (error) {
        if (!dispatched) throw error
        return { status: 'outcome-unknown', message: 'Creation could not be confirmed. Check the server before retrying. ' + (error instanceof Error ? error.message : String(error)) }
    } finally { clearTimeout(timer); connection.destroy() }
}
