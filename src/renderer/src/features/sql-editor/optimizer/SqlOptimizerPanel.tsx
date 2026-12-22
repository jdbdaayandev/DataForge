import { useEffect, useState } from 'react'
import { optimizeSql } from '@shared/utils/sql-optimizer.utils'
import type { SqlOptimizationReport } from '@shared/types/sql-optimization.types'

interface Props {
    sql: string
    active: boolean
    disabled: boolean
    onNavigate: (offset: number) => void
    onApply: (original: string, candidate: string) => boolean
}

export default function SqlOptimizerPanel({ sql, active, disabled, onNavigate, onApply }: Props): React.JSX.Element {
    const [open, setOpen] = useState(false)
    const [snapshot, setSnapshot] = useState<{ sql: string; report: SqlOptimizationReport } | null>(null)
    const [message, setMessage] = useState('')
    useEffect(() => { setSnapshot(null); setMessage('') }, [sql, active])
    const report = snapshot?.sql === sql && active ? snapshot.report : null
    return <section className="shrink-0 border-t border-border bg-surface text-xs">
        <div className="flex items-center gap-2 px-3 py-1.5">
            <button type="button" aria-expanded={open} onClick={() => setOpen(v => !v)}>{open ? '▾' : '▸'} SQL Optimizer {report ? `(${report.suggestions.length})` : ''}</button>
            <span className="text-muted">Offline · advisory</span>
            <button type="button" className="ml-auto rounded border border-border px-2 py-1 disabled:opacity-50" disabled={!active || disabled || !sql.trim()} onClick={() => { setSnapshot({ sql, report: optimizeSql(sql) }); setMessage(''); setOpen(true) }}>Analyze SQL</button>
        </div>
        {open && <div className="max-h-64 overflow-auto border-t border-border p-3 space-y-3">
            {!report ? <p>Click Analyze SQL to inspect the current document.</p> : report.coverage === 'unsupported' ? <p>SQL could not be inspected by this optimizer.</p> : !report.suggestions.length ? <p>No supported optimization patterns found. This does not guarantee optimal SQL.</p> : report.suggestions.map((item, index) => <article key={`${item.code}-${item.start}-${index}`} className="rounded border border-border p-2 space-y-2">
                <button type="button" className="text-primary text-left font-medium" onClick={() => onNavigate(item.start)}>{item.message}</button>
                <p>{item.rationale}</p>
                {item.suggestedSql && <><p className="font-medium">Original document</p><pre className="max-h-24 overflow-auto whitespace-pre-wrap break-all rounded bg-background p-2">{sql}</pre><p className="font-medium">Candidate rewrite</p><pre className="max-h-24 overflow-auto whitespace-pre-wrap break-all rounded bg-background p-2">{item.suggestedSql}</pre><p className="text-warning">Verify column type, semantics and execution plan. No performance gain is guaranteed.</p><div className="flex gap-2"><button type="button" className="rounded border border-border px-2 py-1" onClick={async () => { try { await navigator.clipboard.writeText(item.suggestedSql!); setMessage('Candidate copied.') } catch { setMessage('Clipboard unavailable.') } }}>Copy SQL</button><button type="button" disabled={disabled || !active} className="rounded border border-border px-2 py-1 disabled:opacity-50" onClick={() => { if (!window.confirm('Replace the current SQL document with this candidate? Review its semantics before running.')) return; setMessage(onApply(sql, item.suggestedSql!) ? 'Candidate applied to editor.' : 'Editor changed or is locked. Analyze again.') }}>Apply candidate</button></div></>}
            </article>)}
            {message && <p role="status">{message}</p>}
        </div>}
    </section>
}
