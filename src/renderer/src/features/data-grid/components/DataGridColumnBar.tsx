import { useState } from 'react'
import { ArrowUp, ArrowDown, Columns3 } from 'lucide-react'
import type { ColumnLayout } from '../stores/column-layout.store'

interface Props {
    expanded?: boolean
    layout: ColumnLayout
    disabled?: boolean
    onChange: (layout: ColumnLayout) => void
    onReset: () => void
}

export default function DataGridColumnBar({ layout, disabled, onChange, onReset, expanded }: Props) {
    const [open, setOpen] = useState(false)
    const visible = layout.order.length - layout.hidden.length
    function move(index: number, offset: number): void {
        const target = index + offset
        if (disabled || target < 0 || target >= layout.order.length) return
        const order = [...layout.order]
        ;[order[index], order[target]] = [order[target], order[index]]
        onChange({ ...layout, order })
    }
    function toggle(name: string): void {
        if (disabled) return
        const hidden = layout.hidden.includes(name)
            ? layout.hidden.filter(item => item !== name)
            : visible > 1 ? [...layout.hidden, name] : layout.hidden
        onChange({ ...layout, hidden })
    }
    return (
        <div className="border-b border-border text-xs">
            {expanded === undefined && <button type="button" aria-expanded={open} onClick={() => setOpen(value => !value)}
                className="flex items-center gap-2 px-3 py-2 hover:bg-secondary">
                <Columns3 size={14}/> Columns ({visible}/{layout.order.length})
            </button>}
            {(expanded ?? open) && <div className="max-h-64 overflow-auto border-t border-border p-2">
                {layout.order.map((name, index) => (
                    <div key={name} className="flex items-center gap-2 px-2 py-1">
                        <label className="flex min-w-0 flex-1 items-center gap-2">
                            <input type="checkbox" checked={!layout.hidden.includes(name)}
                                disabled={disabled || (visible === 1 && !layout.hidden.includes(name))}
                                onChange={() => toggle(name)}/>
                            <span className="truncate" title={name}>{name}</span>
                        </label>
                        <button type="button" aria-label={`Move ${name} up`} disabled={disabled || index === 0}
                            onClick={() => move(index, -1)} className="p-1 disabled:opacity-30"><ArrowUp size={14}/></button>
                        <button type="button" aria-label={`Move ${name} down`} disabled={disabled || index === layout.order.length - 1}
                            onClick={() => move(index, 1)} className="p-1 disabled:opacity-30"><ArrowDown size={14}/></button>
                    </div>
                ))}
                <button type="button" disabled={disabled} onClick={onReset}
                    className="mt-2 rounded border border-border px-2 py-1 disabled:opacity-30">Restore defaults</button>
            </div>}
        </div>
    )
}
