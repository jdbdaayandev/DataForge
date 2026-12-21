// =========================================
// Generate mutation request identifier
// =========================================

export function createMutationRequestId(): string {

    return globalThis.crypto.randomUUID()
}

// =========================================
// Validate mutation request identifier
// =========================================

export function isValidMutationRequestId(
    value: unknown
): value is string {

    if (typeof value !== 'string') {
        return false
    }

    const pattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

    return pattern.test(value)
}