import { useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Copy } from 'lucide-react'
import type { QueryResult } from '@shared/types/database.types'
import { cellText, serializeRecords, writeClipboard } from '../../data-grid/utils/clipboard.utils'

interface Props { result: QueryResult }
const ROW_HEIGHT = 30
const HEADER_HEIGHT = 34
const NUMBER_WIDTH = 56

export default function SqlResultGrid({ result }: Props): React.JSX.Element {
    const scroll = useRef<HTMLDivElement>(null)
    const [widths, setWidths] = useState<Record<number, number>>({})
    const [selected, setSelected] = useState<{ row: number; column: number } | null>(null)
    const [feedback, setFeedback] = useState('')
    const [copying, setCopying] = useState(false)
    const names = result.columns.map(column => column.name)
    const sizes = result.columns.map((column, index) => widths[index] ?? Math.min(320, Math.max(120, column.name.length * 8 + 36)))
    const totalWidth = NUMBER_WIDTH + sizes.reduce((sum, width) => sum + width, 0)
    const template = [NUMBER_WIDTH, ...sizes].map(width => `${width}px`).join(' ')
    const virtualizer = useVirtualizer({ count: result.rows.length, getScrollElement: () => scroll.current, estimateSize: () => ROW_HEIGHT, overscan: 12, scrollMargin: HEADER_HEIGHT })

    async function copy(mode: 'cell' | 'row' | 'tsv' | 'csv') {
        if (copying) return
        setCopying(true)
        setFeedback('')
        try {
            const row = selected ? result.rows[selected.row] : undefined
            if (mode === 'cell' || mode === 'row') {
                if (!selected || !row) return
                const value = row[selected.column]
                if (mode === 'cell' && value === undefined) throw new Error('Cell is unavailable.')
                await writeClipboard(mode === 'cell' ? cellText(value) : serializeRecords(names, [row], 'tsv', false))
            } else {
                await writeClipboard(serializeRecords(names, result.rows, mode))
            }
            setFeedback('Copied to clipboard.')
        } catch (error) {
            setFeedback(error instanceof Error ? error.message : 'Copy failed.')
        } finally { setCopying(false) }
    }

    return <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-border bg-surface px-2 py-1 text-xs">
            <Copy size={13} className="mr-1 text-muted" />
            {(['cell', 'row', 'tsv', 'csv'] as const).map(mode => <button key={mode} type="button" disabled={copying || ((mode === 'cell' || mode === 'row') && !selected)} onClick={() => void copy(mode)} className="rounded px-2 py-1 hover:bg-secondary disabled:opacity-40">{({cell:'Copy cell',row:'Copy row',tsv:'Copy all (TSV)',csv:'Copy all (CSV)'})[mode]}</button>)}
            <button type="button" onClick={() => setWidths({})} className="rounded px-2 py-1 hover:bg-secondary">Reset widths</button>
            <span role="status" className="ml-auto text-muted">{feedback}</span>
        </div>
        <div ref={scroll} className="min-h-0 flex-1 overflow-auto" role="grid" aria-label="SQL query results" aria-readonly="true" aria-rowcount={result.rows.length + 1} aria-colcount={names.length + 1}>
            <div style={{ width: totalWidth, minWidth: '100%' }}>
                <div role="row" aria-rowindex={1} className="sticky top-0 z-10 grid border-b border-border bg-surface text-xs font-medium" style={{ gridTemplateColumns: template, height: HEADER_HEIGHT }}>
                    <div role="columnheader" className="flex items-center justify-center border-r border-border text-muted">#</div>
                    {result.columns.map((column, index) => <div key={index} role="columnheader" className="relative flex min-w-0 items-center border-r border-border px-2" title={`${column.name} · ${column.dataType}`}>
                        <span className="truncate pr-2">{column.name}</span>
                        <div role="separator" aria-label={`Resize ${column.name}`} aria-orientation="vertical" tabIndex={0} className="absolute right-0 top-0 h-full w-2 cursor-col-resize touch-none hover:bg-primary/30 focus:bg-primary/30" onKeyDown={event => {
                            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
                            event.preventDefault(); setWidths(old => ({ ...old, [index]: Math.max(60, Math.min(1000, (old[index] ?? sizes[index]) + (event.key === 'ArrowRight' ? 10 : -10))) }))
                        }} onPointerDown={event => {
                            if (event.button !== 0) return
                            event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId)
                            event.currentTarget.dataset.start = String(event.clientX)
                            event.currentTarget.dataset.width = String(sizes[index])
                        }} onPointerMove={event => {
                            if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
                            const width = Number(event.currentTarget.dataset.width) + event.clientX - Number(event.currentTarget.dataset.start)
                            setWidths(old => ({ ...old, [index]: Math.max(60, Math.min(1000, width)) }))
                        }} />
                    </div>)}
                </div>
                <div className="relative" style={{ height: virtualizer.getTotalSize() }}>
                    {virtualizer.getVirtualItems().map(item => {
                        const row = result.rows[item.index]
                        return <div key={item.key} role="row" aria-rowindex={item.index + 2} className={`absolute left-0 grid border-b border-border text-xs ${item.index % 2 ? 'bg-surface' : 'bg-background'}`} style={{ gridTemplateColumns: template, width: totalWidth, height: ROW_HEIGHT, transform: `translateY(${item.start - HEADER_HEIGHT}px)` }}>
                            <div role="rowheader" className="flex items-center justify-center border-r border-border text-muted tabular-nums">{item.index + 1}</div>
                            {result.columns.map((_, column) => {
                                const value = row[column]
                                const text = value === undefined ? '—' : cellText(value)
                                const active = selected?.row === item.index && selected.column === column
                                return <div key={column} role="gridcell" aria-selected={active} className={`flex min-w-0 items-center border-r border-border ${active ? 'bg-selection text-selection-text ring-1 ring-inset ring-primary' : ''}`}>
                                    <button type="button" onClick={() => setSelected({ row: item.index, column })} title={text.slice(0, 1000)} className={`h-full w-full truncate px-2 text-left focus:outline-none focus:ring-1 focus:ring-inset focus:ring-primary ${value === null ? 'italic text-muted' : ''}`}>{text}</button>
                                </div>
                            })}
                        </div>
                    })}
                </div>
                {!result.rows.length && <p className="p-3 text-xs text-muted">No rows returned.</p>}
            </div>
        </div>
    </div>
}
