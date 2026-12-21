import {
    AlertTriangle,
    Filter,
    ArrowUpDown,
    Columns3,
    Clipboard,
    LoaderCircle,
    Plus,
    RefreshCw,
    Save,
    ShieldAlert,
    Trash2,
    Undo2
} from 'lucide-react'

import type {
    LucideIcon
} from 'lucide-react'

export type GridPanel = 'filter' | 'sort' | 'columns' | 'clipboard'

interface DataGridToolbarProps {
    activePanel?: GridPanel | null
    onTogglePanel?: (panel: GridPanel) => void
    filterCount?: number
    sortCount?: number
    panelsDisabled?: boolean
    columnsAvailable?: boolean
    clipboardAvailable?: boolean

    isLoading: boolean

    isConnected: boolean

    isPending: boolean

    pageSize: number

    editable?: boolean

    hasChanges?: boolean

    changeCount?: number

    modifiedRowCount?: number

    isEditing?: boolean

    insertCount?: number

    deleteCount?: number

    canInsert?: boolean

    canDelete?: boolean

    selectedRowDeleted?: boolean

    readOnlyReason?: string | null

    // -------------------------------------
    // Save integration
    // -------------------------------------

    isSaving?: boolean

    canSave?: boolean

    requiresVerification?: boolean

    saveBlockedReason?: string | null

    // -------------------------------------
    // Actions
    // -------------------------------------

    onRefresh: () => void

    onDiscard?: () => void

    onInsert?: () => void

    onDelete?: () => void

    onSave?: () => void
}

// =========================================
// Toolbar button
// =========================================

interface ToolbarButtonProps {

    icon: LucideIcon

    label: string

    title?: string

    disabled?: boolean

    loading?: boolean

    variant?: 'default' | 'primary' | 'danger'

    expanded?: boolean
    onClick?: () => void
}

function ToolbarButton({

    icon: Icon,

    label,

    title,

    disabled = false,

    loading = false,

    variant = 'default',
    expanded,

    onClick

}: ToolbarButtonProps) {

    const variantClass = {

        default: `
            text-foreground
            hover:bg-secondary
        `,

        primary: `
            bg-primary
            text-white
            hover:bg-primary-hover
        `,

        danger: `
            text-danger
            hover:bg-danger/10
        `

    }[variant]

    return (

        <button

            type="button"

            title={title ?? label}

            aria-label={label}

            aria-busy={loading}
            aria-expanded={expanded}

            disabled={disabled || loading}

            onClick={onClick}

            className={`
                inline-flex
                h-7
                shrink-0
                items-center
                justify-center
                gap-1.5
                whitespace-nowrap
                rounded
                px-2
                text-xs
                font-medium
                transition-colors
                disabled:cursor-not-allowed
                disabled:opacity-40
                ${variantClass}
                ${expanded ? "bg-secondary text-primary" : ""}
            `}
        >

            {loading ? (

                <LoaderCircle

                    size={14}

                    className="animate-spin"

                />

            ) : (

                <Icon size={14} />

            )}

            <span>{label}</span>

        </button>

    )
}

// =========================================
// Toolbar separator
// =========================================

function ToolbarSeparator() {

    return (

        <div

            aria-hidden="true"

            className="
                mx-1
                h-5
                w-px
                shrink-0
                bg-border
            "

        />

    )
}

// =========================================
// Main data grid toolbar
// =========================================

