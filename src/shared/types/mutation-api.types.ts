import type {
    MutationRequest,
    MutationResult,
    MutationErrorCode
} from './mutation.types'

export interface MutationFailure {
    code: MutationErrorCode

    message: string

    operationId?: string

    requiresVerification: boolean
}

export type MutationResponse =
    | {
        success: true
        data: MutationResult
    }
    | {
        success: false
        error: MutationFailure
    }

export interface MutationAPI {
    save(
        connectionId: string,
        request: MutationRequest,
        expectedConnectedAt: number
    ): Promise<MutationResponse>
}