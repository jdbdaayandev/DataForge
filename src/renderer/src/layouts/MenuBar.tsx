import {
    useEffect,
    useRef,
    useState
} from 'react'

import { Check } from 'lucide-react'

import {
    applicationMenus
} from '@/commands/menu.config'

import {
    getCommand,
    executeCommand
} from '@/commands/command.registry'

import type {
    CommandId
} from '@/commands/command.types'

import { useThemeStore } from '@/stores/theme.store'
import { useWorkspaceStore } from '@/stores/workspace.store'

import { cn } from '@/lib/utils'

export default function MenuBar(): React.JSX.Element {

    const [activeMenu, setActiveMenu] =
        useState<string | null>(null)

    const menuRef = useRef<HTMLElement>(null)

    const theme = useThemeStore(
        state => state.theme
    )

    const sidebarVisible = useWorkspaceStore(
        state => state.sidebarVisible
    )

    useEffect(() => {

        function handleMouseDown(event: MouseEvent): void {

            if (
                event.target instanceof Node &&
                !menuRef.current?.contains(event.target)
            ) {
                setActiveMenu(null)
            }
        }

        function handleKeyDown(event: KeyboardEvent): void {

            if (event.key === 'Escape') {
                setActiveMenu(null)
            }
        }

        document.addEventListener(
            'mousedown',
            handleMouseDown
        )

        document.addEventListener(
            'keydown',
            handleKeyDown
        )

        return () => {

            document.removeEventListener(
                'mousedown',
                handleMouseDown
            )

            document.removeEventListener(
                'keydown',
                handleKeyDown
            )
        }

    }, [])

    function isChecked(id: CommandId): boolean {

        switch (id) {

            case 'view.lightTheme':
                return theme === 'light'

            case 'view.darkTheme':
                return theme === 'dark'

            case 'view.systemTheme':
                return theme === 'system'

            case 'view.toggleSidebar':
                return sidebarVisible

            default:
                return false
        }
    }

    function handleCommand(id: CommandId): void {

        setActiveMenu(null)

        void executeCommand(id)
    }

    return (
        <nav
            ref={menuRef}
            aria-label="Application menu"
            className="
                no-drag
                relative z-40
                flex h-8 shrink-0
                select-none items-center
                border-b bg-surface px-1
            "
        >

            {applicationMenus.map(menu => {

                const isOpen =
                    activeMenu === menu.label

                return (
                    <div
                        key={menu.label}
                        className="no-drag relative"
                    >

                        {/* Top-level menu button */}

                        <button
                            type="button"
                            aria-haspopup="true"
                            aria-expanded={isOpen}
                            onClick={() => {

                                setActiveMenu(
                                    isOpen
                                        ? null
                                        : menu.label
                                )
                            }}
                            onMouseEnter={() => {

                                if (activeMenu !== null) {
                                    setActiveMenu(menu.label)
                                }
                            }}
                            className={cn(
                                'no-drag',
                                'h-7 rounded px-3 text-xs',
                                'cursor-pointer',
                                'hover:bg-secondary',

                                isOpen &&
                                'bg-selection text-selection-text'
                            )}
                        >
                            {menu.label}
                        </button>

                        {/* Dropdown menu */}

                        {isOpen && (

                            <div
                                className="
                                    no-drag
                                    absolute left-0 top-full
                                    z-50 mt-1 min-w-64
                                    rounded-md border
                                    bg-background p-1
                                    shadow-lg
                                "
                            >

                                {menu.items.map((item, index) => {

                                    if (item.type === 'separator') {

                                        return (
                                            <div
                                                key={`separator-${index}`}
                                                role="separator"
                                                className="my-1 h-px bg-border"
                                            />
                                        )
                                    }

                                    const command =
                                        getCommand(item.command)

                                    const Icon = command.icon

                                    const checked =
                                        isChecked(command.id)

                                    return (
                                        <button
                                            key={command.id}
                                            type="button"
                                            disabled={
                                                command.enabled === false
                                            }
                                            onClick={() => {
                                                handleCommand(command.id)
                                            }}
                                            className={cn(
                                                'no-drag',
                                                'flex w-full items-center gap-2',
                                                'rounded px-2 py-1.5',
                                                'text-left text-xs',
                                                'enabled:cursor-pointer',
                                                'enabled:hover:bg-secondary',
                                                'disabled:cursor-not-allowed',
                                                'disabled:opacity-40'
                                            )}
                                        >

                                            {/* Command icon */}

                                            <span
                                                className="
                                                    flex size-4 shrink-0
                                                    items-center justify-center
                                                "
                                            >

                                                {Icon && (
                                                    <Icon
                                                        size={14}
                                                        strokeWidth={1.75}
                                                    />
                                                )}

                                            </span>

                                            {/* Command label */}

                                            <span className="flex-1 whitespace-nowrap">
                                                {command.label}
                                            </span>

                                            {/* Checked state */}

                                            {checked && (
                                                <Check
                                                    size={13}
                                                    className="text-primary"
                                                />
                                            )}

                                            {/* Keyboard shortcut */}

                                            {command.shortcut && (
                                                <span
                                                    className="
                                                        ml-4 whitespace-nowrap
                                                        text-[10px] text-muted
                                                    "
                                                >
                                                    {command.shortcut}
                                                </span>
                                            )}

                                        </button>
                                    )
                                })}

                            </div>
                        )}

                    </div>
                )
            })}

        </nav>
    )
}