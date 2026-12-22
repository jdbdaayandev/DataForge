import { useEffect, useRef, useState } from 'react'
import { buildQueryChangePreview } from '@shared/utils/query-change-preview.utils'
import type { QueryExecutionRequest } from '@shared/types/query-execution.types'
import type { QueryResult } from '@shared/types/database.types'

export default function ChangePreviewPanel({ request, onBusy }: { request: Omit<QueryExecutionRequest, 'requestId'>; onBusy: (busy: boolean) => void }): React.JSX.Element | null {
    const [result, setResult] = useState<QueryResult | null>(null)
    const [error, setError] = useState('')
    const [busy, setBusy] = useState(false)
    const pending = useRef<string | null>(null)
    useEffect(() => () => { const id = pending.current; pending.current = null; if (id) void window.dataforge.database.query.cancel(id).catch(() => {}) }, [])
    let plan: ReturnType<typeof buildQueryChangePreview>
    try { plan = buildQueryChangePreview(request.sql) } catch { return null }
    async function preview() {
        if (pending.current) return
        const id = crypto.randomUUID()
        pending.current = id; setBusy(true); onBusy(true); setError(''); setResult(null)
        try {
            const response = await window.dataforge.database.query.preview({ ...request, requestId: id })
            if (pending.current !== id) return
            if (!response.success) throw new Error(response.error.message)
            if (response.data.status !== 'completed') throw new Error(response.data.message)
            setResult(response.data.result)
        } catch (e) { if (pending.current === id) setError(e instanceof Error ? e.message : 'Preview failed.') }
        finally { if (pending.current === id) { pending.current = null; setBusy(false); onBusy(false) } }
    }
    return <section className="space-y-2 rounded border border-border p-3 text-sm">
        <h3 className="font-semibold">Query Change Preview · {plan.table}</h3>
        <p>Optional sample of up to 100 matching rows. Not a total count or a guarantee of the eventual changes.</p>
        <button type="button" disabled={busy} onClick={() => void preview()} className="rounded border border-border px-3 py-1 disabled:opacity-50">{busy ? 'Loading preview…' : 'Preview matching rows'}</button>
        {error && <p role="alert" className="text-danger">{error}</p>}
        {plan.assignments.length > 0 && <p>Proposed SQL assignments: {plan.assignments.map(a => `${a.column} = ${a.literal}`).join(', ')}. Actual stored values may differ.</p>}
        {result && <><p>{result.rows.length} sampled rows{result.rows.length === 100 ? ' (limit reached)' : ''}</p><div className="max-h-48 overflow-auto"><table className="w-full text-xs"><thead><tr>{result.columns.map((c,i) => <th key={i} className="border border-border p-1 text-left">{c.name}</th>)}</tr></thead><tbody>{result.rows.map((row,i) => <tr key={i}>{row.map((v,j) => <td key={j} className="max-w-48 truncate border border-border p-1" title={v === null ? 'NULL' : String(v)}>{v === null ? 'NULL' : typeof v === 'object' ? JSON.stringify(v) : String(v)}</td>)}</tr>)}</tbody></table></div></>}
    </section>
}
