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

import type {
    SaveChangesContext,
    SaveChangesDraft,
    SaveChangesState,
    UseSaveChangesOptions
} from '../types/save-changes.types'

const INITIAL_STATE: SaveChangesState = {

    status: 'idle',

    draft: null,

    error: null,

    result: null,

    requiresVerification: false
}

// -----------------------------------------
// Compare database contexts
// -----------------------------------------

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

// -----------------------------------------
// Save changes controller
// -----------------------------------------

export function useSaveChanges({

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
            getCurrentContext,
            onSuccess
        })

    optionsRef.current = {
        getCurrentContext,
        onSuccess
    }

    // -------------------------------------
    // Component lifecycle
    // -------------------------------------

    useEffect(() => {

        mountedRef.current = true

        return () => {

            mountedRef.current = false
        }

    }, [])

    // -------------------------------------
    // Update state safely
    // -------------------------------------

    function updateState(
        next: SaveChangesState
    ): void {

        stateRef.current = next

        if (mountedRef.current) {

            setState(next)
        }
    }

    // -------------------------------------
    // Open confirmation dialog
    // -------------------------------------

    function openConfirmation(
        draft: SaveChangesDraft
    ): boolean {

        if (savingRef.current) {
            return false
        }

        const guard =
            useMutationGuardStore.getState()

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

    // -------------------------------------
    // Close confirmation dialog
    // -------------------------------------

    function closeConfirmation(): void {

        if (savingRef.current) {
            return
        }

        updateState({
            ...INITIAL_STATE
        })
    }

    // -------------------------------------
    // Confirm database save
    // -------------------------------------

    async function confirmSave(): Promise<void> {

        if (savingRef.current) {
            return
        }

        const currentState =
            stateRef.current

        const draft =
            currentState.draft

        if (
            !draft ||

            currentState.requiresVerification ||

            (
                currentState.status !== 'confirming' &&
                currentState.status !== 'failed'
            )
        ) {
            return
        }

        // Validate the original database session.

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

        // Check for unresolved transactions.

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

        // Prevent concurrent mutation requests.

        if (
            !guard.acquire(
                draft.connectionId
            )
        ) {

            updateState({

                ...currentState,

                status: 'failed',

                error:
                    'Another save operation is already running on this connection.'
            })

            return
        }

        savingRef.current = true

        updateState({

            ...currentState,

            status: 'saving',

            error: null,

            result: null
        })

        try {

            const result =
                await mutationService.save(

                    draft.connectionId,

                    draft.request,

                    draft.connectedAt
                )

            // A successful response must confirm commit.

            if (result.committed !== true) {

                throw new MutationClientError({

                    code: 'COMMIT_UNKNOWN',

                    message:
                        'The database did not confirm the transaction commit.',

                    requiresVerification: true
                })
            }

            updateState({

                ...INITIAL_STATE,

                status: 'success',

                result
            })

            // Only refresh the original table context.
            // Never clear drafts belonging to a new context.

            if (

                mountedRef.current &&

                contextsMatch(
                    draft,
                    optionsRef.current.getCurrentContext()
                )

            ) {

                try {

                    optionsRef.current.onSuccess(
                        result
                    )

                } catch {

                    // The transaction has already committed.
                    // A UI refresh failure must not be treated
                    // as a failed database transaction.

                    updateState({

                        ...INITIAL_STATE,

                        status: 'success',

                        result,

                        error:
                            'Changes were committed, but the table could not be refreshed.'
                    })
                }
            }

        } catch (error) {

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

                guard.block(

                    draft.connectionId,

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

        } finally {

            savingRef.current = false

            guard.release(
                draft.connectionId
            )
        }
    }

    // -------------------------------------
    // Reset completed state
    // -------------------------------------

    function reset(): void {

        if (savingRef.current) {
            return
        }

        updateState({
            ...INITIAL_STATE
        })
    }

    // -------------------------------------
    // Public controller
    // -------------------------------------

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