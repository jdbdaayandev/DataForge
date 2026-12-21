import { useEffect } from 'react'

import {
    useConnectionsStore
} from '@/features/connections/stores/connections.store'

import {
    useConnectionSessionStore
} from '@/features/connections/stores/connection-session.store'

import {
    useExplorerStore
} from '../stores/explorer.store'

import {
    useMetadataStore
} from '../stores/metadata.store'

import {
    buildExplorerTree
} from '../utils/metadata.utils'

export function useExplorerSync(): void {

    useEffect(() => {

        function synchronize(): void {

            const profiles =
                useConnectionsStore
                    .getState()
                    .connections

            const { sessions, pendingIds } =
                useConnectionSessionStore.getState()

            const metadata =
                useMetadataStore
                    .getState()
                    .connections

            useExplorerStore
                .getState()
                .setNodes(

                    buildExplorerTree(
                        profiles,
                        sessions,
                        metadata,
                        pendingIds
                    )
                )
        }

        const unsubscribeProfiles =
            useConnectionsStore.subscribe(
                (state, previous) => {

                    if (
                        state.connections ===
                        previous.connections
                    ) return

                    const ids = new Set(
                        state.connections.map(
                            profile => profile.id
                        )
                    )

                    for (
                        const id of Object.keys(
                            useMetadataStore
                                .getState()
                                .connections
                        )
                    ) {

                        if (!ids.has(id)) {

                            useMetadataStore
                                .getState()
                                .clearConnection(id)
                        }
                    }

                    synchronize()
                }
            )

        const unsubscribeSessions =
            useConnectionSessionStore.subscribe(
                (state, previous) => {

                    const ids = new Set([

                        ...Object.keys(state.sessions),

                        ...Object.keys(previous.sessions)
                    ])

                    for (const id of ids) {

                        const currentStatus =
                            state.sessions[id]?.status

                        const previousStatus =
                            previous.sessions[id]?.status

                        if (
                            currentStatus === 'connected' &&
                            previousStatus !== 'connected'
                        ) {

                            synchronize()

                            const explorer =
                                useExplorerStore.getState()

                            if (
                                !explorer.expandedIds.includes(id)
                            ) {

                                explorer.toggleExpanded(id)
                            }

                            void useMetadataStore
                                .getState()
                                .loadDatabases(id)
                        }

                        if (
                            previousStatus === 'connected' &&
                            currentStatus !== 'connected'
                        ) {

                            useMetadataStore
                                .getState()
                                .clearConnection(id)
                        }
                    }

                    synchronize()
                }
            )

        const unsubscribeMetadata =
            useMetadataStore.subscribe(
                synchronize
            )

        synchronize()

        const sessions =
            useConnectionSessionStore
                .getState()
                .sessions

        for (const session of Object.values(sessions)) {

            if (session.status === 'connected') {

                void useMetadataStore
                    .getState()
                    .loadDatabases(
                        session.connectionId
                    )
            }
        }

        return () => {

            unsubscribeProfiles()

            unsubscribeSessions()

            unsubscribeMetadata()
        }

    }, [])
}