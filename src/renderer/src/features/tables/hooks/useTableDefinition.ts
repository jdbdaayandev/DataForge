import {
    useState,
    useEffect,
    useCallback
} from 'react'

import type {
    ExplorerNode
} from '@/features/explorer/types/explorer.types'

import {
    useConnectionSessionStore
} from '@/features/connections/stores/connection-session.store'

import {
    tableDefinitionService
} from '../services/table-definition.service'

interface DefinitionState {

    requestKey: string

    sql: string

    isLoading: boolean

    error: string | null
}

export function useTableDefinition(
    node: ExplorerNode
) {

    const connectionId =
        node.connectionId

    const session =
        useConnectionSessionStore(
            state => connectionId
                ? state.sessions[connectionId]
                : undefined
        )

    const isPending =
        useConnectionSessionStore(
            state => connectionId
                ? state.pendingIds.includes(
                    connectionId
                )
                : false
        )

    const isConnected =
        session?.status === 'connected'

    const [revision, setRevision] =
        useState(0)

    const [state, setState] =
        useState<DefinitionState>({
            requestKey: '',
            sql: '',
            isLoading: false,
            error: null
        })

    const requestKey = JSON.stringify([
        node.id,
        node.connectionId,
        node.databaseName,
        node.tableName ?? node.name,
        node.engine,
        node.type,
        session?.connectedAt,
        revision
    ])

    const canLoad =
        isConnected &&
        !isPending &&
        Boolean(
            connectionId &&
            node.databaseName
        )

    useEffect(() => {

        if (!canLoad) {
            return
        }

        let cancelled = false

        setState({
            requestKey,
            sql: '',
            isLoading: true,
            error: null
        })

        async function load(): Promise<void> {

            try {

                const sql =
                    await tableDefinitionService
                        .getDefinition(node)

                if (cancelled) {
                    return
                }

                setState({
                    requestKey,
                    sql,
                    isLoading: false,
                    error: null
                })

            } catch (error) {

                if (cancelled) {
                    return
                }

                setState({
                    requestKey,
                    sql: '',
                    isLoading: false,
                    error:
                        error instanceof Error
                            ? error.message
                            : 'Unable to load SQL definition.'
                })
            }
        }

        void load()

        return () => {
            cancelled = true
        }

    }, [
        canLoad,
        requestKey,
        node
    ])

    const refresh = useCallback(() => {

        setRevision(
            previous => previous + 1
        )

    }, [])

    const isCurrent =
        canLoad &&
        state.requestKey === requestKey

    return {

        sql:
            isCurrent
                ? state.sql
                : '',

        isLoading:
            canLoad &&
            (
                !isCurrent ||
                state.isLoading
            ),

        error:
            isCurrent
                ? state.error
                : null,

        isConnected,

        isPending,

        refresh
    }
}