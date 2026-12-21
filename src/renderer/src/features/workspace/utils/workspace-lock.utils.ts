import {
    useWorkspaceLockStore
} from '../stores/workspace-lock.store'

export interface WorkspaceCloseResult {
    allowed: boolean
    blockedTabIds: string[]
    message: string | null
}

// =========================================
// Validate tab closure
// =========================================

export function validateTabClosure(
    tabIds: string[]
): WorkspaceCloseResult {

    const store =
        useWorkspaceLockStore.getState()

    const blockedTabIds =
        [...new Set(tabIds)].filter(
            tabId => store.isLocked(tabId)
        )

    if (blockedTabIds.length === 0) {

        return {
            allowed: true,
            blockedTabIds: [],
            message: null
        }
    }

    const message =
        blockedTabIds.length === 1

            ? store.getLock(
                blockedTabIds[0]
            )?.message ??
                'This tab is currently locked.'

            : `${blockedTabIds.length} tabs are currently locked.`

    return {
        allowed: false,
        blockedTabIds,
        message
    }
}

// =========================================
// Check whether tabs can be closed
// =========================================

export function canCloseTabs(
    tabIds: string[]
): boolean {

    return validateTabClosure(
        tabIds
    ).allowed
}