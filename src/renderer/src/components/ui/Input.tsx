import {
    forwardRef,
    useId,
    type InputHTMLAttributes
} from 'react'

import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formControlClass, formControlTypography } from './form-control.styles'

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
        style,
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
                        style={{ ...formControlTypography, ...style }}
                        ref={ref}
                        id={inputId}
                        aria-invalid={Boolean(error)}
                        aria-describedby={
                            error ? `${inputId}-error` : undefined
                        }
                        className={cn(
                            formControlClass,
                            'w-full placeholder:text-muted',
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