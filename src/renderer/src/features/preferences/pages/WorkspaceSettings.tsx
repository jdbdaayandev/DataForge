import {
    useWorkspaceStore,
    SIDEBAR_MIN_WIDTH,
    SIDEBAR_MAX_WIDTH
} from '@/stores/workspace.store'

import {
    usePreferencesStore
} from '../stores/preferences.store'

import PreferenceRow from '../components/PreferenceRow'

import { Button } from '@/components/ui'

export default function WorkspaceSettings():
    React.JSX.Element {

    const sidebarVisible = useWorkspaceStore(
        state => state.sidebarVisible
    )

    const sidebarWidth = useWorkspaceStore(
        state => state.sidebarWidth
    )

    const setSidebarVisible = useWorkspaceStore(
        state => state.setSidebarVisible
    )

    const setSidebarWidth = useWorkspaceStore(
        state => state.setSidebarWidth
    )

    const resetSidebarWidth = useWorkspaceStore(
        state => state.resetSidebarWidth
    )

    const showStatusBar = usePreferencesStore(
        state => state.preferences.workspace.showStatusBar
    )

    const updatePreference = usePreferencesStore(
        state => state.updatePreference
    )

    return (

        <div>

            <PreferenceRow
                title="Database explorer"
                description="Display the database navigation sidebar."
            >

                <input
                    type="checkbox"
                    aria-label="Show database explorer"
                    checked={sidebarVisible}
                    onChange={event => {

                        setSidebarVisible(event.target.checked)
                    }}
                    className="size-4 accent-primary"
                />

            </PreferenceRow>

            <PreferenceRow
                title="Sidebar width"
                description="Adjust the database explorer width."
            >

                <div className="flex items-center gap-2">

                    <input
                        type="range"
                        aria-label="Sidebar width"
                        min={SIDEBAR_MIN_WIDTH}
                        max={SIDEBAR_MAX_WIDTH}
                        step={5}
                        value={sidebarWidth}
                        onChange={event => {

                            setSidebarWidth(
                                Number(event.target.value)
                            )
                        }}
                        className="w-28 accent-primary"
                    />

                    <span className="w-12 text-xs text-muted">

                        {sidebarWidth}px

                    </span>

                </div>

            </PreferenceRow>

            <PreferenceRow
                title="Reset sidebar width"
                description="Restore the default explorer width."
            >

                <Button
                    size="sm"
                    variant="outline"
                    onClick={resetSidebarWidth}
                >

                    Reset

                </Button>

            </PreferenceRow>

            <PreferenceRow
                title="Status bar"
                description="Show connection and workspace information."
            >

                <input
                    type="checkbox"
                    aria-label="Show status bar"
                    checked={showStatusBar}
                    onChange={event => {

                        updatePreference('workspace', {

                            showStatusBar: event.target.checked
                        })
                    }}
                    className="size-4 accent-primary"
                />

            </PreferenceRow>

        </div>
    )
}