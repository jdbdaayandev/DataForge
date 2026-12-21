import {
    forwardRef,
    type ButtonHTMLAttributes
} from 'react'

import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

interface IconButtonProps
    extends ButtonHTMLAttributes<HTMLButtonElement> {

    icon: LucideIcon
    label: string
    size?: 'sm' | 'md' | 'lg'
    active?: boolean
    danger?: boolean
}

const sizes = {
    sm: 'size-7',
    md: 'size-8',
    lg: 'size-10'
}

const IconButton = forwardRef<
    HTMLButtonElement,
    IconButtonProps
>(
    function IconButton({
        icon: Icon,
        label,
        size = 'md',
        active = false,
        danger = false,
        className,
        ...props
    }, ref) {

        return (
            <button
                {...props}
                ref={ref}
                type="button"
                title={label}
                aria-label={label}
                className={cn(
                    'inline-flex shrink-0 items-center justify-center',
                    'rounded-md transition-colors',
                    'hover:bg-secondary',
                    sizes[size],

                    active &&
                    'bg-selection text-selection-text',

                    danger &&
                    'text-danger hover:bg-danger/10',

                    className
                )}
            >
                <Icon size={size === 'lg' ? 20 : 16} />
            </button>
        )
    }
)

export default IconButton