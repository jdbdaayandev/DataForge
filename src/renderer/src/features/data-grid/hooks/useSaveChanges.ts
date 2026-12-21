import { useEffect, useRef, useState } from 'react'
import { mutationService } from '../../../services/mutation.service'
import { MutationClientError } from '../../../services/mutation-client.error'
import { useMutationGuardStore } from '../stores/mutation-guard.store'
import { useDraftGenerationStore } from '../stores/draft-generation.store'
import { matchesDraftGeneration } from '../utils/draft-generation.utils'
import { createMutationRequestId } from '../utils/mutation-request-id.utils'
import { acquireWorkspaceSaveLock, releaseWorkspaceSaveLock, retainWorkspaceVerificationLock, isWorkspaceSaveBlocked } from '../../workspace/utils/workspace-save-lock.utils'
import type { SaveChangesContext, SaveChangesDraft, SaveChangesState, UseSaveChangesOptions } from '../types/save-changes.types'

const INITIAL_STATE: SaveChangesState = {
    status: 'idle', draft: null, error: null, result: null, requiresVerification: false
}

function contextsMatch(expected: SaveChangesContext, current: SaveChangesContext | null): boolean {
    return current !== null && expected.connectionId === current.connectionId &&
        expected.connectedAt === current.connectedAt && expected.requestKey === current.requestKey &&
        expected.snapshotId === current.snapshotId && expected.generationId === current.generationId
}

function generationAvailable(tabId: string, draft: SaveChangesContext): boolean {
    const store = useDraftGenerationStore.getState()
    const generation = store.getGeneration(tabId)
    return generation !== null && matchesDraftGeneration(generation, { ...draft, tabId }) &&
        store.canSave(tabId, draft.generationId)
}

