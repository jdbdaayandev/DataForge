import { useEffect, useRef, useState } from 'react'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import SqlEditor from '@/features/sql-editor/components/SqlEditor'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import { generateEventDDL } from '@shared/utils/event-designer.utils'
import type { EventDefinition, EventIntervalUnit } from '@shared/types/event-designer.types'
import type { EventWriteRequest } from '@shared/types/event-write.types'
import type { EventMetadata } from '@shared/types/event-metadata.types'

export type EventTarget = { connectionId: string; connectedAt: number; databaseName: string }
const options = (values: string[]) => values.map(value => ({ value, label: value }))

export default function EventDesigner({ target, onClose }: { target: EventTarget; onClose: () => void }): React.JSX.Element {
    const dialog = useRef<HTMLDialogElement>(null)
    const mounted = useRef(false)
    const busy = useRef(false)
    const [design, setDesign] = useState<EventDefinition>({ databaseName: target.databaseName, eventName: '', schedule: { kind: 'once', at: '' }, preserve: true, body: { kind: 'noop' } })
    const [comment, setComment] = useState('')
    const [notice, setNotice] = useState('')
    const [uncertain, setUncertain] = useState(false)
    const [lookup, setLookup] = useState('')
    const [original, setOriginal] = useState<EventMetadata | null>(null)
    const [loading, setLoading] = useState(false)
    const [dirty, setDirty] = useState(false)
    const [preview, setPreview] = useState(false)
    const [error, setError] = useState('')
    const session = useConnectionSessionStore(s => s.sessions[target.connectionId])
    const pending = useConnectionSessionStore(s => s.pendingIds.includes(target.connectionId))
    const live = !pending && session?.status === 'connected' && session.connectedAt === target.connectedAt && ['mysql', 'mariadb'].includes(session.engine)
    function current(): boolean {
        const s = useConnectionSessionStore.getState(), c = s.sessions[target.connectionId]
        return !s.pendingIds.includes(target.connectionId) && c?.status === 'connected' && c.connectedAt === target.connectedAt && ['mysql', 'mariadb'].includes(c.engine)
    }
    useEffect(() => { mounted.current = true; const d = dialog.current; d?.showModal(); return () => { mounted.current = false; if (d?.open) d.close() } }, [])
    let sql = '', validation = ''
    try { sql = generateEventDDL(design) } catch (e) { validation = e instanceof Error ? e.message : String(e) }
    function change(patch: Partial<EventDefinition>) { if (busy.current) return; setDesign(d => ({ ...d, ...patch })); setDirty(true); setError('') }
    function close() { if (!busy.current && (!dirty || window.confirm('Discard event draft?'))) onClose() }
    async function load() {
        if (busy.current || !current() || !lookup.trim()) return
        busy.current = true; setLoading(true); setError(''); setOriginal(null)
        try {
            const result = await window.dataforge.database.metadata.eventMetadata(target.connectionId, target.connectedAt, target.databaseName, lookup.trim())
            if (!mounted.current) return
            if (!current()) throw new Error('Connection changed. Reopen the designer.')
            if (!result.success) throw new Error(result.error.message)
            setOriginal(result.data); setComment(result.data.comment ?? '')
        } catch (e) { if (mounted.current) setError(e instanceof Error ? e.message : String(e)) }
        finally { busy.current = false; if (mounted.current) setLoading(false) }
    }
    async function save(kind: 'create' | 'comment' | 'enable' | 'disable' | 'drop') {
        if (busy.current || uncertain || !current()) return
        if (kind === 'create' && !sql) return
        if (kind === 'comment' && (!original?.createSql || original.status !== 'DISABLED')) return
        let confirmation = ''
        if (kind === 'enable' || kind === 'disable' || kind === 'drop') {
            if (!original?.createSql || original.status !== (kind === 'disable' ? 'ENABLED' : 'DISABLED')) return
            const typed = window.prompt(`${kind.toUpperCase()} event ${original.eventName}? ${kind === 'enable' ? 'It may execute immediately. ' : kind === 'drop' ? 'This permanently removes its definition. ' : 'Running executions may continue. '}Type the exact event name:`)
            if (typed !== original.eventName) return
            confirmation = typed
        } else if (!window.confirm(kind === 'create' ? `Create disabled event ${design.eventName}?` : `Update comment for ${original?.eventName}?`)) return
        busy.current = true; setLoading(true); setError(''); setNotice('')
        try {
            const request: EventWriteRequest = kind === 'create' ? { kind: 'create' as const, definition: design } : kind === 'comment' ? { kind: 'comment' as const, database: target.databaseName, name: original!.eventName, expected: original!.createSql!, comment } : { kind, database: target.databaseName, name: original!.eventName, expected: original!.createSql!, confirmation }
            const result = await window.dataforge.database.query.writeEvent(target.connectionId, target.connectedAt, request, true)
            if (!mounted.current) return
            if (!result.success) throw new Error(result.error.message)
            setNotice(result.data.message)
            if (result.data.status === 'outcome-unknown') setUncertain(true)
            else if (kind === 'create') { setDirty(false); setLookup(design.eventName); setOriginal(null) }
            else setOriginal(null)
        } catch (e) { if (mounted.current) setError(e instanceof Error ? e.message : String(e)) }
        finally { busy.current = false; if (mounted.current) setLoading(false) }
    }
    const schedule = design.schedule
    return <dialog ref={dialog} onCancel={e => { e.preventDefault(); close() }} className="no-drag m-auto max-h-[90vh] w-[min(950px,95vw)] overflow-auto rounded-lg border border-border bg-surface p-5 text-foreground shadow-xl backdrop:bg-black/60">
        <h2 className="mb-1 text-lg font-semibold">Event Designer</h2><p className="mb-4 text-sm text-muted">{target.databaseName} · Protected event management</p>
        {!live && <p role="alert" className="text-sm text-danger">Connection changed. Reopen the designer.</p>}
        <div className="mb-4 flex items-end gap-2"><div className="flex-1"><Input label="Existing event name" value={lookup} disabled={loading} onChange={e => { setLookup(e.target.value); setOriginal(null) }}/></div><Button variant="outline" disabled={!live || loading || !lookup.trim()} onClick={() => void load()}>Load</Button></div>
        {original && <section className="mb-4 rounded border border-border p-3 text-sm"><h3 className="font-medium">Existing event: {original.eventName}</h3><dl className="grid grid-cols-2 gap-2">{Object.entries({ Status: original.status, Scheduler: original.schedulerStatus, Type: original.eventType, 'Execute at': original.executeAt, Interval: original.intervalValue, Unit: original.intervalField, Starts: original.starts, Ends: original.ends, 'Time zone': original.timeZone, Definer: original.definer, 'Last executed': original.lastExecuted, 'On completion': original.onCompletion, Created: original.created, 'Last altered': original.lastAltered, 'SQL mode': original.sqlMode, 'Client charset': original.characterSetClient, 'Connection collation': original.collationConnection, 'Database collation': original.databaseCollation }).map(([key,value]) => <div key={key}><dt className="text-muted">{key}</dt><dd className="break-all">{value ?? 'Unavailable'}</dd></div>)}</dl><div className="mt-2 h-[220px] overflow-hidden rounded border border-border"><SqlEditor value={original.createSql ?? original.body ?? '-- Definition unavailable'} onChange={() => {}} readOnly={true}/></div></section>}
        {original && <div className="mb-3 flex items-end gap-2"><div className="flex-1"><Input label="Event comment" value={comment} disabled={loading} onChange={e => setComment(e.target.value)}/></div><Button variant="outline" disabled={!live || loading || uncertain || original.status !== 'DISABLED' || !original.createSql || comment === original.comment} onClick={() => void save('comment')}>Save Comment</Button></div>}
        {original && <div className="mb-3 flex flex-wrap items-center gap-2">
            <Button variant="outline" disabled={!live || loading || uncertain || !original.createSql || original.status !== 'DISABLED' || !/^SET\s+@dataforge_event_noop\s*=\s*1\s*;?$/i.test((original.body ?? '').trim())} onClick={() => void save('enable')}>Enable</Button>
            <Button variant="outline" disabled={!live || loading || uncertain || !original.createSql || original.status !== 'ENABLED'} onClick={() => void save('disable')}>Disable</Button>
            <Button variant="outline" disabled={!live || loading || uncertain || !original.createSql || original.status !== 'DISABLED'} onClick={() => void save('drop')}>Drop Event</Button>
            <p className="w-full text-sm text-muted">Only placeholder events can be enabled. Disable before dropping. Global scheduler settings are not changed.</p>
        </div>}
        {notice && <p role="status" className="text-sm text-muted">{notice}</p>}
        <fieldset disabled={loading} className="min-w-0 space-y-3">
            <Input label="Event name" value={design.eventName} onChange={e => change({ eventName: e.target.value })}/>
            <Select label="Schedule type" value={schedule.kind} options={[{value:'once',label:'One time'},{value:'recurring',label:'Recurring'}]} onValueChange={v => change({ schedule: v === 'once' ? {kind:'once',at:''} : {kind:'recurring',interval:1,unit:'DAY',starts:''} })}/>
            {schedule.kind === 'once' ? <Input label="Execute at (YYYY-MM-DD HH:mm:ss)" value={schedule.at} onChange={e => change({ schedule: {...schedule,at:e.target.value} })}/> : <>
                <div className="grid grid-cols-2 gap-3"><Input label="Interval" type="number" min={1} max={10000} value={Number.isFinite(schedule.interval) ? schedule.interval : ''} onChange={e => change({schedule:{...schedule,interval:e.target.value === '' ? NaN : Number(e.target.value)}})}/><Select label="Unit" value={schedule.unit} options={options(['MINUTE','HOUR','DAY','WEEK','MONTH','YEAR'])} onValueChange={v => change({schedule:{...schedule,unit:v as EventIntervalUnit}})}/></div>
                <Input label="Starts (YYYY-MM-DD HH:mm:ss)" value={schedule.starts} onChange={e => change({schedule:{...schedule,starts:e.target.value}})}/>
                <Input label="Ends (optional, YYYY-MM-DD HH:mm:ss)" value={schedule.ends ?? ''} onChange={e => change({schedule:{...schedule,ends:e.target.value || undefined}})}/>
            </>}
            <Select label="On completion" value={design.preserve ? 'preserve' : 'remove'} options={[{value:'preserve',label:'Preserve'},{value:'remove',label:'Do not preserve'}]} onValueChange={v => change({preserve:v === 'preserve'})}/>
            <p className="text-sm text-muted">Status: DISABLED · Body: SET @dataforge_event_noop = 1</p>
        </fieldset>
        <p className="mt-3 text-sm text-muted">Dates use the database session time zone. Existing events are inspected separately; drafts do not modify them.</p>
        {validation && <p role="alert" className="mt-2 text-sm text-danger">{validation}</p>}{error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
        {preview && <div className="mt-3 h-[240px] overflow-hidden rounded border border-border"><SqlEditor value={sql || '-- Resolve validation issues first.'} onChange={() => {}} readOnly={true}/></div>}
        <footer className="mt-4 flex items-center gap-2"><Button variant="outline" disabled={loading} onClick={() => setPreview(v => !v)}>{preview ? 'Hide SQL' : 'Preview SQL'}</Button><Button variant="outline" disabled={!sql || loading} onClick={() => { void navigator.clipboard.writeText(sql).catch(() => setError('Clipboard unavailable. Copy from the SQL preview.')) }}>Copy SQL</Button><div className="flex-1"/><Button variant="ghost" disabled={loading} onClick={close}>Close</Button><Button disabled={!live || loading || uncertain || !sql} onClick={() => void save('create')}>Save</Button></footer>
    </dialog>
}
