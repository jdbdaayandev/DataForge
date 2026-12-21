import { useState } from 'react'
import { Table2, MessageSquare, ChevronDown, ChevronUp, Terminal } from 'lucide-react'
interface Props { collapsed: boolean; onToggle: () => void }
export default function SqlResultsPanel({ collapsed, onToggle }: Props): React.JSX.Element {
    const [section, setSection] = useState<'results' | 'messages'>('results')
    return <section className="flex h-full min-h-0 flex-col border-t border-border">
        <div className="flex h-9 shrink-0 items-center gap-1 border-b border-border bg-surface px-2">
            {(['results', 'messages'] as const).map(item => <button key={item} type="button" aria-pressed={section === item} onClick={() => { setSection(item); if (collapsed) onToggle() }} className={`flex h-full items-center gap-2 border-b-2 px-3 text-xs ${section === item ? 'border-primary text-primary' : 'border-transparent text-muted'}`}>{item === 'results' ? <Table2 size={14}/> : <MessageSquare size={14}/>} {item === 'results' ? 'Results' : 'Messages'}</button>)}
            <div className="flex-1"/>
            <button type="button" aria-expanded={!collapsed} aria-label={collapsed ? 'Expand results' : 'Collapse results'} onClick={onToggle} className="rounded p-1 text-muted hover:bg-secondary">{collapsed ? <ChevronUp size={16}/> : <ChevronDown size={16}/>}</button>
        </div>
        {!collapsed && <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 overflow-auto text-muted">{section === 'results' ? <><Table2 size={30}/><p className="text-xs">No query results</p><p className="text-[11px]">Query execution is not available yet.</p></> : <><Terminal size={30}/><p className="text-xs">No execution messages</p></>}</div>}
    </section>
}
