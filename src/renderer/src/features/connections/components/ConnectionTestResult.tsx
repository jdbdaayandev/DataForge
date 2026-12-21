import {
    CheckCircle2,
    XCircle,
    LoaderCircle,
    Database,
    Clock,
    Server,
    X,
    Info
} from 'lucide-react'

import { cn } from '@/lib/utils'

import type {
    ConnectionTestDetails
} from '../hooks/useConnectionTest'

interface ConnectionTestResultProps {

    isTesting: boolean

    details: ConnectionTestDetails | null

    onDismiss: () => void
}

function getErrorSuggestion(
    code?: string
): string {

    switch (code) {

        case 'CONNECTION_FAILED':

            return (
                'Check whether the database server is running ' +
                'and the host and port are correct.'
            )

        case 'CONNECTION_TIMEOUT':

            return (
                'Check your network connection, firewall ' +
                'and connection timeout settings.'
            )

        case 'QUERY_TIMEOUT':

            return (
                'The server did not respond in time. ' +
                'Try increasing the query timeout.'
            )

        case 'AUTHENTICATION_FAILED':

            return (
                'Verify your database username and password.'
            )

        case 'ACCESS_DENIED':

            return (
                'Your database account may not have ' +
                'the required permissions.'
            )

        case 'DATABASE_NOT_FOUND':

            return (
                'Check the default database name ' +
                'or leave it empty.'
            )

        case 'INVALID_CONFIGURATION':

            return (
                'Review your connection configuration.'
            )

        default:

            return (
                'Review your connection settings, SSL ' +
                'configuration and database server availability.'
            )
    }
}

export default function ConnectionTestResult({

    isTesting,

    details,

    onDismiss

}: ConnectionTestResultProps): React.JSX.Element | null {

    if (isTesting) {

        return (

            <div
                role="status"
                className="flex items-center gap-3 rounded-lg border border-border bg-surface p-4"
            >

                <LoaderCircle
                    size={23}
                    className="shrink-0 animate-spin text-primary"
                />

                <div>

                    <h4 className="font-semibold">

                        Testing connection...

                    </h4>

                    <p className="mt-1 text-xs text-muted">

                        Establishing a connection to
                        the database server.

                    </p>

                </div>

            </div>
        )
    }

    if (!details) {

        return null
    }

    const { result } = details

    const engineName =
        details.engine === 'mysql'

            ? 'MySQL'

            : 'MariaDB'

    return (

        <div
            role={result.success ? 'status' : 'alert'}
            className={cn(

                'rounded-lg border p-4',

                result.success

                    ? 'border-success/30 bg-success/5'

                    : 'border-danger/30 bg-danger/5'
            )}
        >

            <div className="flex items-start gap-3">

                {result.success ? (

                    <CheckCircle2
                        size={24}
                        className="shrink-0 text-success"
                    />

                ) : (

                    <XCircle
                        size={24}
                        className="shrink-0 text-danger"
                    />

                )}

                <div className="min-w-0 flex-1">

                    <h4
                        className={cn(

                            'font-semibold',

                            result.success

                                ? 'text-success'

                                : 'text-danger'
                        )}
                    >

                        {result.success

                            ? 'Connection successful'

                            : 'Connection failed'
                        }

                    </h4>

                    <p className="mt-1 break-words text-xs leading-relaxed text-muted">

                        {result.message}

                    </p>

                </div>

                <button
                    type="button"
                    title="Dismiss result"
                    aria-label="Dismiss result"
                    onClick={onDismiss}
                    className="flex size-6 shrink-0 items-center justify-center rounded text-muted hover:bg-secondary"
                >

                    <X size={15} />

                </button>

            </div>

            <div className="mt-4 space-y-3 border-t border-border pt-3">

                <div className="flex items-center gap-2">

                    <Database
                        size={14}
                        className="text-muted"
                    />

                    <span className="text-xs text-muted">

                        Database engine

                    </span>

                    <span className="ml-auto text-xs font-medium">

                        {engineName}

                    </span>

                </div>

                <div className="flex items-center gap-2">

                    <Server
                        size={14}
                        className="text-muted"
                    />

                    <span className="text-xs text-muted">

                        Server

                    </span>

                    <span className="ml-auto break-all font-mono text-xs">

                        {details.host}:{details.port}

                    </span>

                </div>

                {result.serverVersion && (

                    <div className="flex items-center gap-2">

                        <Info
                            size={14}
                            className="text-muted"
                        />

                        <span className="text-xs text-muted">

                            Server version

                        </span>

                        <span className="ml-auto break-all font-mono text-xs">

                            {result.serverVersion}

                        </span>

                    </div>

                )}

                <div className="flex items-center gap-2">

                    <Clock
                        size={14}
                        className="text-muted"
                    />

                    <span className="text-xs text-muted">

                        Test duration

                    </span>

                    <span className="ml-auto font-mono text-xs">

                        {result.duration} ms

                    </span>

                </div>

            </div>

            {!result.success && (

                <div className="mt-3 rounded-md bg-background/70 p-3">

                    {result.errorCode && (

                        <p className="mb-2 break-all font-mono text-[10px] text-danger">

                            {result.errorCode}

                        </p>

                    )}

                    <p className="text-xs leading-relaxed text-muted">

                        {getErrorSuggestion(
                            result.errorCode
                        )}

                    </p>

                </div>

            )}

        </div>
    )
}