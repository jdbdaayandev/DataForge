import {
    useEffect,
    useRef
} from 'react'

import {
    AlertTriangle,
    Database,
    LoaderCircle,
    Pencil,
    PlusCircle,
    Save,
    ShieldCheck,
    Table2,
    Trash2,
    X
} from 'lucide-react'

import type {
    MutationRequest
} from '@shared/types/mutation.types'

import {
    getMutationSummary
} from '../utils/mutation-payload.utils'

interface SaveChangesDialogProps {

    request: MutationRequest

    isSaving: boolean

    error?: string | null

    requiresVerification?: boolean

    onConfirm: () => void

    onClose: () => void
}

function SaveChangesDialog({

    request,

    isSaving,

    error = null,

    requiresVerification = false,

    onConfirm,

    onClose

}: SaveChangesDialogProps) {

    const dialogRef =
        useRef<HTMLDialogElement>(null)

    const cancelRef =
        useRef<HTMLButtonElement>(null)

    const summary =
        getMutationSummary(request)

    const canSave =

        !isSaving &&

        !requiresVerification &&

        summary.total > 0

    // -------------------------------------
    // Native modal lifecycle
    // -------------------------------------

    useEffect(() => {

        const dialog = dialogRef.current

        if (!dialog) {
            return
        }

        if (!dialog.open) {

            dialog.showModal()
        }

        cancelRef.current?.focus()

        return () => {

            if (dialog.open) {

                dialog.close()
            }
        }

    }, [])

    // -------------------------------------
    // Close dialog
    // -------------------------------------

    function handleClose(): void {

        if (isSaving) {
            return
        }

        onClose()
    }

    // -------------------------------------
    // Confirm save
    // -------------------------------------

    function handleConfirm(): void {

        if (!canSave) {
            return
        }

        onConfirm()
    }

    return (

        <dialog

            ref={dialogRef}

            aria-labelledby="save-changes-title"

            aria-describedby="save-changes-description"

            aria-busy={isSaving}

            onCancel={event => {

                event.preventDefault()

                handleClose()
            }}

            className="
                fixed inset-0 m-auto
                w-[480px]
                max-w-[calc(100vw-32px)]
                max-h-[calc(100vh-32px)]
                overflow-y-auto
                rounded-xl
                border border-border
                bg-surface
                text-foreground
                shadow-2xl
                backdrop:bg-black/50
            "
        >

            {/* Header */}

            <header
                className="
                    flex items-center
                    gap-3 p-5
                    border-b border-border
                "
            >

                <div
                    className="
                        flex h-11 w-11
                        shrink-0
                        items-center
                        justify-center
                        rounded-lg
                        bg-primary/10
                        text-primary
                    "
                >
                    <Save size={21} />
                </div>

                <div className="flex-1 min-w-0">

                    <h2
                        id="save-changes-title"
                        className="text-base font-semibold"
                    >
                        Save Changes
                    </h2>

                    <p
                        id="save-changes-description"
                        className="text-xs text-muted"
                    >
                        Review pending database operations.
                    </p>

                </div>

                <button

                    type="button"

                    title="Close"

                    aria-label="Close confirmation dialog"

                    disabled={isSaving}

                    onClick={handleClose}

                    className="
                        rounded-md p-1.5
                        text-muted
                        hover:bg-secondary
                        hover:text-foreground
                        disabled:opacity-40
                        disabled:cursor-not-allowed
                    "
                >
                    <X size={18} />
                </button>

            </header>

            {/* Content */}

            <div className="space-y-4 p-5">

                {/* Target database */}

                <section
                    className="
                        space-y-3
                        rounded-lg
                        border border-border
                        bg-background
                        p-3
                    "
                >

                    <p
                        className="
                            text-[11px]
                            font-medium
                            uppercase
                            tracking-wide
                            text-muted
                        "
                    >
                        Target database
                    </p>

                    <div className="flex items-center gap-2">

                        <Database
                            size={15}
                            className="shrink-0 text-muted"
                        />

                        <span
                            className="
                                min-w-0
                                break-all
                                text-sm
                                font-medium
                            "
                        >
                            {request.table.databaseName}
                        </span>

                    </div>

                    {request.table.schemaName && (

                        <div
                            className="
                                pl-6
                                text-xs
                                break-all
                                text-muted
                            "
                        >
                            Schema: {request.table.schemaName}
                        </div>

                    )}

                    <div className="flex items-center gap-2">

                        <Table2
                            size={15}
                            className="shrink-0 text-muted"
                        />

                        <span
                            className="
                                min-w-0
                                break-all
                                text-sm
                                font-mono
                            "
                        >
                            {request.table.tableName}
                        </span>

                    </div>

                </section>

                {/* Mutation summary */}

                <section className="grid grid-cols-3 gap-2">

                    {/* Insert */}

                    <div
                        className="
                            rounded-lg
                            border border-border
                            p-3
                        "
                    >

                        <PlusCircle
                            size={17}
                            className="text-success"
                        />

                        <p
                            className="
                                mt-2
                                text-2xl
                                font-semibold
                                tabular-nums
                                text-success
                            "
                        >
                            {summary.inserted}
                        </p>

                        <p className="text-xs text-muted">
                            Insert
                        </p>

                    </div>

                    {/* Update */}

                    <div
                        className="
                            rounded-lg
                            border border-border
                            p-3
                        "
                    >

                        <Pencil
                            size={17}
                            className="text-primary"
                        />

                        <p
                            className="
                                mt-2
                                text-2xl
                                font-semibold
                                tabular-nums
                                text-primary
                            "
                        >
                            {summary.updated}
                        </p>

                        <p className="text-xs text-muted">
                            Update
                        </p>

                    </div>

                    {/* Delete */}

                    <div
                        className="
                            rounded-lg
                            border border-border
                            p-3
                        "
                    >

                        <Trash2
                            size={17}
                            className="text-danger"
                        />

                        <p
                            className="
                                mt-2
                                text-2xl
                                font-semibold
                                tabular-nums
                                text-danger
                            "
                        >
                            {summary.deleted}
                        </p>

                        <p className="text-xs text-muted">
                            Delete
                        </p>

                    </div>

                </section>

                {/* Total operations */}

                <div
                    className="
                        flex items-center
                        justify-between
                        text-xs
                    "
                >

                    <span className="text-muted">
                        Total pending operations
                    </span>

                    <span className="font-semibold tabular-nums">

                        {summary.total}

                        {' '}

                        {summary.total === 1
                            ? 'record'
                            : 'records'}

                    </span>

                </div>

                {/* Deletion warning */}

                {summary.deleted > 0 && (

                    <section
                        className="
                            flex items-start gap-3
                            rounded-lg
                            border border-warning/20
                            bg-warning/10
                            p-3
                        "
                    >

                        <AlertTriangle
                            size={17}
                            className="shrink-0 text-warning"
                        />

                        <div className="space-y-1">

                            <p
                                className="
                                    text-xs
                                    font-semibold
                                    text-warning
                                "
                            >
                                Permanent database changes
                            </p>

                            <p className="text-xs leading-relaxed">

                                Deleted records cannot be
                                restored through DataForge
                                Studio after committing.

                            </p>

                        </div>

                    </section>

                )}

                {/* Transaction information */}

                <div className="flex items-start gap-2">

                    <ShieldCheck
                        size={16}
                        className="shrink-0 text-success"
                    />

                    <p
                        className="
                            text-xs
                            leading-relaxed
                            text-muted
                        "
                    >
                        Operations will be submitted as
                        a single database transaction.
                    </p>

                </div>

                {/* Save error */}

                {error && (

                    <section

                        role="alert"

                        className="
                            flex items-start gap-3
                            rounded-lg
                            border border-danger/20
                            bg-danger/10
                            p-3
                        "
                    >

                        <AlertTriangle
                            size={17}
                            className="shrink-0 text-danger"
                        />

                        <div className="min-w-0 space-y-1">

                            <p
                                className="
                                    text-xs
                                    font-semibold
                                    text-danger
                                "
                            >

                                {requiresVerification

                                    ? 'Verification required'

                                    : 'Unable to save changes'}

                            </p>

                            <p
                                className="
                                    break-words
                                    text-xs
                                    leading-relaxed
                                "
                            >
                                {error}
                            </p>

                        </div>

                    </section>

                )}

                {/* Uncertain transaction warning */}

                {requiresVerification && (

                    <p
                        className="
                            rounded-lg
                            border border-warning/20
                            bg-warning/10
                            p-3
                            text-xs
                            leading-relaxed
                        "
                    >
                        The transaction outcome could not
                        be confirmed. Verify the affected
                        database records before attempting
                        another save.
                    </p>

                )}

                {/* Saving status */}

                {isSaving && (

                    <div

                        role="status"

                        className="
                            flex items-center gap-2
                            rounded-lg
                            bg-secondary
                            p-3
                            text-xs text-muted
                        "
                    >

                        <LoaderCircle
                            size={15}
                            className="animate-spin"
                        />

                        Saving changes. Please wait...

                    </div>

                )}

            </div>

            {/* Footer */}

            <footer
                className="
                    flex items-center
                    justify-end
                    gap-2
                    border-t border-border
                    p-4
                "
            >

                <button

                    ref={cancelRef}

                    type="button"

                    disabled={isSaving}

                    onClick={handleClose}

                    className="
                        rounded-md
                        border border-border
                        px-4 py-2
                        text-xs font-medium
                        hover:bg-secondary
                        disabled:opacity-50
                        disabled:cursor-not-allowed
                    "
                >

                    {requiresVerification

                        ? 'Close'

                        : 'Cancel'}

                </button>

                <button

                    type="button"

                    disabled={!canSave}

                    onClick={handleConfirm}

                    className="
                        flex items-center
                        justify-center
                        gap-2
                        rounded-md
                        bg-primary
                        px-4 py-2
                        text-xs font-medium
                        text-white
                        hover:bg-primary-hover
                        disabled:opacity-50
                        disabled:cursor-not-allowed
                    "
                >

                    {isSaving ? (

                        <LoaderCircle
                            size={14}
                            className="animate-spin"
                        />

                    ) : (

                        <Save size={14} />

                    )}

                    {isSaving

                        ? 'Saving...'

                        : `Save ${summary.total} Changes`}

                </button>

            </footer>

        </dialog>

    )
}

export default SaveChangesDialog