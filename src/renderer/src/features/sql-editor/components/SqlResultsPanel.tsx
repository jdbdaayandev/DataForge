import type { useQueryExecution } from '../hooks/useQueryExecution'
import { useState } from 'react'
import { Table2, MessageSquare, ChevronDown, ChevronUp, CheckCircle, AlertTriangle, LoaderCircle } from 'lucide-react'
import ExecutionPlanPanel from './ExecutionPlanPanel'
import SqlResultGrid from './SqlResultGrid'

interface Props { execution: ReturnType<typeof useQueryExecution>; collapsed: boolean; onToggle: () => void }

export default function SqlResultsPanel({ execution, collapsed, onToggle }: Props): React.JSX.Element {
    const [section, setSection] = useState<'results' | 'messages'>('results')
    const [selection, setSelection] = useState<{ batch: typeof execution.batch; index: number } | null>(null)
    const batch = execution.batch
    const selectedIndex = selection?.batch === batch ? selection?.index ?? 0 : 0
    const selected = batch?.items[selectedIndex]
    const outcome = selected?.outcome ?? execution.outcome
    const result = outcome?.status === 'completed' ? outcome.result : null
    if (execution.mode === 'explain') return <ExecutionPlanPanel execution={execution} collapsed={collapsed} onToggle={onToggle}/>
    return <section className="flex h-full min-h-0 flex-col border-t border-border">
        <div className="flex h-9 shrink-0 items-center gap-1 border-b border-border bg-surface px-2">
            {(['results', 'messages'] as const).map(item => <button key={item} type="button" aria-pressed={section === item} onClick={() => { setSection(item); if (collapsed) onToggle() }} className={`flex h-full items-center gap-2 border-b-2 px-3 text-xs ${section === item ? 'border-primary text-primary' : 'border-transparent text-muted'}`}>{item === 'results' ? <Table2 size={14}/> : <MessageSquare size={14}/>} {item === 'results' ? 'Results' : 'Messages'}{item === 'messages' && !!result?.warnings.length && <span>({result.warnings.length})</span>}</button>)}
            <div className="flex-1"/>
            <button type="button" aria-expanded={!collapsed} aria-label={collapsed ? 'Expand results' : 'Collapse results'} onClick={onToggle} className="rounded p-1 text-muted hover:bg-secondary">{collapsed ? <ChevronUp size={16}/> : <ChevronDown size={16}/>}</button>
        </div>
        {!collapsed && <>
            {batch && !execution.running && <>
                <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-border px-2 py-1" aria-label="Statement results">
                    {batch.items.map((item, index) => <button key={index} type="button" aria-pressed={selectedIndex === index} title={item.sql} onClick={() => { setSelection({ batch, index }); setSection('results') }} className={`shrink-0 rounded px-2 py-1 text-xs ${selectedIndex === index ? 'bg-secondary text-foreground' : 'text-muted'}`}>
                        Result {index + 1} · {item.outcome.status === 'completed' ? `${item.outcome.result.rowCount} rows` : item.outcome.status}
                    </button>)}
                </div>
                <div className="shrink-0 border-b border-border px-3 py-1 text-xs text-muted">{batch.items.filter(item => item.outcome.status === 'completed').length} of {batch.items.length} statements returned successfully · {batch.duration} ms · Successful statements are not necessarily committed.</div>
            </>}
            {execution.running ? <div role="status" className="flex flex-1 items-center justify-center gap-2 text-xs text-muted"><LoaderCircle size={16} className="animate-spin"/>{execution.message}</div> : !outcome ? <div className="flex flex-1 items-center justify-center text-xs text-muted">No query executed.</div> : result ? <>
                {section === 'results' && result.columns.length > 0 ? <SqlResultGrid key={selectedIndex} result={result}/> : <div className="min-h-0 flex-1 space-y-2 overflow-auto p-3 text-xs">
                    <p className="flex items-center gap-2 text-success"><CheckCircle size={15}/>Query completed.</p>
                    <p>{result.rowCount} rows returned · {result.affectedRows} affected</p>
                    {result.insertId !== undefined && <p>Insert ID: {result.insertId}</p>}
                    {section === 'results' && <p className="text-muted">Statement returned no result columns.</p>}
                    {result.warnings.map((warning, index) => <p key={index} className="flex gap-2 text-warning"><AlertTriangle size={14} className="shrink-0"/>{warning}</p>)}
                </div>}
                <div className="flex shrink-0 flex-wrap items-center gap-3 border-t border-border bg-surface px-3 py-1.5 text-xs text-muted tabular-nums"><CheckCircle size={13} className="text-success"/><span>{result.rows.length} rows available</span><span>{result.affectedRows} affected</span><span className="ml-auto">Query: {result.duration} ms · Total: {execution.elapsed} ms</span></div>
            </> : outcome.status !== 'completed' && <div role="alert" className="min-h-0 flex-1 space-y-2 overflow-auto p-3 text-xs"><p className={outcome.status === 'cancelled-before-dispatch' ? 'text-muted' : 'text-danger'}>{outcome.status}</p><p>{outcome.message}</p>{outcome.status === 'outcome-unknown' && <p className="text-warning">Verify the database before retrying. The statement may have executed.</p>}</div>}
        </>}
    </section>
}
