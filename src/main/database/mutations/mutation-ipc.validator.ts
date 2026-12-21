import {
    MutationError
} from './mutation.error'

import {
    validateMutationRequest
} from './mutation.validator'

import type {
    MutationRequest
} from '@shared/types/mutation.types'

export interface ValidatedMutationArguments {
    connectionId: string
    request: MutationRequest
    expectedConnectedAt: number
}

export function validateMutationArguments(
    connectionId: unknown,
    request: unknown,
    expectedConnectedAt: unknown
): ValidatedMutationArguments {

    if (
        typeof connectionId !== 'string' ||
        connectionId.trim().length === 0 ||
        connectionId.length > 255 ||
        connectionId.includes('\0')
    ) {
        throw new MutationError(
            'INVALID_MUTATION',
            'Invalid connection identifier.'
        )
    }

    if (
        typeof expectedConnectedAt !== 'number' ||
        !Number.isSafeInteger(expectedConnectedAt) ||
        expectedConnectedAt <= 0
    ) {
        throw new MutationError(
            'INVALID_MUTATION',
            'Invalid database session identifier.'
        )
    }

    let validatedRequest: MutationRequest

    try {
        validatedRequest =
            validateMutationRequest(request)
    } catch {
        throw new MutationError(
            'INVALID_MUTATION',
            'The mutation request contains invalid data.'
        )
    }

    return {
        connectionId,
        request: validatedRequest,
        expectedConnectedAt
    }
}