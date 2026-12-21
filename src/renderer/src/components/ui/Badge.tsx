import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

interface BadgeProps
    extends HTMLAttributes<HTMLSpanElement> {

    variant?: 'default' | 'success' | 'danger' | 'warning' | 'primary'
}

const variants = {
    default: 'bg-secondary text-muted',
    success: 'bg-success/10 text-success',
    danger: 'bg-danger/10 text-danger',
    warning: 'bg-warning/10 text-warning',
    primary: 'bg-primary/10 text-primary'
}

export default function Badge({
    variant = 'default',
    className,
    children,
    ...props
}: BadgeProps): React.JSX.Element {

    return (
        <span
            {...props}
            className={cn(
                'inline-flex items-center rounded px-2 py-0.5',
                'text-xs font-medium',
                variants[variant],
                className
            )}
        >
            {children}
        </span>
    )
}