import { useEffect } from 'react'

import {
    databaseService
} from '@/services/database.service'

import {
    useConnectionSessionStore
} from '../stores/connection-session.store'

import {
    notify
} from '@/features/notifications/stores/notification.store'

export function useConnectionSessions(): void {

    useEffect(() => {

        const unsubscribe =
            databaseService.connection.onStatusChanged(
                session => {

                    const store =
                        useConnectionSessionStore.getState()

                    const previous =
                        store.sessions[session.connectionId]

                    store.updateSession(session)

                    if (
                        previous?.status === 'connected' &&
                        session.status === 'error'
                    ) {

                        notify({

                            type: 'warning',

                            title: 'Database connection lost',

                            message:
                                `${session.name} is no longer connected.`
                        })
                    }
                }
            )

        void useConnectionSessionStore
            .getState()
            .loadSessions()

        return () => {

            unsubscribe()
        }

    }, [])
}