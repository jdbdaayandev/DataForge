import {
    createHash
} from 'node:crypto'

import type {
    MutationRequest
} from '../../../shared/types/mutation.types'

import {
    validateMutationRequest
} from './mutation.validator'

// =========================================
// Generate mutation fingerprint
// =========================================

export function createMutationFingerprint(

    connectionId: string,

    expectedConnectedAt: number,

    request: MutationRequest

): string {

    const validatedRequest =
        validateMutationRequest(request)

    const payload = JSON.stringify({

        version: 1,

        connectionId,

        expectedConnectedAt,

        request: validatedRequest
    })

    return createHash('sha256')

        .update(payload, 'utf8')

        .digest('hex')
}