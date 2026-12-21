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

interface PaginationState {
    contextKey: string
    page: number
    pageSize: number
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

    const defaultPageSize = normalizePageSize(
        preferredPageSize
    )

    const isConnected =
        session?.status === 'connected'

    const connectedAt = session?.connectedAt

    const contextKey = JSON.stringify([
        connectionId,
        databaseName,
        schemaName,
        tableName,
        connectedAt,
        defaultPageSize
    ])

    const [pagination, setPagination] =
        useState<PaginationState>({
            contextKey,
            page: 1,
            pageSize: defaultPageSize
        })

    const currentPagination =
        pagination.contextKey === contextKey
            ? pagination
            : {
                contextKey,
                page: 1,
                pageSize: defaultPageSize
            }

    const { page, pageSize } = currentPagination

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
        contextKey,
        page,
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
                            page,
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
        page,
        pageSize,
        requestKey
    ])

    const isCurrent =
        canLoad &&
        state.requestKey === requestKey

    const result = isCurrent
        ? state.result
        : null

    const isLoading =
        canLoad &&
        (
            !isCurrent ||
            state.isLoading
        )

    const error = isCurrent
        ? state.error
        : null

    const canGoPrevious =
        canLoad &&
        !isLoading &&
        page > 1

    const canGoNext =
        canLoad &&
        !isLoading &&
        result?.hasNextPage === true

    const refresh = useCallback(() => {
        setRevision(previous => previous + 1)
    }, [])

    const goToPage = useCallback(
        (targetPage: number): void => {
            if (
                !canLoad ||
                isLoading ||
                !Number.isSafeInteger(targetPage) ||
                targetPage < 1
            ) {
                return
            }

            const offset =
                (targetPage - 1) * pageSize

            if (!Number.isSafeInteger(offset)) {
                return
            }

            setPagination({
                contextKey,
                page: targetPage,
                pageSize
            })
        },
        [
            canLoad,
            isLoading,
            contextKey,
            pageSize
        ]
    )

    const firstPage = useCallback(() => {
        if (canGoPrevious) {
            goToPage(1)
        }
    }, [canGoPrevious, goToPage])

    const previousPage = useCallback(() => {
        if (canGoPrevious) {
            goToPage(page - 1)
        }
    }, [
        canGoPrevious,
        goToPage,
        page
    ])

    const nextPage = useCallback(() => {
        if (canGoNext) {
            goToPage(page + 1)
        }
    }, [
        canGoNext,
        goToPage,
        page
    ])

    const changePageSize = useCallback(
        (size: number): void => {
            if (!canLoad || isLoading) {
                return
            }

            setPagination({
                contextKey,
                page: 1,
                pageSize: normalizePageSize(size)
            })
        },
        [
            canLoad,
            isLoading,
            contextKey
        ]
    )

    return {
        result,
        isLoading,
        error,
        isConnected,
        isPending,

        page,
        pageSize,

        canGoPrevious,
        canGoNext,

        requestKey,

        refresh,
        goToPage,
        firstPage,
        previousPage,
        nextPage,
        changePageSize
    }
}