function DataGridToolbar({
    activePanel = null,
    onTogglePanel,
    filterCount = 0,
    sortCount = 0,
    panelsDisabled = false,
    columnsAvailable = true,
    clipboardAvailable = true,

    isLoading,

    isConnected,

    isPending,

    pageSize,

    editable = false,

    hasChanges = false,

    changeCount = 0,

    modifiedRowCount = 0,

    isEditing = false,

    insertCount = 0,

    deleteCount = 0,

    canInsert = false,

    canDelete = false,

    selectedRowDeleted = false,

    readOnlyReason = null,

    isSaving = false,

    canSave = false,

    requiresVerification = false,

    saveBlockedReason = null,

    onRefresh,

    onDiscard,

    onInsert,

    onDelete,

    onSave

}: DataGridToolbarProps) {

    // -------------------------------------
    // Derived toolbar state
    // -------------------------------------

    const busy =

        isLoading ||

        isPending ||

        isSaving ||

        !isConnected

    const mutationLocked =

        busy ||

        isEditing ||

        requiresVerification

    const pendingOperationCount =

        insertCount +

        modifiedRowCount +

        deleteCount

    const refreshDisabled =

        requiresVerification ||
        busy ||

        isEditing ||

        hasChanges

    const insertDisabled =

        mutationLocked ||

        !canInsert ||

        !onInsert

    const deleteDisabled =

        mutationLocked ||

        !canDelete ||

        !onDelete

    const saveDisabled =

        mutationLocked ||

        !hasChanges ||

        !canSave ||

        !onSave

    const discardDisabled =

        requiresVerification ||
        isSaving ||

        (!hasChanges && !isEditing) ||

        !onDiscard

    // -------------------------------------
    // Save button tooltip
    // -------------------------------------

    function getSaveTitle(): string {

        if (requiresVerification) {

            return (
                saveBlockedReason ??
                'Verify the previous transaction before saving.'
            )
        }

        if (isSaving) {

            return 'Saving database changes...'
        }

        if (!isConnected) {

            return 'Connect to the database first.'
        }

        if (isEditing) {

            return 'Finish editing the current cell first.'
        }

        if (!hasChanges) {

            return 'There are no pending changes.'
        }

        if (saveBlockedReason) {

            return saveBlockedReason
        }

        if (!canSave) {

            return 'Saving is currently unavailable.'
        }

        return `Save ${pendingOperationCount} pending record operations`
    }

    // -------------------------------------
    // Render
    // -------------------------------------

    return (

        <div
            className="
                shrink-0
                border-b border-border
                bg-surface
            "
        >

            {/* Main toolbar */}

            <div
                className="
                    flex min-h-10
                    flex-wrap
                    items-center
                    gap-1
                    px-2 py-1.5
                "
            >

                {/* Refresh */}

                <ToolbarButton

                    icon={RefreshCw}

                    label="Refresh"

                    title={
                        hasChanges

                            ? 'Save or discard pending changes before refreshing.'

                            : 'Refresh table data'
                    }

                    disabled={refreshDisabled}

                    loading={isLoading}

                    onClick={onRefresh}

                />

                <ToolbarSeparator />

                {/* Insert record */}

                <ToolbarButton

                    icon={Plus}

                    label="Insert"

                    title="Insert a new record"

                    disabled={insertDisabled}

                    onClick={onInsert}

                />

                {/* Delete or restore record */}

                <ToolbarButton

                    icon={
                        selectedRowDeleted

                            ? Undo2

                            : Trash2
                    }

                    label={
                        selectedRowDeleted

                            ? 'Restore'

                            : 'Delete'
                    }

                    title={
                        selectedRowDeleted

                            ? 'Restore selected record'

                            : 'Mark selected record for deletion'
                    }

                    variant={
                        selectedRowDeleted

                            ? 'default'

                            : 'danger'
                    }

                    disabled={deleteDisabled}

                    onClick={onDelete}

                />

                <ToolbarSeparator />

                {/* Save changes */}

                <ToolbarButton

                    icon={Save}

                    label={
                        isSaving

                            ? 'Saving...'

                            : 'Save'
                    }

                    title={getSaveTitle()}

                    variant={
                        hasChanges && !saveDisabled

                            ? 'primary'

                            : 'default'
                    }

                    loading={isSaving}

                    disabled={saveDisabled}

                    onClick={onSave}

                />

                {/* Discard changes */}

                <ToolbarButton

                    icon={Undo2}

                    label="Discard"

                    title="Discard all pending local changes"

                    disabled={discardDisabled}

                    onClick={onDiscard}

                />

                <ToolbarSeparator />

                {onTogglePanel && ([
                    { id: 'filter', icon: Filter, label: `Filter${filterCount ? ` (${filterCount})` : ''}`, available: true },
                    { id: 'sort', icon: ArrowUpDown, label: `Sort${sortCount ? ` (${sortCount})` : ''}`, available: true },
                    { id: 'columns', icon: Columns3, label: 'Columns', available: columnsAvailable },
                    { id: 'clipboard', icon: Clipboard, label: 'Clipboard', available: clipboardAvailable }
                ] as const).map(item => (
                    <ToolbarButton key={item.id} icon={item.icon} label={item.label}
                        expanded={activePanel === item.id}
                        disabled={activePanel !== item.id && (panelsDisabled || !item.available)}
                        onClick={() => onTogglePanel(item.id)} />
                ))}

                <div className="flex-1" />

                {/* Page limit */}

                <div
                    className="
                        flex shrink-0
                        items-center
                        gap-1
                        whitespace-nowrap
                        px-2
                        text-xs
                        text-muted
                    "
                >

                    <span>Limit:</span>

                    <span
                        className="
                            font-mono
                            font-medium
                            text-foreground
                        "
                    >
                        {pageSize.toLocaleString()}
                    </span>

                </div>

                <ToolbarSeparator />

                {/* Editing mode */}

                <div
                    className="
                        flex shrink-0
                        items-center
                        gap-1.5
                        whitespace-nowrap
                        px-1
                        text-[11px]
                    "
                >

                    <span
                        className={`
                            h-1.5 w-1.5
                            rounded-full
                            ${
                                editable &&
                                !requiresVerification

                                    ? 'bg-success'

                                    : 'bg-muted'
                            }
                        `}
                    />

                    <span className="text-muted">

                        {requiresVerification

                            ? 'Save locked'

                            : editable

                                ? 'Local editing'

                                : 'Read-only'}

                    </span>

                </div>

            </div>

            {/* Pending changes summary */}

            {(hasChanges || isSaving) && (

                <div
                    className="
                        flex min-h-8
                        flex-wrap
                        items-center
                        gap-x-3 gap-y-1
                        border-t border-border
                        bg-background
                        px-3 py-1.5
                        text-[11px]
                    "
                >

                    <span
                        className="
                            font-medium
                            text-warning
                        "
                    >
                        Unsaved changes
                    </span>

                    {insertCount > 0 && (

                        <span
                            className="
                                font-medium
                                tabular-nums
                                text-success
                            "
                        >
                            +{insertCount} inserted
                        </span>

                    )}

                    {modifiedRowCount > 0 && (

                        <span
                            className="
                                font-medium
                                tabular-nums
                                text-primary
                            "
                        >

                            {modifiedRowCount} updated

                            <span className="text-muted">

                                {' '}

                                ({changeCount} cells)

                            </span>

                        </span>

                    )}

                    {deleteCount > 0 && (

                        <span
                            className="
                                font-medium
                                tabular-nums
                                text-danger
                            "
                        >
                            −{deleteCount} deleted
                        </span>

                    )}

                    <div className="flex-1" />

                    <span className="text-muted">

                        {pendingOperationCount}

                        {' '}

                        {pendingOperationCount === 1

                            ? 'operation'

                            : 'operations'}

                    </span>

                    {isSaving && (

                        <span
                            role="status"
                            className="
                                flex items-center
                                gap-1.5
                                text-primary
                            "
                        >

                            <LoaderCircle

                                size={12}

                                className="animate-spin"

                            />

                            Saving transaction...

                        </span>

                    )}

                </div>

            )}

            {/* Uncertain transaction warning */}

            {requiresVerification && (

                <div

                    role="alert"

                    className="
                        flex items-start
                        gap-2
                        border-t border-warning/20
                        bg-warning/10
                        px-3 py-2
                        text-xs
                        text-warning
                    "
                >

                    <ShieldAlert

                        size={15}

                        className="shrink-0"

                    />

                    <div className="min-w-0">

                        <p className="font-semibold">

                            Transaction verification required

                        </p>

                        <p className="mt-0.5 break-words">

                            {saveBlockedReason ??

                                'The previous transaction outcome is uncertain. Verify the database records before attempting another save.'}

                        </p>

                    </div>

                </div>

            )}

            {/* Read-only or save restriction */}

            {!requiresVerification &&

                !isSaving &&

                (readOnlyReason || saveBlockedReason) && (

                    <div
                        className="
                            flex items-start
                            gap-2
                            border-t border-border
                            px-3 py-1.5
                            text-[11px]
                            text-muted
                        "
                    >

                        <AlertTriangle

                            size={13}

                            className="shrink-0"

                        />

                        <span className="break-words">

                            {saveBlockedReason ??
                                readOnlyReason}

                        </span>

                    </div>

                )}

        </div>

    )
}

export default DataGridToolbar