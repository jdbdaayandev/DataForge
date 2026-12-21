import {
    beforeEach,
    describe,
    expect,
    it
} from 'vitest'

import { randomUUID } from 'node:crypto'

import {
    MutationRegistry
} from '../../../../src/main/database/mutations/mutation.registry'

import type {
    MutationRequestIdentity
} from '../../../../src/shared/types/mutation-tracking.types'

import type {
    MutationResult
} from '../../../../src/shared/types/mutation.types'

function createIdentity(): MutationRequestIdentity {

    return {
        requestId: randomUUID(),
        connectionId: 'test-connection',
        expectedConnectedAt: Date.now(),
        fingerprint: 'a'.repeat(64)
    }
}

function createResult(): MutationResult {

    return {
        committed: true,

        operations: [
            {
                id: 'insert:1',
                type: 'insert',
                affectedRows: 1,
                insertId: '1'
            }
        ],

        summary: {
            inserted: 1,
            updated: 0,
            deleted: 0,
            total: 1
        },

        duration: 10
    }
}

describe('Mutation Registry', () => {

    let registry: MutationRegistry

    beforeEach(() => {

        registry = new MutationRegistry()
    })

    it('should register a new mutation request', () => {

        const identity = createIdentity()

        const resolution = registry.resolve(identity)

        expect(resolution.action).toBe('execute')

        expect(
            registry.get(identity.requestId)?.status
        ).toBe('pending')
    })

    it('should reject duplicate pending requests', () => {

        const identity = createIdentity()

        registry.resolve(identity)

        const duplicate = registry.resolve(identity)

        expect(duplicate.action).toBe('reject')
    })

    it('should reject duplicate executing requests', () => {

        const identity = createIdentity()

        registry.resolve(identity)

        registry.markExecuting(identity.requestId)

        const duplicate = registry.resolve(identity)

        expect(duplicate.action).toBe('reject')
    })

    it('should return the original committed result', () => {

        const identity = createIdentity()

        const result = createResult()

        registry.resolve(identity)

        registry.markExecuting(identity.requestId)

        registry.markCommitted(
            identity.requestId,
            result
        )

        const replay = registry.resolve(identity)

        expect(replay.action).toBe('return-result')

        if (replay.action === 'return-result') {

            expect(replay.result).toEqual(result)
        }
    })

    it('should reject reused IDs with different payloads', () => {

        const identity = createIdentity()

        registry.resolve(identity)

        const modifiedIdentity = {
            ...identity,
            fingerprint: 'b'.repeat(64)
        }

        expect(
            registry.resolve(modifiedIdentity).action
        ).toBe('reject')
    })

    it('should reject reused IDs from another connection', () => {

        const identity = createIdentity()

        registry.resolve(identity)

        expect(
            registry.resolve({
                ...identity,
                connectionId: 'another-connection'
            }).action
        ).toBe('reject')
    })

    it('should reject reused IDs from another session', () => {

        const identity = createIdentity()

        registry.resolve(identity)

        expect(
            registry.resolve({
                ...identity,
                expectedConnectedAt:
                    identity.expectedConnectedAt + 1
            }).action
        ).toBe('reject')
    })

    it('should not execute a previously failed request', () => {

        const identity = createIdentity()

        registry.resolve(identity)

        registry.markExecuting(identity.requestId)

        registry.markFailed(
            identity.requestId,
            {
                code: 'TRANSACTION_FAILED',
                message: 'Transaction rolled back.',
                requiresVerification: false
            }
        )

        expect(
            registry.resolve(identity).action
        ).toBe('reject')
    })

    it('should block requests with unknown commit outcomes', () => {

        const identity = createIdentity()

        registry.resolve(identity)

        registry.markExecuting(identity.requestId)

        registry.markVerificationRequired(
            identity.requestId,
            {
                code: 'COMMIT_UNKNOWN',
                message: 'Commit outcome is unknown.',
                requiresVerification: true
            }
        )

        const replay = registry.resolve(identity)

        expect(replay.action).toBe('reject')

        if (replay.action === 'reject') {

            expect(
                replay.error.requiresVerification
            ).toBe(true)
        }
    })

    it('should allow a new independent request', () => {

        const first = createIdentity()

        registry.resolve(first)

        registry.markExecuting(first.requestId)

        registry.markCommitted(
            first.requestId,
            createResult()
        )

        const second = {
            ...first,
            requestId: randomUUID()
        }

        expect(
            registry.resolve(second).action
        ).toBe('execute')
    })
})