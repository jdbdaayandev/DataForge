import { useEffect } from 'react'

import ThemeProvider
    from '@/components/common/ThemeProvider'

import MainLayout
    from '@/layouts/MainLayout'

import WorkspaceLayout
    from '@/layouts/WorkspaceLayout'

import WorkspaceContent
    from '@/features/workspace/components/WorkspaceContent'

import AboutDialog
    from '@/features/about/AboutDialog'

import PreferencesDialog
    from '@/features/preferences/components/PreferencesDialog'

import ConnectionDialog
    from '@/features/connections/components/ConnectionDialog'

import ConnectionPasswordDialog
    from '@/features/connections/components/ConnectionPasswordDialog'

import {
    useConnectionSessions
} from '@/features/connections/hooks/useConnectionSessions'

import {
    useExplorerSync
} from '@/features/explorer/hooks/useExplorerSync'

import {
    useConnectionsStore
} from '@/features/connections/stores/connections.store'

import {
    notify
} from '@/features/notifications/stores/notification.store'

let initialized = false

export default function App(): React.JSX.Element {

    useExplorerSync()

    useConnectionSessions()

    useEffect(() => {

        if (initialized) return

        initialized = true

        notify({

            type: 'info',

            title: 'Welcome to DataForge Studio',

            message: 'Your workspace is ready.'
        })

        void useConnectionsStore
            .getState()
            .loadConnections()

    }, [])

    return (

        <ThemeProvider>

            <MainLayout>

                <WorkspaceLayout>

                    <WorkspaceContent />

                </WorkspaceLayout>

                <AboutDialog />

                <PreferencesDialog />

                <ConnectionDialog />

                <ConnectionPasswordDialog />

            </MainLayout>

        </ThemeProvider>
    )
}