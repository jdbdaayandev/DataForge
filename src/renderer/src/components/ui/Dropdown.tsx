import {
    useEffect,
    useRef,
    useState,
    useId,
    type ReactNode
} from 'react'

import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

interface DropdownItem {
    label: string
    icon?: LucideIcon
    shortcut?: string
    disabled?: boolean
    danger?: boolean
    onClick: () => void
}

interface DropdownProps {
    trigger: ReactNode
    items: DropdownItem[]
    align?: 'left' | 'right'
}

export default function Dropdown({
    trigger,
    items,
    align = 'left'
}: DropdownProps): React.JSX.Element {

    const [open, setOpen] = useState(false)

    const ref = useRef<HTMLDivElement>(null)
    const triggerRef = useRef<HTMLButtonElement>(null)
    const menuId = useId()

    useEffect(() => {

        if (!open) return

        function handleClick(event: MouseEvent): void {
            if (
                event.target instanceof Node &&
                !ref.current?.contains(event.target)
            ) {
                setOpen(false)
            }
        }

        function handleKeyDown(event: KeyboardEvent): void {
            if (event.key === 'Escape') {
                setOpen(false)
                triggerRef.current?.focus()
            }
        }

        document.addEventListener('mousedown', handleClick)
        document.addEventListener('keydown', handleKeyDown)

        return () => {
            document.removeEventListener('mousedown', handleClick)
            document.removeEventListener('keydown', handleKeyDown)
        }

    }, [open])

    return (
        <div ref={ref} className="relative inline-flex">

            <button
                ref={triggerRef}
                type="button"
                aria-expanded={open}
                aria-controls={menuId}
                onClick={() => setOpen(!open)}
                className="rounded-md px-2 py-1 hover:bg-secondary"
            >
                {trigger}
            </button>

            {open && (
                <div
                    id={menuId}
                    className={cn(
                        'absolute top-full z-50 mt-1 min-w-48',
                        'rounded-md border bg-background p-1 shadow-lg',
                        align === 'right' ? 'right-0' : 'left-0'
                    )}
                >
                    {items.map((item, index) => {

                        const Icon = item.icon

                        return (
                            <button
                                key={index}
                                type="button"
                                disabled={item.disabled}
                                onClick={() => {
                                    setOpen(false)
                                    item.onClick()
                                    triggerRef.current?.focus()
                                }}
                                className={cn(
                                    'flex w-full items-center gap-2',
                                    'rounded px-2 py-1.5 text-left text-xs',
                                    'hover:bg-secondary',
                                    item.danger && 'text-danger'
                                )}
                            >
                                {Icon && <Icon size={14} />}

                                <span className="flex-1">
                                    {item.label}
                                </span>

                                {item.shortcut && (
                                    <span className="text-muted">
                                        {item.shortcut}
                                    </span>
                                )}
                            </button>
                        )
                    })}
                </div>
            )}

        </div>
    )
}