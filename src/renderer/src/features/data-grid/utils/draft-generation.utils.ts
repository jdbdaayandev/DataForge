import type {

    DraftGeneration,

    CreateDraftGenerationInput

} from '../types/draft-generation.types'

import {
    isValidMutationRequestId
} from './mutation-request-id.utils'

// =========================================
// Create draft generation
// =========================================

export function createDraftGeneration(

    input: CreateDraftGenerationInput

): DraftGeneration {

    if (

        !input.tabId.trim() ||

        !input.requestKey.trim() ||

        !input.connectionId.trim() ||

        !isValidMutationRequestId(
            input.snapshotId
        ) ||

        !Number.isSafeInteger(
            input.connectedAt
        ) ||

        input.connectedAt <= 0

    ) {

        throw new Error(
            'Invalid draft generation context.'
        )
    }

    return {

        id: globalThis.crypto.randomUUID(),

        tabId: input.tabId,

        requestKey: input.requestKey,

        snapshotId: input.snapshotId,

        connectionId: input.connectionId,

        connectedAt: input.connectedAt,

        createdAt: Date.now(),

        status: 'active',

        requestId: null,

        committedAt: null,

        reconciledAt: null
    }
}

// =========================================
// Compare draft generation context
// =========================================

export function matchesDraftGeneration(

    generation: DraftGeneration,

    context: CreateDraftGenerationInput

): boolean {

    return (

        generation.tabId ===
            context.tabId &&

        generation.requestKey ===
            context.requestKey &&

        generation.snapshotId ===
            context.snapshotId &&

        generation.connectionId ===
            context.connectionId &&

        generation.connectedAt ===
            context.connectedAt
    )
}

// =========================================
// Check generation availability
// =========================================

export function canSaveDraftGeneration(

    generation: DraftGeneration

): boolean {

    return (

        generation.status === 'active' &&

        generation.requestId === null
    )
}

// =========================================
// Check consumed generation
// =========================================

export function isDraftGenerationConsumed(

    generation: DraftGeneration

): boolean {

    return (

        generation.committedAt !== null ||

        generation.status === 'committed' ||

        generation.status === 'reconciled'
    )
}

// =========================================
// Check unresolved generation
// =========================================

export function requiresDraftVerification(

    generation: DraftGeneration

): boolean {

    return (

        generation.status ===
            'verification-required'
    )
}