import mysql, { type RowDataPacket } from 'mysql2/promise'
import type { ConnectionConfig } from '@shared/types/database.types'
import type { TriggerDefinition } from '@shared/types/trigger-designer.types'
import { generateTriggerDDL } from '@shared/utils/trigger-designer.utils'
import { createConnectionOptions } from '../drivers/mysql/mysql.utils'

export type TriggerCreateOutcome = { status: 'created' | 'outcome-unknown'; message: string }
export async function createTrigger(resolve: () => ConnectionConfig, definition: TriggerDefinition): Promise<TriggerCreateOutcome> {
    const sql = generateTriggerDDL(definition)
    const config = resolve()
    if (!['mysql', 'mariadb'].includes(config.engine)) throw new Error('Unsupported database engine.')
    const connection = await mysql.createConnection({ ...createConnectionOptions(config), database: definition.databaseName, multipleStatements: false })
    const timer = setTimeout(() => connection.destroy(), config.queryTimeout * 1000)
    let dispatched = false
    try {
        resolve()
        const [rows] = await connection.query<RowDataPacket[]>("SELECT TRIGGER_NAME FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA = ? AND LOWER(TRIGGER_NAME) = LOWER(?)", [definition.databaseName, definition.triggerName])
        if (rows.length) throw new Error('A trigger with this name already exists.')
        const [tables] = await connection.query<RowDataPacket[]>("SELECT TABLE_TYPE FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?", [definition.databaseName, definition.tableName])
        if (tables.length !== 1 || tables[0].TABLE_TYPE !== 'BASE TABLE') throw new Error('Target must be an existing base table.')
        const [columns] = await connection.query<RowDataPacket[]>("SELECT COLUMN_NAME, EXTRA FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?", [definition.databaseName, definition.tableName])
        const byName = new Map(columns.map(c => [String(c.COLUMN_NAME).toLowerCase(), c]))
        for (const assignment of definition.assignments) {
            const target = byName.get(assignment.column.toLowerCase())
            if (!target || /generated|auto_increment/i.test(String(target.EXTRA))) throw new Error('Missing or unsupported target column: ' + assignment.column)
            if (assignment.value.kind === 'column') {
                const source = byName.get(assignment.value.column.toLowerCase())
                if (!source || /generated/i.test(String(source.EXTRA))) throw new Error('Missing or unsupported source column.')
            }
        }
        resolve()
        dispatched = true
        await connection.query(sql)
        return { status: 'created', message: 'Trigger created successfully.' }
    } catch (error) {
        if (!dispatched) throw error
        return { status: 'outcome-unknown', message: 'Creation could not be confirmed. Check the server before retrying. ' + (error instanceof Error ? error.message : String(error)) }
    } finally { clearTimeout(timer); connection.destroy() }
}
