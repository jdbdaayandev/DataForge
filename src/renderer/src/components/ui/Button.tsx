import {
    forwardRef,
    type ButtonHTMLAttributes
} from 'react'

import { LoaderCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface ButtonProps
    extends ButtonHTMLAttributes<HTMLButtonElement> {

    variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
    size?: 'sm' | 'md' | 'lg'
    loading?: boolean
}

const variants = {
    primary: 'bg-primary text-white hover:bg-primary-hover',

    secondary: 'bg-secondary text-foreground hover:opacity-80',

    outline: 'border bg-background hover:bg-secondary',

    ghost: 'hover:bg-secondary',

    danger: 'bg-danger text-white hover:opacity-90'
}

const sizes = {
    sm: 'h-7 px-2.5 text-xs',
    md: 'h-9 px-3 text-sm',
    lg: 'h-10 px-4 text-sm'
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
    function Button({
        variant = 'primary',
        size = 'md',
        loading = false,
        disabled,
        className,
        children,
        type = 'button',
        ...props
    }, ref) {

        return (
            <button
                {...props}
                ref={ref}
                type={type}
                disabled={disabled || loading}
                aria-busy={loading}
                className={cn(
                    'inline-flex shrink-0 items-center justify-center gap-2',
                    'rounded-md font-medium transition-colors',
                    variants[variant],
                    sizes[size],
                    className
                )}
            >
                {loading && (
                    <LoaderCircle
                        size={14}
                        className="animate-spin"
                    />
                )}

                {children}
            </button>
        )
    }
)

export default Button