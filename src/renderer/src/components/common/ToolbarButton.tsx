import {
    getCommand,
    executeCommand
} from '@/commands/command.registry'

import type {
    CommandId
} from '@/commands/command.types'

import { cn } from '@/lib/utils'

interface ToolbarButtonProps {
    command: CommandId
    label?: string
    active?: boolean
    className?: string
}

export default function ToolbarButton({
    command: commandId,
    label,
    active = false,
    className
}: ToolbarButtonProps): React.JSX.Element {

    const command = getCommand(commandId)

    const Icon = command.icon

    const disabled = command.enabled === false

    const tooltip = [
        command.label,
        command.shortcut
            ? `(${command.shortcut})`
            : '',
        disabled
            ? '— Not available yet'
            : ''
    ]
        .filter(Boolean)
        .join(' ')

    return (
        <button
            type="button"
            title={tooltip}
            aria-label={command.label}
            disabled={disabled}
            onClick={() => {
                void executeCommand(commandId)
            }}
            className={cn(
                'no-drag',
                'group relative',
                'flex h-14 min-w-16 shrink-0',
                'flex-col items-center justify-center',
                'gap-1.5 rounded-md px-3',
                'select-none transition-colors',
                'enabled:cursor-pointer',

                'enabled:hover:bg-secondary',
                'enabled:active:bg-selection',

                'disabled:opacity-40',

                active &&
                'bg-selection text-selection-text',

                className
            )}
        >

            {Icon && (
                <Icon
                    size={23}
                    strokeWidth={1.6}
                    className={cn(
                        'shrink-0 text-primary',

                        active &&
                        'text-selection-text'
                    )}
                />
            )}

            <span
                className="
                    whitespace-nowrap
                    text-[11px] font-medium
                    leading-none
                "
            >
                {label ?? command.label}
            </span>

        </button>
    )
}