import {
    useWorkspaceLockStore
} from '../stores/workspace-lock.store'

export interface WorkspaceSaveLock {

    tabId: string

    token: string
}

// =========================================
// Acquire save lock
// =========================================

export function acquireWorkspaceSaveLock(
    tabId: string
): WorkspaceSaveLock | null {

    const token =
        useWorkspaceLockStore.getState().acquire(

            tabId,

            'saving',

            'Database changes are currently being saved.'
        )

    if (!token) {
        return null
    }

    return {
        tabId,
        token
    }
}

// =========================================
// Release save lock
// =========================================

export function releaseWorkspaceSaveLock(
    lock: WorkspaceSaveLock
): boolean {

    return useWorkspaceLockStore
        .getState()
        .release(
            lock.tabId,
            lock.token
        )
}

// =========================================
// Require transaction verification
// =========================================

export function retainWorkspaceVerificationLock(

    lock: WorkspaceSaveLock,

    message: string

): boolean {

    const store =
        useWorkspaceLockStore.getState()

    const current =
        store.getLock(lock.tabId)

    if (
        !current ||
        current.token !== lock.token
    ) {
        return false
    }

    // Replace the lock reason atomically.
    // Never temporarily unlock the tab.

    useWorkspaceLockStore.setState(state => ({

        locks: {

            ...state.locks,

            [lock.tabId]: {

                ...current,

                reason: 'verification-required',

                message
            }
        }
    }))

    return true
}

// =========================================
// Check workspace save availability
// =========================================

export function isWorkspaceSaveBlocked(
    tabId: string
): boolean {

    return useWorkspaceLockStore
        .getState()
        .isLocked(tabId)
}