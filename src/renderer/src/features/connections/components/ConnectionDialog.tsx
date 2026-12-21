import {
    useRef,
    useState
} from 'react'

import {
    Database,
    Plug,
    Save,
    RotateCcw,
    AlertCircle
} from 'lucide-react'

import {
    Button,
    Dialog
} from '@/components/ui'

import { cn } from '@/lib/utils'

import { notify } from '@/features/notifications/stores/notification.store'

import { useWorkspaceStore } from '@/stores/workspace.store'

import type {
    ConnectionProfile
} from '@shared/types/database.types'

import {
    CONNECTION_SECTIONS
} from '../constants/connection.constants'

import {
    useConnectionDialogStore
} from '../stores/connection-dialog.store'

import {
    useConnectionsStore
} from '../stores/connections.store'

import {
    useConnectionForm
} from '../hooks/useConnectionForm'

import {
    useConnectionTest
} from '../hooks/useConnectionTest'

import type {
    SupportedEngine,
    ConnectionFieldChange
} from '../types/connection-form.types'

import ConnectionEngineSelector
    from './ConnectionEngineSelector'

import ConnectionGeneralForm
    from './ConnectionGeneralForm'

import ConnectionAdvancedForm
    from './ConnectionAdvancedForm'

import ConnectionSSLForm
    from './ConnectionSSLForm'

import ConnectionTestResult
    from './ConnectionTestResult'

interface ConnectionDialogContentProps {

    initialEngine: SupportedEngine

    profile: ConnectionProfile | null

    onClose: () => void
}

