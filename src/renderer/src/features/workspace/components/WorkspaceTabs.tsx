import {
    useEffect,
    useRef
} from 'react'

import {
    Plus,
    X
} from 'lucide-react'

import WorkspaceTab from './WorkspaceTab'

import {
    useTabsStore
} from '../stores/tabs.store'

import {
    IconButton
} from '@/components/ui'

export default function WorkspaceTabs():
    React.JSX.Element {

    const tabs = useTabsStore(
        state => state.tabs
    )

    const activeTabId = useTabsStore(
        state => state.activeTabId
    )

    const openQuery = useTabsStore(
        state => state.openQuery
    )

    const closeAllTabs = useTabsStore(
        state => state.closeAllTabs
    )

    const containerRef = useRef<HTMLDivElement>(null)

    useEffect(() => {

        const container = containerRef.current

        if (!container) {
            return
        }

        const active = container.querySelector(
            '[data-active="true"]'
        )

        active?.scrollIntoView({

            behavior: 'instant',

            block: 'nearest',

            inline: 'nearest'
        })

    }, [activeTabId])

    return (

        <div
            className="
                flex h-9 shrink-0
                items-center border-b
                border-border bg-surface
            "
        >

            <div
                ref={containerRef}
                className="
                    flex h-full min-w-0
                    items-center overflow-x-auto
                    overflow-y-hidden
                    [scrollbar-width:none]
                    [&::-webkit-scrollbar]:hidden
                "
            >

                {tabs.map(tab => (

                    <div
                        key={tab.id}
                        data-active={
                            tab.id === activeTabId
                        }
                        className="shrink-0"
                    >

                        <WorkspaceTab tab={tab} />

                    </div>

                ))}

            </div>

            <div className="shrink-0 px-1">

                <IconButton
                    icon={Plus}
                    size="sm"
                    label="New Query"
                    onClick={() => openQuery()}
                />

            </div>

            <div className="flex-1" />

            <div className="shrink-0 px-1">

                <IconButton
                    icon={X}
                    size="sm"
                    label="Close All Tabs"
                    disabled={tabs.length <= 1}
                    onClick={closeAllTabs}
                />

            </div>

        </div>
    )
}