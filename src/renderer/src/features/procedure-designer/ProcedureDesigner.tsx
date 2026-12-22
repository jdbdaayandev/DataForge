import { useEffect, useRef, useState } from 'react'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import SqlEditor from '@/features/sql-editor/components/SqlEditor'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import { generateProcedureDDL } from '@shared/utils/procedure-designer.utils'
import type { ProcedureDefinition, ProcedureParameter } from '@shared/types/procedure-designer.types'
import type { ProcedureMetadata } from '@shared/types/procedure-metadata.types'

export type ProcedureTarget = { connectionId: string; connectedAt: number; databaseName: string }
const options = (values: string[]) => values.map(value => ({ value, label: value }))
const modes = ['IN', 'OUT', 'INOUT']
const securities = ['INVOKER', 'DEFINER']
const access = ['CONTAINS SQL', 'NO SQL', 'READS SQL DATA', 'MODIFIES SQL DATA']

export default function ProcedureDesigner({ target, onClose }: { target: ProcedureTarget; onClose: () => void }): React.JSX.Element {
    const dialog = useRef<HTMLDialogElement>(null)
    const busy = useRef(false)
    const mounted = useRef(false)
    const [design, setDesign] = useState<ProcedureDefinition>({ databaseName: target.databaseName, procedureName: '', parameters: [], security: 'INVOKER', dataAccess: 'READS SQL DATA', deterministic: false, body: 'BEGIN\n    SELECT 1;\nEND' })
    const [lookup, setLookup] = useState('')
    const [original, setOriginal] = useState<ProcedureMetadata | null>(null)
    const [loading, setLoading] = useState(false)
    const [dirty, setDirty] = useState(false)
    const [preview, setPreview] = useState(false)
    const [error, setError] = useState('')
    const session = useConnectionSessionStore(s => s.sessions[target.connectionId])
    const pending = useConnectionSessionStore(s => s.pendingIds.includes(target.connectionId))
    const live = !pending && session?.status === 'connected' && session.connectedAt === target.connectedAt && ['mysql', 'mariadb'].includes(session.engine)
    function current() {
        const s = useConnectionSessionStore.getState(), c = s.sessions[target.connectionId]
        return !s.pendingIds.includes(target.connectionId) && c?.status === 'connected' && c.connectedAt === target.connectedAt && ['mysql', 'mariadb'].includes(c.engine)
    }
    useEffect(() => { mounted.current = true; const d = dialog.current; d?.showModal(); return () => { mounted.current = false; if (d?.open) d.close() } }, [])
    let sql = '', validation = ''
    try { sql = generateProcedureDDL(design) } catch (e) { validation = e instanceof Error ? e.message : String(e) }
    function change(patch: Partial<ProcedureDefinition>) { if (busy.current) return; setDesign(d => ({ ...d, ...patch })); setDirty(true); setError('') }
    function parameter(index: number, patch: Partial<ProcedureParameter>) { change({ parameters: design.parameters.map((p, i) => i === index ? { ...p, ...patch } : p) }) }
    function close() { if (!busy.current && (!dirty || window.confirm('Discard procedure draft?'))) onClose() }
    async function load() {
        if (busy.current || !current() || !lookup.trim()) return
        if (dirty && !window.confirm('Replace the current draft with the existing procedure?')) return
        busy.current = true; setLoading(true); setError('')
        try {
            const result = await window.dataforge.database.metadata.procedureMetadata(target.connectionId, target.connectedAt, target.databaseName, lookup.trim())
            if (!mounted.current) return
            if (!current()) throw new Error('Connection changed. Reopen the designer.')
            if (!result.success) throw new Error(result.error.message)
            const m = result.data
            if (m.body === null || !m.security || !securities.includes(m.security) || !m.dataAccess || !access.includes(m.dataAccess) || m.deterministic === null) throw new Error('Incomplete or unsupported routine metadata.')
            const parameters = m.parameters.map(p => {
                if (!p.name || !p.mode || !modes.includes(p.mode) || !p.dataType) throw new Error('Incomplete parameter metadata.')
                return { name: p.name, mode: p.mode as ProcedureParameter['mode'], dataType: p.dataType }
            })
            setDesign({ databaseName: target.databaseName, procedureName: m.procedureName, body: m.body, security: m.security as ProcedureDefinition['security'], dataAccess: m.dataAccess as ProcedureDefinition['dataAccess'], deterministic: m.deterministic, parameters })
            setOriginal(m); setDirty(false); setPreview(false)
        } catch (e) { if (mounted.current) setError(e instanceof Error ? e.message : String(e)) }
        finally { busy.current = false; if (mounted.current) setLoading(false) }
    }
    return <dialog ref={dialog} onCancel={e => { e.preventDefault(); close() }} className="no-drag m-auto max-h-[90vh] w-[min(950px,95vw)] overflow-auto rounded-lg border border-border bg-surface p-5 text-foreground shadow-xl backdrop:bg-black/60">
        <header className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">Procedure Designer</h2><span className="text-xs text-muted">{target.databaseName}</span></header>
        <p className="mb-3 text-sm text-warning">Draft and preview only. No SQL is executed in this version.</p>
        {!live && <p role="alert" className="text-sm text-danger">Connection changed. Reopen the designer to load metadata.</p>}
        <div className="mb-4 flex items-end gap-2"><div className="flex-1"><Input label="Existing procedure name" value={lookup} disabled={loading} onChange={e => setLookup(e.target.value)} /></div><Button variant="outline" disabled={!live || loading || !lookup.trim()} onClick={() => void load()}>Load</Button></div>
        {original && <details className="mb-3 rounded border border-border p-2 text-xs"><summary>Original definition and definer</summary><p className="my-2">Definer: {original.definer ?? 'Unavailable'}</p><pre className="max-h-40 overflow-auto whitespace-pre-wrap">{original.createSql ?? 'Definition unavailable'}</pre><p className="mt-2 text-warning">Generated SQL is a CREATE draft, not a replacement. Original definer and creation settings are not included.</p></details>}
        <fieldset disabled={loading} className="min-w-0 space-y-3">
            <Input label="Procedure name" value={design.procedureName} onChange={e => change({ procedureName: e.target.value })}/>
            <div className="flex items-center justify-between"><h3 className="text-sm font-medium">Parameters</h3><Button variant="outline" disabled={design.parameters.length >= 128} onClick={() => change({ parameters: [...design.parameters, { name: '', mode: 'IN', dataType: 'INT' }] })}>Add parameter</Button></div>
            {design.parameters.map((p, i) => <div key={i} className="grid grid-cols-[100px_1fr_1fr_auto] items-end gap-2"><Select label="Mode" value={p.mode} options={options(modes)} onValueChange={v => parameter(i, { mode: v as ProcedureParameter['mode'] })}/><Input label="Name" value={p.name} onChange={e => parameter(i, { name: e.target.value })}/><Input label="Data type" value={p.dataType} onChange={e => parameter(i, { dataType: e.target.value })}/><Button variant="ghost" onClick={() => change({ parameters: design.parameters.filter((_, j) => i !== j) })}>Remove</Button></div>)}
            <div className="grid grid-cols-2 gap-3"><Select label="SQL Security" value={design.security} options={options(securities)} onValueChange={v => change({ security: v as ProcedureDefinition['security'] })}/><Select label="Data access" value={design.dataAccess} options={options(access)} onValueChange={v => change({ dataAccess: v as ProcedureDefinition['dataAccess'] })}/></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={design.deterministic} onChange={e => change({ deterministic: e.target.checked })}/>Deterministic</label>
            <p className="text-xs font-medium">Procedure body</p><div className="h-[260px] overflow-hidden rounded-md border border-border"><SqlEditor value={design.body} onChange={v => change({ body: v })} readOnly={loading}/></div>
        </fieldset>
        {validation && <p role="alert" className="mt-2 text-sm text-danger">{validation}</p>}{error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
        {preview && <pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap rounded border border-border bg-background p-3 text-xs">{sql || 'Resolve validation issues first.'}</pre>}
        <footer className="mt-4 flex items-center gap-2"><Button variant="outline" disabled={loading} onClick={() => setPreview(v => !v)}>{preview ? 'Hide SQL' : 'Preview SQL'}</Button><Button variant="outline" disabled={!sql || loading} onClick={() => { void navigator.clipboard.writeText(sql).catch(() => setError('Clipboard unavailable. Select and copy the preview manually.')) }}>Copy SQL</Button><div className="flex-1"/><Button variant="ghost" disabled={loading} onClick={close}>Close</Button></footer>
    </dialog>
}