function ConnectionDialogContent({

    initialEngine,

    profile,

    onClose

}: ConnectionDialogContentProps): React.JSX.Element {

    const form = useConnectionForm(
        initialEngine,
        profile
    )

    const connectionTest = useConnectionTest()

    const createConnection =
        useConnectionsStore(
            state => state.createConnection
        )

    const updateConnection =
        useConnectionsStore(
            state => state.updateConnection
        )

    const [isSaving, setIsSaving] =
        useState(false)

    const [saveError, setSaveError] =
        useState<string | null>(null)

    const operationRef = useRef(false)

    const isEditing = profile !== null

    const busy =
        isSaving || connectionTest.isTesting

    function clearFeedback(): void {

        setSaveError(null)

        connectionTest.clearResult()
    }

    const handleFieldChange: ConnectionFieldChange = (
        field,
        value
    ) => {

        if (busy) return

        clearFeedback()

        form.setField(field, value)
    }

    function handleClose(): void {

        if (busy || operationRef.current) return

        onClose()
    }

    async function handleTestConnection(): Promise<void> {

        if (busy || operationRef.current) return

        clearFeedback()

        if (
            profile?.hasSavedPassword &&
            !form.values.password
        ) {

            setSaveError(
                'Enter the database password to test the edited settings. ' +
                'Your saved password will remain unchanged.'
            )

            form.setSection('general')

            return
        }

        const input = form.getTestInput()

        if (!input) return

        operationRef.current = true

        try {

            await connectionTest.testConnection(input)

        } finally {

            operationRef.current = false
        }
    }

    async function handleSave(): Promise<void> {

        if (busy || operationRef.current) return

        setSaveError(null)

        const input = profile
            ? form.getUpdateInput()
            : form.getInput()

        if (!input) return

        operationRef.current = true

        setIsSaving(true)

        try {

            let connection: ConnectionProfile

            if (profile) {

                const updateInput =
                    form.getUpdateInput()

                if (!updateInput) return

                connection = await updateConnection(
                    profile.id,
                    updateInput
                )

            } else {

                const createInput =
                    form.getInput()

                if (!createInput) return

                connection = await createConnection(
                    createInput
                )
            }

            const message = isEditing
                ? `${connection.name} updated successfully.`
                : `${connection.name} saved successfully.`

            notify({

                type: 'success',

                title: isEditing
                    ? 'Connection updated'
                    : 'Connection saved',

                message
            })

            useWorkspaceStore
                .getState()
                .setStatusMessage(message)

            onClose()

        } catch (error) {

            const message = error instanceof Error
                ? error.message
                : 'Unable to save the connection.'

            setSaveError(message)

            notify({

                type: 'error',

                title: 'Save connection failed',

                message
            })

        } finally {

            operationRef.current = false

            setIsSaving(false)
        }
    }

    const sharedProps = {

        values: form.values,

        errors: form.errors,

        onChange: handleFieldChange
    }

    return (

        <Dialog
            open={true}
            title={
                isEditing
                    ? 'Edit Connection'
                    : 'New Connection'
            }
            description="Configure your database connection."
            onClose={handleClose}
            className="w-[640px] max-w-[calc(100vw-32px)]"
            footer={

                <div className="flex w-full items-center gap-2">

                    <Button
                        variant="outline"
                        loading={connectionTest.isTesting}
                        disabled={busy}
                        onClick={() => {
                            void handleTestConnection()
                        }}
                    >

                        {!connectionTest.isTesting && (
                            <Plug size={15} />
                        )}

                        {connectionTest.isTesting
                            ? 'Testing...'
                            : 'Test Connection'
                        }

                    </Button>

                    <div className="flex-1" />

                    <Button
                        variant="ghost"
                        disabled={busy}
                        onClick={handleClose}
                    >

                        Cancel

                    </Button>

                    <Button
                        loading={isSaving}
                        disabled={
                            busy ||
                            form.credentialLoading
                        }
                        onClick={() => {
                            void handleSave()
                        }}
                    >

                        {!isSaving && <Save size={15} />}

                        {isSaving
                            ? 'Saving...'
                            : isEditing
                                ? 'Save Changes'
                                : 'Save Connection'
                        }

                    </Button>

                </div>
            }
        >

            <div className="flex min-h-0 flex-col gap-4">

                <fieldset
                    disabled={busy}
                    className="min-w-0 space-y-4 disabled:opacity-70"
                >

                    <div className="flex items-center gap-3">

                        <div className="flex size-10 items-center justify-center rounded-lg bg-selection text-primary">

                            <Database size={22} />

                        </div>

                        <div>

                            <h3 className="font-semibold">

                                Database Engine

                            </h3>

                            <p className="text-xs text-muted">

                                Select your database server.

                            </p>

                        </div>

                    </div>

                    <ConnectionEngineSelector
                        value={form.values.engine}
                        onChange={engine => {

                            clearFeedback()

                            form.selectEngine(engine)
                        }}
                    />

                    <div className="flex items-center border-b border-border">

                        {CONNECTION_SECTIONS.map(section => (

                            <button
                                key={section.id}
                                type="button"
                                aria-pressed={
                                    form.section === section.id
                                }
                                onClick={() =>
                                    form.setSection(section.id)
                                }
                                className={cn(

                                    'border-b-2 px-4 py-2.5',

                                    'text-xs font-medium',

                                    form.section === section.id

                                        ? 'border-primary text-primary'

                                        : 'border-transparent text-muted hover:text-foreground'
                                )}
                            >

                                {section.label}

                            </button>

                        ))}

                        <div className="flex-1" />

                        <button
                            type="button"
                            title="Reset form"
                            aria-label="Reset form"
                            onClick={() => {

                                clearFeedback()

                                form.reset()
                            }}
                            className="flex size-8 items-center justify-center rounded text-muted hover:bg-secondary"
                        >

                            <RotateCcw size={15} />

                        </button>

                    </div>

                </fieldset>

                <div className="max-h-[min(420px,calc(100vh-340px))] min-h-0 space-y-4 overflow-y-auto px-1 pb-2">

                    <fieldset
                        disabled={busy}
                        className="min-w-0 disabled:opacity-70"
                    >

                        {form.section === 'general' && (

                            <ConnectionGeneralForm
                                {...sharedProps}
                                credentialAvailable={
                                    form.credentialAvailable
                                }
                                credentialLoading={
                                    form.credentialLoading
                                }
                                credentialMessage={
                                    form.credentialMessage
                                }
                                hasSavedPassword={
                                    profile?.hasSavedPassword
                                }
                            />

                        )}

                        {form.section === 'advanced' && (

                            <ConnectionAdvancedForm
                                {...sharedProps}
                            />

                        )}

                        {form.section === 'ssl' && (

                            <>

                                {profile?.ssl.cert && (

                                    <p className="mb-3 text-xs text-muted">

                                        Leave the private key empty
                                        to retain the existing key
                                        when the certificate and
                                        server identity are unchanged.

                                    </p>

                                )}

                                <ConnectionSSLForm
                                    {...sharedProps}
                                />

                            </>

                        )}

                    </fieldset>

                    {saveError && (

                        <div
                            role="alert"
                            className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/5 p-3"
                        >

                            <AlertCircle
                                size={17}
                                className="shrink-0 text-danger"
                            />

                            <p className="text-xs text-danger">

                                {saveError}

                            </p>

                        </div>

                    )}

                    <ConnectionTestResult
                        isTesting={connectionTest.isTesting}
                        details={connectionTest.details}
                        onDismiss={connectionTest.clearResult}
                    />

                </div>

            </div>

        </Dialog>
    )
}

export default function ConnectionDialog(): React.JSX.Element | null {

    const isOpen =
        useConnectionDialogStore(state => state.isOpen)

    const initialEngine =
        useConnectionDialogStore(state => state.initialEngine)

    const profile =
        useConnectionDialogStore(
            state => state.editingConnection
        )

    const close =
        useConnectionDialogStore(state => state.close)

    if (!isOpen) return null

    return (

        <ConnectionDialogContent
            key={profile?.id ?? 'new'}
            initialEngine={initialEngine}
            profile={profile}
            onClose={close}
        />

    )
}