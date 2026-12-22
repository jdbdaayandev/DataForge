import { prepareProcedureReplacement } from '@shared/utils/procedure-replacement.utils'
import { generateProcedureCommentDDL } from '@shared/utils/procedure-alter.utils'
import { useEffect, useRef, useState } from 'react'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import SqlEditor from '@/features/sql-editor/components/SqlEditor'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import { generateProtectedProcedureDDL } from '@shared/utils/procedure-create.utils'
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
    const [callValues, setCallValues] = useState<(string | null)[]>([])
    const [callResult, setCallResult] = useState('')
    const [callBlocked, setCallBlocked] = useState(false)
    const [dropConfirmation, setDropConfirmation] = useState('')
    const [comment, setComment] = useState('')
    const [lookup, setLookup] = useState('')
    const [original, setOriginal] = useState<ProcedureMetadata | null>(null)
    const [loading, setLoading] = useState(false)
    const [dirty, setDirty] = useState(false)
    const [preview, setPreview] = useState(false)
    const [locked, setLocked] = useState(false)
    const [notice, setNotice] = useState('')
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
    let saveValidation = ''
    try { generateProtectedProcedureDDL(design) } catch (e) { saveValidation = e instanceof Error ? e.message : String(e) }
    async function exportReplacementReview() {
        if (busy.current || locked || !original || !current() || saveValidation) return
        if (!window.confirm('Export original routine SQL and candidate SQL for manual review? The file may contain sensitive information. No database changes will be made.')) return
        busy.current = true; setLoading(true); setError('')
        try {
            const result = await window.dataforge.database.metadata.procedureMetadata(target.connectionId, target.connectedAt, target.databaseName, original.procedureName)
            if (!mounted.current) return
            if (!current()) throw new Error('Connection changed. Reopen the designer.')
            if (!result.success) throw new Error(result.error.message)
            const bundle = prepareProcedureReplacement(original, result.data, design)
            if (!original.createSql) throw new Error('Original definition unavailable.')
            const preflight = await window.dataforge.database.metadata.procedureReplacementPreflight(target.connectionId, target.connectedAt, target.databaseName, original.procedureName, original.createSql)
            if (!mounted.current) return
            if (!current()) throw new Error('Connection changed. Reopen the designer.')
            if (!preflight.success) throw new Error(preflight.error.message)
            const url = URL.createObjectURL(new Blob([JSON.stringify({ ...bundle, preflight: preflight.data }, null, 2)], { type: 'application/json' }))
            try {
                const anchor = document.createElement('a')
                anchor.href = url; anchor.download = 'procedure-replacement-review.json'
                anchor.click()
                setNotice(preflight.data.message + ' Review export requested; verify the saved file.')
            } finally { setTimeout(() => URL.revokeObjectURL(url), 1000) }
        } catch (e) { if (mounted.current) setError(e instanceof Error ? e.message : String(e)) }
        finally { busy.current = false; if (mounted.current) setLoading(false) }
    }
    async function executeProcedure() {
        if (busy.current || locked || callBlocked || dirty || !original?.createSql || !current()) return
        if (!window.confirm(`Execute ${original.databaseName}.${original.procedureName} on the server? This may modify data or commit changes. Review the inputs and original routine definition first.`) || !current()) return
        busy.current = true; setLoading(true); setError(''); setCallResult('')
        try {
            const result = await window.dataforge.database.query.callProcedure(target.connectionId, target.connectedAt, { database: target.databaseName, procedure: original.procedureName, expected: original.createSql, values: callValues }, true)
            if (!mounted.current) return
            if (!result.success) { setError(result.error.message); return }
            setNotice(result.data.message); setCallResult(result.data.results)
            if (result.data.status === 'outcome-unknown') setCallBlocked(true)
        } catch (e) { if (mounted.current) { setCallBlocked(true); setError('Outcome unknown. Verify server before retrying. ' + String(e)) } }
        finally { busy.current = false; if (mounted.current) setLoading(false) }
    }
    async function dropSavedProcedure() {
        if (busy.current || locked || callBlocked || dirty || !original?.createSql || !current() || dropConfirmation !== original.procedureName) return
        if (!window.confirm(`Permanently drop ${original.databaseName}.${original.procedureName}? Routine grants may be lost and dependent applications may fail.`) || !current()) return
        busy.current = true; setLoading(true); setError('')
        try {
            const result = await window.dataforge.database.query.dropProcedure(target.connectionId, target.connectedAt, target.databaseName, original.procedureName, original.createSql, dropConfirmation, true)
            if (!mounted.current) return
            if (!result.success) { setError(result.error.message); return }
            setLocked(true); setNotice(result.data.message); setDropConfirmation('')
        } catch (e) { if (mounted.current) { setLocked(true); setError('Drop outcome unknown. Verify server before retrying. ' + String(e)) } }
        finally { busy.current = false; if (mounted.current) setLoading(false) }
    }
    async function saveComment() {
        if (busy.current || locked || !original?.createSql || !current() || dirty || comment === original.comment) return
        let ddl: string
        try { ddl = generateProcedureCommentDDL(target.databaseName, original.procedureName, comment) }
        catch (e) { setError(String(e)); return }
        if (!window.confirm(`Review SQL:\n\n${ddl}`) || !current()) return
        busy.current = true; setLoading(true); setError('')
        try {
            const result = await window.dataforge.database.query.alterProcedureComment(target.connectionId, target.connectedAt, target.databaseName, original.procedureName, original.createSql, comment, true)
            if (!mounted.current) return
            if (!result.success) { setError(result.error.message); return }
            setLocked(true); setNotice(result.data.message)
        } catch (e) { if (mounted.current) { setLocked(true); setError('Outcome unknown. Verify the server before retrying. ' + String(e)) } }
        finally { busy.current = false; if (mounted.current) setLoading(false) }
    }
    async function save() {
        if (busy.current || locked || original || !current() || saveValidation) return
        if (!window.confirm(`Create procedure in ${target.databaseName}? Review the complete SQL:\n\n${sql}`)) return
        if (!current()) return
        busy.current = true; setLoading(true); setError('')
        try {
            const result = await window.dataforge.database.query.createProcedure(target.connectionId, target.connectedAt, design, true)
            if (!mounted.current) return
            if (!result.success) { setError(result.error.message); return }
            setLocked(true); setNotice(result.data.message)
            if (result.data.status === 'created') setDirty(false)
        } catch (e) {
            if (mounted.current) { setLocked(true); setError('Outcome unknown. Verify the server before retrying. ' + String(e)) }
        } finally { busy.current = false; if (mounted.current) setLoading(false) }
    }
    function change(patch: Partial<ProcedureDefinition>) { if (busy.current) return; setDesign(d => ({ ...d, ...patch })); setDirty(true); setError('') }
    function parameter(index: number, patch: Partial<ProcedureParameter>) { change({ parameters: design.parameters.map((p, i) => i === index ? { ...p, ...patch } : p) }) }
    function close() { if (!busy.current && (!(dirty || (original && comment !== (original.comment ?? '') && !locked)) || window.confirm('Discard procedure draft?'))) onClose() }
    async function load() {
        if (busy.current || !current() || !lookup.trim()) return
        if ((dirty || (original && comment !== (original.comment ?? '') && !locked)) && !window.confirm('Replace the current draft with the existing procedure?')) return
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
            setDropConfirmation(''); setCallValues(m.parameters.map(p => p.mode === 'OUT' ? null : '')); setCallResult(''); setCallBlocked(false); setOriginal(m); setComment(m.comment ?? ''); setLocked(false); setNotice(''); setDirty(false); setPreview(false)
        } catch (e) { if (mounted.current) setError(e instanceof Error ? e.message : String(e)) }
        finally { busy.current = false; if (mounted.current) setLoading(false) }
    }
    return <dialog ref={dialog} onCancel={e => { e.preventDefault(); close() }} className="no-drag m-auto max-h-[90vh] w-[min(950px,95vw)] overflow-auto rounded-lg border border-border bg-surface p-5 text-foreground shadow-xl backdrop:bg-black/60">
        <header className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">Procedure Designer</h2><span className="text-xs text-muted">{target.databaseName}</span></header>
        <p className="mb-3 text-sm text-warning">Direct Save creates new procedures only. Existing procedures support comment updates. Body replacement remains draft-only.</p>
        {!live && <p role="alert" className="text-sm text-danger">Connection changed. Reopen the designer to load metadata.</p>}
        <div className="mb-4 flex items-end gap-2"><div className="flex-1"><Input label="Existing procedure name" value={lookup} disabled={loading} onChange={e => setLookup(e.target.value)} /></div><Button variant="outline" disabled={!live || loading || !lookup.trim()} onClick={() => void load()}>Load</Button></div>
        {original && <details className="mb-3 rounded border border-border p-2 text-xs"><summary>Original definition and definer</summary><p className="my-2">Definer: {original.definer ?? 'Unavailable'}</p><pre className="max-h-40 overflow-auto whitespace-pre-wrap">{original.createSql ?? 'Definition unavailable'}</pre><p className="mt-2 text-warning">Generated SQL is a CREATE draft, not a replacement. Original definer and creation settings are not included.</p></details>}
        {original && <div className="mb-3 flex items-end gap-2"><div className="flex-1"><Input label="Routine comment" value={comment} disabled={loading || locked} onChange={e => setComment(e.target.value)}/></div><Button variant="outline" disabled={!live || loading || locked || dirty || !original.createSql || comment === (original.comment ?? '')} onClick={() => void saveComment()}>Save Comment</Button></div>}
        <fieldset disabled={loading} className="min-w-0 space-y-3">
            <Input label="Procedure name" value={design.procedureName} onChange={e => change({ procedureName: e.target.value })}/>
            <div className="flex items-center justify-between"><h3 className="text-sm font-medium">Parameters</h3><Button variant="outline" disabled={design.parameters.length >= 128} onClick={() => change({ parameters: [...design.parameters, { name: '', mode: 'IN', dataType: 'INT' }] })}>Add parameter</Button></div>
            {design.parameters.map((p, i) => <div key={i} className="grid grid-cols-[100px_1fr_1fr_auto] items-end gap-2"><Select label="Mode" value={p.mode} options={options(modes)} onValueChange={v => parameter(i, { mode: v as ProcedureParameter['mode'] })}/><Input label="Name" value={p.name} onChange={e => parameter(i, { name: e.target.value })}/><Input label="Data type" value={p.dataType} onChange={e => parameter(i, { dataType: e.target.value })}/><Button variant="ghost" onClick={() => change({ parameters: design.parameters.filter((_, j) => i !== j) })}>Remove</Button></div>)}
            <div className="grid grid-cols-2 gap-3"><Select label="SQL Security" value={design.security} options={options(securities)} onValueChange={v => change({ security: v as ProcedureDefinition['security'] })}/><Select label="Data access" value={design.dataAccess} options={options(access)} onValueChange={v => change({ dataAccess: v as ProcedureDefinition['dataAccess'] })}/></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={design.deterministic} onChange={e => change({ deterministic: e.target.checked })}/>Deterministic</label>
            <p className="text-xs font-medium">Procedure body</p><div className="h-[260px] overflow-hidden rounded-md border border-border"><SqlEditor value={design.body} onChange={v => change({ body: v })} readOnly={loading}/></div>
        </fieldset>
        {notice && <p role="status" className="mt-2 text-sm">{notice}</p>}{!original && saveValidation && <p className="mt-2 text-xs text-warning">{saveValidation}</p>}{validation && <p role="alert" className="mt-2 text-sm text-danger">{validation}</p>}{error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
        {preview && <pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap rounded border border-border bg-background p-3 text-xs">{sql || 'Resolve validation issues first.'}</pre>}
        {original && <section className="mt-4 space-y-2 rounded border border-border p-3">
            <h3 className="text-sm font-medium">Execute saved procedure</h3>
            <p className="text-xs text-warning">May change database data. Inputs are strings or SQL NULL. OUT values are returned by position.</p>
            <details><summary className="text-xs">Original server definition</summary><pre className="max-h-48 overflow-auto whitespace-pre-wrap text-xs">{original.createSql ?? 'Unavailable'}</pre></details>
            {original.parameters.map((p, i) => <div key={i} className="flex items-end gap-2"><div className="flex-1"><Input label={`${p.mode} ${p.name} (${p.dataType})`} value={callValues[i] ?? ''} disabled={loading || p.mode === 'OUT' || callValues[i] === null} onChange={e => setCallValues(v => v.map((x, j) => j === i ? e.target.value : x))}/></div><label className="text-xs"><input type="checkbox" disabled={loading || p.mode === 'OUT'} checked={callValues[i] === null} onChange={e => setCallValues(v => v.map((x, j) => j === i ? (e.target.checked ? null : '') : x))}/> NULL</label></div>)}
            <Button variant="outline" disabled={!live || loading || locked || callBlocked || dirty || !original.createSql} onClick={() => void executeProcedure()}>Execute Procedure</Button>
            {callResult && <pre className="max-h-64 overflow-auto whitespace-pre-wrap text-xs">{callResult}</pre>}
        </section>}
        {original && <details className="mt-4 rounded border border-border p-3 text-sm"><summary>Procedure Properties</summary><dl className="mt-2 grid grid-cols-2 gap-2">{Object.entries({ Database: original.databaseName, Procedure: original.procedureName, Definer: original.definer, Security: original.security, 'Data access': original.dataAccess, Deterministic: original.deterministic === null ? null : String(original.deterministic), 'SQL mode': original.sqlMode, Comment: original.comment, 'Client charset': original.characterSetClient, 'Connection collation': original.collationConnection, 'Database collation': original.databaseCollation }).map(([key, value]) => <div key={key} className="min-w-0"><dt className="text-xs text-muted">{key}</dt><dd className="break-all">{value ?? 'Unavailable'}</dd></div>)}</dl></details>}
        {original && <details className="mt-4 rounded border border-border p-3"><summary className="text-sm text-danger">Drop Procedure</summary><p className="my-2 text-xs text-warning">Permanent operation. Save the original definition separately before dropping. Dependent routines and applications are not checked.</p><Input label="Type the exact procedure name" value={dropConfirmation} disabled={loading || locked} onChange={e => setDropConfirmation(e.target.value)}/><div className="mt-2"><Button variant="outline" disabled={!live || loading || locked || callBlocked || dirty || !original.createSql || dropConfirmation !== original.procedureName} onClick={() => void dropSavedProcedure()}>Drop Procedure</Button></div></details>}
        <footer className="mt-4 flex flex-wrap items-center gap-2">{original && <Button variant="outline" disabled={!live || loading || locked || Boolean(saveValidation)} onClick={() => void exportReplacementReview()}>Export Replacement Review</Button>}<Button variant="outline" disabled={loading} onClick={() => setPreview(v => !v)}>{preview ? 'Hide SQL' : 'Preview SQL'}</Button><Button variant="outline" disabled={!sql || loading} onClick={() => { void navigator.clipboard.writeText(sql).catch(() => setError('Clipboard unavailable. Select and copy the preview manually.')) }}>Copy SQL</Button><div className="flex-1"/><Button variant="ghost" disabled={loading} onClick={close}>Close</Button><Button disabled={!live || loading || locked || Boolean(original) || Boolean(saveValidation)} onClick={() => void save()}>Save</Button></footer>
    </dialog>
}
