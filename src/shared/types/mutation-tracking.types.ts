import type {
    MutationRequest,
    MutationResult,
    MutationErrorCode
} from './mutation.types'

// =========================================
// Mutation request lifecycle
// =========================================

export type MutationRequestStatus =
    | 'pending'
    | 'executing'
    | 'committed'
    | 'failed'
    | 'verification-required'

// =========================================
// Tracked mutation request
// =========================================

export interface TrackedMutationRequest {

    requestId: string

    connectionId: string

    expectedConnectedAt: number

    request: MutationRequest
}

// =========================================
// Mutation request identity
// =========================================

export interface MutationRequestIdentity {

    requestId: string

    connectionId: string

    expectedConnectedAt: number

    fingerprint: string
}

// =========================================
// Mutation tracking error
// =========================================

export interface MutationTrackingError {

    code: MutationErrorCode

    message: string

    operationId?: string

    requiresVerification: boolean
}

// =========================================
// Mutation tracking record
// =========================================

interface MutationTrackingRecordBase
    extends MutationRequestIdentity {

    createdAt: number

    updatedAt: number
}

export type MutationTrackingRecord =

    | (
        MutationTrackingRecordBase & {

            status: 'pending' | 'executing'

            result: null

            error: null
        }
    )

    | (
        MutationTrackingRecordBase & {

            status: 'committed'

            result: MutationResult

            error: null
        }
    )

    | (
        MutationTrackingRecordBase & {

            status: 'failed' |
                'verification-required'

            result: null

            error: MutationTrackingError
        }
    )