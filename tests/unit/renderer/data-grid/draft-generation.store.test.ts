import {
    beforeEach,
    describe,
    expect,
    it
} from 'vitest'

import { randomUUID } from 'node:crypto'

import {
    useDraftGenerationStore
} from '../../../../src/renderer/src/features/data-grid/stores/draft-generation.store'

function createContext() {

    return {
        tabId: 'table-tab-1',
        requestKey: 'table-request-1',
        snapshotId: randomUUID(),
        connectionId: 'test-connection',
        connectedAt: Date.now()
    }
}

function initializeGeneration() {

    const context = createContext()

    const generation =
        useDraftGenerationStore
            .getState()
            .initialize(context)

    if (!generation) {

        throw new Error(
            'Unable to initialize test generation.'
        )
    }

    return {
        context,
        generation,
        requestId: randomUUID()
    }
}

describe('Draft Generation Store', () => {

    beforeEach(() => {

        useDraftGenerationStore.setState({
            generations: {}
        })
    })

    it('should initialize an active generation', () => {

        const { generation } =
            initializeGeneration()

        expect(generation.status).toBe('active')

        expect(generation.requestId).toBeNull()
    })

    it('should reuse the active generation for the same snapshot', () => {

        const { context, generation } =
            initializeGeneration()

        const existing =
            useDraftGenerationStore
                .getState()
                .initialize(context)

        expect(existing?.id).toBe(generation.id)
    })

    it('should create a generation for a new snapshot', () => {

        const { context, generation } =
            initializeGeneration()

        const next =
            useDraftGenerationStore
                .getState()
                .initialize({
                    ...context,
                    snapshotId: randomUUID()
                })

        expect(next).not.toBeNull()

        expect(next?.id).not.toBe(generation.id)
    })

    it('should prevent duplicate save attempts', () => {

        const { generation, requestId } =
            initializeGeneration()

        const store =
            useDraftGenerationStore.getState()

        expect(
            store.beginSave(
                generation.tabId,
                generation.id,
                requestId
            )
        ).toBe(true)

        expect(
            store.beginSave(
                generation.tabId,
                generation.id,
                randomUUID()
            )
        ).toBe(false)
    })

    it('should prevent saving a committed generation', () => {

        const { generation, requestId } =
            initializeGeneration()

        const store =
            useDraftGenerationStore.getState()

        store.beginSave(
            generation.tabId,
            generation.id,
            requestId
        )

        expect(
            store.markCommitted(
                generation.tabId,
                generation.id,
                requestId
            )
        ).toBe(true)

        expect(
            store.canSave(
                generation.tabId,
                generation.id
            )
        ).toBe(false)
    })

    it('should protect committed generations from replacement', () => {

        const {
            context,
            generation,
            requestId
        } = initializeGeneration()

        const store =
            useDraftGenerationStore.getState()

        store.beginSave(
            generation.tabId,
            generation.id,
            requestId
        )

        store.markCommitted(
            generation.tabId,
            generation.id,
            requestId
        )

        expect(
            store.initialize({
                ...context,
                snapshotId: randomUUID()
            })
        ).toBeNull()
    })

    it('should restore active status after confirmed failure', () => {

        const { generation, requestId } =
            initializeGeneration()

        const store =
            useDraftGenerationStore.getState()

        store.beginSave(
            generation.tabId,
            generation.id,
            requestId
        )

        expect(
            store.markFailed(
                generation.tabId,
                generation.id,
                requestId
            )
        ).toBe(true)

        const current =
            store.getGeneration(generation.tabId)

        expect(current?.status).toBe('active')

        expect(current?.requestId).toBeNull()
    })

    it('should lock generations requiring verification', () => {

        const { generation, requestId } =
            initializeGeneration()

        const store =
            useDraftGenerationStore.getState()

        store.beginSave(
            generation.tabId,
            generation.id,
            requestId
        )

        store.markVerificationRequired(
            generation.tabId,
            generation.id,
            requestId
        )

        expect(
            store.isLocked(generation.tabId)
        ).toBe(true)

        expect(
            store.canSave(
                generation.tabId,
                generation.id
            )
        ).toBe(false)
    })

    it('should reject an incorrect request identity', () => {

        const { generation, requestId } =
            initializeGeneration()

        const store =
            useDraftGenerationStore.getState()

        store.beginSave(
            generation.tabId,
            generation.id,
            requestId
        )

        expect(
            store.markCommitted(
                generation.tabId,
                generation.id,
                randomUUID()
            )
        ).toBe(false)

        expect(
            store.getGeneration(
                generation.tabId
            )?.status
        ).toBe('saving')
    })

    it('should allow a fresh generation after reconciliation', () => {

        const {
            context,
            generation,
            requestId
        } = initializeGeneration()

        const store =
            useDraftGenerationStore.getState()

        store.beginSave(
            generation.tabId,
            generation.id,
            requestId
        )

        store.markCommitted(
            generation.tabId,
            generation.id,
            requestId
        )

        expect(
            store.markReconciled(
                generation.tabId,
                generation.id,
                requestId
            )
        ).toBe(true)

        const next = store.initialize({
            ...context,
            snapshotId: randomUUID()
        })

        expect(next).not.toBeNull()

        expect(next?.id).not.toBe(generation.id)

        expect(next?.status).toBe('active')
    })
})