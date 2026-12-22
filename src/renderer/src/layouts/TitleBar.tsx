import {
    Minus,
    Square,
    Copy,
    X
} from 'lucide-react'

import type { LucideIcon } from 'lucide-react'

import { useWindow } from '@/hooks/useWindow'

import { cn } from '@/lib/utils'

import logo from '@/assets/branding/logo-icon.svg'

// =========================================
// Window control button
// =========================================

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
                'flex h-full w-[46px]',
                'items-center justify-center',
                'text-slate-300 transition-colors',
                'focus-visible:outline-white',
                'focus-visible:outline-offset-[-2px]',

                danger
                    ? 'hover:bg-red-600 hover:text-white'
                    : 'hover:bg-white/10 hover:text-white'
            )}
        >
            <Icon
                size={12}
                strokeWidth={1.5}
            />
        </button>
    )
}

// =========================================
// Application title bar
// =========================================

export default function TitleBar(): React.JSX.Element {

    const {
        isMaximized,
        minimize,
        maximize,
        close
    } = useWindow()

    return (
        <header
            className="
                drag-region
                relative isolate
                flex h-9 shrink-0
                select-none items-center
                overflow-hidden
                border-b border-[#263b63]
                bg-[#080f25]
                text-white
            "
        >

            {/* Branding background */}

            <div
                aria-hidden="true"
                className="
                    pointer-events-none
                    absolute inset-0 -z-10
                "
                style={{
                    background: `
                        radial-gradient(
                            ellipse at 0% 0%,
                            rgba(37, 99, 235, 0.35),
                            transparent 55%
                        ),
                        linear-gradient(
                            110deg,
                            #102653 0%,
                            #0a1530 35%,
                            #080f25 65%,
                            #080c19 100%
                        )
                    `
                }}
            />

            {/* Decorative blue accent */}

            <div
                aria-hidden="true"
                className="
                    pointer-events-none
                    absolute -left-16 -top-20
                    -z-10 h-40 w-72
                    rotate-[-30deg]
                    bg-blue-500/10
                "
            />

            {/* Application branding */}

            <div
                className="
                    flex shrink-0
                    items-center gap-2
                    px-2.5
                "
                aria-label="DataForge Studio"
            >

                {/* Official logo */}

                <img
                    src={logo}
                    alt=""
                    draggable={false}
                    className="
                        size-[26px] shrink-0
                        object-contain
                    "
                />

                {/* Application wordmark */}

                <div
                    aria-hidden="true"
                    className="
                        flex items-baseline
                        gap-1.5 whitespace-nowrap
                    "
                >

                    <span
                        className="
                            text-[15px]
                            font-bold
                            leading-none
                            tracking-[-0.5px]
                        "
                    >

                        <span className="text-white">
                            Data
                        </span>

                        <span
                            className="
                                bg-linear-to-b
                                from-cyan-300
                                via-sky-400
                                to-blue-500
                                bg-clip-text
                                text-transparent
                            "
                        >
                            Forge
                        </span>

                    </span>

                    <span
                        className="
                            text-[8px]
                            font-semibold
                            tracking-[0.22em]
                            text-slate-300
                        "
                    >
                        STUDIO
                    </span>

                </div>

            </div>

            {/* Draggable empty space */}

            <div className="h-full flex-1" />

            {/* Window controls */}

            <div
                className="
                    no-drag flex h-full
                    shrink-0 items-center
                "
            >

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