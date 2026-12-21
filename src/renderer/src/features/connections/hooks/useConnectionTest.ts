import {
    useEffect,
    useRef,
    useState
} from 'react'

import {
    databaseService,
    DatabaseClientError
} from '@/services/database.service'

import type {
    CreateConnectionInput
} from '@shared/types/connection-profile.types'

import type {
    ConnectionTestResult
} from '@shared/types/database.types'

export interface ConnectionTestDetails {

    engine: string

    host: string

    port: number

    result: ConnectionTestResult
}

export function useConnectionTest() {

    const [isTesting, setIsTesting] =
        useState(false)

    const [details, setDetails] =
        useState<ConnectionTestDetails | null>(null)

    const mountedRef = useRef(false)

    const testingRef = useRef(false)

    useEffect(() => {

        mountedRef.current = true

        return () => {

            mountedRef.current = false
        }

    }, [])

    async function testConnection(
        input: CreateConnectionInput
    ): Promise<void> {

        if (testingRef.current) {

            return
        }

        testingRef.current = true

        setIsTesting(true)

        setDetails(null)

        const startedAt = performance.now()

        try {

            const result =
                await databaseService.connection.testUnsaved(
                    input
                )

            if (!mountedRef.current) {

                return
            }

            setDetails({

                engine: input.engine,

                host: input.host,

                port: input.port,

                result
            })

        } catch (error) {

            if (!mountedRef.current) {

                return
            }

            const message =
                error instanceof Error

                    ? error.message

                    : 'Unable to test the database connection.'

            const errorCode =
                error instanceof DatabaseClientError

                    ? error.code

                    : 'UNKNOWN_ERROR'

            setDetails({

                engine: input.engine,

                host: input.host,

                port: input.port,

                result: {

                    success: false,

                    message,

                    errorCode,

                    duration: Math.round(
                        performance.now() - startedAt
                    )
                }
            })

        } finally {

            testingRef.current = false

            if (mountedRef.current) {

                setIsTesting(false)
            }
        }
    }

    function clearResult(): void {

        setDetails(null)
    }

    return {

        isTesting,

        details,

        testConnection,

        clearResult
    }
}