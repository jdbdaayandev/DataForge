import { forwardRef, useEffect, useId, useLayoutEffect, useRef, useState, type SelectHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Search } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface SelectOption { label: string; value: string; disabled?: boolean }
export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
    label?: string
    options: SelectOption[]
    placeholder?: string
    error?: string
    searchable?: boolean
    onValueChange?: (value: string) => void
}

const typography = { fontFamily: 'inherit', fontSize: '13px', fontWeight: 400, lineHeight: '18px', letterSpacing: 'normal' } as const

const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select({
    label, options, placeholder, error, searchable = false, onValueChange,
    className, id, value, defaultValue, disabled, multiple, size, onChange, ...props
}, ref) {
    const generatedId = useId()
    const uid = id ?? generatedId
    const native = useRef<HTMLSelectElement | null>(null)
    const trigger = useRef<HTMLButtonElement>(null)
    const popup = useRef<HTMLDivElement>(null)
    const search = useRef<HTMLInputElement>(null)
    const list = useRef<HTMLDivElement>(null)
    const [local, setLocal] = useState(String(defaultValue ?? (placeholder ? '' : options.find(o => !o.disabled)?.value ?? '')))
    const selected = value === undefined ? local : String(value)
    const [open, setOpen] = useState(false)
    const [filter, setFilter] = useState('')
    const [active, setActive] = useState(-1)
    const [position, setPosition] = useState({ left: 0, top: 0, width: 0, height: 180 })
    const [host, setHost] = useState<HTMLElement | null>(null)
    const visible = options.filter(o => o.label.toLowerCase().includes(filter.toLowerCase()) || o.value.toLowerCase().includes(filter.toLowerCase()))
    const nativeMode = multiple || (size !== undefined && size > 1)
    function close(focus = false): void { setOpen(false); if (focus) trigger.current?.focus({ preventScroll: true }) }
    function show(): void {
        const el = trigger.current
        if (!el || el.matches(':disabled')) return
        const r = el.getBoundingClientRect()
        const extra = searchable ? 46 : 10
        const below = window.innerHeight - r.bottom - 8
        const above = r.top - 8
        const up = below < 230 && above > below
        const height = Math.max(30, Math.min(240, (up ? above : below) - extra - 4, Math.max(30, options.length * 30 + 8)))
        const width = Math.min(Math.max(r.width, 140), window.innerWidth - 16)
        setPosition({ left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)), top: up ? Math.max(4, r.top - height - extra - 4) : r.bottom + 4, width, height })
        setHost(el.closest('dialog') ?? document.body)
        setFilter(''); setActive(options.findIndex(o => o.value === selected && !o.disabled)); setOpen(true)
    }
    function choose(v: string): void {
        const el = native.current
        if (!el || el.matches(':disabled') || options.find(o => o.value === v)?.disabled) return
        if (v !== selected) {
            const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set
            setter?.call(el, v)
            el.dispatchEvent(new Event('change', { bubbles: true }))
        }
        close(true)
    }
    function move(delta: number): void {
        let i = active < 0 ? (delta > 0 ? -1 : visible.length) : active
        do { i += delta } while (i >= 0 && i < visible.length && visible[i].disabled)
        if (i < 0 || i >= visible.length) return
        setActive(i)
        const viewport = list.current
        const item = viewport?.children.item(i) as HTMLElement | null
        if (!viewport || !item) return
        const a = viewport.getBoundingClientRect(), b = item.getBoundingClientRect()
        if (b.top < a.top) viewport.scrollTop -= a.top - b.top
        else if (b.bottom > a.bottom) viewport.scrollTop += b.bottom - a.bottom
    }
    useLayoutEffect(() => { if (open && searchable) search.current?.focus({ preventScroll: true }) }, [open, searchable])
    useEffect(() => {
        if (!open) return
        const outside = (e: PointerEvent): void => { if (e.target instanceof Node && !popup.current?.contains(e.target) && !trigger.current?.contains(e.target)) close() }
        const scroll = (e: Event): void => { if (!(e.target instanceof Node && popup.current?.contains(e.target))) close() }
        const resize = (): void => close()
        const focus = (e: FocusEvent): void => { if (e.target instanceof Node && !popup.current?.contains(e.target) && !trigger.current?.contains(e.target)) close() }
        document.addEventListener('pointerdown', outside); document.addEventListener('focusin', focus)
        window.addEventListener('scroll', scroll, true); window.addEventListener('resize', resize)
        return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('focusin', focus); window.removeEventListener('scroll', scroll, true); window.removeEventListener('resize', resize) }
    }, [open])
    useEffect(() => { if (disabled) setOpen(false) }, [disabled])
    const key = (e: React.KeyboardEvent): void => {
        if (!open) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); show() } return }
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true) }
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); move(e.key === 'ArrowDown' ? 1 : -1) }
        else if (e.key === 'Enter' || (!searchable && e.key === ' ')) { e.preventDefault(); if (visible[active] && !visible[active].disabled) choose(visible[active].value) }
        else if (e.key === 'Tab') { if (searchable) trigger.current?.focus({ preventScroll: true }); close() }
    }
    const labelId = label ? `${uid}-label` : undefined
    return <div className="relative flex min-w-0 w-full flex-col gap-1.5 text-foreground" style={typography}>
        {label && <label id={labelId} htmlFor={uid} className="text-xs font-medium">{label}</label>}
        <select {...props} id={nativeMode ? uid : `${uid}-native`} ref={el => { native.current = el; if (typeof ref === 'function') ref(el); else if (ref) ref.current = el }}
            value={value === undefined ? undefined : value} defaultValue={value === undefined ? defaultValue ?? local : undefined} disabled={disabled} multiple={multiple} size={size}
            aria-hidden={nativeMode ? undefined : true} tabIndex={nativeMode ? props.tabIndex : -1}
            className={nativeMode ? cn('rounded-md border border-border bg-background p-2', className) : 'sr-only'}
            onFocus={e => { if (!nativeMode) trigger.current?.focus({ preventScroll: true }); props.onFocus?.(e) }}
            onChange={e => { setLocal(e.target.value); onChange?.(e); onValueChange?.(e.target.value) }}>
            {placeholder && <option value="" disabled>{placeholder}</option>}
            {options.map(o => <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>)}
        </select>
        {!nativeMode && <button id={uid} ref={trigger} type="button" disabled={disabled} role="combobox" aria-expanded={open} aria-haspopup="listbox" aria-controls={open ? `${uid}-list` : undefined} aria-activedescendant={open && !searchable && visible[active] ? `${uid}-option-${active}` : undefined} aria-label={props['aria-label'] ?? (!label ? placeholder ?? 'Select an option' : undefined)} aria-labelledby={props['aria-labelledby'] ?? labelId} aria-invalid={Boolean(error)} aria-describedby={error ? `${uid}-error` : props['aria-describedby']} tabIndex={props.tabIndex}
            onKeyDown={key} onClick={() => open ? close(true) : show()} style={typography}
            className={cn('flex h-[34px] w-full items-center justify-between gap-2 rounded-md border border-border bg-background px-3 text-left outline-none hover:border-primary focus:ring-1 focus:ring-primary disabled:opacity-50', error && 'border-danger', className)}>
            <span className="truncate">{options.find(o => o.value === selected)?.label ?? placeholder ?? 'Select an option'}</span><ChevronDown size={14} className={cn('shrink-0 text-muted', open && 'rotate-180')}/>
        </button>}
        {error && <span id={`${uid}-error`} className="text-xs text-danger">{error}</span>}
        {!nativeMode && open && !disabled && host && createPortal(<div ref={popup} onKeyDown={key} className="no-drag fixed z-[100] rounded-md border border-border bg-surface p-1 text-foreground shadow-lg" style={{ ...typography, left: position.left, top: position.top, width: position.width }}>
            {searchable && <div className="mb-1 flex h-9 items-center gap-2 border-b border-border px-2"><Search size={14} className="shrink-0 text-muted"/><input ref={search} role="combobox" aria-label={`Search ${label ?? 'options'}`} aria-expanded={true} aria-controls={`${uid}-list`} aria-activedescendant={visible[active] ? `${uid}-option-${active}` : undefined} value={filter} onChange={e => { setFilter(e.target.value); setActive(-1); if (list.current) list.current.scrollTop = 0 }} placeholder="Search..." style={typography} className="min-w-0 w-full bg-transparent outline-none placeholder:text-muted"/></div>}
            <div ref={list} id={`${uid}-list`} role="listbox" aria-label={label ?? props['aria-label'] ?? 'Options'} className="overflow-y-auto overscroll-contain" style={{ maxHeight: position.height }}>
                {visible.map((o,i) => <div key={o.value} id={`${uid}-option-${i}`} role="option" aria-selected={o.value === selected} aria-disabled={o.disabled} onMouseDown={e => e.preventDefault()} onMouseEnter={() => { if (!o.disabled) setActive(i) }} onClick={() => { if (!o.disabled) choose(o.value) }} className={cn('flex h-[30px] items-center justify-between gap-2 rounded px-2', o.disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer', i === active && !o.disabled && 'bg-secondary')}><span className="min-w-0 truncate" title={o.label}>{o.label}</span>{o.value === selected && <Check size={14} className="shrink-0 text-primary"/>}</div>)}
                {!visible.length && <p className="px-2 py-2 text-muted">No matching options</p>}
            </div>
        </div>, host)}
    </div>
})
export default Select
