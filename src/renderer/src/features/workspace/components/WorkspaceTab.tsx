import { X } from 'lucide-react'

import type {
    WorkspaceTab as WorkspaceTabType
} from '../types/tab.types'

import {
    getTabIcon,
    getTabDescription
} from '../utils/tab.utils'

import {
    useTabsStore
} from '../stores/tabs.store'

import { cn } from '@/lib/utils'

interface WorkspaceTabProps {
    tab: WorkspaceTabType
}

export default function WorkspaceTab({

    tab

}: WorkspaceTabProps): React.JSX.Element {

    const active = useTabsStore(

        state => state.activeTabId === tab.id
    )

    const setActiveTab = useTabsStore(
        state => state.setActiveTab
    )

    const closeTab = useTabsStore(
        state => state.closeTab
    )

    const openContextMenu = useTabsStore(
        state => state.openContextMenu
    )

    const Icon = getTabIcon(tab)

    return (

        <div
            className={cn(

                'group relative flex h-9',
                'max-w-56 shrink-0 items-center',
                'gap-1 border-r border-border px-2',
                'select-none',

                active
                    ? 'bg-background text-foreground'
                    : 'bg-surface text-muted hover:bg-secondary'
            )}

            onContextMenu={event => {

                event.preventDefault()

                openContextMenu(
                    tab.id,
                    event.clientX,
                    event.clientY
                )
            }}

            onAuxClick={event => {

                if (
                    event.button === 1 &&
                    tab.closable
                ) {

                    event.preventDefault()

                    closeTab(tab.id)
                }
            }}
        >

            {active && (

                <div
                    className="
                        absolute inset-x-0 top-0
                        h-0.5 bg-primary
                    "
                />

            )}

            <button
                type="button"
                aria-pressed={active}
                title={getTabDescription(tab)}
                onClick={() => setActiveTab(tab.id)}
                className="
                    flex h-full min-w-0
                    flex-1 items-center gap-2
                    px-1 text-xs
                "
            >

                <Icon
                    size={15}
                    strokeWidth={1.75}
                    className={cn(

                        'shrink-0',

                        active && 'text-primary'
                    )}
                />

                <span className="truncate">

                    {tab.title}

                </span>

            </button>

            {tab.closable && (

                <button
                    type="button"
                    title={`Close ${tab.title}`}
                    aria-label={`Close ${tab.title}`}
                    onClick={() => closeTab(tab.id)}
                    className="
                        flex size-5 shrink-0
                        items-center justify-center
                        rounded hover:bg-secondary
                    "
                >

                    {tab.dirty ? (

                        <>

                            <span
                                className="
                                    size-2 rounded-full
                                    bg-warning
                                    group-hover:hidden
                                "
                            />

                            <X
                                size={13}
                                className="
                                    hidden group-hover:block
                                "
                            />

                        </>

                    ) : (

                        <X size={13} />

                    )}

                </button>

            )}

        </div>
    )
}