import {
    useEffect,
    useRef,
    useId,
    type ReactNode
} from 'react'

import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import IconButton from './IconButton'

interface DialogProps {
    open: boolean
    title: string
    description?: string
    children: ReactNode
    footer?: ReactNode
    className?: string
    onClose: () => void
}

export default function Dialog({
    open,
    title,
    description,
    children,
    footer,
    className,
    onClose
}: DialogProps): React.JSX.Element {

    const ref = useRef<HTMLDialogElement>(null)
    const titleId = useId()
    const descriptionId = useId()

    useEffect(() => {
        const dialog = ref.current

        if (!dialog) return

        if (open && !dialog.open) {
            dialog.showModal()
        }

        if (!open && dialog.open) {
            dialog.close()
        }
    }, [open])

    return (
        <dialog
            ref={ref}
            aria-labelledby={titleId}
            aria-describedby={
                description ? descriptionId : undefined
            }
            onCancel={(event) => {
                event.preventDefault()
                onClose()
            }}
            onClick={(event) => {
                if (event.target === event.currentTarget) {
                    onClose()
                }
            }}
            className={cn(
                'fixed inset-0 m-auto',
                'w-[calc(100%-32px)] max-w-lg',
                'max-h-[90vh] overflow-auto',
                'rounded-xl border bg-background',
                'text-foreground shadow-xl',
                'backdrop:bg-black/40',
                className
            )}
        >
            <div>

                <header className="flex items-start justify-between border-b p-4">

                    <div>
                        <h2
                            id={titleId}
                            className="text-base font-semibold"
                        >
                            {title}
                        </h2>

                        {description && (
                            <p
                                id={descriptionId}
                                className="mt-1 text-xs text-muted"
                            >
                                {description}
                            </p>
                        )}
                    </div>

                    <IconButton
                        icon={X}
                        label="Close dialog"
                        onClick={onClose}
                    />

                </header>

                <div className="p-4">
                    {children}
                </div>

                {footer && (
                    <footer className="flex justify-end gap-2 border-t bg-surface p-4">
                        {footer}
                    </footer>
                )}

            </div>
        </dialog>
    )
}