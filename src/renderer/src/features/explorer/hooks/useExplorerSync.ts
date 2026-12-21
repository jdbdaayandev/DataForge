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
    useStructureStore
} from '../stores/structure.store'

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

            const {
                sessions,
                pendingIds
            } = useConnectionSessionStore
                .getState()

            const metadata =
                useMetadataStore
                    .getState()
                    .connections

            const structures =
                useStructureStore
                    .getState()
                    .entries

            const nodes =
                buildExplorerTree(

                    profiles,

                    sessions,

                    metadata,

                    pendingIds,

                    structures
                )

            useExplorerStore
                .getState()
                .setNodes(nodes)
        }

        function expandConnection(
            connectionId: string
        ): void {

            const explorer =
                useExplorerStore.getState()

            if (
                !explorer.expandedIds.includes(
                    connectionId
                )
            ) {

                explorer.toggleExpanded(
                    connectionId
                )
            }
        }

        function loadConnectedProfiles(): void {

            const profiles =
                useConnectionsStore
                    .getState()
                    .connections

            const sessions =
                useConnectionSessionStore
                    .getState()
                    .sessions

            for (const profile of profiles) {

                if (
                    sessions[profile.id]?.status ===
                    'connected'
                ) {

                    void useMetadataStore
                        .getState()
                        .loadDatabases(profile.id)
                }
            }
        }

        const unsubscribeProfiles =
            useConnectionsStore.subscribe(
                (state, previous) => {

                    if (
                        state.connections ===
                        previous.connections
                    ) return

                    const currentIds =
                        new Set(
                            state.connections.map(
                                profile => profile.id
                            )
                        )

                    for (
                        const profile
                        of previous.connections
                    ) {

                        if (
                            !currentIds.has(profile.id)
                        ) {

                            useMetadataStore
                                .getState()
                                .clearConnection(
                                    profile.id
                                )

                            useStructureStore
                                .getState()
                                .clearConnection(
                                    profile.id
                                )
                        }
                    }

                    synchronize()

                    loadConnectedProfiles()
                }
            )

        const unsubscribeSessions =
            useConnectionSessionStore.subscribe(
                (state, previous) => {

                    const ids = new Set([

                        ...Object.keys(
                            state.sessions
                        ),

                        ...Object.keys(
                            previous.sessions
                        )
                    ])

                    for (const id of ids) {

                        const current =
                            state.sessions[id]

                        const old =
                            previous.sessions[id]

                        const wasConnected =
                            old?.status === 'connected'

                        const isConnected =
                            current?.status === 'connected'

                        const newSession =

                            isConnected &&

                            (

                                !wasConnected ||

                                current?.connectedAt !==
                                old?.connectedAt
                            )

                        if (
                            wasConnected &&
                            (!isConnected || newSession)
                        ) {

                            useMetadataStore
                                .getState()
                                .clearConnection(id)

                            useStructureStore
                                .getState()
                                .clearConnection(id)
                        }

                        if (newSession) {

                            synchronize()

                            expandConnection(id)

                            void useMetadataStore
                                .getState()
                                .loadDatabases(id)
                        }
                    }

                    synchronize()
                }
            )

        const unsubscribeMetadata =
            useMetadataStore.subscribe(
                synchronize
            )

        const unsubscribeStructures =
            useStructureStore.subscribe(
                synchronize
            )

        synchronize()

        loadConnectedProfiles()

        return () => {

            unsubscribeProfiles()

            unsubscribeSessions()

            unsubscribeMetadata()

            unsubscribeStructures()
        }

    }, [])
}