import { create } from 'zustand'

import type {

    DraftGeneration,

    CreateDraftGenerationInput

} from '../types/draft-generation.types'

import {

    createDraftGeneration,

    matchesDraftGeneration

} from '../utils/draft-generation.utils'

import {
    isValidMutationRequestId
} from '../utils/mutation-request-id.utils'

// =========================================
// Store interface
// =========================================

interface DraftGenerationStore {

    generations: Record<string, DraftGeneration>

    initialize: (
        input: CreateDraftGenerationInput
    ) => DraftGeneration | null

    getGeneration: (
        tabId: string
    ) => DraftGeneration | null

    beginSave: (
        tabId: string,
        generationId: string,
        requestId: string
    ) => boolean

    markCommitted: (
        tabId: string,
        generationId: string,
        requestId: string
    ) => boolean

    markFailed: (
        tabId: string,
        generationId: string,
        requestId: string
    ) => boolean

    markVerificationRequired: (
        tabId: string,
        generationId: string,
        requestId: string
    ) => boolean

    markReconciled: (
        tabId: string,
        generationId: string,
        requestId: string
    ) => boolean

    canSave: (
        tabId: string,
        generationId: string
    ) => boolean

    isLocked: (
        tabId: string
    ) => boolean

    remove: (
        tabId: string,
        generationId: string
    ) => boolean

    hasUnresolvedGenerations: () => boolean
}

// =========================================
// Compare generation identity
// =========================================

function matchesIdentity(

    generation: DraftGeneration | undefined,

    generationId: string,

    requestId: string

): generation is DraftGeneration {

    return (

        generation !== undefined &&

        generation.id === generationId &&

        generation.requestId === requestId
    )
}

// =========================================
// Check protected generation
// =========================================

function isProtected(
    generation: DraftGeneration
): boolean {

    return (

        generation.status === 'saving' ||

        generation.status === 'committed' ||

        generation.status ===
            'verification-required'
    )
}

// =========================================
// Draft generation store
// =========================================

export const useDraftGenerationStore =
    create<DraftGenerationStore>((set, get) => ({

        generations: {},

        // =================================
        // Initialize generation
        // =================================

        initialize: input => {

            const existing =
                get().generations[input.tabId]

            if (existing) {

                // Never replace an unresolved
                // or unreconciled generation.

                if (isProtected(existing)) {
                    return null
                }

                if (

                    existing.status === 'active' &&

                    matchesDraftGeneration(
                        existing,
                        input
                    )

                ) {

                    return structuredClone(existing)
                }
            }

            const generation =
                createDraftGeneration(input)

            set(state => ({

                generations: {

                    ...state.generations,

                    [input.tabId]: generation
                }
            }))

            return structuredClone(generation)
        },

        // =================================
        // Retrieve generation
        // =================================

        getGeneration: tabId => {

            const generation =
                get().generations[tabId]

            return generation

                ? structuredClone(generation)

                : null
        },

        // =================================
        // Begin save
        // =================================

        beginSave: (

            tabId,

            generationId,

            requestId

        ) => {

            const generation =
                get().generations[tabId]

            if (

                !generation ||

                generation.id !== generationId ||

                generation.status !== 'active' ||

                generation.requestId !== null ||

                !isValidMutationRequestId(requestId)

            ) {

                return false
            }

            set(state => ({

                generations: {

                    ...state.generations,

                    [tabId]: {

                        ...generation,

                        status: 'saving',

                        requestId:
                            requestId.toLowerCase()
                    }
                }
            }))

            return true
        },

        // =================================
        // Record confirmed commit
        // =================================

        markCommitted: (

            tabId,

            generationId,

            requestId

        ) => {

            const generation =
                get().generations[tabId]

            if (

                !matchesIdentity(
                    generation,
                    generationId,
                    requestId
                ) ||

                generation.status !== 'saving'

            ) {

                return false
            }

            set(state => ({

                generations: {

                    ...state.generations,

                    [tabId]: {

                        ...generation,

                        status: 'committed',

                        committedAt: Date.now()
                    }
                }
            }))

            return true
        },

        // =================================
        // Handle confirmed failure
        // =================================

        markFailed: (

            tabId,

            generationId,

            requestId

        ) => {

            const generation =
                get().generations[tabId]

            if (

                !matchesIdentity(
                    generation,
                    generationId,
                    requestId
                ) ||

                generation.status !== 'saving'

            ) {

                return false
            }

            // Only use this transition when
            // the transaction is confirmed
            // not to have committed.

            set(state => ({

                generations: {

                    ...state.generations,

                    [tabId]: {

                        ...generation,

                        status: 'active',

                        requestId: null
                    }
                }
            }))

            return true
        },

        // =================================
        // Require transaction verification
        // =================================

        markVerificationRequired: (

            tabId,

            generationId,

            requestId

        ) => {

            const generation =
                get().generations[tabId]

            if (

                !matchesIdentity(
                    generation,
                    generationId,
                    requestId
                ) ||

                (

                    generation.status !== 'saving' &&

                    generation.status !== 'committed'

                )

            ) {

                return false
            }

            set(state => ({

                generations: {

                    ...state.generations,

                    [tabId]: {

                        ...generation,

                        status: 'verification-required'
                    }
                }
            }))

            return true
        },

        // =================================
        // Complete reconciliation
        // =================================

        markReconciled: (

            tabId,

            generationId,

            requestId

        ) => {

            const generation =
                get().generations[tabId]

            if (

                !matchesIdentity(
                    generation,
                    generationId,
                    requestId
                ) ||

                generation.status !== 'committed' ||

                generation.committedAt === null

            ) {

                return false
            }

            set(state => ({

                generations: {

                    ...state.generations,

                    [tabId]: {

                        ...generation,

                        status: 'reconciled',

                        reconciledAt: Date.now()
                    }
                }
            }))

            return true
        },

        // =================================
        // Check save availability
        // =================================

        canSave: (tabId, generationId) => {

            const generation =
                get().generations[tabId]

            return (

                generation !== undefined &&

                generation.id === generationId &&

                generation.status === 'active' &&

                generation.requestId === null
            )
        },

        // =================================
        // Check generation lock
        // =================================

        isLocked: tabId => {

            const generation =
                get().generations[tabId]

            return generation

                ? isProtected(generation)

                : false
        },

        // =================================
        // Remove completed or unused draft
        // =================================

        remove: (tabId, generationId) => {

            const generation =
                get().generations[tabId]

            if (

                !generation ||

                generation.id !== generationId ||

                isProtected(generation)

            ) {

                return false
            }

            set(state => {

                const generations = {

                    ...state.generations
                }

                delete generations[tabId]

                return { generations }
            })

            return true
        },

        // =================================
        // Check unresolved generations
        // =================================

        hasUnresolvedGenerations: () => {

            return Object.values(
                get().generations
            ).some(isProtected)
        }
    }))