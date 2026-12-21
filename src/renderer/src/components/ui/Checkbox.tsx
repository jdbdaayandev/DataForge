import {
    forwardRef,
    useId,
    type InputHTMLAttributes
} from 'react'

import { cn } from '@/lib/utils'

interface CheckboxProps
    extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {

    label?: string
}

const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
    function Checkbox({
        label,
        className,
        id,
        ...props
    }, ref) {

        const generatedId = useId()
        const checkboxId = id ?? generatedId

        return (
            <label
                htmlFor={checkboxId}
                className="inline-flex cursor-pointer items-center gap-2"
            >
                <input
                    {...props}
                    ref={ref}
                    id={checkboxId}
                    type="checkbox"
                    aria-label={
                        label ? undefined : props['aria-label']
                    }
                    className={cn(
                        'size-4 cursor-pointer rounded',
                        'accent-primary',
                        className
                    )}
                />

                {label && (
                    <span className="text-sm">
                        {label}
                    </span>
                )}
            </label>
        )
    }
)

export default Checkbox