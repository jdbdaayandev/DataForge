import type {
    MutationTrackingRecord,
    MutationTrackingError
} from '../../../shared/types/mutation-tracking.types'

import type {
    MutationResult
} from '../../../shared/types/mutation.types'

// =========================================
// Registry resolution
// =========================================

export type MutationRegistryResolution =

    | {
        action: 'execute'
        record: MutationTrackingRecord
    }

    | {
        action: 'return-result'
        result: MutationResult
    }

    | {
        action: 'reject'
        error: MutationTrackingError
    }

// =========================================
// Registry statistics
// =========================================

export interface MutationRegistryStats {

    total: number

    pending: number

    executing: number

    committed: number

    failed: number

    verificationRequired: number
}