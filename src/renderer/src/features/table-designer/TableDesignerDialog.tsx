import { formFieldClass } from '@/components/ui/form-control.styles'
import Select from '@/components/ui/Select'
import KeyEditor from './KeyEditor'
import { useEffect, useRef, useState } from 'react'
import { create } from 'zustand'
import type { DesignerColumn, DesignerDataType, DesignerDefault, TableDesign } from '@shared/types/table-designer.types'
import { generateCreateTable, validateTableDesign } from '@shared/utils/table-designer.utils'
import Button from '@/components/ui/Button'
import { Code2, Save } from 'lucide-react'
import { useMetadataStore } from '@/features/explorer/stores/metadata.store'
import { notify } from '@/features/notifications/stores/notification.store'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'

type Target = { connectionId: string; databaseName: string; connectedAt: number }
export const useTableDesigner = create<{ target: Target | null; open: (target: Target) => void; close: () => void }>(set => ({ target: null, open: target => set({ target }), close: () => set({ target: null }) }))
const types: DesignerDataType[] = ['INT','BIGINT','VARCHAR','CHAR','TEXT','DECIMAL','DATE','DATETIME','TIMESTAMP','BOOLEAN','BLOB']
const field = formFieldClass
const button = 'rounded border border-border px-3 py-1.5 text-sm hover:bg-secondary disabled:opacity-40'
const fresh = (name: string): DesignerColumn => ({ name, type: 'VARCHAR', length: 100, nullable: true, unsigned: false, autoIncrement: false, defaultValue: { kind: 'none' } })
export default function TableDesignerDialog({ target, onClose }: { target: Target; onClose: () => void }): React.JSX.Element {
 const ref = useRef<HTMLDialogElement>(null)
 const [design,setDesign] = useState<TableDesign>(() => ({ databaseName: target.databaseName, tableName: '', columns: [{ ...fresh('id'), type:'BIGINT', length:undefined, nullable:false, unsigned:true, autoIncrement:true }], primaryKey:['id'] }))
 const [dirty,setDirty] = useState(false)
 const [preview,setPreview] = useState(false)
 const [saving,setSaving] = useState(false)
 const [uncertain,setUncertain] = useState(false)
 const [error,setError] = useState('')
 const busy = useRef(false)
 const session = useConnectionSessionStore(s => s.sessions[target.connectionId])
 const pending = useConnectionSessionStore(s => s.pendingIds.includes(target.connectionId))
 const live = !pending && session?.status === 'connected' && session.connectedAt === target.connectedAt
 const issues = validateTableDesign(design)
 const protectedDatabase = ['mysql','information_schema','performance_schema','sys'].includes(target.databaseName.toLowerCase())
 const sql = issues.length || protectedDatabase ? '' : generateCreateTable(design)
 useEffect(() => { const d=ref.current; d?.showModal(); return () => { if(d?.open) d.close() } }, [])
 function change(fn: (d: TableDesign) => TableDesign) { if (busy.current || uncertain) return; setDirty(true); setError(''); setDesign(fn) }
 function close() { if (!busy.current && (!dirty || window.confirm('Discard this table design?'))) onClose() }
 function update(i:number, patch:Partial<DesignerColumn>) { change(d => { const old=d.columns[i]; const next={...old,...patch}; return {...d, columns:d.columns.map((c,j)=>j===i?next:c), primaryKey:patch.name===undefined?d.primaryKey:d.primaryKey.map(n=>n===old.name?next.name:n)} }) }
 function move(i:number,delta:number) { change(d=>{const columns=[...d.columns]; const j=i+delta; if(j<0||j>=columns.length)return d; [columns[i],columns[j]]=[columns[j],columns[i]];return {...d,columns}}) }
 function remove(i:number) { change(d=>({...d,columns:d.columns.filter((_,j)=>j!==i),primaryKey:d.primaryKey.filter(n=>n!==d.columns[i].name)})) }
 function add() { change(d=>{let n=1;while(d.columns.some(c=>c.name.toLowerCase()===`column_${n}`))n++;return {...d,columns:[...d.columns,fresh(`column_${n}`)]}}) }
 function current() {
  const s = useConnectionSessionStore.getState()
  return !s.pendingIds.includes(target.connectionId) && s.sessions[target.connectionId]?.status === 'connected' && s.sessions[target.connectionId]?.connectedAt === target.connectedAt
 }
 async function save() {
  if (!sql || !live || busy.current || uncertain || !current()) return
  if (!window.confirm(`Create table on ${session?.name ?? target.connectionId}?\n\n${sql}\n\nDDL may implicitly commit on MySQL/MariaDB.`)) return
  busy.current = true; setSaving(true); setError('')
  let dispatched = false, completed = false
  try {
   const tables = await window.dataforge.database.metadata.tables(target.connectionId, target.databaseName)
   if (!tables.success) throw new Error(tables.error.message)
   if (tables.data.some(t => t.name.toLowerCase() === design.tableName.toLowerCase())) throw new Error('A table or view with this name already exists.')
   if (!current()) throw new Error('Connection changed. Reopen the designer.')
   dispatched = true
   const result = await window.dataforge.database.query.run({ requestId: crypto.randomUUID(), connectionId: target.connectionId, expectedConnectedAt: target.connectedAt, databaseName: target.databaseName, sql, guardianReviewed: true })
   if (!result.success) throw new Error(result.error.message)
   if (result.data.status !== 'completed') {
    if (result.data.status === 'outcome-unknown') setUncertain(true)
    setError(result.data.message); return
   }
   completed = true
   notify({ type: 'success', title: 'Table created', message: `${target.databaseName}.${design.tableName}` })
   if (!current()) throw new Error('Reconnect and refresh the Explorer.')
   await useMetadataStore.getState().loadTables(target.connectionId, target.databaseName, true)
   const entry = useMetadataStore.getState().connections[target.connectionId]?.tables[target.databaseName]
   if (!current() || !entry?.isLoaded || entry.isLoading || entry.error || !entry.data.some(t => t.name === design.tableName)) throw new Error('Refresh the Explorer manually to see the new table.')
  } catch (e) {
   const message = e instanceof Error ? e.message : String(e)
   if (completed) notify({ type: 'warning', title: 'Refresh required', message })
   else { if (dispatched) setUncertain(true); setError(message + (dispatched ? ' Verify server state before retrying.' : '')) }
  } finally { busy.current = false; setSaving(false); if (completed) onClose() }
 }
 return <dialog ref={ref} onCancel={e=>{e.preventDefault();close()}} className="no-drag m-auto max-h-[90vh] w-[min(1100px,95vw)] overflow-auto rounded-lg border border-border bg-surface p-5 text-foreground shadow-xl backdrop:bg-black/60">
 <header className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">New Table Designer</h2><button className={button} disabled={saving} onClick={close}>Close</button></header>
 <p className="mb-3 text-sm">Database: {target.databaseName} · Review the design and click Save to create the table.</p>
 {!live&&<p role="alert" className="text-sm text-danger">Connection changed. Reopen the designer to save.</p>}
 {protectedDatabase&&<p role="alert" className="text-danger">System databases are protected.</p>}
 <fieldset disabled={saving||uncertain} className="min-w-0">
 <label className="flex items-center gap-3 text-sm">Table name<input className={field} value={design.tableName} onChange={e=>change(d=>({...d,tableName:e.target.value}))}/></label>
 <div className="my-3"><button className={button} disabled={design.columns.length>=256} onClick={add}>+ Add column</button></div>
 <div className="overflow-x-auto"><table className="w-full border-collapse text-left text-xs"><thead><tr>{['Name','Type','Length / precision','Scale','PK','Nullable','Unsigned','Auto increment','Default','Order / remove'].map(t=><th key={t} className="p-2">{t}</th>)}</tr></thead><tbody>{design.columns.map((c,i)=><tr key={i} className="border-t border-border align-top">
 <td className="p-1"><input aria-label={`Column ${i+1} name`} className={`${field} w-28`} value={c.name} onChange={e=>update(i,{name:e.target.value})}/></td>
 <td className="p-1"><Select aria-label="Data type" className="min-w-[120px]" value={c.type} onChange={e=>{const type=e.target.value as DesignerDataType;update(i,{type,length:type==='DECIMAL'?10:['CHAR','VARCHAR'].includes(type)?100:undefined,scale:type==='DECIMAL'?2:undefined,unsigned:false,autoIncrement:c.autoIncrement && ['INT','BIGINT'].includes(type),defaultValue:{kind:'none'}})}} searchable options={types.map(t=>({label:t,value:t}))}/></td>
 <td className="p-1"><input aria-label="Length or precision" className={`${field} w-20`} type="number" disabled={!['CHAR','VARCHAR','DECIMAL'].includes(c.type)} value={c.length??''} onChange={e=>update(i,{length:e.target.value===''?undefined:Number(e.target.value)})}/></td>
 <td className="p-1"><input aria-label="Scale" className={`${field} w-16`} type="number" disabled={c.type!=='DECIMAL'} value={c.scale??''} onChange={e=>update(i,{scale:e.target.value===''?undefined:Number(e.target.value)})}/></td>
 <td className="p-2"><input aria-label="Primary key" type="checkbox" checked={design.primaryKey.includes(c.name)} onChange={e=>{const checked=e.target.checked;change(d=>({...d,primaryKey:checked?[...d.primaryKey,c.name]:d.primaryKey.filter(n=>n!==c.name),columns:d.columns.map((col,j)=>j===i?{...col,nullable:checked?false:col.nullable,autoIncrement:checked?col.autoIncrement:false}:col)}))}}/></td>
 {(['nullable','unsigned','autoIncrement'] as const).map(k=><td key={k} className="p-2"><input aria-label={k} type="checkbox" checked={c[k]} onChange={e=>update(i,{[k]:e.target.checked})}/></td>)}
 <td className="p-1"><Select aria-label="Default kind" className="min-w-[120px]" value={c.defaultValue.kind} onChange={e=>{const kind=e.target.value as DesignerDefault['kind'];update(i,{defaultValue:kind==='literal'?{kind,value:''}:{kind}})}} options={['none','null','literal','current-timestamp'].map(k=>({label:k,value:k}))}/>{c.defaultValue.kind==='literal'&&<input aria-label="Default value" className={`${field} mt-1 w-28`} value={c.defaultValue.value} onChange={e=>update(i,{defaultValue:{kind:'literal',value:e.target.value}})}/>}</td>
 <td className="whitespace-nowrap p-1"><button className={button} disabled={i===0} onClick={()=>move(i,-1)}>↑</button><button className={button} disabled={i===design.columns.length-1} onClick={()=>move(i,1)}>↓</button><button className={button} onClick={()=>remove(i)}>×</button></td></tr>)}</tbody></table></div>
 <p className="my-2 text-xs">Primary key order: {design.primaryKey.join(', ')||'None'}</p>
 <KeyEditor design={design} change={change}/>
 </fieldset>
 {issues.length>0&&<ul className="mt-3 max-h-32 overflow-auto text-sm text-danger">{issues.map((issue,i)=><li key={i}>{issue.path}: {issue.message}</li>)}</ul>}
 {error&&<p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
 {uncertain&&<p className="mt-2 text-sm text-warning">Verify the server state before reopening this designer. Do not retry blindly.</p>}
 {preview&&<section className="mt-4"><h3 className="mb-2 font-medium">SQL preview</h3><pre className="max-h-48 overflow-auto rounded border border-border bg-background p-3 text-xs">{sql||'Resolve validation issues to generate SQL.'}</pre></section>}
 <footer className="mt-4 flex items-center gap-2"><Button variant="outline" disabled={!sql||saving} onClick={()=>setPreview(v=>!v)}><Code2 size={15}/>{preview?'Hide SQL':'Preview SQL'}</Button><div className="flex-1"/><Button variant="ghost" disabled={saving} onClick={close}>Cancel</Button><Button loading={saving} disabled={!sql||!live||uncertain} onClick={()=>void save()}><Save size={15}/>Save</Button></footer></dialog>
}
