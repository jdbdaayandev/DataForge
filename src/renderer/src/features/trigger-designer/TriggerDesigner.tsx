import { useEffect, useRef, useState } from 'react'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import SqlEditor from '@/features/sql-editor/components/SqlEditor'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import { generateTriggerDDL } from '@shared/utils/trigger-designer.utils'
import type { TriggerDefinition, TriggerValue } from '@shared/types/trigger-designer.types'
import type { TriggerMetadata } from '@shared/types/trigger-metadata.types'

export type TriggerTarget = { connectionId: string; connectedAt: number; databaseName: string }
const options = (values: string[]) => values.map(value => ({ value, label: value }))

export default function TriggerDesigner({ target, onClose }: { target: TriggerTarget; onClose: () => void }): React.JSX.Element {
    const dialog = useRef<HTMLDialogElement>(null)
    const mounted = useRef(false)
    const busy = useRef(false)
    const [design, setDesign] = useState<TriggerDefinition>({ databaseName: target.databaseName, triggerName: '', tableName: '', timing: 'BEFORE', event: 'INSERT', assignments: [] })
    const [tables, setTables] = useState<string[]>([])
    const [confirmation, setConfirmation] = useState('')
    const [lookup, setLookup] = useState('')
    const [original, setOriginal] = useState<TriggerMetadata | null>(null)
    const [loading, setLoading] = useState(false)
    const [dirty, setDirty] = useState(false)
    const [preview, setPreview] = useState(false)
    const [error, setError] = useState('')
    const [message, setMessage] = useState('')
    const [locked, setLocked] = useState(false)
    const session = useConnectionSessionStore(s => s.sessions[target.connectionId])
    const pending = useConnectionSessionStore(s => s.pendingIds.includes(target.connectionId))
    const live = !pending && session?.status === 'connected' && session.connectedAt === target.connectedAt && ['mysql', 'mariadb'].includes(session.engine)
    function current(): boolean {
        const s = useConnectionSessionStore.getState(), c = s.sessions[target.connectionId]
        return !s.pendingIds.includes(target.connectionId) && c?.status === 'connected' && c.connectedAt === target.connectedAt && ['mysql', 'mariadb'].includes(c.engine)
    }
    useEffect(() => { mounted.current = true; const d = dialog.current; d?.showModal(); return () => { mounted.current = false; if (d?.open) d.close() } }, [])
    let sql = '', validation = ''
    try { sql = generateTriggerDDL(design) } catch (e) { validation = e instanceof Error ? e.message : String(e) }
    function change(patch: Partial<TriggerDefinition>) { if (busy.current) return; setDesign(d => ({ ...d, ...patch })); setDirty(true); setError('') }
    function assignment(index: number, patch: Partial<TriggerDefinition['assignments'][number]>) { change({ assignments: design.assignments.map((a,i) => i === index ? { ...a, ...patch } : a) }) }
    function close() { if (!busy.current && (!dirty || window.confirm('Discard trigger draft?'))) onClose() }
    async function loadTables() {
        if (busy.current || !current()) return
        busy.current = true; setLoading(true); setError(''); setTables([])
        try {
            const result = await window.dataforge.database.metadata.tables(target.connectionId, target.databaseName)
            if (!mounted.current) return
            if (!current()) throw new Error('Connection changed. Reopen the designer.')
            if (!result.success) throw new Error(result.error.message)
            setTables(result.data.filter(t => t.type === 'table').map(t => t.name))
        } catch (e) { if (mounted.current) setError(e instanceof Error ? e.message : String(e)) }
        finally { busy.current = false; if (mounted.current) setLoading(false) }
    }
    async function load() {
        if (busy.current || !current() || !lookup.trim()) return
        busy.current = true; setLoading(true); setError(''); setOriginal(null); setConfirmation(''); setMessage('')
        try {
            const result = await window.dataforge.database.metadata.triggerMetadata(target.connectionId, target.connectedAt, target.databaseName, lookup.trim())
            if (!mounted.current) return
            if (!current()) throw new Error('Connection changed. Reopen the designer.')
            if (!result.success) throw new Error(result.error.message)
            setOriginal(result.data)
        } catch (e) { if (mounted.current) setError(e instanceof Error ? e.message : String(e)) }
        finally { busy.current = false; if (mounted.current) setLoading(false) }
    }
    async function save() {
        if (busy.current || locked || !current() || !sql) return
        if (!window.confirm('Triggers execute automatically on future writes. Create this trigger?\n\n' + sql)) return
        busy.current = true; setLoading(true); setError(''); setMessage('')
        try {
            if (!current()) throw new Error('Connection changed.')
            const result = await window.dataforge.database.query.createTrigger(target.connectionId, target.connectedAt, design, true)
            if (!mounted.current) return
            if (!result.success) throw new Error(result.error.message)
            setLocked(true); setMessage(result.data.message)
            if (result.data.status === 'created') setDirty(false)
        } catch (e) { if (mounted.current) { setLocked(true); setError((e instanceof Error ? e.message : String(e)) + ' Verify server state before retrying.') } }
        finally { busy.current = false; if (mounted.current) setLoading(false) }
    }
    async function drop() {
        if (busy.current || !current() || !original?.createSql || confirmation !== original.triggerName) return
        if (!window.confirm('Permanently drop trigger ' + original.triggerName + '? Future writes will no longer run its logic.')) return
        busy.current = true; setLoading(true); setError(''); setMessage('')
        try {
            if (!current()) throw new Error('Connection changed.')
            const result = await window.dataforge.database.query.dropTrigger(target.connectionId, target.connectedAt, target.databaseName, original.triggerName, original.createSql, confirmation, true)
            if (!mounted.current) return
            if (!result.success) throw new Error(result.error.message)
            setMessage(result.data.message)
        } catch (e) { if (mounted.current) setError((e instanceof Error ? e.message : String(e)) + ' Verify server state before retrying.') }
        finally { busy.current = false; if (mounted.current) { setLoading(false); setOriginal(null); setConfirmation('') } }
    }
    function valueFor(kind: string): TriggerValue {
        return kind === 'column' ? { kind: 'column', row: 'NEW', column: '' } : kind === 'null' ? { kind: 'null' } : { kind: 'integer', value: '1' }
    }
    return <dialog ref={dialog} onCancel={e => { e.preventDefault(); close() }} className="no-drag m-auto max-h-[90vh] w-[min(950px,95vw)] overflow-auto rounded-lg border border-border bg-surface p-5 text-foreground shadow-xl backdrop:bg-black/60">
        <h2 className="mb-1 text-lg font-semibold">Trigger Designer</h2><p className="mb-4 text-sm text-muted">{target.databaseName} · Protected creation</p>
        {!live && <p role="alert" className="text-sm text-danger">Connection changed. Reopen the designer.</p>}
        <div className="mb-4 flex items-end gap-2"><div className="flex-1"><Input label="Existing trigger name" value={lookup} disabled={loading} onChange={e => setLookup(e.target.value)}/></div><Button variant="outline" disabled={!live || loading || !lookup.trim()} onClick={() => void load()}>Load</Button></div>
        {original && <section className="mb-4 rounded border border-border p-3 text-sm"><h3 className="font-medium">Existing trigger: {original.triggerName}</h3><dl className="grid grid-cols-2 gap-2">{Object.entries({ Table: original.tableName, Timing: original.timing, Event: original.event, Definer: original.definer, Order: original.actionOrder, 'SQL mode': original.sqlMode, Created: original.created, 'Table schema': original.tableSchema, 'Client character set': original.characterSetClient, 'Connection collation': original.collationConnection, 'Database collation': original.databaseCollation }).map(([key,value]) => <div key={key}><dt className="text-muted">{key}</dt><dd className="break-all">{value ?? 'Unavailable'}</dd></div>)}</dl><div className="mt-2 h-[220px] overflow-hidden rounded border border-border"><SqlEditor value={original.createSql ?? original.body ?? '-- Definition unavailable'} onChange={() => {}} readOnly={true}/></div><div className="mt-3 space-y-2"><p className="text-danger">Dropping this trigger removes its automatic logic. Reload the definition before retrying any uncertain operation.</p><Input label={'Type ' + original.triggerName + ' to confirm'} value={confirmation} disabled={loading} onChange={e => setConfirmation(e.target.value)}/><Button variant="outline" disabled={!live || loading || !original.createSql || confirmation !== original.triggerName} onClick={() => void drop()}>Drop trigger</Button></div></section>}
        <fieldset disabled={loading || locked} className="min-w-0 space-y-3">
            <Input label="Trigger name" value={design.triggerName} onChange={e => change({ triggerName: e.target.value })}/>
            <div className="flex items-end gap-2"><div className="flex-1"><Select label="Table" value={design.tableName} options={options(tables)} onValueChange={v => change({ tableName: v, assignments: [] })} searchable/></div><Button variant="outline" disabled={!live || loading} onClick={() => void loadTables()}>Load tables</Button></div>
            <div className="grid grid-cols-2 gap-3"><Select label="Timing" value={design.timing} options={options(['BEFORE'])} onValueChange={() => change({ timing: 'BEFORE' })}/><Select label="Event" value={design.event} options={options(['INSERT','UPDATE'])} onValueChange={v => change({ event: v as TriggerDefinition['event'], assignments: [] })}/></div>
            <div className="flex items-center justify-between"><h3 className="text-sm font-medium">NEW column assignments</h3><Button variant="outline" disabled={design.assignments.length >= 128} onClick={() => change({ assignments: [...design.assignments, { column: '', value: { kind: 'integer', value: '1' } }] })}>Add assignment</Button></div>
            {design.assignments.map((a,i) => <div key={i} className="space-y-2 rounded border border-border p-2"><div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2"><Input label="Target column" value={a.column} onChange={e => assignment(i,{ column: e.target.value })}/><Select label="Value type" value={a.value.kind} options={options(['integer','null','column'])} onValueChange={v => assignment(i,{ value: valueFor(v) })}/><Button variant="ghost" onClick={() => change({ assignments: design.assignments.filter((_,j) => i !== j) })}>Remove</Button></div>{a.value.kind === 'integer' && <Input label="Integer literal" value={a.value.value} onChange={e => assignment(i,{ value: { kind: 'integer', value: e.target.value } })}/>}{a.value.kind === 'column' && <div className="grid grid-cols-2 gap-2"><Select label="Source row" value={a.value.row} options={options(design.event === 'UPDATE' ? ['OLD','NEW'] : ['NEW'])} onValueChange={v => assignment(i,{ value: { kind: 'column', row: v as 'OLD' | 'NEW', column: a.value.kind === 'column' ? a.value.column : '' } })}/><Input label="Source column" value={a.value.column} onChange={e => assignment(i,{ value: { kind: 'column', row: a.value.kind === 'column' ? a.value.row : 'NEW', column: e.target.value } })}/></div>}</div>)}
        </fieldset>
        <p className="mt-3 text-sm text-muted">Column names are entered manually. Preview does not verify column existence or server compatibility.</p>
        {validation && <p role="alert" className="mt-2 text-sm text-danger">{validation}</p>}{error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
        {message && <p role="status" className="mt-2 text-sm">{message}</p>}
        {preview && <div className="mt-3 h-[240px] overflow-hidden rounded border border-border"><SqlEditor value={sql || '-- Resolve validation issues first.'} onChange={() => {}} readOnly={true}/></div>}
        <footer className="mt-4 flex items-center gap-2"><Button variant="outline" disabled={loading} onClick={() => setPreview(v => !v)}>{preview ? 'Hide SQL' : 'Preview SQL'}</Button><Button variant="outline" disabled={!sql || loading} onClick={() => { void navigator.clipboard.writeText(sql).catch(() => setError('Clipboard unavailable. Copy from the SQL preview.')) }}>Copy SQL</Button><div className="flex-1"/><Button variant="ghost" disabled={loading} onClick={close}>Close</Button><Button disabled={!live || loading || locked || !sql} onClick={() => void save()}>Save new trigger</Button></footer>
    </dialog>
}
