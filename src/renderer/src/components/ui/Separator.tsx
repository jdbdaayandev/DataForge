import { cn } from '@/lib/utils'

interface SeparatorProps {
    orientation?: 'horizontal' | 'vertical'
    className?: string
}

export default function Separator({
    orientation = 'horizontal',
    className
}: SeparatorProps): React.JSX.Element {

    return (
        <div
            role="separator"
            aria-orientation={orientation}
            className={cn(
                'shrink-0 bg-border',

                orientation === 'horizontal'
                    ? 'h-px w-full'
                    : 'w-px self-stretch',

                className
            )}
        />
    )
}