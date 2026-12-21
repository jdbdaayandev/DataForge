import WorkspaceTabs from './WorkspaceTabs'

import TabContextMenu from './TabContextMenu'

import HomePage from '../pages/HomePage'

import TablePage from '../pages/TablePage'

import QueryPage from '../pages/QueryPage'

import ObjectPage from '../pages/ObjectPage'

import {
    useTabsStore
} from '../stores/tabs.store'

import type {
    WorkspaceTab
} from '../types/tab.types'

function renderTab(
    tab: WorkspaceTab
): React.JSX.Element {

    switch (tab.type) {

        case 'home':

            return <HomePage />

        case 'table':

            return <TablePage tab={tab} />

        case 'query':

            return <QueryPage tab={tab} />

        case 'object':

            return <ObjectPage tab={tab} />
    }
}

export default function WorkspaceContent():
    React.JSX.Element {

    const tabs = useTabsStore(
        state => state.tabs
    )

    const activeTabId = useTabsStore(
        state => state.activeTabId
    )

    return (

        <div
            className="
                flex h-full min-h-0 min-w-0
                flex-col overflow-hidden
            "
        >

            <WorkspaceTabs />

            <div
                className="
                    relative min-h-0 min-w-0
                    flex-1 overflow-hidden
                "
            >

                {tabs.map(tab => (

                    <div
                        key={tab.id}
                        hidden={tab.id !== activeTabId}
                        className="h-full w-full"
                    >

                        {renderTab(tab)}

                    </div>

                ))}

            </div>

            <TabContextMenu />

        </div>
    )
}