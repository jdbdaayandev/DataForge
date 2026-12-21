import {
    Settings,
    Palette,
    PanelLeft,
    FileCode,
    Table2,
    Database,
    Shield,
    Keyboard
} from 'lucide-react'

import type { LucideIcon } from 'lucide-react'

import {
    Dialog,
    Button
} from '@/components/ui'

import {
    usePreferencesStore
} from '../stores/preferences.store'

import {
    useThemeStore
} from '@/stores/theme.store'

import {
    useWorkspaceStore
} from '@/stores/workspace.store'

import {
    useNotificationStore
} from '@/features/notifications/stores/notification.store'

import type {
    PreferenceCategory
} from '../types/preferences.types'

import GeneralSettings from '../pages/GeneralSettings'
import AppearanceSettings from '../pages/AppearanceSettings'
import WorkspaceSettings from '../pages/WorkspaceSettings'
import EditorSettings from '../pages/EditorSettings'
import DataGridSettings from '../pages/DataGridSettings'
import DatabaseSettings from '../pages/DatabaseSettings'
import SecuritySettings from '../pages/SecuritySettings'
import ShortcutSettings from '../pages/ShortcutSettings'

import { cn } from '@/lib/utils'

interface CategoryItem {
    id: PreferenceCategory
    label: string
    description: string
    icon: LucideIcon
}

const categories: CategoryItem[] = [

    {
        id: 'general',
        label: 'General',
        description: 'Application information and general settings.',
        icon: Settings
    },

    {
        id: 'appearance',
        label: 'Appearance',
        description: 'Customize your application interface.',
        icon: Palette
    },

    {
        id: 'workspace',
        label: 'Workspace',
        description: 'Manage your workspace layout.',
        icon: PanelLeft
    },

    {
        id: 'editor',
        label: 'SQL Editor',
        description: 'Configure your SQL editing experience.',
        icon: FileCode
    },

    {
        id: 'dataGrid',
        label: 'Data Grid',
        description: 'Customize how database records are displayed.',
        icon: Table2
    },

    {
        id: 'database',
        label: 'Database',
        description: 'Configure database connection defaults.',
        icon: Database
    },

    {
        id: 'security',
        label: 'Security',
        description: 'Application security and credential protection.',
        icon: Shield
    },

    {
        id: 'shortcuts',
        label: 'Shortcuts',
        description: 'Available application keyboard shortcuts.',
        icon: Keyboard
    }
]

function renderSettings(
    category: PreferenceCategory
): React.JSX.Element {

    switch (category) {

        case 'general':
            return <GeneralSettings />

        case 'appearance':
            return <AppearanceSettings />

        case 'workspace':
            return <WorkspaceSettings />

        case 'editor':
            return <EditorSettings />

        case 'dataGrid':
            return <DataGridSettings />

        case 'database':
            return <DatabaseSettings />

        case 'security':
            return <SecuritySettings />

        case 'shortcuts':
            return <ShortcutSettings />
    }
}

export default function PreferencesDialog():
    React.JSX.Element {

    const open = usePreferencesStore(
        state => state.open
    )

    const category = usePreferencesStore(
        state => state.category
    )

    const setCategory = usePreferencesStore(
        state => state.setCategory
    )

    const closePreferences = usePreferencesStore(
        state => state.closePreferences
    )

    const resetPreferences = usePreferencesStore(
        state => state.resetPreferences
    )

    const activeCategory = categories.find(
        item => item.id === category
    )

    function handleReset(): void {

        if (!window.confirm(
            'Reset all application preferences to their defaults?'
        )) {
            return
        }

        resetPreferences()

        useThemeStore
            .getState()
            .setTheme('system')

        const workspace = useWorkspaceStore.getState()

        workspace.setSidebarVisible(true)

        workspace.resetSidebarWidth()

        workspace.setStatusMessage('Preferences reset')

        useNotificationStore.getState().notify({

            type: 'info',

            title: 'Preferences reset',

            message: 'Default application settings restored.'
        })
    }

    return (

        <Dialog
            open={open}
            title="Preferences"
            description="Customize DataForge Studio."
            onClose={closePreferences}
            className="w-[800px] max-w-[calc(100vw-32px)]"
            footer={

                <div className="flex w-full items-center gap-2">

                    <span className="flex-1 text-[11px] text-muted">

                        Changes are saved automatically.

                    </span>

                    <Button
                        variant="outline"
                        onClick={handleReset}
                    >

                        Reset Defaults

                    </Button>

                    <Button onClick={closePreferences}>

                        Done

                    </Button>

                </div>
            }
        >

            <div
                className="
                    flex h-[430px] max-h-[calc(100vh-190px)]
                    min-h-0 overflow-hidden rounded-lg
                    border border-border
                "
            >

                {/* Settings navigation */}

                <aside
                    className="
                        w-44 shrink-0 overflow-y-auto
                        border-r border-border
                        bg-sidebar p-2
                    "
                >

                    {categories.map(item => {

                        const Icon = item.icon

                        return (

                            <button
                                key={item.id}
                                type="button"
                                aria-current={
                                    category === item.id
                                        ? 'page'
                                        : undefined
                                }
                                onClick={() => setCategory(item.id)}
                                className={cn(

                                    'mb-1 flex h-9 w-full',
                                    'items-center gap-2 rounded-md',
                                    'px-3 text-left text-xs',

                                    category === item.id

                                        ? 'bg-selection text-selection-text'

                                        : 'text-muted hover:bg-secondary'
                                )}
                            >

                                <Icon
                                    size={16}
                                    strokeWidth={1.75}
                                />

                                {item.label}

                            </button>

                        )
                    })}

                </aside>

                {/* Active settings page */}

                <section
                    key={category}
                    className="
                        min-w-0 flex-1
                        overflow-y-auto p-5
                    "
                >

                    <header
                        className="
                            mb-5 border-b border-border pb-4
                        "
                    >

                        <h2 className="text-lg font-semibold">

                            {activeCategory?.label}

                        </h2>

                        <p className="mt-1 text-xs text-muted">

                            {activeCategory?.description}

                        </p>

                    </header>

                    {renderSettings(category)}

                </section>

            </div>

        </Dialog>
    )
}