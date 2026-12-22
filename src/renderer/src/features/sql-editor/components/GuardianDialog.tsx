import ChangePreviewPanel from './ChangePreviewPanel'
import type { QueryExecutionRequest } from '@shared/types/query-execution.types'
import { useEffect, useRef, useState } from 'react'
import { ShieldAlert } from 'lucide-react'
import type { SqlRiskReport } from '@shared/utils/sql-risk.utils'

export interface GuardianReview {
    enhancedReview?: boolean
    sql: string
    target: string
    count: number
    warning: string
    risk: SqlRiskReport | null
    explain: boolean
    previewRequest?: Omit<QueryExecutionRequest, 'requestId'>
}

export default function GuardianDialog({ review, onDecision }: { review: GuardianReview; onDecision: (accepted: boolean) => void }): React.JSX.Element {
    const dialog = useRef<HTMLDialogElement>(null)
    const cancel = useRef<HTMLButtonElement>(null)
    const [previewBusy, setPreviewBusy] = useState(false)
    const [ack, setAck] = useState(false)
    const [phrase, setPhrase] = useState('')
    const critical = review.risk?.level === 'critical'
    const blocked = review.risk?.level === 'unknown'
    const required = review.enhancedReview === true || review.risk?.requiresReview === true
    const allowed = !previewBusy && !blocked && (!required || ack) && (!critical || phrase === 'EXECUTE')
    useEffect(() => {
        const node = dialog.current
        if (!node) return
        node.showModal()
        cancel.current?.focus()
        return () => { if (node.open) node.close() }
    }, [])
    return <dialog ref={dialog} aria-label="Query Guardian review" onCancel={e => { e.preventDefault(); onDecision(false) }} className="no-drag m-auto max-h-[85vh] w-[min(680px,90vw)] overflow-auto rounded-lg border border-border bg-surface p-0 text-foreground shadow-2xl backdrop:bg-black/60">
        <div className="flex flex-col gap-4 p-5">
            <header className="flex items-center gap-3"><ShieldAlert className={critical || blocked ? 'text-danger' : 'text-warning'} size={26}/><div><h2 className="text-lg font-semibold">{review.explain ? 'Explain query' : 'Smart Query Guardian'}</h2><p className="text-sm">{review.target} · {review.count} statement(s)</p></div></header>
            {review.risk && <div className="rounded border border-border p-3"><strong className={critical || blocked ? 'text-danger' : 'text-warning'}>{review.risk.level.toUpperCase()} RISK</strong><ul className="mt-2 max-h-40 list-disc overflow-auto pl-5 text-sm">{review.risk.findings.map((finding, i) => <li key={i}>{finding.statement > 0 ? `Statement ${finding.statement}: ` : ''}{finding.message}</li>)}</ul></div>}
            <p className="text-sm">{review.warning}</p>
            <pre tabIndex={0} className="max-h-52 overflow-auto whitespace-pre-wrap break-all rounded border border-border bg-background p-3 font-mono text-xs">{review.sql}</pre>
            {review.previewRequest && !blocked && <ChangePreviewPanel request={review.previewRequest} onBusy={setPreviewBusy}/>}
            {blocked ? <p className="text-sm text-danger">Unsupported or ambiguous SQL cannot be executed through this workflow.</p> : required && <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={ack} onChange={e => setAck(e.target.checked)}/>I reviewed the SQL, target database and potential consequences.</label>}
            {critical && <label className="flex flex-col gap-1 text-sm">Type EXECUTE to confirm this critical operation.<input autoComplete="off" spellCheck={false} value={phrase} onChange={e => setPhrase(e.target.value)} className="rounded border border-border bg-background p-2"/></label>}
            <footer className="flex justify-end gap-2"><button ref={cancel} type="button" onClick={() => onDecision(false)} className="rounded border border-border px-4 py-2">Cancel</button><button type="button" disabled={!allowed} onClick={() => { if (allowed) onDecision(true) }} className={`rounded px-4 py-2 text-white disabled:opacity-40 ${critical ? 'bg-danger' : 'bg-primary'}`}>{review.explain ? 'Explain' : 'Execute'}</button></footer>
        </div>
    </dialog>
}
