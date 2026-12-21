import type { useQueryExecution } from '../hooks/useQueryExecution'
import { useState } from 'react'
import { Table2, MessageSquare, ChevronDown, ChevronUp } from 'lucide-react'
interface Props { execution: ReturnType<typeof useQueryExecution>; collapsed: boolean; onToggle: () => void }
export default function SqlResultsPanel({ execution, collapsed, onToggle }: Props): React.JSX.Element {
    const [section, setSection] = useState<'results' | 'messages'>('results')
    return <section className="flex h-full min-h-0 flex-col border-t border-border">
        <div className="flex h-9 shrink-0 items-center gap-1 border-b border-border bg-surface px-2">
            {(['results', 'messages'] as const).map(item => <button key={item} type="button" aria-pressed={section === item} onClick={() => { setSection(item); if (collapsed) onToggle() }} className={`flex h-full items-center gap-2 border-b-2 px-3 text-xs ${section === item ? 'border-primary text-primary' : 'border-transparent text-muted'}`}>{item === 'results' ? <Table2 size={14}/> : <MessageSquare size={14}/>} {item === 'results' ? 'Results' : 'Messages'}</button>)}
            <div className="flex-1"/>
            <button type="button" aria-expanded={!collapsed} aria-label={collapsed ? 'Expand results' : 'Collapse results'} onClick={onToggle} className="rounded p-1 text-muted hover:bg-secondary">{collapsed ? <ChevronUp size={16}/> : <ChevronDown size={16}/>}</button>
        </div>
        {!collapsed && <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-auto p-3 text-xs">
            {execution.running ? <p role="status">{execution.message}</p> : !execution.outcome ? <p className="text-muted">No query executed.</p> : execution.outcome.status === 'completed' ? <>
                <p className="text-success">Query completed · {execution.elapsed} ms elapsed</p>
                <p>{execution.outcome.result.rowCount} rows returned · {execution.outcome.result.affectedRows} affected</p>
                {section === 'results' && <p className="text-muted">Result grid will be added in Phase 5.4.4.</p>}
                {execution.outcome.result.warnings.map((warning, i) => <p key={i}>{warning}</p>)}
            </> : <div role="alert" className="text-danger"><p>{execution.outcome.status}</p><p>{execution.outcome.message}</p>{execution.outcome.status === 'outcome-unknown' && <p>Verify the database before retrying.</p>}</div>}
        </div>}
    </section>
}
