import { useState } from 'react'
import { Copy } from 'lucide-react'
import type { DatabaseValue } from '@shared/types/database.types'
import { cellText, serializeRecords, serializeSqlInserts, writeClipboard } from '../utils/clipboard.utils'
import type { ClipboardFormat, SqlClipboardTarget } from '../utils/clipboard.utils'

interface Props {
    names: string[]
    rows: DatabaseValue[][]
    selectedRow: number | null
    selectedCell: { rowIndex: number; columnIndex: number } | null
    disabled?: boolean
    sqlTarget?: SqlClipboardTarget
}

export default function DataGridClipboardBar({ names, rows, selectedRow, selectedCell, disabled, sqlTarget }: Props): React.JSX.Element {
    const [scope, setScope] = useState('row')
    const [format, setFormat] = useState<ClipboardFormat | 'sql'>('tsv')
    const [headers, setHeaders] = useState(true)
    const [busy, setBusy] = useState(false)
    const [status, setStatus] = useState('')
    const row = selectedRow === null ? undefined : rows[selectedRow]
    const cell = selectedCell ? rows[selectedCell.rowIndex]?.[selectedCell.columnIndex] : undefined
    const unavailable = disabled || busy || names.length === 0 ||
        (scope === 'row' && !row) || (scope === 'cell' && cell === undefined) ||
        (scope === 'page' && rows.length === 0) || (format === 'sql' && !sqlTarget && (scope === 'row' || scope === 'page'))
    async function copy(): Promise<void> {
        if (unavailable) return
        setBusy(true)
        setStatus('')
        try {
            const text = scope === 'cell' && cell !== undefined ? cellText(cell)
                : scope === 'columns' ? serializeRecords(names, [], 'csv')
                : format === 'sql' && sqlTarget ? serializeSqlInserts(sqlTarget, names, scope === 'row' && row ? [row] : rows)
                : serializeRecords(names, scope === 'row' && row ? [row] : rows, format === 'sql' ? 'tsv' : format, headers)
            await writeClipboard(text)
            setStatus('Copied to clipboard')
        } catch (error) {
            setStatus(error instanceof Error ? error.message : 'Copy failed')
        } finally { setBusy(false) }
    }
    const control = 'rounded border border-border bg-background px-2 py-1 text-xs'
    return <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border bg-surface px-3 py-1 text-xs">
        <Copy size={13}/>
        <select aria-label="Copy scope" className={control} value={scope} onChange={e => { setScope(e.target.value); setStatus('') }}>
            <option value="cell">Selected cell</option><option value="row">Selected row</option>
            <option value="page">Current page</option><option value="columns">Column names</option>
        </select>
        <select aria-label="Clipboard format" className={control} value={format} disabled={scope === 'cell' || scope === 'columns'} onChange={e => setFormat(e.target.value as ClipboardFormat | 'sql')}>
            <option value="tsv">TSV</option><option value="csv">CSV</option><option value="json">JSON</option>{sqlTarget && <option value="sql">SQL INSERT</option>}
        </select>
        <label className="flex items-center gap-1"><input type="checkbox" checked={headers} disabled={(format === 'json' || format === 'sql') || scope === 'cell' || scope === 'columns'} onChange={e => setHeaders(e.target.checked)}/> Headers</label>
        <button type="button" className="rounded bg-primary px-3 py-1 text-white disabled:opacity-40" disabled={unavailable} onClick={() => void copy()}>{busy ? 'Copying…' : 'Copy'}</button>
        <span role="status" className="text-muted">{status || 'Visible columns · Loaded values only'}</span>
    </div>
}
