import { useEffect, useRef, useState } from 'react'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import SqlEditor from '@/features/sql-editor/components/SqlEditor'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import { generateFunctionDDL } from '@shared/utils/function-designer.utils'
import type { FunctionDefinition, FunctionParameter } from '@shared/types/function-designer.types'
import type { FunctionMetadata } from '@shared/types/function-metadata.types'

export type FunctionTarget = { connectionId: string; connectedAt: number; databaseName: string }
const options = (values: string[]) => values.map(value => ({ value, label: value }))

export default function FunctionDesigner({ target, onClose }: { target: FunctionTarget; onClose: () => void }): React.JSX.Element {
    const dialog = useRef<HTMLDialogElement>(null)
    const mounted = useRef(false)
    const busy = useRef(false)
    const [design, setDesign] = useState<FunctionDefinition>({ databaseName: target.databaseName, functionName: '', parameters: [], returnType: 'INT', security: 'INVOKER', deterministic: true, returnValue: { kind: 'integer', value: '1' } })
    const [args, setArgs] = useState<(string | null)[]>([])
    const [results, setResults] = useState('')
    const [confirmation, setConfirmation] = useState('')
    const [lookup, setLookup] = useState('')
    const [original, setOriginal] = useState<FunctionMetadata | null>(null)
    const [loading, setLoading] = useState(false)
    const [dirty, setDirty] = useState(false)
    const [preview, setPreview] = useState(false)
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')
    const [comment, setComment] = useState('')
    const [uncertain, setUncertain] = useState(false)
    const session = useConnectionSessionStore(s => s.sessions[target.connectionId])
    const pending = useConnectionSessionStore(s => s.pendingIds.includes(target.connectionId))
    const live = !pending && session?.status === 'connected' && session.connectedAt === target.connectedAt && ['mysql', 'mariadb'].includes(session.engine)
    function current() {
        const s = useConnectionSessionStore.getState(), c = s.sessions[target.connectionId]
        return !s.pendingIds.includes(target.connectionId) && c?.status === 'connected' && c.connectedAt === target.connectedAt && ['mysql', 'mariadb'].includes(c.engine)
    }
    useEffect(() => { mounted.current = true; const d = dialog.current; d?.showModal(); return () => { mounted.current = false; if (d?.open) d.close() } }, [])
    let sql = '', validation = ''
    try { sql = generateFunctionDDL(design) } catch (e) { validation = e instanceof Error ? e.message : String(e) }
    function change(patch: Partial<FunctionDefinition>) { if (busy.current) return; setDesign(d => ({ ...d, ...patch })); setDirty(true); setError('') }
    function parameter(index: number, patch: Partial<FunctionParameter>) { change({ parameters: design.parameters.map((p, i) => i === index ? { ...p, ...patch } : p) }) }
    function close() { if (!busy.current && (!dirty || window.confirm('Discard function draft?'))) onClose() }
    async function load() {
        if (busy.current || !current() || !lookup.trim()) return
        busy.current = true; setLoading(true); setError('')
        try {
            const result = await window.dataforge.database.metadata.functionMetadata(target.connectionId, target.connectedAt, target.databaseName, lookup.trim())
            if (!mounted.current) return
            if (!current()) throw new Error('Connection changed. Reopen the designer.')
            if (!result.success) throw new Error(result.error.message)
            setArgs(result.data.parameters.map(() => '')); setResults(''); setConfirmation(''); setOriginal(result.data); setComment(result.data.comment ?? '')
        } catch (e) { if (mounted.current) setError(e instanceof Error ? e.message : String(e)) }
        finally { busy.current = false; if (mounted.current) setLoading(false) }
    }
    async function save(alter = false) {
        if (busy.current || uncertain || !current()) return
        const snapshot = original
        if (alter ? !snapshot?.createSql : !sql) return
        if (!window.confirm(alter ? `Update comment on ${snapshot?.functionName}?` : `Create function with this SQL?\n\n${sql}`)) return
        if (!current()) return
        busy.current = true; setLoading(true); setError(''); setNotice('')
        try {
            const result = alter && snapshot?.createSql
                ? await window.dataforge.database.query.alterFunctionComment(target.connectionId, target.connectedAt, target.databaseName, snapshot.functionName, snapshot.createSql, comment, true)
                : await window.dataforge.database.query.createFunction(target.connectionId, target.connectedAt, design, true)
            if (!mounted.current) return
            if (!result.success) throw new Error(result.error.message)
            setNotice(result.data.message)
            if (result.data.status === 'outcome-unknown') setUncertain(true)
            else if (alter) setOriginal(null)
            else setDirty(false)
        } catch (e) { if (mounted.current) setError(e instanceof Error ? e.message : String(e)) }
        finally { busy.current = false; if (mounted.current) setLoading(false) }
    }
    async function operate(drop: boolean) {
        const snapshot = original
        if (busy.current || uncertain || !current() || !snapshot?.createSql || (drop && confirmation !== snapshot.functionName)) return
        if (!window.confirm(drop ? `Permanently drop ${snapshot.functionName}? Permissions and dependencies may be affected.` : `Execute ${snapshot.functionName}? This may modify data.`)) return
        if (!current()) return
        busy.current = true; setLoading(true); setError(''); setNotice(''); setResults('')
        try {
            const api = window.dataforge.database.query
            if (drop) {
                const result = await api.dropFunction(target.connectionId, target.connectedAt, target.databaseName, snapshot.functionName, snapshot.createSql, confirmation, true)
                if (!mounted.current) return
                if (!result.success) throw new Error(result.error.message)
                setNotice(result.data.message)
                if (result.data.status === 'dropped') setOriginal(null)
                else setUncertain(true)
            } else {
                const result = await api.callFunction(target.connectionId, target.connectedAt, target.databaseName, snapshot.functionName, snapshot.createSql, args, true)
                if (!mounted.current) return
                if (!result.success) throw new Error(result.error.message)
                setNotice(result.data.message); setResults(result.data.results)
                if (result.data.status === 'outcome-unknown') setUncertain(true)
            }
        } catch (e) { if (mounted.current) setError(e instanceof Error ? e.message : String(e)) }
        finally { busy.current = false; if (mounted.current) setLoading(false) }
    }
    return <dialog ref={dialog} onCancel={e => { e.preventDefault(); close() }} className="no-drag m-auto max-h-[90vh] w-[min(950px,95vw)] overflow-auto rounded-lg border border-border bg-surface p-5 text-foreground shadow-xl backdrop:bg-black/60">
        <header className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">Function Designer</h2><span className="text-xs text-muted">{target.databaseName}</span></header>
        <p className="mb-3 text-sm text-warning">Create a new function or update an existing function comment. Body replacement is not supported.</p>
        {!live && <p role="alert" className="text-sm text-danger">Connection changed. Reopen the designer.</p>}
        <div className="mb-4 flex items-end gap-2"><div className="flex-1"><Input label="Existing function name" value={lookup} disabled={loading} onChange={e => setLookup(e.target.value)}/></div><Button variant="outline" disabled={!live || loading || !lookup.trim()} onClick={() => void load()}>Load</Button></div>
        {notice && <p role="status" className="text-sm">{notice}</p>}
        {original && <details className="mb-4 rounded border border-border p-3 text-sm"><summary>Existing function: {original.functionName}</summary><p>Returns: {original.returnDataType ?? 'Unavailable'} · Definer: {original.definer ?? 'Unavailable'}</p><p>Security: {original.security ?? 'Unavailable'} · Data access: {original.dataAccess ?? 'Unavailable'}</p>{original.parameters.map(p => <p key={p.ordinalPosition}>{p.name ?? 'Unnamed'} — {p.dataType ?? 'Unavailable'}</p>)}<div className="mt-2 h-[220px] overflow-hidden rounded border border-border"><SqlEditor value={original.createSql ?? original.body ?? '-- Definition unavailable'} onChange={() => {}} readOnly={true}/></div><div className="mt-2 flex items-end gap-2"><Input label="Routine comment" value={comment} disabled={loading} onChange={e => setComment(e.target.value)}/><Button disabled={!live || loading || uncertain || !original.createSql} onClick={() => void save(true)}>Save comment</Button></div></details>}
        {original && <section className="mb-4 space-y-3 rounded border border-border p-3 text-sm">
            <h3 className="font-medium">Function properties</h3>
            <dl className="grid grid-cols-2 gap-2">{Object.entries({ Deterministic: original.deterministic === null ? null : String(original.deterministic), 'SQL mode': original.sqlMode, 'Client charset': original.characterSetClient, 'Connection collation': original.collationConnection, 'Database collation': original.databaseCollation, Comment: original.comment }).map(([key, value]) => <div key={key}><dt className="text-muted">{key}</dt><dd className="break-all">{value ?? 'Unavailable'}</dd></div>)}</dl>
            <h3 className="font-medium">Execute function</h3>
            {original.parameters.map((p, i) => <div key={p.ordinalPosition} className="flex items-end gap-2"><div className="flex-1"><Input label={`${p.name ?? 'Parameter'} (${p.dataType ?? '?'})`} value={args[i] ?? ''} disabled={loading || args[i] === null} onChange={e => setArgs(a => a.map((v,j) => i === j ? e.target.value : v))}/></div><label><input type="checkbox" disabled={loading} checked={args[i] === null} onChange={e => setArgs(a => a.map((v,j) => i === j ? (e.target.checked ? null : '') : v))}/> NULL</label></div>)}
            <Button disabled={!live || loading || uncertain || !original.createSql} onClick={() => void operate(false)}>Execute function</Button>
            {results && <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all">{results}</pre>}
            <h3 className="font-medium text-danger">Drop function</h3><Input label={`Type ${original.functionName} to confirm`} value={confirmation} disabled={loading} onChange={e => setConfirmation(e.target.value)}/><Button variant="outline" disabled={!live || loading || uncertain || !original.createSql || confirmation !== original.functionName} onClick={() => void operate(true)}>Drop function</Button>
        </section>}
        <fieldset disabled={loading} className="min-w-0 space-y-3">
            <Input label="Function name" value={design.functionName} onChange={e => change({ functionName: e.target.value })}/>
            <div className="flex items-center justify-between"><h3 className="text-sm font-medium">Parameters</h3><Button variant="outline" disabled={design.parameters.length >= 128} onClick={() => change({ parameters: [...design.parameters, { name: '', dataType: 'INT' }] })}>Add parameter</Button></div>
            {design.parameters.map((p, i) => <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2"><Input label="Name" value={p.name} onChange={e => parameter(i, { name: e.target.value })}/><Input label="Data type" value={p.dataType} onChange={e => parameter(i, { dataType: e.target.value })}/><Button variant="ghost" onClick={() => change({ parameters: design.parameters.filter((_, j) => i !== j) })}>Remove</Button></div>)}
            <div className="grid grid-cols-2 gap-3"><Input label="Return data type" value={design.returnType} onChange={e => change({ returnType: e.target.value })}/><Select label="SQL Security" value={design.security} options={options(['INVOKER', 'DEFINER'])} onValueChange={v => change({ security: v as FunctionDefinition['security'] })}/></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={design.deterministic} onChange={e => change({ deterministic: e.target.checked })}/>Deterministic</label>
            <Select label="Return expression" value={design.returnValue.kind} options={options(['parameter', 'integer', 'null'])} onValueChange={v => change({ returnValue: v === 'parameter' ? { kind: 'parameter', name: design.parameters[0]?.name ?? '' } : v === 'integer' ? { kind: 'integer', value: '1' } : { kind: 'null' } })}/>
            {design.returnValue.kind === 'parameter' && <Select label="Return parameter" value={design.returnValue.name} options={options(design.parameters.map(p => p.name).filter(Boolean))} onValueChange={v => change({ returnValue: { kind: 'parameter', name: v } })}/>}
            {design.returnValue.kind === 'integer' && <Input label="Integer literal" value={design.returnValue.value} onChange={e => change({ returnValue: { kind: 'integer', value: e.target.value } })}/>}
        </fieldset>
        {validation && <p role="alert" className="mt-2 text-sm text-danger">{validation}</p>}{error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
        {preview && <div className="mt-3 h-[240px] overflow-hidden rounded border border-border"><SqlEditor value={sql || '-- Resolve validation issues first.'} onChange={() => {}} readOnly={true}/></div>}
        <footer className="mt-4 flex items-center gap-2"><Button variant="outline" disabled={loading} onClick={() => setPreview(v => !v)}>{preview ? 'Hide SQL' : 'Preview SQL'}</Button><Button variant="outline" disabled={!sql || loading} onClick={() => { void navigator.clipboard.writeText(sql).catch(() => setError('Clipboard unavailable. Copy from the SQL preview.')) }}>Copy SQL</Button><div className="flex-1"/><Button variant="ghost" disabled={loading} onClick={close}>Close</Button><Button disabled={!live || loading || uncertain || !sql} onClick={() => void save()}>Save new function</Button></footer>
    </dialog>
}
