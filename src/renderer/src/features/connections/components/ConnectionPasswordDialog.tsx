import {
    useRef,
    useState
} from 'react'

import {
    Database,
    Plug,
    Eye,
    EyeOff,
    ShieldCheck,
    AlertCircle
} from 'lucide-react'

import {
    Button,
    Dialog,
    Input
} from '@/components/ui'

import {
    useConnectionPasswordStore
} from '../stores/connection-password.store'

import {
    connectConnection
} from '../services/connection-actions'

import type {
    ConnectionProfile
} from '@shared/types/database.types'

interface PasswordDialogContentProps {

    connection: ConnectionProfile

    onClose: () => void
}

function PasswordDialogContent({

    connection,

    onClose

}: PasswordDialogContentProps): React.JSX.Element {

    const [password, setPassword] =
        useState('')

    const [showPassword, setShowPassword] =
        useState(false)

    const [isConnecting, setIsConnecting] =
        useState(false)

    const [error, setError] =
        useState<string | null>(null)

    const connectingRef = useRef(false)

    function handleClose(): void {

        if (connectingRef.current) return

        setPassword('')

        onClose()
    }

    async function handleConnect(): Promise<void> {

        if (connectingRef.current) return

        connectingRef.current = true

        setIsConnecting(true)

        setError(null)

        try {

            await connectConnection(
                connection.id,
                { password }
            )

            setPassword('')

            onClose()

        } catch (error) {

            setError(
                error instanceof Error
                    ? error.message
                    : 'Unable to connect.'
            )

        } finally {

            connectingRef.current = false

            setIsConnecting(false)
        }
    }

    return (

        <Dialog
            open={true}
            title="Database Authentication"
            description="Enter your database password."
            onClose={handleClose}
            className="w-[440px] max-w-[calc(100vw-32px)]"
            footer={

                <div className="flex w-full justify-end gap-2">

                    <Button
                        variant="ghost"
                        disabled={isConnecting}
                        onClick={handleClose}
                    >

                        Cancel

                    </Button>

                    <Button
                        loading={isConnecting}
                        disabled={isConnecting}
                        onClick={() => {
                            void handleConnect()
                        }}
                    >

                        {!isConnecting && (
                            <Plug size={15} />
                        )}

                        {isConnecting
                            ? 'Connecting...'
                            : 'Connect'
                        }

                    </Button>

                </div>
            }
        >

            <div className="space-y-4">

                <div className="flex items-center gap-3 rounded-lg border border-border bg-surface p-3">

                    <div className="flex size-10 items-center justify-center rounded-lg bg-selection text-primary">

                        <Database size={22} />

                    </div>

                    <div className="min-w-0">

                        <h3 className="truncate font-semibold">

                            {connection.name}

                        </h3>

                        <p className="break-all font-mono text-xs text-muted">

                            {connection.host}:{connection.port}

                        </p>

                    </div>

                </div>

                <Input
                    label="Username"
                    value={connection.username}
                    readOnly
                    disabled
                />

                <div className="relative">

                    <Input
                        label="Password"
                        type={
                            showPassword
                                ? 'text'
                                : 'password'
                        }
                        value={password}
                        autoFocus
                        autoComplete="off"
                        disabled={isConnecting}
                        placeholder="Enter database password"
                        className="pr-10"
                        onChange={event => {

                            setPassword(event.target.value)

                            setError(null)
                        }}
                        onKeyDown={event => {

                            if (event.key === 'Enter') {

                                event.preventDefault()

                                void handleConnect()
                            }
                        }}
                    />

                    <button
                        type="button"
                        disabled={isConnecting}
                        aria-label={
                            showPassword
                                ? 'Hide password'
                                : 'Show password'
                        }
                        onClick={() =>
                            setShowPassword(previous => !previous)
                        }
                        className="absolute right-2 top-6 flex size-7 items-center justify-center rounded text-muted hover:bg-secondary"
                    >

                        {showPassword
                            ? <EyeOff size={16} />
                            : <Eye size={16} />
                        }

                    </button>

                </div>

                {error && (

                    <div
                        role="alert"
                        className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/5 p-3"
                    >

                        <AlertCircle
                            size={16}
                            className="shrink-0 text-danger"
                        />

                        <p className="break-words text-xs text-danger">

                            {error}

                        </p>

                    </div>

                )}

                <div className="flex items-start gap-2">

                    <ShieldCheck
                        size={16}
                        className="shrink-0 text-muted"
                    />

                    <p className="text-xs leading-relaxed text-muted">

                        Your password will only be used
                        for this connection attempt.

                    </p>

                </div>

            </div>

        </Dialog>
    )
}

export default function ConnectionPasswordDialog(): React.JSX.Element | null {

    const isOpen =
        useConnectionPasswordStore(
            state => state.isOpen
        )

    const connection =
        useConnectionPasswordStore(
            state => state.connection
        )

    const close =
        useConnectionPasswordStore(
            state => state.close
        )

    if (!isOpen || !connection) {

        return null
    }

    return (

        <PasswordDialogContent
            key={connection.id}
            connection={connection}
            onClose={close}
        />

    )
}