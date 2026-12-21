import type {

    MutationRequest,

    MutationResult,

    MutationErrorCode

} from './mutation.types'

// =========================================
// Mutation failure
// =========================================

export interface MutationFailure {

    code: MutationErrorCode

    message: string

    operationId?: string

    requiresVerification: boolean
}

// =========================================
// Mutation response
// =========================================

export type MutationResponse =

    | {
        success: true
        data: MutationResult
    }

    | {
        success: false
        error: MutationFailure
    }

// =========================================
// Mutation API
// =========================================

export interface MutationAPI {

    save: (

        connectionId: string,

        request: MutationRequest,

        expectedConnectedAt: number,

        requestId: string

    ) => Promise<MutationResponse>
}