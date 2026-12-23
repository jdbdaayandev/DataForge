import { formFieldClass } from '@/components/ui/form-control.styles'
import Select from '@/components/ui/Select'
import ModifyColumnEditor from './ModifyColumnEditor'
import { editableColumn, generateModifyColumn, generateEnableAutoIncrement } from '@shared/utils/table-modify.utils'
import { useEffect, useRef, useState } from 'react'
import type { DesignerColumn, DesignerDataType } from '@shared/types/table-designer.types'
import type { TableStructure } from '@shared/types/database.types'
import { generateColumnChange, type ColumnChange } from '@shared/utils/table-column-changes.utils'
import { generateAddColumns } from '@shared/utils/table-alter.utils'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import Button from '@/components/ui/Button'
import { Code2, Save } from 'lucide-react'
import { useMetadataStore } from '@/features/explorer/stores/metadata.store'
import { useStructureStore } from '@/features/explorer/stores/structure.store'
import { notify } from '@/features/notifications/stores/notification.store'
import { useTabsStore } from '@/features/workspace/stores/tabs.store'

type Target = { connectionId: string; databaseName: string; connectedAt: number; tableName: string }
const field = formFieldClass
const button = 'rounded border border-border px-3 py-1.5 text-sm hover:bg-secondary disabled:opacity-40'
const types: DesignerDataType[] = ['INT','BIGINT','VARCHAR','CHAR','TEXT','DECIMAL','DATE','DATETIME','TIMESTAMP','BOOLEAN','BLOB']
const fresh = (): DesignerColumn => ({ name:'', type:'VARCHAR', length:100, nullable:true, unsigned:false, autoIncrement:false, defaultValue:{kind:'none'} })
function live(t:Target): boolean { const s=useConnectionSessionStore.getState(); return !s.pendingIds.includes(t.connectionId) && s.sessions[t.connectionId]?.status==='connected' && s.sessions[t.connectionId]?.connectedAt===t.connectedAt }
async function load(t:Target):Promise<TableStructure> { if(!live(t)) throw new Error('Connection changed. Reopen designer.'); const result=await window.dataforge.database.metadata.structure(t.connectionId,{databaseName:t.databaseName,tableName:t.tableName}); if(!result.success) throw new Error(result.error.message); if(!live(t)) throw new Error('Connection changed. Reopen designer.'); return result.data }
export default function ExistingTableDesigner({target,onClose}:{target:Target;onClose:()=>void}):React.JSX.Element {
 const ref=useRef<HTMLDialogElement>(null)
 const [original,setOriginal]=useState<TableStructure|null>(null)
 const [columns,setColumns]=useState<DesignerColumn[]>([])
 const [change,setChange]=useState<ColumnChange|{kind:'enable-auto';name:string}|{kind:'modify';name:string;initial:DesignerColumn;draft:DesignerColumn;initialComment:string;comment:string}|null>(null)
 const [error,setError]=useState('')
 const [busy,setBusy]=useState(false)
 const saving=useRef(false)
 const [preview,setPreview]=useState(false)
 const [uncertain,setUncertain]=useState(false)
 const protectedDatabase=['mysql','information_schema','performance_schema','sys'].includes(target.databaseName.toLowerCase())
 const session=useConnectionSessionStore(s=>s.sessions[target.connectionId])
 const pending=useConnectionSessionStore(s=>s.pendingIds.includes(target.connectionId))
 const connected=!pending&&session?.status==='connected'&&session.connectedAt===target.connectedAt
 useEffect(()=>{const d=ref.current;d?.showModal();return()=>{if(d?.open)d.close()}},[])
 useEffect(()=>{let active=true;void load(target).then(v=>{if(active)setOriginal(v)}).catch(e=>{if(active)setError(String(e))});return()=>{active=false}},[target])
 let sql='', issue=''; if(original&&(columns.length||change)) {try{if(change&&columns.length)throw new Error('Review additions and existing-column changes separately.');sql=change?.kind==='enable-auto'?generateEnableAutoIncrement(target.databaseName,target.tableName,original,change.name):change?.kind==='modify'?generateModifyColumn(target.databaseName,target.tableName,original,change.draft,change.comment):change?generateColumnChange(target.databaseName,target.tableName,original.columns.map(c=>c.name),change):generateAddColumns(target.databaseName,target.tableName,original.columns.map(c=>c.name),columns)}catch(e){issue=String(e)}}
 function close(){if(!saving.current&&((!columns.length&&!change)||window.confirm('Discard schema draft?')))onClose()}
 function update(i:number,p:Partial<DesignerColumn>){setColumns(cs=>cs.map((c,j)=>i===j?{...c,...p}:c))}
 function assertNoOpenTable(){
  if(useTabsStore.getState().tabs.some(t=>(t.type==='table'||t.type==='object')&&t.node.connectionId===target.connectionId&&t.node.databaseName===target.databaseName&&(t.node.tableName??t.node.name).toLowerCase()===target.tableName.toLowerCase())) throw new Error('Close the table tabs first. Save or discard pending edits before modifying the schema.')
 }
 async function save(){
  if(!original||!sql||saving.current||uncertain||protectedDatabase||!live(target))return
  const warning=change?.kind==='drop'?'Column data will be permanently removed.':change?.kind==='enable-auto'?'Enabling AUTO_INCREMENT may rebuild the table; verify dependent foreign keys and existing zero IDs.':change?.kind==='modify'?'Conversion may truncate data or rebuild the table.':change?.kind==='rename'?'Dependent queries and objects may break.':'Adding columns may lock or rebuild the table.'
  if(!window.confirm(`Apply changes to ${target.databaseName}.${target.tableName} on ${session?.name??target.connectionId}?\n\n${sql}\n\n${warning} DDL may implicitly commit.`))return
  if(change?.kind==='drop'&&window.prompt(`Type ${change.name} to confirm permanent column removal.`)!==change.name)return
  saving.current=true;setBusy(true);setError('')
  let dispatched=false,completed=false
  try{
   assertNoOpenTable()
   const tables=await window.dataforge.database.metadata.tables(target.connectionId,target.databaseName)
   if(!tables.success)throw new Error(tables.error.message)
   if(!tables.data.some(t=>t.type==='table'&&t.name===target.tableName))throw new Error('Source table no longer exists.')
   const current=await load(target)
   if(JSON.stringify(current)!==JSON.stringify(original))throw new Error('Schema changed. Close and reopen designer.')
   assertNoOpenTable()
   if(!live(target))throw new Error('Connection changed. Reopen designer.')
   dispatched=true
   const result=await window.dataforge.database.query.run({requestId:crypto.randomUUID(),connectionId:target.connectionId,expectedConnectedAt:target.connectedAt,databaseName:target.databaseName,sql,guardianReviewed:true})
   if(!result.success)throw new Error(result.error.message)
   if(result.data.status!=='completed'){
    if(result.data.status==='outcome-unknown'){setUncertain(true);useStructureStore.getState().clearConnection(target.connectionId)}
    setError(result.data.message);return
   }
   completed=true
   notify({type:'success',title:'Table modified',message:`${target.databaseName}.${target.tableName}`})
   useStructureStore.getState().clearConnection(target.connectionId)
   if(!live(target))throw new Error('Reconnect and refresh the Explorer.')
   await useMetadataStore.getState().loadTables(target.connectionId,target.databaseName,true)
   const entry=useMetadataStore.getState().connections[target.connectionId]?.tables[target.databaseName]
   if(!live(target)||!entry?.isLoaded||entry.isLoading||entry.error)throw new Error('Refresh the Explorer manually.')
  }catch(e){
   const message=e instanceof Error?e.message:String(e)
   if(completed)notify({type:'warning',title:'Refresh required',message})
   else{if(dispatched){setUncertain(true);useStructureStore.getState().clearConnection(target.connectionId)}setError(message+(dispatched?' Verify server state before retrying.':''))}
  }finally{saving.current=false;setBusy(false);if(completed)onClose()}
 }

 return <dialog ref={ref} onCancel={e=>{e.preventDefault();close()}} className="no-drag m-auto max-h-[90vh] w-[min(1000px,95vw)] overflow-auto rounded-lg border border-border bg-surface p-5 text-foreground shadow-xl backdrop:bg-black/60">
 <header className="mb-3 flex justify-between"><h2 className="text-lg font-semibold">Alter Table — {target.databaseName}.{target.tableName}</h2><button className={button} disabled={busy} onClick={close}>Close</button></header>
 <p className="mb-3 text-sm">Save additions, modifications, renames or drops separately. DDL may lock or rebuild tables. Dependencies and server compatibility must be reviewed before running.</p>
 {error&&<p role="alert" className="text-danger">{error}</p>}{!connected&&<p className="text-danger">Connection changed.</p>}{protectedDatabase&&<p className="text-danger">System databases are protected.</p>}{uncertain&&<p className="text-warning">Verify server state before reopening. Do not retry blindly.</p>}
 {!original?<p>Schema not loaded.</p>:<><h3 className="font-medium">Existing columns</h3><div className="max-h-40 overflow-auto"><table className="w-full text-left text-sm"><thead><tr><th>Name</th><th>Type</th><th>Nullable</th><th>Actions</th></tr></thead><tbody>{original.columns.map(c=><tr key={c.name} className="border-t border-border"><td>{c.name}</td><td>{c.columnType}</td><td>{c.nullable?'Yes':'No'}</td><td><button className={button} disabled={busy||uncertain||protectedDatabase||!connected||!!columns.length} onClick={()=>{try{const initial=editableColumn(c);if(original.indexes.some(i=>i.columns.includes(c.name))||original.foreignKeys.some(f=>f.columns.includes(c.name)))throw new Error('Indexed or foreign-key columns are not supported yet.');setError('');setChange({kind:'modify',name:c.name,initial,draft:initial,initialComment:c.comment??'',comment:c.comment??''})}catch(e){setError(String(e))}}}>Modify</button> {c.primaryKey&&!c.autoIncrement&&<button className={button} disabled={busy||uncertain||protectedDatabase||!connected||!!columns.length} onClick={()=>{try{generateEnableAutoIncrement(target.databaseName,target.tableName,original,c.name);setError('');setChange({kind:'enable-auto',name:c.name})}catch(e){setError(String(e))}}}>Enable AUTO_INCREMENT</button>} <button className={button} disabled={busy||uncertain||protectedDatabase||!connected||!!columns.length} onClick={()=>setChange({kind:'rename',name:c.name,newName:''})}>Rename</button> <button className={button+' text-danger'} disabled={busy||uncertain||protectedDatabase||!connected||!!columns.length||original.columns.length<=1} onClick={()=>setChange({kind:'drop',name:c.name})}>Drop</button></td></tr>)}</tbody></table></div>
 {change&&<fieldset disabled={busy||uncertain||protectedDatabase||!connected} className="my-3 space-y-2 rounded border border-border p-3"><legend className="font-medium">Pending column change</legend><p className={change.kind==='drop'?'text-danger':'text-warning'}>{change.kind==='drop'?`Drop ${change.name}: data will be permanently removed if executed.`:change.kind==='enable-auto'?`Enable AUTO_INCREMENT on ${change.name}. Review existing IDs and dependencies before saving.`:change.kind==='modify'?`Modify ${change.name}: conversion may truncate data or fail.`:`Rename ${change.name}: requires MySQL 8.0+ or compatible MariaDB version.`}</p>{change.kind==='modify'&&<ModifyColumnEditor key={change.name} initial={change.initial} initialComment={change.initialComment} onChange={(draft,comment)=>setChange({...change,draft,comment})}/>} {change.kind==='rename'&&<input aria-label="New column name" className={field} value={change.newName} onChange={e=>setChange({...change,newName:e.target.value})}/>}<p className="text-sm">Review indexes, foreign keys, views, triggers and application dependencies. The preview does not verify these dependencies.</p><button className={button} onClick={()=>setChange(null)}>Discard change</button></fieldset>}
 <fieldset disabled={busy||uncertain||protectedDatabase||!connected||!!change} className="my-4 space-y-2"><legend className="font-medium">New nullable columns</legend><button className={button} disabled={columns.length>=32} onClick={()=>setColumns(cs=>[...cs,fresh()])}>+ Add column</button>{columns.map((c,i)=><div key={i} className="flex flex-wrap gap-2"><input aria-label="Column name" placeholder="Column name" className={field} value={c.name} onChange={e=>update(i,{name:e.target.value})}/><Select aria-label="Type" className="min-w-[120px]" value={c.type} onChange={e=>{const type=e.target.value as DesignerDataType;update(i,{type,length:type==='DECIMAL'?10:['VARCHAR','CHAR'].includes(type)?100:undefined,scale:type==='DECIMAL'?2:undefined})}} searchable options={types.map(t=>({label:t,value:t}))}/>{c.length!==undefined&&<input aria-label="Length or precision" type="number" className={field+' w-24'} value={c.length} onChange={e=>update(i,{length:Number(e.target.value)})}/>}{c.type==='DECIMAL'&&<input aria-label="Scale" type="number" className={field+' w-20'} value={c.scale} onChange={e=>update(i,{scale:Number(e.target.value)})}/>}<button className={button} onClick={()=>setColumns(cs=>cs.filter((_,j)=>j!==i))}>Remove</button></div>)}</fieldset>
 {issue&&<p className="text-danger text-sm">{issue}</p>}{preview&&<section className="mt-3"><h3 className="font-medium">SQL preview</h3><pre className="overflow-auto rounded border border-border bg-background p-3 text-xs">{sql||'Choose a valid column change to preview SQL.'}</pre></section>}</>}
 <footer className="mt-4 flex items-center gap-2"><Button variant="outline" disabled={!sql||busy} onClick={()=>setPreview(v=>!v)}><Code2 size={15}/>{preview?'Hide SQL':'Preview SQL'}</Button><div className="flex-1"/><Button variant="ghost" disabled={busy} onClick={close}>Cancel</Button><Button loading={busy} disabled={!sql||!connected||uncertain||protectedDatabase} onClick={()=>void save()}><Save size={15}/>Save</Button></footer></dialog>
}
