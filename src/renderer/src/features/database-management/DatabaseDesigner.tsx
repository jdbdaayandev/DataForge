import SearchableSelect from '@/components/ui/SearchableSelect'
import type { DatabaseCharsetInfo } from '@shared/types/database-charset.types'
import { useEffect, useRef, useState } from 'react'
import { generateDatabaseDDL, type DatabaseAction } from '@shared/utils/database-ddl.utils'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import { useMetadataStore } from '@/features/explorer/stores/metadata.store'
import { notify } from '@/features/notifications/stores/notification.store'
import { Code2, Save } from 'lucide-react'
export type DatabaseTarget = { connectionId: string; connectedAt: number; databaseName?: string; action: DatabaseAction }
export default function DatabaseDesigner({target,onClose}:{target:DatabaseTarget;onClose:()=>void}):React.JSX.Element {
    const ref = useRef<HTMLDialogElement>(null)
    const [name,setName] = useState(target.databaseName ?? '')
    const [charset,setCharset] = useState('')
    const [collation,setCollation] = useState('')
    const [catalog,setCatalog] = useState<DatabaseCharsetInfo[]>([])
    const [loadError,setLoadError] = useState('')
    const [loading,setLoading] = useState(true)
    const [confirmation,setConfirmation] = useState('')
    const [preview,setPreview] = useState(false)
    const [saving,setSaving] = useState(false)
    const [saveError,setSaveError] = useState('')
    const [uncertain,setUncertain] = useState(false)
    const busy = useRef(false)
    const session = useConnectionSessionStore(s=>s.sessions[target.connectionId])
    const pending = useConnectionSessionStore(s=>s.pendingIds.includes(target.connectionId))
    const live = !pending && session?.status === 'connected' && session.connectedAt === target.connectedAt
    useEffect(()=>{const d=ref.current;d?.showModal();return()=>{if(d?.open)d.close()}},[])
    useEffect(() => {
        if (target.action === 'drop' || !live) return
        let cancelled = false
        setLoading(true); setLoadError(''); setCatalog([])
        void window.dataforge.database.metadata.charsets(target.connectionId,target.connectedAt).then(async result => {
            if (cancelled) return
            if (!result.success) throw new Error(result.error.message)
            const first = result.data.find(c => c.name === 'utf8mb4') ?? result.data[0]
            if (!first) throw new Error('Server returned no character sets.')
            if (target.action === 'alter') {
                const properties = await window.dataforge.database.metadata.properties(target.connectionId,target.connectedAt,target.databaseName ?? '')
                if (cancelled) return
                if (!properties.success) throw new Error(properties.error.message)
                const { charset: currentCharset, collation: currentCollation } = properties.data
                if (!result.data.some(c => c.name === currentCharset && c.collations.includes(currentCollation))) throw new Error('Current database defaults are not in the server catalog.')
                setCharset(currentCharset); setCollation(currentCollation)
            } else { setCharset(first.name); setCollation(first.defaultCollation) }
            setCatalog(result.data)
        }).catch(e => { if (!cancelled) setLoadError(String(e instanceof Error ? e.message : e)) }).finally(() => { if (!cancelled) setLoading(false) })
        return () => { cancelled = true }
    }, [target.action,target.connectionId,target.connectedAt,target.databaseName,live])
    let sql='', error='' 
    try {sql=generateDatabaseDDL(target.action,name,charset,collation,catalog)} catch(e){error=e instanceof Error?e.message:String(e)}
    const valid = Boolean(sql && live && (target.action === 'drop' ? confirmation === name : !loading && !loadError && catalog.length))
    function current() { const s = useConnectionSessionStore.getState(); return !s.pendingIds.includes(target.connectionId) && s.sessions[target.connectionId]?.status === 'connected' && s.sessions[target.connectionId]?.connectedAt === target.connectedAt }
    function close() { if (!busy.current) onClose() }
    async function save() {
        if (!valid || busy.current || uncertain || !current()) return
        const verb = target.action === 'create' ? 'Create' : target.action === 'alter' ? 'Alter' : 'Drop'
        if (!window.confirm(`${verb} database on ${session?.name ?? target.connectionId}?\n\n${sql}${target.action === 'drop' ? '\n\nThis permanently deletes the database and its data.' : ''}`)) return
        if (!current()) return
        busy.current = true; setSaving(true); setSaveError('')
        let completed = false
        let dispatched = false
        try {
            if (target.action === 'create') {
                const databases = await window.dataforge.database.metadata.databases(target.connectionId)
                if (!databases.success) throw new Error(databases.error.message)
                if (databases.data.some(db => db.name === name)) throw new Error('A database with this name already exists.')
            } else {
                const properties = await window.dataforge.database.metadata.properties(target.connectionId,target.connectedAt,name)
                if (!properties.success) throw new Error(properties.error.message)
            }
            if (!current()) throw new Error('Connection changed. Reopen this dialog.')
            dispatched = true
            const result = await window.dataforge.database.query.run({requestId:crypto.randomUUID(), connectionId:target.connectionId, expectedConnectedAt:target.connectedAt, sql, guardianReviewed:true})
            if (!result.success) throw new Error(result.error.message)
            if (result.data.status !== 'completed') {
                if (result.data.status === 'outcome-unknown') setUncertain(true)
                setSaveError(result.data.message); return
            }
            completed = true
            notify({type:'success',title:'Database saved',message:`${verb} database ${name} completed.`})
            if (!current()) notify({type:'warning',title:'Refresh required',message:'Database operation completed. Reconnect and refresh to see changes.'})
            if (current()) {
                const metadata = useMetadataStore.getState()
                metadata.clearConnection(target.connectionId)
                await metadata.loadDatabases(target.connectionId,true)
                const entry = useMetadataStore.getState().connections[target.connectionId]?.databases
                if (entry?.error || !entry?.isLoaded) notify({type:'warning',title:'Refresh required',message:'Database operation completed. Refresh the connection manually.'})
            }
        } catch(e) {
            const message = e instanceof Error ? e.message : String(e)
            if (completed) notify({type:'warning',title:'Refresh required',message})
            else if (dispatched) {setUncertain(true);setSaveError(`${message} Verify server state before retrying.`)}
            else setSaveError(message)
        } finally {busy.current=false;setSaving(false);if(completed)onClose()}
    }
    return <dialog ref={ref} onCancel={e=>{e.preventDefault();close()}} className="no-drag m-auto w-[min(580px,95vw)] rounded-lg border border-border bg-surface p-5 text-foreground shadow-xl backdrop:bg-black/60">
        <h2 className="mb-3 text-lg font-semibold">{target.action==='create'?'Create':target.action==='alter'?'Alter':'Drop'} Database</h2>
        <div className="space-y-3 text-sm"><Input label="Database name" value={name} disabled={saving||uncertain} readOnly={target.action!=='create'} onChange={e=>setName(e.target.value)}/>
        {target.action!=='drop'?<><SearchableSelect label="Character set" value={charset} disabled={saving||uncertain||loading||!live||!catalog.length} options={catalog.map(c=>({label:c.name,value:c.name}))} onChange={v=>{setCharset(v);setCollation(catalog.find(c=>c.name===v)?.defaultCollation??'')}}/><SearchableSelect label="Collation" value={collation} disabled={saving||uncertain||loading||!live||!catalog.length} options={(catalog.find(c=>c.name===charset)?.collations??[]).map(c=>({label:c,value:c}))} onChange={setCollation}/>{loading&&<p>Loading server character sets…</p>}{loadError&&<p className="text-danger">{loadError} — reopen the dialog to retry.</p>}{target.action==='alter'&&<p className="text-warning">Changes database defaults, not existing table or column encodings.</p>}</>:<><p className="text-danger">Dropping a database permanently removes its objects and data. Back up first.</p><Input label="Type the database name to confirm" value={confirmation} disabled={saving||uncertain} onChange={e=>setConfirmation(e.target.value)}/></>}
        {!live&&<p className="text-danger">Connection changed. Reopen this dialog.</p>}{error&&<p className="text-danger">{error}</p>}{saveError&&<p role="alert" className="text-danger">{saveError}</p>}{uncertain&&<p className="text-warning">Reopen after checking the server state. Do not retry blindly.</p>}</div>
        {preview&&<section className="mt-3 rounded-md border border-border bg-background p-3"><div className="mb-2 flex items-center justify-between"><span className="text-xs font-medium">SQL Preview</span><Button size="sm" variant="ghost" onClick={()=>setPreview(false)}>Hide</Button></div><pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all font-mono text-xs">{sql}</pre></section>}
        <footer className="mt-5 flex flex-wrap items-center gap-2"><Button variant="outline" disabled={!sql||saving} onClick={()=>setPreview(v=>!v)}><Code2 size={15}/>{preview?'Hide SQL':'Preview SQL'}</Button><div className="flex-1"/><Button variant="ghost" disabled={saving} onClick={close}>Cancel</Button><Button variant={target.action==='drop'?'danger':'primary'} loading={saving} disabled={!valid||uncertain} onClick={()=>void save()}><Save size={15}/>{target.action==='drop'?'Drop':'Save'}</Button></footer>
    </dialog>
}
