import {
    useCallback,
    useLayoutEffect,
    useState
} from 'react'

import type {
    TableDataResult
} from '@shared/types/database.types'

import type { TableFilter } from '@shared/types/table-filter.types'

import type { TableSortColumn } from '@shared/types/table-sort.types'

import type {
    ExplorerNode
} from '@/features/explorer/types/explorer.types'

import {
    useConnectionSessionStore
} from '@/features/connections/stores/connection-session.store'

import {
    usePreferencesStore
} from '@/features/preferences/stores/preferences.store'

import {
    databaseService
} from '@/services/database.service'

import {
    normalizePageSize
} from '../utils/data-grid.utils'

// =========================================
// Types
// =========================================

interface TableDataState {

    requestKey: string

    result: TableDataResult | null

    snapshotId: string | null

    loadedConnectedAt: number | null

    isLoading: boolean

    error: string | null
}

const EMPTY_FILTER: TableFilter = { match: 'all', conditions: [] }

const FILTER_OPERATORS = new Set([
    'eq', 'ne', 'gt', 'gte', 'lt', 'lte',
    'contains', 'startsWith', 'endsWith', 'isNull', 'isNotNull'
])

const EMPTY_SORT: TableSortColumn[] = []

interface PaginationState {

    contextKey: string

    page: number

    pageSize: number

    sort: TableSortColumn[]

    filter: TableFilter
}

// =========================================
// Table data hook
// =========================================