export function useSaveChanges(options: UseSaveChangesOptions) {
    const [state, setState] = useState<SaveChangesState>(INITIAL_STATE)
    const [dialogHidden, setDialogHidden] = useState(false)
    const stateRef = useRef<SaveChangesState>(INITIAL_STATE)
    const savingRef = useRef(false)
    const mountedRef = useRef(true)
    const optionsRef = useRef(options)
    optionsRef.current = options

    useEffect(() => {
        mountedRef.current = true
        return () => { mountedRef.current = false }
    }, [])

    function updateState(next: SaveChangesState): void {
        stateRef.current = next
        if (mountedRef.current) setState(next)
    }

    function openConfirmation(draft: SaveChangesDraft): boolean {
        const { tabId, getCurrentContext } = optionsRef.current
        if (!mountedRef.current || savingRef.current || stateRef.current.requiresVerification ||
            stateRef.current.status === 'confirming' || !tabId || isWorkspaceSaveBlocked(tabId)) return false
        if (useMutationGuardStore.getState().isBlocked(draft.connectionId)) return false
        if (!contextsMatch(draft, getCurrentContext()) || !generationAvailable(tabId, draft) ||
            draft.request.operations.length === 0) return false
        updateState({ ...INITIAL_STATE, status: 'confirming', draft: {
            ...structuredClone(draft), requestId: createMutationRequestId()
        } })
        setDialogHidden(false)
        return true
    }

    function closeConfirmation(): void {
        if (savingRef.current) return
        if (stateRef.current.requiresVerification) {
            setDialogHidden(true)
            return
        }
        if (stateRef.current.status === 'success') return
        updateState({ ...INITIAL_STATE })
    }

    async function confirmSave(): Promise<void> {
        const current = stateRef.current
        const draft = current.draft
        const { tabId, getCurrentContext } = optionsRef.current
        if (savingRef.current || !mountedRef.current || !draft || !tabId ||
            current.status !== 'confirming' || current.requiresVerification) return
        if (!contextsMatch(draft, getCurrentContext()) || !generationAvailable(tabId, draft)) {
            updateState({ ...current, status: 'failed', error: 'The draft changed. Cancel and review pending changes.' })
            return
        }
        const guard = useMutationGuardStore.getState()
        const generations = useDraftGenerationStore.getState()
        if (guard.isBlocked(draft.connectionId)) return
        const lock = acquireWorkspaceSaveLock(tabId)
        if (!lock) return
        savingRef.current = true
        let acquired = false
        let begun = false
        let retain = false
        let committed: SaveChangesState['result'] = null
        const ids = [tabId, draft.generationId, draft.requestId] as const

        const connectionId = draft.connectionId

        function requireVerification(message: string): void {
            retain = true
            guard.block(connectionId, message)
            retainWorkspaceVerificationLock(lock!, message)
            if (begun) generations.markVerificationRequired(...ids)
            updateState({ ...current, status: committed ? 'success' : 'verification-required',
                result: committed, error: message, requiresVerification: true })
        }

        try {
            acquired = guard.acquire(draft.connectionId)
            if (!acquired || !generationAvailable(tabId, draft)) {
                updateState({ ...current, status: 'failed', error: 'The connection or draft is unavailable.' })
                return
            }
            begun = generations.beginSave(...ids)
            if (!begun) {
                updateState({ ...current, status: 'failed', error: 'Unable to lock the draft generation.' })
                return
            }
            updateState({ ...current, status: 'saving', error: null })
            try {
                committed = await mutationService.save(draft.connectionId, draft.request, draft.connectedAt, draft.requestId)
                if (committed.committed !== true) {
                    committed = null
                    throw new Error('Commit not confirmed.')
                }
            } catch (error) {
                if (error instanceof MutationClientError && !error.requiresVerification &&
                    error.code !== 'COMMIT_UNKNOWN' && error.code !== 'ROLLBACK_FAILED' &&
                    generations.markFailed(...ids)) {
                    updateState({ ...current, status: 'failed', error: error.message })
                } else {
                    requireVerification('The transaction outcome requires verification.')
                }
                return
            }
            // Consume synchronously before clearing any UI draft.
            if (!generations.markCommitted(...ids)) {
                requireVerification('Commit confirmed, but the draft could not be marked committed.')
                return
            }
            // Keep both locks until the panel verifies the requested fresh snapshot.
            retain = true
            if (!mountedRef.current || optionsRef.current.tabId !== tabId ||
                !contextsMatch(draft, optionsRef.current.getCurrentContext())) {
                requireVerification('Commit confirmed, but the original workspace changed.')
                return
            }
            await optionsRef.current.onSuccess(committed, draft)
            if (!mountedRef.current || optionsRef.current.tabId !== tabId ||
                !generations.markReconciled(...ids)) {
                requireVerification('Commit confirmed, but reconciliation could not be completed.')
                return
            }
            retain = false
            updateState({ ...current, status: 'success', result: committed, error: null })
        } catch {
            if (begun) requireVerification('The save lifecycle could not be safely completed.')
            else updateState({ ...current, status: 'failed', error: 'Unable to prepare the save.' })
        } finally {
            if (acquired) guard.release(draft.connectionId)
            if (!retain) releaseWorkspaceSaveLock(lock)
            savingRef.current = false
        }
    }

    function reset(): void {
        if (savingRef.current || stateRef.current.requiresVerification ||
            isWorkspaceSaveBlocked(optionsRef.current.tabId)) return
        updateState({ ...INITIAL_STATE })
    }

    return {
        status: state.status,
        requestId: state.draft?.requestId ?? null,
        request: state.draft?.request ?? null,
        error: state.error,
        result: state.result,
        requiresVerification: state.requiresVerification,
        isSaving: state.status === 'saving',
        isOpen: !dialogHidden && state.draft !== null &&
            (state.status === 'confirming' || state.status === 'saving' || state.status === 'failed' || state.status === 'verification-required'),
        openConfirmation, closeConfirmation, confirmSave, reset
    }
}
