import { create } from 'zustand'

export type WorkspaceLockReason =
    | 'saving'
    | 'verification-required'

export interface WorkspaceLock {
    tabId: string
    token: string
    reason: WorkspaceLockReason
    message: string
    lockedAt: number
}

interface WorkspaceLockState {
    locks: Record<string, WorkspaceLock>

    acquire: (
        tabId: string,
        reason: WorkspaceLockReason,
        message?: string
    ) => string | null

    release: (
        tabId: string,
        token: string
    ) => boolean

    isLocked: (tabId: string) => boolean

    getLock: (
        tabId: string
    ) => WorkspaceLock | null

    hasLockedTabs: () => boolean

    getLockedTabIds: () => string[]
}

const DEFAULT_MESSAGES: Record<
    WorkspaceLockReason,
    string
> = {
    saving: 'A database save is currently running.',

    'verification-required':
        'The transaction outcome must be verified.'
}

export const useWorkspaceLockStore =
    create<WorkspaceLockState>((set, get) => ({

        locks: {},

        // =================================
        // Acquire workspace lock
        // =================================

        acquire: (tabId, reason, message) => {

            if (!tabId || get().isLocked(tabId)) {
                return null
            }

            const token = crypto.randomUUID()

            const lock: WorkspaceLock = {
                tabId,
                token,
                reason,
                message:
                    message ?? DEFAULT_MESSAGES[reason],
                lockedAt: Date.now()
            }

            set(state => ({
                locks: {
                    ...state.locks,
                    [tabId]: lock
                }
            }))

            return token
        },

        // =================================
        // Release workspace lock
        // =================================

        release: (tabId, token) => {

            const lock = get().getLock(tabId)

            if (!lock || lock.token !== token) {
                return false
            }

            set(state => {

                const locks = {
                    ...state.locks
                }

                delete locks[tabId]

                return { locks }
            })

            return true
        },

        // =================================
        // Check tab lock
        // =================================

        isLocked: tabId => {

            return Object.prototype.hasOwnProperty.call(
                get().locks,
                tabId
            )
        },

        // =================================
        // Get tab lock
        // =================================

        getLock: tabId => {

            return get().isLocked(tabId)
                ? get().locks[tabId]
                : null
        },

        // =================================
        // Check workspace locks
        // =================================

        hasLockedTabs: () => {

            return Object.keys(
                get().locks
            ).length > 0
        },

        // =================================
        // Get locked tabs
        // =================================

        getLockedTabIds: () => {

            return Object.keys(
                get().locks
            )
        }
    }))