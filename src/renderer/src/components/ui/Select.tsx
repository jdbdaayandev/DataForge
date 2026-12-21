import {
    forwardRef,
    useId,
    type SelectHTMLAttributes
} from 'react'

import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

interface SelectOption {
    label: string
    value: string
    disabled?: boolean
}

interface SelectProps
    extends SelectHTMLAttributes<HTMLSelectElement> {

    label?: string
    options: SelectOption[]
    placeholder?: string
    error?: string
}

const Select = forwardRef<HTMLSelectElement, SelectProps>(
    function Select({
        label,
        options,
        placeholder,
        error,
        className,
        id,
        ...props
    }, ref) {

        const generatedId = useId()
        const selectId = id ?? generatedId

        return (
            <div className="flex w-full flex-col gap-1.5">

                {label && (
                    <label
                        htmlFor={selectId}
                        className="text-xs font-medium"
                    >
                        {label}
                    </label>
                )}

                <div className="relative">

                    <select
                        {...props}
                        ref={ref}
                        id={selectId}
                        aria-invalid={Boolean(error)}
                        aria-describedby={
                            error ? `${selectId}-error` : undefined
                        }
                        className={cn(
                            'h-9 w-full appearance-none rounded-md border',
                            'bg-background px-3 pr-8 text-sm outline-none',
                            'focus:border-primary focus:ring-1 focus:ring-primary',
                            error && 'border-danger',
                            className
                        )}
                    >
                        {placeholder && (
                            <option value="" disabled>
                                {placeholder}
                            </option>
                        )}

                        {options.map((option) => (
                            <option
                                key={option.value}
                                value={option.value}
                                disabled={option.disabled}
                            >
                                {option.label}
                            </option>
                        ))}
                    </select>

                    <ChevronDown
                        size={14}
                        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
                    />

                </div>

                {error && (
                    <span
                        id={`${selectId}-error`}
                        className="text-xs text-danger"
                    >
                        {error}
                    </span>
                )}

            </div>
        )
    }
)

export default Select