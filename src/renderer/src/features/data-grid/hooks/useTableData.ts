import {
    useCallback,
    useEffect,
    useState
} from 'react'

import type {
    TableDataResult
} from '@shared/types/database.types'

import type {
    ExplorerNode
} from '@/features/explorer/types/explorer.types'

import {
    useConnectionSessionStore
} from '@/features/connections/stores/connection-session.store'

import {
    usePreferencesStore
} from '@/features/preferences/stores/preferences.store'

import { databaseService } from '@/services/database.service'

import {
    normalizePageSize
} from '../utils/data-grid.utils'

interface TableDataState {
    requestKey: string
    result: TableDataResult | null
    isLoading: boolean
    error: string | null
}

export function useTableData(
    node: ExplorerNode,
    enabled = true
) {
    const connectionId = node.connectionId
    const databaseName = node.databaseName
    const schemaName = node.schemaName
    const tableName = node.tableName ?? node.name

    const session = useConnectionSessionStore(
        state => connectionId
            ? state.sessions[connectionId]
            : undefined
    )

    const isPending = useConnectionSessionStore(
        state => connectionId
            ? state.pendingIds.includes(connectionId)
            : false
    )

    const preferredPageSize = usePreferencesStore(
        state => state.preferences.dataGrid.pageSize
    )

    const pageSize = normalizePageSize(
        preferredPageSize
    )

    const isConnected =
        session?.status === 'connected'

    const connectedAt = session?.connectedAt

    const [revision, setRevision] = useState(0)

    const [state, setState] = useState<TableDataState>({
        requestKey: '',
        result: null,
        isLoading: false,
        error: null
    })

    const canLoad = Boolean(
        enabled &&
        connectionId &&
        databaseName &&
        tableName &&
        isConnected &&
        !isPending &&
        (
            node.type === 'table' ||
            node.type === 'view'
        )
    )

    const requestKey = JSON.stringify([
        connectionId,
        databaseName,
        schemaName,
        tableName,
        connectedAt,
        pageSize,
        revision
    ])

    useEffect(() => {
        if (
            !canLoad ||
            !connectionId ||
            !databaseName
        ) {
            return
        }

        let cancelled = false

        const id = connectionId

        const table = {
            databaseName,
            schemaName,
            tableName
        }

        setState({
            requestKey,
            result: null,
            isLoading: true,
            error: null
        })

        async function loadData(): Promise<void> {
            try {
                const result =
                    await databaseService.data.table(
                        id,
                        table,
                        {
                            page: 1,
                            pageSize
                        }
                    )

                if (cancelled) {
                    return
                }

                setState({
                    requestKey,
                    result,
                    isLoading: false,
                    error: null
                })
            } catch (error) {
                if (cancelled) {
                    return
                }

                setState({
                    requestKey,
                    result: null,
                    isLoading: false,
                    error: error instanceof Error
                        ? error.message
                        : 'Unable to retrieve table records.'
                })
            }
        }

        void loadData()

        return () => {
            cancelled = true
        }
    }, [
        canLoad,
        connectionId,
        databaseName,
        schemaName,
        tableName,
        connectedAt,
        pageSize,
        requestKey
    ])

    const refresh = useCallback(() => {
        setRevision(previous => previous + 1)
    }, [])

    const isCurrent =
        canLoad &&
        state.requestKey === requestKey

    return {
        result: isCurrent
            ? state.result
            : null,

        isLoading:
            canLoad &&
            (
                !isCurrent ||
                state.isLoading
            ),

        error: isCurrent
            ? state.error
            : null,

        isConnected,
        isPending,
        pageSize,
        requestKey,
        refresh
    }
}