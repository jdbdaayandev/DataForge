import type { ReactNode } from 'react'

import TitleBar from './TitleBar'
import MenuBar from './MenuBar'
import Toolbar from './Toolbar'
import StatusBar from './StatusBar'

import {
    useKeyboardShortcuts
} from '@/hooks/useKeyboardShortcuts'

import {
    useUnsavedChanges
} from '@/hooks/useUnsavedChanges'

import {
    usePreferences
} from '@/hooks/usePreferences'

import {
    usePreferencesStore
} from '@/features/preferences/stores/preferences.store'

interface MainLayoutProps {
    children: ReactNode
}

export default function MainLayout({

    children

}: MainLayoutProps): React.JSX.Element {

    useKeyboardShortcuts()

    useUnsavedChanges()

    usePreferences()

    const showStatusBar = usePreferencesStore(

        state => state.preferences.workspace.showStatusBar
    )

    return (

        <div
            className="
                flex h-screen w-full
                flex-col overflow-hidden
                bg-background text-foreground
            "
        >

            <TitleBar />

            <MenuBar />

            <Toolbar />

            <main
                className="
                    min-h-0 min-w-0
                    flex-1 overflow-hidden
                "
            >

                {children}

            </main>

            {showStatusBar && <StatusBar />}

        </div>
    )
}