export function useTableData(
    node: ExplorerNode,
    enabled = true
) {

    const connectionId = node.connectionId

    const databaseName = node.databaseName

    const schemaName = node.schemaName

    const tableName = node.tableName ?? node.name

    // -------------------------------------
    // Connection session
    // -------------------------------------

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

    const isConnected =
        session?.status === 'connected'

    const connectedAt =
        session?.connectedAt

    const hasValidSession =

        typeof connectedAt === 'number' &&

        Number.isSafeInteger(connectedAt) &&

        connectedAt > 0

    // -------------------------------------
    // Preferences
    // -------------------------------------

    const preferredPageSize = usePreferencesStore(
        state => state.preferences.dataGrid.pageSize
    )

    const defaultPageSize = normalizePageSize(
        preferredPageSize
    )

    // -------------------------------------
    // Context identity
    // -------------------------------------

    const contextKey = JSON.stringify([
        connectionId,
        databaseName,
        schemaName,
        tableName,
        connectedAt,
        defaultPageSize
    ])

    // -------------------------------------
    // Pagination
    // -------------------------------------

    const [pagination, setPagination] =
        useState<PaginationState>({
            contextKey,
            page: 1,
            pageSize: defaultPageSize,
            sort: EMPTY_SORT,
            filter: EMPTY_FILTER
        })

    const currentPagination: PaginationState =
        pagination.contextKey === contextKey

            ? pagination

            : {
                contextKey,
                page: 1,
                pageSize: defaultPageSize,
                sort: EMPTY_SORT,
                filter: EMPTY_FILTER
            }

    const { page, pageSize, sort, filter } =
        currentPagination

    const [revision, setRevision] =
        useState('initial')

    // -------------------------------------
    // Table data state
    // -------------------------------------

    const [state, setState] =
        useState<TableDataState>({

            requestKey: '',

            result: null,

            snapshotId: null,

            loadedConnectedAt: null,

            isLoading: false,

            error: null
        })

    // -------------------------------------
    // Loading eligibility
    // -------------------------------------

    const canLoad = Boolean(

        enabled &&

        connectionId &&

        databaseName &&

        tableName &&

        isConnected &&

        hasValidSession &&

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
        sort,
        filter,
        revision
    ])

    // -------------------------------------
    // Retrieve table records
    // -------------------------------------

    useLayoutEffect(() => {

        if (
            !canLoad ||
            !connectionId ||
            !databaseName ||
            typeof connectedAt !== 'number'
        ) {
            setState({
                requestKey,
                result: null,
                snapshotId: null,
                loadedConnectedAt: null,
                isLoading: false,
                error: null
            })
            return
        }

        let cancelled = false

        const id = connectionId

        // Capture the session before loading.

        const expectedConnectedAt =
            connectedAt

        const table = {
            databaseName,
            schemaName,
            tableName
        }

        setState({

            requestKey,

            result: null,

            snapshotId: null,

            loadedConnectedAt: null,

            isLoading: true,

            error: null
        })

        // ---------------------------------
        // Verify current session
        // ---------------------------------

        function isSessionCurrent(): boolean {

            const store =
                useConnectionSessionStore.getState()

            const currentSession =
                store.sessions[id]

            return (

                currentSession?.status === 'connected' &&

                currentSession.connectedAt ===
                    expectedConnectedAt &&

                !store.pendingIds.includes(id)
            )
        }

        async function loadData(): Promise<void> {

            try {

                const result =
                    await databaseService.data.table(
                        id,
                        table,
                        {
                            page,
                            pageSize,
                            sort,
                            filter
                        }
                    )

                if (cancelled) {
                    return
                }

                // Reject results belonging to an
                // outdated database session.

                if (!isSessionCurrent()) {

                    setState({

                        requestKey,

                        result: null,

                        snapshotId: null,

                        loadedConnectedAt: null,

                        isLoading: false,

                        error:
                            'The database session changed while loading records. Refresh the table.'
                    })

                    return
                }

                setState({

                    requestKey,

                    result,

                    snapshotId: globalThis.crypto.randomUUID(),

                    loadedConnectedAt:
                        expectedConnectedAt,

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

                    snapshotId: null,

                    loadedConnectedAt: null,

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
        page,
        pageSize,
        sort,
        filter,
        requestKey
    ])

    // -------------------------------------
    // Current request state
    // -------------------------------------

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

    // -------------------------------------
    // Loaded session identity
    // -------------------------------------

    const loadedConnectedAt =

        isCurrent && result

            ? state.loadedConnectedAt

            : null

    const snapshotId = isCurrent && result
        ? state.snapshotId
        : null

    const isSnapshotCurrent =

        snapshotId !== null &&

        result !== null &&

        !isLoading &&

        isConnected &&

        !isPending &&

        loadedConnectedAt !== null &&

        loadedConnectedAt === connectedAt

    // -------------------------------------
    // Pagination availability
    // -------------------------------------

    const canGoPrevious =

        canLoad &&

        !isLoading &&

        page > 1

    const canGoNext =

        canLoad &&

        !isLoading &&

        result?.hasNextPage === true

    // -------------------------------------
    // Refresh
    // -------------------------------------

    const refresh = useCallback((): string => {

        const ticket = globalThis.crypto.randomUUID()

        setState(previous => ({
            ...previous,
            result: null,
            snapshotId: null,
            loadedConnectedAt: null,
            isLoading: true,
            error: null
        }))
        setRevision(ticket)
        return JSON.stringify([contextKey, page, pageSize, sort, filter, ticket])

    }, [contextKey, page, pageSize, sort, filter])

    // -------------------------------------
    // Go to page
    // -------------------------------------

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

                pageSize,
                sort,
                filter
            })
        },

        [
            canLoad,
            isLoading,
            contextKey,
            pageSize,
            sort,
            filter
        ]
    )

    // -------------------------------------
    // First page
    // -------------------------------------

    const firstPage = useCallback(() => {

        if (canGoPrevious) {

            goToPage(1)
        }

    }, [
        canGoPrevious,
        goToPage
    ])

    // -------------------------------------
    // Previous page
    // -------------------------------------

    const previousPage = useCallback(() => {

        if (canGoPrevious) {

            goToPage(page - 1)
        }

    }, [
        canGoPrevious,
        goToPage,
        page
    ])

    // -------------------------------------
    // Next page
    // -------------------------------------

    const nextPage = useCallback(() => {

        if (canGoNext) {

            goToPage(page + 1)
        }

    }, [
        canGoNext,
        goToPage,
        page
    ])

    // -------------------------------------
    // Change page size
    // -------------------------------------

    const changePageSize = useCallback(

        (size: number): void => {

            if (!canLoad || isLoading) {
                return
            }

            setPagination({

                contextKey,

                page: 1,

                pageSize: normalizePageSize(size),
                sort,
                filter
            })
        },

        [
            canLoad,
            isLoading,
            contextKey,
            sort,
            filter
        ]
    )

    const changeSort = useCallback((nextSort: TableSortColumn[]): void => {
        if (!canLoad || isLoading || nextSort.length > 16) return
        const seen = new Set<string>()
        for (const item of nextSort) {
            if (!item.columnName || item.columnName.length > 255 ||
                item.columnName.includes("\0") ||
                (item.direction !== "asc" && item.direction !== "desc") ||
                seen.has(item.columnName.toLowerCase())) return
            seen.add(item.columnName.toLowerCase())
        }
        if (JSON.stringify(nextSort) === JSON.stringify(sort)) return
        setPagination({ contextKey, page: 1, pageSize,
            sort: nextSort.map(item => ({ ...item })), filter })
    }, [canLoad, isLoading, contextKey, pageSize, sort, filter])

    const clearSort = useCallback(() => changeSort([]), [changeSort])

    const changeFilter = useCallback((nextFilter: TableFilter): void => {
        if (!canLoad || isLoading) return
        if (nextFilter.match !== 'all' && nextFilter.match !== 'any') return
        if (!Array.isArray(nextFilter.conditions) || nextFilter.conditions.length > 32) return

        for (const item of nextFilter.conditions) {
            if (typeof item.columnName !== 'string' || !item.columnName.length ||
                item.columnName.length > 255 || item.columnName.includes('\0') ||
                !FILTER_OPERATORS.has(item.operator)) return

            if (item.operator === 'isNull' || item.operator === 'isNotNull') {
                if (item.value !== undefined) return
            } else if (typeof item.value !== 'string' || item.value.length > 4096) {
                return
            }
        }

        const normalized: TableFilter = {
            match: nextFilter.conditions.length ? nextFilter.match : 'all',
            conditions: nextFilter.conditions.map(item => ({ ...item }))
        }

        if (JSON.stringify(normalized) === JSON.stringify(filter)) return

        setPagination({ contextKey, page: 1, pageSize, sort, filter: normalized })
    }, [canLoad, isLoading, contextKey, pageSize, sort, filter])

    const clearFilter = useCallback(() => changeFilter(EMPTY_FILTER), [changeFilter])

    // -------------------------------------
    // Public API
    // -------------------------------------

    return {

        result,

        isLoading,

        error,

        isConnected,

        isPending,

        // Session information

        connectedAt,

        loadedConnectedAt,

        snapshotId,

        isSnapshotCurrent,

        // Pagination

        page,

        pageSize,

        canGoPrevious,

        canGoNext,

        requestKey,

        // Actions

        refresh,

        goToPage,

        firstPage,

        previousPage,

        nextPage,

        changePageSize,

        sort,
        changeSort,
        clearSort,

        filter,
        changeFilter,
        clearFilter
    }
}