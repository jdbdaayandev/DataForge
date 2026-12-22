import { describe, expect, it } from 'vitest'
import { resolveConnectionProtection, isConnectionEnvironment } from '../../src/shared/utils/connection-protection.utils'

describe('connection protection policy', () => {
    it('defaults legacy profiles to unclassified', () => {
        expect(resolveConnectionProtection(undefined)).toEqual({ environment: 'unclassified', readOnly: false, requireEnhancedReview: false })
    })
    it.each(['development', 'testing', 'unclassified'])('uses standard protection for %s', environment => {
        expect(resolveConnectionProtection(environment)).toEqual({ environment, readOnly: false, requireEnhancedReview: false })
    })
    it('requires enhanced staging review', () => {
        expect(resolveConnectionProtection('staging')).toEqual({ environment: 'staging', readOnly: false, requireEnhancedReview: true })
    })
    it('requires production read-only and enhanced review', () => {
        expect(resolveConnectionProtection('production')).toEqual({ environment: 'production', readOnly: true, requireEnhancedReview: true })
    })
    it.each([null, '', 'Production', 'prod', true, 1, {}])('rejects invalid classification %j', value => {
        expect(isConnectionEnvironment(value)).toBe(false)
        expect(() => resolveConnectionProtection(value)).toThrow('Invalid connection environment.')
    })
})
