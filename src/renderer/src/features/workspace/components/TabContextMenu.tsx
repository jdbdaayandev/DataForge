import {
    useEffect,
    useLayoutEffect,
    useRef
} from 'react'

import { createPortal } from 'react-dom'

import {
    X,
    XCircle,
    PanelTopClose
} from 'lucide-react'

import {
    useTabsStore
} from '../stores/tabs.store'

export default function TabContextMenu():
    React.JSX.Element | null {

    const contextMenu = useTabsStore(
        state => state.contextMenu
    )

    const tabs = useTabsStore(
        state => state.tabs
    )

    const close = useTabsStore(
        state => state.closeContextMenu
    )

    const closeTab = useTabsStore(
        state => state.closeTab
    )

    const closeOtherTabs = useTabsStore(
        state => state.closeOtherTabs
    )

    const closeAllTabs = useTabsStore(
        state => state.closeAllTabs
    )

    const menuRef = useRef<HTMLDivElement>(null)

    useLayoutEffect(() => {

        const menu = menuRef.current

        if (!menu || !contextMenu) {
            return
        }

        const rect = menu.getBoundingClientRect()

        menu.style.left = `${Math.max(

            4,

            Math.min(
                contextMenu.x,
                window.innerWidth - rect.width - 4
            )

        )}px`

        menu.style.top = `${Math.max(

            4,

            Math.min(
                contextMenu.y,
                window.innerHeight - rect.height - 4
            )

        )}px`

    }, [contextMenu])

    useEffect(() => {

        if (!contextMenu) {
            return
        }

        function handlePointerDown(
            event: PointerEvent
        ): void {

            if (
                event.target instanceof Node &&
                !menuRef.current?.contains(event.target)
            ) {
                close()
            }
        }

        function handleKeyDown(
            event: KeyboardEvent
        ): void {

            if (event.key === 'Escape') {
                close()
            }
        }

        document.addEventListener(
            'pointerdown',
            handlePointerDown
        )

        document.addEventListener(
            'keydown',
            handleKeyDown
        )

        window.addEventListener('blur', close)

        window.addEventListener('resize', close)

        return () => {

            document.removeEventListener(
                'pointerdown',
                handlePointerDown
            )

            document.removeEventListener(
                'keydown',
                handleKeyDown
            )

            window.removeEventListener('blur', close)

            window.removeEventListener('resize', close)
        }

    }, [contextMenu, close])

    if (!contextMenu) {
        return null
    }

    const tab = tabs.find(
        item => item.id === contextMenu.tabId
    )

    if (!tab) {
        return null
    }

    const items = [

        {
            label: 'Close Tab',
            icon: X,
            shortcut: 'Ctrl+W',
            disabled: !tab.closable,
            action: () => closeTab(tab.id)
        },

        {
            label: 'Close Other Tabs',
            icon: PanelTopClose,
            disabled: !tabs.some(
                item => item.closable && item.id !== tab.id
            ),
            action: () => closeOtherTabs(tab.id)
        },

        {
            label: 'Close All Tabs',
            icon: XCircle,
            disabled: tabs.length <= 1,
            action: closeAllTabs
        }
    ]

    return createPortal(

        <div
            ref={menuRef}
            className="
                fixed z-[110] min-w-56
                rounded-md border border-border
                bg-background p-1 shadow-xl
            "
        >

            {items.map(item => {

                const Icon = item.icon

                return (

                    <button
                        key={item.label}
                        type="button"
                        disabled={item.disabled}
                        onClick={() => {

                            close()

                            item.action()
                        }}
                        className="
                            flex w-full items-center gap-2
                            rounded px-2 py-2 text-left
                            text-xs enabled:hover:bg-secondary
                            disabled:opacity-40
                        "
                    >

                        <Icon size={14} />

                        <span className="flex-1">

                            {item.label}

                        </span>

                        {item.shortcut && (

                            <span className="text-[10px] text-muted">

                                {item.shortcut}

                            </span>

                        )}

                    </button>
                )
            })}

        </div>,

        document.body
    )
}