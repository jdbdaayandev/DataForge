import {
    useEffect,
    useRef,
    useState
} from 'react'

import {
    mutationService
} from '../../../services/mutation.service'

import {
    MutationClientError
} from '../../../services/mutation-client.error'

import {
    useMutationGuardStore
} from '../stores/mutation-guard.store'

import {
    acquireWorkspaceSaveLock,
    releaseWorkspaceSaveLock,
    retainWorkspaceVerificationLock,
    isWorkspaceSaveBlocked
} from '../../workspace/utils/workspace-save-lock.utils'

import type {
    SaveChangesContext,
    SaveChangesDraft,
    SaveChangesState,
    UseSaveChangesOptions
} from '../types/save-changes.types'

// =========================================
// Initial state
// =========================================

const INITIAL_STATE: SaveChangesState = {

    status: 'idle',

    draft: null,

    error: null,

    result: null,

    requiresVerification: false
}

// =========================================
// Compare database contexts
// =========================================

function contextsMatch(

    expected: SaveChangesContext,

    current: SaveChangesContext | null

): boolean {

    if (!current) {
        return false
    }

    return (

        expected.connectionId ===
            current.connectionId &&

        expected.connectedAt ===
            current.connectedAt &&

        expected.requestKey ===
            current.requestKey
    )
}

// =========================================
// Save changes controller
// =========================================

