import {
    Minus,
    Square,
    Copy,
    X
} from 'lucide-react'

import type { LucideIcon } from 'lucide-react'

import { useWindow } from '@/hooks/useWindow'

import { cn } from '@/lib/utils'

import logo from '@/assets/branding/logo-icon.png'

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
                border-b border-[#344c78]
                bg-[#080e1c]
                text-white
            "
        >

            {/* Original splash palette, adapted to the compact title bar. */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -z-10"
                style={{ background: 'radial-gradient(ellipse at 10% 10%, #193b76 0, transparent 58%), radial-gradient(ellipse at 100% 95%, #35205e 0, transparent 52%), linear-gradient(135deg, #080e1c, #101d35, #080e1c)' }}
            />
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -z-10"
                style={{
                    backgroundImage: 'linear-gradient(#7195d012 1px, transparent 1px), linear-gradient(90deg, #7195d012 1px, transparent 1px)',
                    backgroundSize: '28px 28px',
                    maskImage: 'linear-gradient(90deg, #000, transparent 50%, #000)'
                }}
            />
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -z-10"
                style={{ background: 'radial-gradient(ellipse at 20% 40%, #2563eb35, transparent 45%), radial-gradient(ellipse at 80% 60%, #7048e830, transparent 40%)' }}
            />

            {/* Static schema traces, inspired by the splash artwork. */}
            <svg
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
                viewBox="0 0 1200 36"
                preserveAspectRatio="xMidYMid slice"
                fill="none"
            >
                <g stroke="#6098ef" strokeWidth="0.75" opacity="0.32">
                    <path d="M250 36H330L350 16H405V7H460 M270 36L294 12H325" />
                    <path d="M490 0L510 20H570L586 4H640 M650 36H705L725 16H790" />
                    <path d="M805 0V12H850L870 32H930 M945 36L970 11H1040" />
                    <rect x="405" y="3" width="55" height="24" rx="3" />
                    <path d="M405 10H460 M412 15H447 M412 20H438" />
                    <rect x="790" y="7" width="48" height="23" rx="3" />
                    <path d="M790 14H838 M797 19H826 M797 24H819" />
                    <g fill="#67e8f9" stroke="none">
                        <circle cx="350" cy="16" r="1.7" />
                        <circle cx="570" cy="20" r="1.7" />
                        <circle cx="725" cy="16" r="1.7" />
                        <circle cx="870" cy="32" r="1.7" />
                    </g>
                </g>
                <g stroke="#818cf8" opacity="0.13">
                    <circle cx="1030" cy="-30" r="65" />
                    <circle cx="1030" cy="-30" r="90" />
                    <circle cx="1030" cy="-30" r="115" />
                </g>
            </svg>
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-px"
                style={{ background: 'linear-gradient(90deg, transparent, #38bdf877 25%, #818cf855 70%, transparent)' }}
            />

            {/* Application branding */}

            <div
                className="
                    relative flex shrink-0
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
                        drop-shadow-[0_0_5px_#22d3ee55]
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
                            tracking-[-0.35px]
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
                                to-cyan-500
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
                            tracking-[0.25em]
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