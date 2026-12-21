import { useId, type ReactNode } from 'react'

interface TooltipProps {
    content: string
    children: ReactNode
}

export default function Tooltip({
    content,
    children
}: TooltipProps): React.JSX.Element {

    const id = useId()

    return (
        <span className="group relative inline-flex">

            {children}

            <span
                id={id}
                role="tooltip"
                className="
                    pointer-events-none
                    absolute left-1/2 top-full z-50
                    mt-2 -translate-x-1/2
                    whitespace-nowrap rounded
                    bg-foreground px-2 py-1
                    text-xs text-background
                    invisible opacity-0
                    transition-opacity
                    group-hover:visible
                    group-hover:opacity-100
                    group-focus-within:visible
                    group-focus-within:opacity-100
                "
            >
                {content}
            </span>

        </span>
    )
}