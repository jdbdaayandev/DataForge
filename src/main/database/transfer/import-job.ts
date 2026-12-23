import mysql, { type RowDataPacket, type ResultSetHeader } from 'mysql2/promise'
import { createHash, randomUUID } from 'node:crypto'
import { readImportSource, IMPORT_LIMITS } from './import-source'
import { parseCsvImport } from './csv-import.engine'
import { parseJsonImport } from './import-parser'
import { parseXlsxImport } from './xlsx-import.engine'
import { validateTransferTarget, validateImportMapping } from './transfer.validator'
import { connectionManager } from '../managers/connection.manager'
import { createConnectionOptions, qualifyTable, quoteMySQLIdentifier } from '../drivers/mysql/mysql.utils'
import { assertConnectionOperation } from '../protection/connection-policy.store'
import { mutationGuard } from '../mutations/mutation.guard'
import { validateMutationSafety } from '../mutations/mutation-safety'
import { resolveTransferFile, releaseTransferFile } from './transfer-file.registry'
import type { ImportReviewRequest, ImportExecutionRequest, ImportExecutionResult } from '../../../shared/types/import.types'
import type { ExportJobStatus } from '../../../shared/types/data-transfer.types'
const jobs = new Map<number, ExportJobStatus & {cancelled:boolean}>()
export function importStatus(owner:number): ExportJobStatus | null { const j=jobs.get(owner); return j ? {processedRows:j.processedRows,totalRows:j.totalRows,stage:j.stage,cancellable:j.cancellable}:null }
export function cancelImport(owner:number):boolean { const j=jobs.get(owner); if(!j?.cancellable)return false; j.cancelled=true; return true }
async function parse(owner:number,input:ImportReviewRequest) {
    const data=await readImportSource(owner,input)
    const digest=createHash('sha256').update(data).update(JSON.stringify(input.options ?? {})).digest('hex')
    const parsed=input.format==='csv'?parseCsvImport(data,input.options,IMPORT_LIMITS.rows):input.format==='json'?parseJsonImport(data):await parseXlsxImport(data)
    return {...parsed,digest,totalRows:parsed.rows.length}
}
export async function reviewImport(owner:number,input:ImportReviewRequest) { const p=await parse(owner,input); return {...p,rows:p.rows.slice(0,100),truncated:p.rows.length>100} }
export async function executeImport(owner:number,input:ImportExecutionRequest):Promise<ImportExecutionResult> {
    if(jobs.has(owner)) throw new Error('An import is already running.')
    validateTransferTarget(input.target)
    const {target}=input
    if(input.confirmed!==true || input.conflictPolicy!=='abort' || target.table.schemaName && target.table.schemaName!==target.table.databaseName) throw new Error('Invalid import confirmation.')
    const assertLive=()=>{assertConnectionOperation(target.connectionId,'mutation'); if(!process.env.VITE_DATAFORGE_MUTATION_TEST_DATABASE || target.table.databaseName!==process.env.VITE_DATAFORGE_MUTATION_TEST_DATABASE.trim()) throw new Error('Import writes require the configured disposable test database.'); resolveTransferFile(owner,input.fileToken,'import',input.format); return connectionManager.resolveExecutionConfig(target.connectionId,target.expectedConnectedAt)}
    const config=assertLive(), lock=mutationGuard.acquire(target.connectionId)
    const job={processedRows:0,totalRows:0,stage:'Validating source',cancellable:true,cancelled:false}; jobs.set(owner,job)
    let timer: ReturnType<typeof setTimeout> | undefined
    let connection:Awaited<ReturnType<typeof mysql.createConnection>>|undefined, started=false, committing=false
    try {
        const parsed=await parse(owner,input)
        if(parsed.digest!==input.digest || !parsed.rows.length) throw new Error('Source changed or contains no records. Preview again.')
        job.totalRows=parsed.rows.length
        if(job.cancelled)return {status:'cancelled'}
        assertLive()
        connection=await mysql.createConnection({...createConnectionOptions(config),database:target.table.databaseName,multipleStatements:false,rowsAsArray:false})
        timer=setTimeout(()=>connection?.destroy(),Math.max(1000,Math.min(2147483647,config.queryTimeout*1000)))
        await connection.query("SET SESSION sql_mode = CONCAT_WS(',', NULLIF(@@sql_mode,''), 'STRICT_ALL_TABLES')")
        await connection.beginTransaction(); started=true
        const table=qualifyTable(target.table)
        await connection.query(`SELECT 1 FROM ${table} LIMIT 0`)
        const [engines]=await connection.execute<RowDataPacket[]>('SELECT ENGINE, TABLE_TYPE FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME=?',[target.table.databaseName,target.table.tableName])
        if(engines.length!==1 || engines[0].ENGINE!=='InnoDB' || engines[0].TABLE_TYPE!=='BASE TABLE') throw new Error('Import requires an InnoDB base table.')
        await validateMutationSafety(connection,{table:target.table,operations:[{id:randomUUID(),type:'insert',values:[]}]})
        const [cols]=await connection.query<RowDataPacket[]>(`SHOW FULL COLUMNS FROM ${table}`)
        const eligible=cols.filter(c=>! /auto_increment|(?:virtual|stored|persistent) generated/i.test(String(c.Extra)))
        validateImportMapping(input.mapping,parsed.columns.length,eligible.map(c=>String(c.Field)))
        if(eligible.some(c=>c.Null==='NO' && c.Default===null && !input.mapping.some(m=>m.targetColumn===c.Field))) throw new Error('Map all required columns.')
        const sql=`INSERT INTO ${table} (${input.mapping.map(m=>quoteMySQLIdentifier(m.targetColumn)).join(', ')}) VALUES (${input.mapping.map(()=>'?').join(', ')})`
        job.stage='Importing records'
        for(const row of parsed.rows){ if(job.cancelled)break; assertLive(); const [result]=await connection.execute<ResultSetHeader>(sql,input.mapping.map(m=>row[m.sourceIndex])); if(result.affectedRows!==1 || result.warningStatus)throw new Error('Insert produced warnings or unexpected affected rows.'); job.processedRows++ }
        if(job.cancelled){await connection.rollback();started=false;return {status:'cancelled'}}
        assertLive(); job.cancellable=false;job.stage='Committing';committing=true;await connection.commit();started=false;committing=false
        releaseTransferFile(owner,input.fileToken);return {status:'completed',rows:job.processedRows}
    } catch(error){
        if(committing){mutationGuard.block(target.connectionId,'Import commit outcome unknown. Verify database before retrying.');return {status:'unknown',message:'Commit outcome unknown. Verify database before retrying.'}}
        if(started && connection){try{await connection.rollback()}catch{mutationGuard.block(target.connectionId,'Import rollback failed.');return {status:'unknown',message:'Rollback could not be verified. Do not retry automatically.'}}}
        return {status:'error',message:error instanceof Error && !('code' in error)?error.message:'Import failed; transaction rolled back if started. Check constraints and values.'}
    } finally {if(timer)clearTimeout(timer);connection?.destroy();mutationGuard.release(target.connectionId,lock);jobs.delete(owner)}
}
