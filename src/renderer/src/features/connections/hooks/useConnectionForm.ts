import {
    useEffect,
    useState
} from 'react'

import { databaseService } from '@/services/database.service'

import type {
    ConnectionProfile
} from '@shared/types/database.types'

import {
    createDefaultConnectionForm
} from '../constants/connection.constants'

import {
    validateConnectionForm,
    getErrorSection,
    toConnectionInput,
    toUpdateConnectionInput,
    profileToForm
} from '../utils/connection-form.utils'

import type {
    SupportedEngine,
    ConnectionFormValues,
    ConnectionFormErrors,
    ConnectionFormSection,
    ConnectionFieldChange
} from '../types/connection-form.types'

export function useConnectionForm(
    initialEngine: SupportedEngine = 'mysql',
    profile: ConnectionProfile | null = null
) {

    function initialValues(): ConnectionFormValues {

        return profile
            ? profileToForm(profile)
            : createDefaultConnectionForm(initialEngine)
    }

    const [values, setValues] =
        useState<ConnectionFormValues>(initialValues)

    const [errors, setErrors] =
        useState<ConnectionFormErrors>({})

    const [section, setSection] =
        useState<ConnectionFormSection>('general')

    const [credentialAvailable, setCredentialAvailable] =
        useState(false)

    const [credentialLoading, setCredentialLoading] =
        useState(true)

    const [credentialMessage, setCredentialMessage] =
        useState('Checking secure storage...')

    useEffect(() => {

        let active = true

        async function checkCredentials(): Promise<void> {

            try {

                const status =
                    await databaseService.credentials.status()

                if (!active) return

                setCredentialAvailable(status.available)

                setCredentialMessage(status.message)

            } catch {

                if (!active) return

                setCredentialAvailable(false)

                setCredentialMessage(
                    'Secure credential storage is unavailable.'
                )

            } finally {

                if (active) {

                    setCredentialLoading(false)
                }
            }
        }

        void checkCredentials()

        return () => {

            active = false
        }

    }, [])

    const setField: ConnectionFieldChange = (
        field,
        value
    ) => {

        setValues(previous => ({
            ...previous,
            [field]: value
        }))

        setErrors(previous => ({
            ...previous,
            [field]: undefined
        }))
    }

    function selectEngine(
        engine: SupportedEngine
    ): void {

        setValues(previous => {

            if (previous.engine === engine) {

                return previous
            }

            const oldDefault =
                createDefaultConnectionForm(previous.engine)

            const newDefault =
                createDefaultConnectionForm(engine)

            return {

                ...previous,

                engine,

                name: previous.name === oldDefault.name
                    ? newDefault.name
                    : previous.name,

                port: previous.port === oldDefault.port
                    ? newDefault.port
                    : previous.port
            }
        })

        setErrors({})
    }

    function validate(
        purpose: 'test' | 'save' = 'save'
    ): boolean {

        const result = validateConnectionForm(
            values,
            profile,
            purpose
        )

        if (purpose === 'save') {

            if (
                values.savePassword &&
                !credentialAvailable &&
                (
                    !profile?.hasSavedPassword ||
                    values.password.length > 0
                )
            ) {

                result.savePassword =
                    'Secure password storage is unavailable.'
            }

            if (
                values.sslEnabled &&
                values.sslKey.trim() &&
                !credentialAvailable
            ) {

                result.sslKey =
                    'Secure private key storage is unavailable.'
            }
        }

        setErrors(result)

        if (Object.keys(result).length > 0) {

            setSection(getErrorSection(result))

            return false
        }

        return true
    }

    function getInput() {

        if (!validate('save')) return null

        return toConnectionInput(values)
    }

    function getTestInput() {

        if (!validate('test')) return null

        return {
            ...toConnectionInput(values),
            savePassword: false
        }
    }

    function getUpdateInput() {

        if (!profile || !validate('save')) {

            return null
        }

        return toUpdateConnectionInput(
            values,
            profile
        )
    }

    function reset(): void {

        setValues(initialValues())

        setErrors({})

        setSection('general')
    }

    return {

        values,

        errors,

        section,

        setSection,

        setField,

        selectEngine,

        validate,

        getInput,

        getTestInput,

        getUpdateInput,

        reset,

        credentialAvailable,

        credentialLoading,

        credentialMessage
    }
}