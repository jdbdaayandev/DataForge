import {
    forwardRef,
    useId,
    type InputHTMLAttributes
} from 'react'

import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

interface InputProps
    extends InputHTMLAttributes<HTMLInputElement> {

    label?: string
    error?: string
    icon?: LucideIcon
}

const Input = forwardRef<HTMLInputElement, InputProps>(
    function Input({
        label,
        error,
        icon: Icon,
        className,
        id,
        ...props
    }, ref) {

        const generatedId = useId()
        const inputId = id ?? generatedId

        return (
            <div className="flex w-full flex-col gap-1.5">

                {label && (
                    <label
                        htmlFor={inputId}
                        className="text-xs font-medium"
                    >
                        {label}
                    </label>
                )}

                <div className="relative">

                    {Icon && (
                        <Icon
                            size={15}
                            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                        />
                    )}

                    <input
                        {...props}
                        ref={ref}
                        id={inputId}
                        aria-invalid={Boolean(error)}
                        aria-describedby={
                            error ? `${inputId}-error` : undefined
                        }
                        className={cn(
                            'h-9 w-full rounded-md border bg-background px-3',
                            'text-sm outline-none',
                            'placeholder:text-muted',
                            'focus:border-primary focus:ring-1 focus:ring-primary',
                            'disabled:opacity-50',
                            Icon && 'pl-9',
                            error && 'border-danger',
                            className
                        )}
                    />

                </div>

                {error && (
                    <span
                        id={`${inputId}-error`}
                        className="text-xs text-danger"
                    >
                        {error}
                    </span>
                )}

            </div>
        )
    }
)

export default Input