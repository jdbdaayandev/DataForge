import { useState } from 'react'
import type { SqlDiagnostic } from '@shared/types/sql-diagnostic.types'

export default function SqlProblemsPanel({ findings, checking, enabled, onToggle, onNavigate }: { findings: SqlDiagnostic[]; checking: boolean; enabled: boolean; onToggle: () => void; onNavigate: (item: SqlDiagnostic) => void }) {
    const [expanded, setExpanded] = useState(false)
    const errors = findings.filter(item => item.severity === 'error').length
    const warnings = findings.filter(item => item.severity === 'warning').length
    return <section className="shrink-0 border-t border-border bg-surface text-xs">
        <div className="flex items-center gap-3 px-3 py-1">
            <button type="button" aria-expanded={expanded} onClick={() => setExpanded(v => !v)} className="font-semibold">{expanded ? '▾' : '▸'} Problems ({findings.length})</button>
            <span className="text-danger">{errors} errors</span><span className="text-warning">{warnings} warnings</span>
            <span className="text-muted">{checking ? 'Analyzing…' : enabled ? 'Advisory checks' : 'Analysis off'}</span>
            <label className="ml-auto flex items-center gap-1"><input type="checkbox" checked={enabled} onChange={onToggle}/> Live analysis</label>
        </div>
        {expanded && <div className="max-h-36 overflow-auto border-t border-border">
            {!findings.length && <p className="p-3 text-muted">{!enabled ? 'Analysis disabled.' : checking ? 'Checking SQL…' : 'No findings from supported checks. SQL validity is not guaranteed.'}</p>}
            {findings.map((item, index) => <button type="button" key={`${item.code}:${item.start}:${index}`} onClick={() => onNavigate(item)} className="flex w-full items-start gap-3 border-b border-border px-3 py-2 text-left hover:bg-selection"><span className={item.severity === 'error' ? 'text-danger' : item.severity === 'warning' ? 'text-warning' : 'text-primary'}>{item.severity.toUpperCase()}</span><span className="flex-1">{item.message}</span><span className="text-muted">{item.code}</span></button>)}
        </div>}
    </section>
}
