import type {
    MutationRequest
} from '../../../shared/types/mutation.types'

import {
    MutationError
} from './mutation.error'

import {
    validateMutationRequest
} from './mutation.validator'

// =========================================
// Configuration
// =========================================

const REQUEST_ID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const MAX_BATCH_BYTES =
    16 * 1024 * 1024

// =========================================
// Validated mutation arguments
// =========================================

export interface ValidatedMutationArguments {

    requestId: string

    connectionId: string

    request: MutationRequest

    expectedConnectedAt: number
}

// =========================================
// Validate IPC arguments
// =========================================

export function validateMutationArguments(

    connectionId: unknown,

    request: unknown,

    expectedConnectedAt: unknown,

    requestId: unknown

): ValidatedMutationArguments {

    // -------------------------------------
    // Validate request identifier
    // -------------------------------------

    if (
        typeof requestId !== 'string' ||
        !REQUEST_ID_PATTERN.test(requestId)
    ) {

        throw new MutationError(
            'INVALID_MUTATION',
            'Invalid mutation request identifier.'
        )
    }

    // -------------------------------------
    // Validate connection identifier
    // -------------------------------------

    if (

        typeof connectionId !== 'string' ||

        !connectionId.trim() ||

        connectionId.length > 255 ||

        connectionId.includes('\0')

    ) {

        throw new MutationError(
            'INVALID_MUTATION',
            'Invalid database connection identifier.'
        )
    }

    // -------------------------------------
    // Validate session identifier
    // -------------------------------------

    if (

        typeof expectedConnectedAt !== 'number' ||

        !Number.isSafeInteger(
            expectedConnectedAt
        ) ||

        expectedConnectedAt <= 0

    ) {

        throw new MutationError(
            'INVALID_MUTATION',
            'Invalid database session identifier.'
        )
    }

    // -------------------------------------
    // Validate mutation payload
    // -------------------------------------

    let validatedRequest: MutationRequest

    try {

        validatedRequest =
            validateMutationRequest(request)

    } catch {

        throw new MutationError(
            'INVALID_MUTATION',
            'Invalid mutation request payload.'
        )
    }

    // -------------------------------------
    // Validate normalized payload size
    // -------------------------------------

    const payloadSize =
        Buffer.byteLength(
            JSON.stringify(validatedRequest),
            'utf8'
        )

    if (payloadSize > MAX_BATCH_BYTES) {

        throw new MutationError(
            'INVALID_MUTATION',
            'The mutation request exceeds the maximum allowed size.'
        )
    }

    // -------------------------------------
    // Return validated arguments
    // -------------------------------------

    return {

        requestId:
            requestId.toLowerCase(),

        connectionId,

        request: validatedRequest,

        expectedConnectedAt
    }
}