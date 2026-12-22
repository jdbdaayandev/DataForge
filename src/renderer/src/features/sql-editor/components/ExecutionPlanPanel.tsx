import { useMemo, useState } from 'react'
import { analyzeExecutionPlan } from '../utils/execution-plan.utils'
import { GitBranch, ChevronDown, ChevronUp, LoaderCircle } from 'lucide-react'
import type { useQueryExecution } from '../hooks/useQueryExecution'
import SqlResultGrid from './SqlResultGrid'

interface Props {
    execution: ReturnType<typeof useQueryExecution>
    collapsed: boolean
    onToggle: () => void
}

export default function ExecutionPlanPanel({ execution, collapsed, onToggle }: Props): React.JSX.Element {
    const outcome = execution.outcome
    const result = outcome?.status === 'completed' ? outcome.result : null
    const findings = useMemo(() => result ? analyzeExecutionPlan(result) : [], [result])
    const [view, setView] = useState<'plan' | 'analysis'>('plan')
    const column = (name: string) => result?.columns.findIndex(c => c.name.toLowerCase() === name) ?? -1
    const access = column('type')
    const key = column('key')
    const scans = access < 0 ? null : result?.rows.filter(row => String(row[access]).toUpperCase() === 'ALL').length
    const indexed = key < 0 ? null : result?.rows.filter(row => row[key] != null && row[key] !== '').length
    return <section className="flex h-full min-h-0 flex-col border-t border-border">
        <div className="flex h-9 shrink-0 items-center gap-2 border-b border-border bg-surface px-3 text-xs">
            <GitBranch size={15} className="text-primary"/><span className="font-medium">Execution Plan</span>
            <span className="text-muted">Estimated · EXPLAIN</span><div className="flex-1"/>
            <button type="button" aria-expanded={!collapsed} aria-label={collapsed ? 'Expand execution plan' : 'Collapse execution plan'} onClick={onToggle} className="rounded p-1 hover:bg-secondary">{collapsed ? <ChevronUp size={16}/> : <ChevronDown size={16}/>}</button>
        </div>
        {!collapsed && (execution.running ? <div role="status" className="flex flex-1 items-center justify-center gap-2 text-xs text-muted"><LoaderCircle size={16} className="animate-spin"/>{execution.message}</div> : result ? <>
            <div className="grid shrink-0 grid-cols-3 gap-2 border-b border-border p-2 text-xs">
                {([{ label: 'Plan steps', value: result.rows.length }, { label: 'Full table scans', value: scans }, { label: 'Steps using an index', value: indexed }]).map(item => <div key={item.label} className="rounded border border-border bg-surface p-2"><div className="text-muted">{item.label}</div><div className="text-lg font-semibold tabular-nums">{item.value ?? 'N/A'}</div></div>)}
            </div>
            <div className="flex shrink-0 gap-1 border-b border-border px-2 py-1 text-xs" role="group" aria-label="Execution plan view">
                <button type="button" aria-pressed={view === 'plan'} onClick={() => setView('plan')} className={`rounded px-3 py-1 ${view === 'plan' ? 'bg-secondary font-semibold' : 'hover:bg-secondary'}`}>Raw plan</button>
                <button type="button" aria-pressed={view === 'analysis'} onClick={() => setView('analysis')} className={`rounded px-3 py-1 ${view === 'analysis' ? 'bg-secondary font-semibold' : 'hover:bg-secondary'}`}>Recommendations ({findings.length})</button>
            </div>
            {view === 'plan' ? <div className="min-h-0 flex-1 overflow-hidden"><SqlResultGrid result={result}/></div> : <div className="min-h-0 flex-1 space-y-2 overflow-auto p-3 text-xs">
                <p className="text-muted">Rule-based observations from estimated EXPLAIN output. No changes are applied automatically.</p>
                {findings.length === 0 && <p>No supported indicators detected. This does not guarantee an optimal plan.</p>}
                {findings.map((finding, i) => <article key={i} className="rounded border border-border bg-surface p-3">
                    <div className={`font-semibold ${finding.severity === 'warning' ? 'text-warning' : finding.severity === 'positive' ? 'text-success' : 'text-primary'}`}>{finding.severity === 'warning' ? 'Review' : finding.severity === 'positive' ? 'Positive' : 'Information'} · {finding.title}</div>
                    <div className="mt-1 text-muted">Step {finding.step} · {finding.table}</div>
                    <p className="mt-1">{finding.detail}</p>
                </article>)}
            </div>}
            <div className="max-h-24 shrink-0 overflow-auto border-t border-border px-3 py-1 text-xs text-muted">Estimated rows are optimizer estimates, not measured execution counts. Plan retrieval: {result.duration} ms · Total: {execution.elapsed} ms{result.warnings.map((warning, i) => <p key={i} className="text-warning">{warning}</p>)}</div>
        </> : <div role="status" className="min-h-0 flex-1 overflow-auto p-3 text-xs"><p className="text-muted">{outcome?.status ?? 'No plan available'}</p>{outcome && outcome.status !== 'completed' && <p className="text-danger">{outcome.message}</p>}</div>)}
    </section>
}
