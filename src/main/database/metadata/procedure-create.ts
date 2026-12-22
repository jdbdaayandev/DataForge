import mysql, { type RowDataPacket } from 'mysql2/promise'
import type { ConnectionConfig } from '@shared/types/database.types'
import type { ProcedureDefinition } from '@shared/types/procedure-designer.types'
import { generateProtectedProcedureDDL } from '@shared/utils/procedure-create.utils'
import { createConnectionOptions } from '../drivers/mysql/mysql.utils'

export type ProcedureCreateOutcome = { status: 'created' | 'outcome-unknown'; message: string }
export async function createProcedure(resolve: () => ConnectionConfig, definition: ProcedureDefinition): Promise<ProcedureCreateOutcome> {
    const sql = generateProtectedProcedureDDL(definition)
    const config = resolve()
    if (!['mysql', 'mariadb'].includes(config.engine)) throw new Error('Unsupported database engine.')
    const connection = await mysql.createConnection({ ...createConnectionOptions(config), database: definition.databaseName, multipleStatements: false })
    const timer = setTimeout(() => connection.destroy(), config.queryTimeout * 1000)
    let dispatched = false
    try {
        resolve()
        const [rows] = await connection.query<RowDataPacket[]>("SELECT ROUTINE_NAME FROM information_schema.ROUTINES WHERE ROUTINE_TYPE = 'PROCEDURE' AND ROUTINE_SCHEMA = ? AND LOWER(ROUTINE_NAME) = LOWER(?)", [definition.databaseName, definition.procedureName])
        if (rows.length) throw new Error('A procedure with this name already exists.')
        resolve()
        dispatched = true
        await connection.query(sql)
        return { status: 'created', message: 'Procedure created successfully.' }
    } catch (error) {
        if (!dispatched) throw error
        return { status: 'outcome-unknown', message: 'Creation could not be confirmed. Check the server before retrying. ' + (error instanceof Error ? error.message : String(error)) }
    } finally { clearTimeout(timer); connection.destroy() }
}
