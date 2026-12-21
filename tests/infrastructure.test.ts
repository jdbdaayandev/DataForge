import {
    describe,
    expect,
    it
} from 'vitest'

import {
    createMutationRequestId,
    isValidMutationRequestId
} from '../src/renderer/src/features/data-grid/utils/mutation-request-id.utils'

// =========================================
// Testing infrastructure
// =========================================

describe('Testing Infrastructure', () => {

    it('should execute Vitest tests', () => {

        expect(1 + 1).toBe(2)
    })

    it('should generate a valid mutation request ID', () => {

        const requestId =
            createMutationRequestId()

        expect(
            isValidMutationRequestId(requestId)
        ).toBe(true)
    })

    it('should generate unique request IDs', () => {

        const ids = Array.from(

            { length: 100 },

            () => createMutationRequestId()
        )

        expect(
            new Set(ids).size
        ).toBe(100)
    })

    it('should reject invalid request IDs', () => {

        expect(
            isValidMutationRequestId('')
        ).toBe(false)

        expect(
            isValidMutationRequestId('invalid')
        ).toBe(false)

        expect(
            isValidMutationRequestId('123456')
        ).toBe(false)
    })

    it('should reject malformed UUIDs', () => {

        expect(

            isValidMutationRequestId(
                '00000000-0000-0000-0000-000000000000'
            )

        ).toBe(false)
    })
})