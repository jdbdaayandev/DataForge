import { ArrowDown, ArrowUp, ArrowUpDown, X } from 'lucide-react'
import type { TableSortColumn } from '@shared/types/table-sort.types'

interface DataGridSortBarProps {
    columns: readonly { name: string }[]
    sort: TableSortColumn[]
    disabled: boolean
    onChange: (sort: TableSortColumn[]) => void
}

export default function DataGridSortBar({
    columns, sort, disabled, onChange
}: DataGridSortBarProps) {
    const available = columns.filter(column =>
        !sort.some(item => item.columnName === column.name))
    const buttonClass = 'rounded p-1 hover:bg-secondary disabled:opacity-40'

    return (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border px-3 py-2 text-xs">
            <ArrowUpDown size={14} />
            <span className="font-medium">Sort</span>
            {sort.map((item, index) => (
                <div key={item.columnName} className="flex items-center gap-1 rounded border border-border px-1.5 py-0.5">
                    <span className="text-muted">{index + 1}.</span>
                    <span>{item.columnName}</span>
                    <button type="button" className={buttonClass}
                        disabled={disabled}
                        aria-label={`Toggle ${item.columnName} sort direction`}
                        title={item.direction === 'asc' ? 'Ascending' : 'Descending'}
                        onClick={() => onChange(sort.map((entry, i) => i === index
                            ? { ...entry, direction: entry.direction === 'asc' ? 'desc' : 'asc' }
                            : entry))}>
                        {item.direction === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />}
                    </button>
                    <button type="button" className={buttonClass} disabled={disabled}
                        aria-label={`Remove ${item.columnName} sorting`}
                        onClick={() => onChange(sort.filter((_, i) => i !== index))}>
                        <X size={13} />
                    </button>
                </div>
            ))}
            <select aria-label="Add sorting column" value=""
                disabled={disabled || available.length === 0 || sort.length >= 16}
                className="rounded border border-border bg-surface px-2 py-1 disabled:opacity-40"
                onChange={event => {
                    const columnName = event.target.value
                    if (!disabled && available.some(column => column.name === columnName) && sort.length < 16) {
                        onChange([...sort, { columnName, direction: 'asc' }])
                    }
                }}>
                <option value="">Add column…</option>
                {available.map(column => <option key={column.name} value={column.name}>{column.name}</option>)}
            </select>
            {sort.length > 0 && <button type="button" disabled={disabled}
                className="rounded px-2 py-1 text-muted hover:bg-secondary disabled:opacity-40"
                onClick={() => onChange([])}>Clear all</button>}
        </div>
    )
}
