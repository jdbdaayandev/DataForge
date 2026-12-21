import type {
    ConnectionProfile
} from '@shared/types/database.types'

import type {
    CreateConnectionInput,
    UpdateConnectionInput
} from '@shared/types/connection-profile.types'

import type {
    ConnectionFormValues,
    ConnectionFormErrors,
    ConnectionFormSection
} from '../types/connection-form.types'

function validInteger(
    value: string,
    min: number,
    max: number
): boolean {

    if (!/^\d+$/.test(value)) return false

    const number = Number(value)

    return (
        Number.isSafeInteger(number) &&
        number >= min &&
        number <= max
    )
}

export function hasIdentityChanged(
    values: ConnectionFormValues,
    profile: ConnectionProfile
): boolean {

    return (
        values.engine !== profile.engine ||
        values.host.trim() !== profile.host ||
        Number(values.port) !== profile.port ||
        values.username !== profile.username
    )
}

export function profileToForm(
    profile: ConnectionProfile
): ConnectionFormValues {

    if (
        profile.engine !== 'mysql' &&
        profile.engine !== 'mariadb'
    ) {
        throw new Error('Unsupported database engine.')
    }

    return {

        engine: profile.engine,

        name: profile.name,

        host: profile.host,

        port: String(profile.port),

        username: profile.username,

        password: '',

        savePassword: profile.hasSavedPassword,

        database: profile.database ?? '',

        connectionTimeout: String(
            profile.connectionTimeout
        ),

        queryTimeout: String(
            profile.queryTimeout
        ),

        sslEnabled: profile.ssl.enabled,

        sslCA: profile.ssl.ca ?? '',

        sslCert: profile.ssl.cert ?? '',

        sslKey: ''
    }
}

export function validateConnectionForm(
    values: ConnectionFormValues,
    profile?: ConnectionProfile | null,
    purpose: 'test' | 'save' = 'save'
): ConnectionFormErrors {

    const errors: ConnectionFormErrors = {}

    if (!values.name.trim()) {

        errors.name = 'Connection name is required.'

    } else if (values.name.trim().length > 100) {

        errors.name = 'Maximum of 100 characters.'
    }

    if (!values.host.trim()) {

        errors.host = 'Host is required.'

    } else if (
        values.host.length > 255 ||
        /\s/.test(values.host.trim())
    ) {

        errors.host = 'Enter a valid hostname or IP address.'
    }

    if (!validInteger(values.port, 1, 65535)) {

        errors.port = 'Port must be between 1 and 65535.'
    }

    if (!values.username.trim()) {

        errors.username = 'Username is required.'

    } else if (values.username.length > 255) {

        errors.username = 'Maximum of 255 characters.'
    }

    if (values.password.length > 16384) {

        errors.password = 'Password is too long.'
    }

    if (values.database.length > 255) {

        errors.database = 'Database name is too long.'
    }

    if (
        !validInteger(values.connectionTimeout, 1, 300)
    ) {

        errors.connectionTimeout =
            'Enter a value between 1 and 300 seconds.'
    }

    if (
        !validInteger(values.queryTimeout, 1, 3600)
    ) {

        errors.queryTimeout =
            'Enter a value between 1 and 3600 seconds.'
    }

    const identityChanged = profile
        ? hasIdentityChanged(values, profile)
        : false

    if (
        purpose === 'save' &&
        profile &&
        values.savePassword &&
        !values.password &&
        (
            identityChanged ||
            !profile.hasSavedPassword
        )
    ) {

        errors.password =
            'Enter the password again to save credentials.'
    }

    if (values.sslEnabled) {

        if (values.sslCA.length > 262144) {

            errors.sslCA = 'CA certificate is too large.'
        }

        if (values.sslCert.length > 262144) {

            errors.sslCert = 'Client certificate is too large.'
        }

        if (values.sslKey.length > 262144) {

            errors.sslKey = 'Private key is too large.'
        }

        const mayRetainExistingKey = Boolean(
            purpose === 'save' &&
            profile?.ssl.enabled &&
            profile.ssl.cert &&
            profile.ssl.cert.trim() === values.sslCert.trim() &&
            !identityChanged
        )

        if (
            values.sslCert.trim() &&
            !values.sslKey.trim() &&
            !mayRetainExistingKey
        ) {

            errors.sslKey = 'Client private key is required.'
        }

        if (
            values.sslKey.trim() &&
            !values.sslCert.trim()
        ) {

            errors.sslCert = 'Client certificate is required.'
        }
    }

    return errors
}

export function getErrorSection(
    errors: ConnectionFormErrors
): ConnectionFormSection {

    if (
        errors.name ||
        errors.host ||
        errors.port ||
        errors.username ||
        errors.password ||
        errors.database ||
        errors.savePassword
    ) {

        return 'general'
    }

    if (
        errors.connectionTimeout ||
        errors.queryTimeout
    ) {

        return 'advanced'
    }

    if (
        errors.sslCA ||
        errors.sslCert ||
        errors.sslKey
    ) {

        return 'ssl'
    }

    return 'general'
}

export function toConnectionInput(
    values: ConnectionFormValues
): CreateConnectionInput {

    return {

        name: values.name.trim(),

        engine: values.engine,

        host: values.host.trim(),

        port: Number(values.port),

        username: values.username,

        password: values.password,

        savePassword: values.savePassword,

        database: values.database.trim() || undefined,

        connectionTimeout: Number(
            values.connectionTimeout
        ),

        queryTimeout: Number(
            values.queryTimeout
        ),

        ssl: {

            enabled: values.sslEnabled,

            rejectUnauthorized: true,

            ca: values.sslEnabled
                ? values.sslCA.trim() || undefined
                : undefined,

            cert: values.sslEnabled
                ? values.sslCert.trim() || undefined
                : undefined,

            key: values.sslEnabled
                ? values.sslKey.trim() || undefined
                : undefined
        }
    }
}

export function toUpdateConnectionInput(
    values: ConnectionFormValues,
    profile: ConnectionProfile
): UpdateConnectionInput {

    const input = toConnectionInput(values)

    const identityChanged =
        hasIdentityChanged(values, profile)

    return {

        ...input,

        database: values.database.trim(),

        password: values.password.length > 0
            ? values.password
            : undefined,

        clearPassword:
            !values.savePassword || identityChanged
                ? !values.savePassword
                : false,

        ssl: {

            enabled: values.sslEnabled,

            rejectUnauthorized: true,

            ca: values.sslEnabled
                ? values.sslCA.trim()
                : '',

            cert: values.sslEnabled
                ? values.sslCert.trim()
                : '',

            key: values.sslEnabled &&
                values.sslKey.trim()
                    ? values.sslKey.trim()
                    : undefined
        },

        clearSSLKey:
            !values.sslEnabled ||
            !values.sslCert.trim()
    }
}