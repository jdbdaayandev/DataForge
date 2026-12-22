import { useEffect, useState } from 'react'
import { analyzeSqlHealth } from '@shared/utils/sql-health.utils'
import type { SqlHealthReport } from '@shared/types/sql-health.types'

interface Props {
    sql: string
    active: boolean
    disabled: boolean
    onNavigate: (offset: number) => void
    onApply: (original: string, candidate: string) => boolean
}

export default function SqlHealthPanel({ sql, active, disabled, onNavigate, onApply }: Props): React.JSX.Element {
    const [open, setOpen] = useState(false)
    const [snapshot, setSnapshot] = useState<{ sql: string; report: SqlHealthReport } | null>(null)
    const [message, setMessage] = useState('')
    useEffect(() => {
        setSnapshot(null)
        setMessage('')
        if (!active) return
        const timer = setTimeout(() => setSnapshot({ sql, report: analyzeSqlHealth(sql) }), 400)
        return () => clearTimeout(timer)
    }, [sql, active])
    const report = active && snapshot?.sql === sql ? snapshot.report : null
    const score = report?.score ?? null
    const tone = score === null ? 'text-muted' : score >= 90 ? 'text-success' : score >= 60 ? 'text-warning' : 'text-danger'
    return <section className="shrink-0 border-t border-border bg-surface text-xs">
        <div className="flex items-center gap-2 px-3 py-1.5">
            <button type="button" aria-expanded={open} onClick={() => setOpen(v => !v)}>{open ? '▾' : '▸'} SQL Health</button>
            <strong className={tone}>{score === null ? '—' : `${score}/100`}</strong>
            <span className="text-muted">{!report ? 'Waiting for analysis' : report.status === 'limited' ? 'Limited coverage' : report.status === 'empty' ? 'Empty SQL' : `Risk: ${report.risk}`}</span>
            <span className="ml-auto text-muted">Offline · heuristic</span>
        </div>
        {open && <div className="max-h-48 overflow-auto border-t border-border p-3 space-y-3">
            <p>Local rules only. Schema findings are shown separately in Problems. A high score does not guarantee valid, safe or fast SQL.</p>
            {report && score !== null && <>
                <progress className="w-full" max={100} value={score} aria-label="SQL health score"/>
                <div className="grid grid-cols-3 gap-2">{Object.entries(report.penalties).map(([name, value]) => <div key={name} className="rounded border border-border p-2"><p className="capitalize">{name}</p><strong>{value ? `−${value}` : '0'}</strong></div>)}</div>
            </>}
            {report?.diagnostics.map((d, i) => <button key={`${d.code}-${d.start}-${i}`} type="button" className="block text-left text-primary" onClick={() => onNavigate(d.start)}>{d.message}</button>)}
            {report?.suggestions.map((item, i) => <article key={`${item.code}-${i}`} className="rounded border border-border p-2 space-y-2">
                <button type="button" className="text-primary text-left" onClick={() => onNavigate(item.start)}>{item.message}</button>
                <p>{item.rationale}</p>
                {item.suggestedSql && report.candidates.includes(item) && <>
                    <p>Original SQL</p><pre className="max-h-24 overflow-auto whitespace-pre-wrap break-all bg-background p-2">{sql}</pre>
                    <p>Candidate SQL</p><pre className="max-h-24 overflow-auto whitespace-pre-wrap break-all bg-background p-2">{item.suggestedSql}</pre>
                    <p className="text-warning">Verify semantics, schema and execution plan before running.</p>
                    <button type="button" disabled={disabled || !active} className="rounded border border-border px-2 py-1 disabled:opacity-50" onClick={() => {
                        const candidate = item.suggestedSql
                        if (!candidate || !window.confirm('Replace editor SQL with this candidate? No query will be executed.')) return
                        setMessage(onApply(sql, candidate) ? 'Applied. Use Ctrl+Z to undo.' : 'Editor changed or is locked. Try again.')
                    }}>Quick Fix</button>
                </>}
            </article>)}
            {message && <p role="status">{message}</p>}
        </div>}
    </section>
}
