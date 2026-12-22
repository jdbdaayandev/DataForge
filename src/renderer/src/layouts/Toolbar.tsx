import { Fragment } from 'react'

import {
    PanelLeft,
    Settings,
    Info
} from 'lucide-react'

import ToolbarButton from '@/components/common/ToolbarButton'

import {
    IconButton,
    Separator
} from '@/components/ui'

import {
    toolbarGroups
} from '@/commands/toolbar.config'

import {
    executeCommand,
    getCommand
} from '@/commands/command.registry'

import {
    useWorkspaceStore
} from '@/stores/workspace.store'

// =========================================
// Main application toolbar
// =========================================

export default function Toolbar(): React.JSX.Element {

    const sidebarVisible = useWorkspaceStore(
        state => state.sidebarVisible
    )

    const preferencesCommand = getCommand(
        'app.preferences'
    )

    return (
        <div
            role="toolbar"
            aria-label="Main toolbar"
            className="
                no-drag
                relative
                flex h-[72px] shrink-0
                items-center border-b
                bg-background px-2
            "
        >

            {/* Main toolbar commands */}

            <div
                className="
                    no-drag
                    flex min-w-0 flex-1
                    items-center gap-1
                    overflow-x-auto overflow-y-hidden
                "
            >

                {toolbarGroups.map((group, index) => (

                    <Fragment key={group.id}>

                        {index > 0 && (

                            <Separator
                                orientation="vertical"
                                className="mx-1 my-3"
                            />

                        )}

                        <div
                            className="
                                flex shrink-0
                                items-center gap-0.5
                            "
                        >

                            {group.items.map(item => (

                                <ToolbarButton
                                    key={item.command}
                                    command={item.command}
                                    label={item.label}
                                />

                            ))}

                        </div>

                    </Fragment>

                ))}

            </div>

            {/* Right-side utilities */}

            <div
                className="
                    no-drag
                    ml-2 flex shrink-0
                    items-center gap-1
                "
            >

                <Separator
                    orientation="vertical"
                    className="mr-2 h-8"
                />

                {/* Toggle sidebar */}

                <IconButton
                    icon={PanelLeft}
                    label="Toggle sidebar (Ctrl+B)"
                    active={sidebarVisible}
                    onClick={() => {
                        void executeCommand(
                            'view.toggleSidebar'
                        )
                    }}
                />

                {/* Preferences */}

                <IconButton
                    icon={Settings}
                    label="Preferences"
                    disabled={
                        preferencesCommand.enabled === false
                    }
                    onClick={() => {
                        void executeCommand(
                            'app.preferences'
                        )
                    }}
                />

                {/* About application */}

                <IconButton
                    icon={Info}
                    label="About DataForge Studio"
                    onClick={() => {
                        void executeCommand(
                            'help.about'
                        )
                    }}
                />

            </div>

        </div>
    )
}