export function useSaveChanges({

    tabId,

    getCurrentContext,

    onSuccess

}: UseSaveChangesOptions) {

    const [state, setState] =
        useState<SaveChangesState>(
            INITIAL_STATE
        )

    const stateRef =
        useRef<SaveChangesState>(
            INITIAL_STATE
        )

    const savingRef =
        useRef(false)

    const mountedRef =
        useRef(true)

    const optionsRef =
        useRef({
            tabId,
            getCurrentContext,
            onSuccess
        })

    optionsRef.current = {
        tabId,
        getCurrentContext,
        onSuccess
    }

    // =====================================
    // Component lifecycle
    // =====================================

    useEffect(() => {

        mountedRef.current = true

        return () => {

            mountedRef.current = false

            // Never release an active save lock
            // merely because the component unmounts.
            //
            // The transaction may still be running.
        }

    }, [])

    // =====================================
    // Update state safely
    // =====================================

    function updateState(
        next: SaveChangesState
    ): void {

        stateRef.current = next

        if (mountedRef.current) {

            setState(next)
        }
    }

    // =====================================
    // Open confirmation dialog
    // =====================================

    function openConfirmation(
        draft: SaveChangesDraft
    ): boolean {

        if (
            savingRef.current ||
            stateRef.current.requiresVerification
        ) {
            return false
        }

        const currentTabId =
            optionsRef.current.tabId

        if (
            !currentTabId ||
            isWorkspaceSaveBlocked(currentTabId)
        ) {
            return false
        }

        const guard =
            useMutationGuardStore.getState()

        // ---------------------------------
        // Check unresolved transactions
        // ---------------------------------

        if (
            guard.isBlocked(
                draft.connectionId
            )
        ) {

            updateState({

                ...INITIAL_STATE,

                status: 'verification-required',

                draft,

                error:
                    'A previous transaction requires verification.',

                requiresVerification: true
            })

            return false
        }

        // ---------------------------------
        // Verify database context
        // ---------------------------------

        if (
            !contextsMatch(

                draft,

                optionsRef.current.getCurrentContext()
            )
        ) {

            updateState({

                ...INITIAL_STATE,

                status: 'failed',

                draft,

                error:
                    'The database session or table snapshot has changed.'
            })

            return false
        }

        // ---------------------------------
        // Validate pending operations
        // ---------------------------------

        if (
            draft.request.operations.length === 0
        ) {
            return false
        }

        // Preserve an independent request snapshot.

        const snapshot =
            structuredClone(draft)

        updateState({

            ...INITIAL_STATE,

            status: 'confirming',

            draft: snapshot
        })

        return true
    }

    // =====================================
    // Close confirmation dialog
    // =====================================

    function closeConfirmation(): void {

        if (savingRef.current) {
            return
        }

        if (
            stateRef.current.requiresVerification
        ) {

            // Hide the dialog without removing
            // the unresolved transaction state.

            updateState({

                ...stateRef.current,

                draft: null
            })

            return
        }

        updateState({
            ...INITIAL_STATE
        })
    }

    // =====================================
    // Confirm database save
    // =====================================

    async function confirmSave(): Promise<void> {

        if (
            savingRef.current ||
            !mountedRef.current
        ) {
            return
        }

        const currentState =
            stateRef.current

        const draft =
            currentState.draft

        const currentTabId =
            optionsRef.current.tabId

        if (

            !draft ||

            !currentTabId ||

            currentState.requiresVerification ||

            (
                currentState.status !== 'confirming' &&
                currentState.status !== 'failed'
            )

        ) {
            return
        }

        // ---------------------------------
        // 1. Validate database context
        // ---------------------------------

        if (
            !contextsMatch(

                draft,

                optionsRef.current.getCurrentContext()
            )
        ) {

            updateState({

                ...currentState,

                status: 'failed',

                error:
                    'The database session or table snapshot has changed. Cancel this save and review your pending changes.'
            })

            return
        }

        const guard =
            useMutationGuardStore.getState()

        // ---------------------------------
        // 2. Check unresolved transactions
        // ---------------------------------

        if (
            guard.isBlocked(
                draft.connectionId
            )
        ) {

            updateState({

                ...currentState,

                status: 'verification-required',

                error:
                    'A previous transaction requires verification.',

                requiresVerification: true
            })

            return
        }

        // ---------------------------------
        // 3. Acquire workspace lock
        // ---------------------------------

        const workspaceLock =
            acquireWorkspaceSaveLock(
                currentTabId
            )

        if (!workspaceLock) {

            updateState({

                ...currentState,

                status: 'failed',

                error:
                    'This workspace tab is currently locked.'
            })

            return
        }

        let connectionLockAcquired = false

        let retainWorkspaceLock = false

        // Prevent repeated confirmation.

        savingRef.current = true

        try {

            // -----------------------------
            // 4. Acquire connection lock
            // -----------------------------

            connectionLockAcquired =
                guard.acquire(
                    draft.connectionId
                )

            if (!connectionLockAcquired) {

                updateState({

                    ...currentState,

                    status: 'failed',

                    error:
                        'Another save operation is already running or this connection is blocked.'
                })

                return
            }

            // -----------------------------
            // 5. Enter saving state
            // -----------------------------

            updateState({

                ...currentState,

                status: 'saving',

                error: null,

                result: null
            })

            // -----------------------------
            // 6. Execute mutation request
            // -----------------------------

            let result:
                SaveChangesState['result']

            try {

                result =
                    await mutationService.save(

                        draft.connectionId,

                        draft.request,

                        draft.connectedAt
                    )

                if (result.committed !== true) {

                    throw new MutationClientError({

                        code: 'COMMIT_UNKNOWN',

                        message:
                            'The database did not confirm the transaction commit.',

                        requiresVerification: true
                    })
                }

            } catch (error) {

                // -------------------------
                // Handle transaction failure
                // -------------------------

                const knownError =
                    error instanceof MutationClientError

                const requiresVerification =
                    knownError

                        ? error.requiresVerification

                        : true

                const message =
                    knownError

                        ? error.message

                        : 'The transaction outcome could not be confirmed.'

                if (requiresVerification) {

                    retainWorkspaceLock = true

                    guard.block(

                        draft.connectionId,

                        message
                    )

                    retainWorkspaceVerificationLock(

                        workspaceLock,

                        message
                    )
                }

                updateState({

                    ...currentState,

                    status: requiresVerification

                        ? 'verification-required'

                        : 'failed',

                    error: message,

                    requiresVerification
                })

                return
            }

            // -----------------------------
            // 7. Record confirmed commit
            // -----------------------------

            updateState({

                ...INITIAL_STATE,

                status: 'success',

                result
            })

            // From this point onward, the database
            // transaction is already committed.
            //
            // UI failures must never be reported as
            // failed database transactions.

            // -----------------------------
            // 8. Verify original workspace
            // -----------------------------

            try {

                const contextIsCurrent =

                    mountedRef.current &&

                    optionsRef.current.tabId ===
                        currentTabId &&

                    contextsMatch(

                        draft,

                        optionsRef.current.getCurrentContext()
                    )

                if (!contextIsCurrent) {

                    throw new Error(
                        'The original workspace context has changed.'
                    )
                }

                // -------------------------
                // 9. Clear committed drafts
                // -------------------------

                optionsRef.current.onSuccess(
                    result
                )

            } catch {

                // The commit succeeded, but the
                // original draft could not be safely
                // cleared or refreshed.
                //
                // Block replay until reconciliation.

                const message =
                    'Changes were committed, but the original workspace could not be reconciled. Verify the affected records before continuing.'

                retainWorkspaceLock = true

                guard.block(

                    draft.connectionId,

                    message
                )

                retainWorkspaceVerificationLock(

                    workspaceLock,

                    message
                )

                updateState({

                    ...INITIAL_STATE,

                    status: 'success',

                    result,

                    error: message,

                    requiresVerification: true
                })
            }

        } finally {

            // -----------------------------
            // 10. Release connection lock
            // -----------------------------

            if (connectionLockAcquired) {

                guard.release(
                    draft.connectionId
                )
            }

            // -----------------------------
            // 11. Release workspace lock
            // -----------------------------

            if (!retainWorkspaceLock) {

                releaseWorkspaceSaveLock(
                    workspaceLock
                )
            }

            savingRef.current = false
        }
    }

    // =====================================
    // Reset completed state
    // =====================================

    function reset(): void {

        if (

            savingRef.current ||

            stateRef.current.requiresVerification ||

            isWorkspaceSaveBlocked(
                optionsRef.current.tabId
            )

        ) {
            return
        }

        updateState({
            ...INITIAL_STATE
        })
    }

    // =====================================
    // Public controller
    // =====================================

    return {

        status: state.status,

        request:
            state.draft?.request ?? null,

        error: state.error,

        result: state.result,

        requiresVerification:
            state.requiresVerification,

        isSaving:
            state.status === 'saving',

        isOpen:

            state.draft !== null &&

            (
                state.status === 'confirming' ||

                state.status === 'saving' ||

                state.status === 'failed' ||

                state.status === 'verification-required'
            ),

        openConfirmation,

        closeConfirmation,

        confirmSave,

        reset
    }
}