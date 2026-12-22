import Select from '@/components/ui/Select'
import { useState } from 'react'
import { Copy } from 'lucide-react'
import type { DatabaseValue } from '@shared/types/database.types'
import { cellText, serializeRecords, serializeSqlInserts, writeClipboard } from '../utils/clipboard.utils'
import type { ClipboardFormat, SqlClipboardTarget } from '../utils/clipboard.utils'

interface Props {
    names: string[]
    rowCount: number
    getRow: (index: number) => DatabaseValue[] | undefined
    selectedRow: number | null
    selectedCell: { rowIndex: number; columnIndex: number } | null
    disabled?: boolean
    sqlTarget?: SqlClipboardTarget
}

export default function DataGridClipboardBar({ names, rowCount, getRow, selectedRow, selectedCell, disabled, sqlTarget }: Props): React.JSX.Element {
    const [scope, setScope] = useState('row')
    const [format, setFormat] = useState<ClipboardFormat | 'sql'>('tsv')
    const [headers, setHeaders] = useState(true)
    const [busy, setBusy] = useState(false)
    const [status, setStatus] = useState('')
    const row = selectedRow === null ? undefined : getRow(selectedRow)
    const cell = selectedCell ? getRow(selectedCell.rowIndex)?.[selectedCell.columnIndex] : undefined
    const unavailable = disabled || busy || names.length === 0 ||
        (scope === 'row' && !row) || (scope === 'cell' && cell === undefined) ||
        (scope === 'page' && rowCount === 0) || (format === 'sql' && !sqlTarget && (scope === 'row' || scope === 'page'))
    async function copy(): Promise<void> {
        if (unavailable) return
        setBusy(true)
        setStatus('')
        try {
            function* records(): Generator<DatabaseValue[]> {
                if (scope === 'row' && row) { yield row; return }
                for (let index = 0; index < rowCount; index++) {
                    const record = getRow(index)
                    if (!record) throw new Error('Record is unavailable.')
                    yield record
                }
            }
            const text = scope === 'cell' && cell !== undefined ? cellText(cell)
                : scope === 'columns' ? serializeRecords(names, [], 'csv')
                : format === 'sql' && sqlTarget ? serializeSqlInserts(sqlTarget, names, records())
                : serializeRecords(names, records(), format === 'sql' ? 'tsv' : format, headers)
            await writeClipboard(text)
            setStatus('Copied to clipboard')
        } catch (error) {
            setStatus(error instanceof Error ? error.message : 'Copy failed')
        } finally { setBusy(false) }
    }
    return <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border bg-surface px-3 py-1 text-xs">
        <Copy size={13}/>
        <div className="w-36 min-w-0 shrink-0"><Select aria-label="Copy scope" value={scope} onChange={e => { setScope(e.target.value); setStatus('') }} options={[{ value: 'cell', label: 'Selected cell' }, { value: 'row', label: 'Selected row' }, { value: 'page', label: 'Current page' }, { value: 'columns', label: 'Column names' }]} /></div>
        <div className="w-32 min-w-0 shrink-0"><Select aria-label="Clipboard format" value={format} disabled={scope === 'cell' || scope === 'columns'} onChange={e => setFormat(e.target.value as ClipboardFormat | 'sql')} options={[{ value: 'tsv', label: 'TSV' }, { value: 'csv', label: 'CSV' }, { value: 'json', label: 'JSON' }, ...(sqlTarget ? [{ value: 'sql', label: 'SQL INSERT' }] : [])]} /></div>
        <label className="flex items-center gap-1"><input type="checkbox" checked={headers} disabled={(format === 'json' || format === 'sql') || scope === 'cell' || scope === 'columns'} onChange={e => setHeaders(e.target.checked)}/> Headers</label>
        <button type="button" className="rounded bg-primary px-3 py-1 text-white disabled:opacity-40" disabled={unavailable} onClick={() => void copy()}>{busy ? 'Copying…' : 'Copy'}</button>
        <span role="status" className="text-muted">{status || 'Visible columns · Loaded values only'}</span>
    </div>
}
