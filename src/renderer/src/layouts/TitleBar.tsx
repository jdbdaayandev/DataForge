import {
    Database,
    Minus,
    Square,
    Copy,
    X,
    Sun,
    Moon,
    Monitor
} from 'lucide-react'

import type { LucideIcon } from 'lucide-react'

import { useWindow } from '@/hooks/useWindow'

import {
    useThemeStore,
    type Theme
} from '@/stores/theme.store'

import { cn } from '@/lib/utils'

interface WindowButtonProps {
    icon: LucideIcon
    label: string
    danger?: boolean
    onClick: () => void
}

function WindowButton({
    icon: Icon,
    label,
    danger = false,
    onClick
}: WindowButtonProps): React.JSX.Element {

    return (
        <button
            type="button"
            title={label}
            aria-label={label}
            onClick={onClick}
            className={cn(
                'no-drag',
                'flex h-full w-12 items-center justify-center',
                'transition-colors',

                danger
                    ? 'hover:bg-red-600 hover:text-white'
                    : 'hover:bg-secondary'
            )}
        >
            <Icon
                size={14}
                strokeWidth={1.5}
            />
        </button>
    )
}

const themeIcons: Record<Theme, LucideIcon> = {
    light: Sun,
    dark: Moon,
    system: Monitor
}

const themeOrder: Theme[] = [
    'light',
    'dark',
    'system'
]

export default function TitleBar(): React.JSX.Element {

    const {
        isMaximized,
        minimize,
        maximize,
        close
    } = useWindow()

    const {
        theme,
        setTheme
    } = useThemeStore()

    const ThemeIcon = themeIcons[theme]

    function cycleTheme(): void {

        const currentIndex =
            themeOrder.indexOf(theme)

        const nextIndex =
            (currentIndex + 1) % themeOrder.length

        setTheme(themeOrder[nextIndex])
    }

    return (
        <header
            className="
                drag-region
                flex h-10 shrink-0
                select-none items-center
                border-b bg-surface
            "
        >

            {/* Application branding */}

            <div className="flex items-center gap-2 px-3">

                <Database
                    size={19}
                    strokeWidth={2}
                    className="text-primary"
                />

                <span className="text-xs font-semibold tracking-tight">
                    DataForge Studio
                </span>

            </div>

            {/* Draggable empty space */}

            <div className="h-full flex-1" />

            {/* Appearance */}

            <button
                type="button"
                title={`Appearance: ${theme}`}
                aria-label={`Change appearance. Current: ${theme}`}
                onClick={cycleTheme}
                className="
                    no-drag
                    mr-2 flex size-7
                    items-center justify-center
                    rounded-md text-muted
                    hover:bg-secondary
                    hover:text-foreground
                "
            >
                <ThemeIcon size={15} />
            </button>

            {/* Window controls */}

            <div className="no-drag flex h-full items-center">

                <WindowButton
                    icon={Minus}
                    label="Minimize"
                    onClick={minimize}
                />

                <WindowButton
                    icon={
                        isMaximized
                            ? Copy
                            : Square
                    }
                    label={
                        isMaximized
                            ? 'Restore'
                            : 'Maximize'
                    }
                    onClick={maximize}
                />

                <WindowButton
                    icon={X}
                    label="Close"
                    danger
                    onClick={close}
                />

            </div>

        </header>
    )
}