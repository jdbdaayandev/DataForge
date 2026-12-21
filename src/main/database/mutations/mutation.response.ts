import type {
    MutationResponse
} from '../../../shared/types/mutation-api.types'

import type {
    MutationResult
} from '../../../shared/types/mutation.types'

import {
    normalizeMutationError
} from './mutation.error'

export function mutationSuccess(
    result: MutationResult
): MutationResponse {
    return {
        success: true,
        data: result
    }
}

export function mutationFailure(
    error: unknown
): MutationResponse {
    const normalized =
        normalizeMutationError(error)

    return {
        success: false,

        error: {
            code: normalized.code,

            message: normalized.message,

            operationId:
                normalized.operationId,

            requiresVerification:
                normalized.code === 'COMMIT_UNKNOWN' ||
                normalized.code === 'ROLLBACK_FAILED'
        }
    }
}