import { useEffect, useState } from 'react'

import { Download, Copy, RefreshCw } from 'lucide-react'

import { usePreferencesStore } from '@/features/preferences/stores/preferences.store'

import Button from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'

import SqlEditor from '@/features/sql-editor/components/SqlEditor'

import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'

import type {
    DdlDefinition,
    DdlTarget
} from '@shared/types/ddl-viewer.types'

// =========================================
// Types
// =========================================

export interface DdlViewerTarget {
    connectionId: string
    connectedAt: number
    object: DdlTarget
}

interface DdlViewerProps {
    target: DdlViewerTarget
    onClose: () => void
}

// =========================================
// Filename generator
// =========================================

function createExportFilename(target: DdlTarget): string {
    const name =
        target.kind === 'database'
            ? target.databaseName
            : `${target.databaseName}.${target.objectName}`

    const sanitized = name
        .replace(/[^a-zA-Z0-9._-]/g, '_')
        .slice(0, 160)

    return `${target.kind}_${sanitized || 'definition'}.sql`
}

// =========================================
// DDL Viewer
// =========================================

export default function DdlViewer({
    target,
    onClose
}: DdlViewerProps): React.JSX.Element {

    const preferences = usePreferencesStore(
        state => state.preferences.editor
    )

    const session = useConnectionSessionStore(
        state => state.sessions[target.connectionId]
    )

    const pending = useConnectionSessionStore(
        state => state.pendingIds.includes(
            target.connectionId
        )
    )

    const live =
        !pending &&
        session?.status === 'connected' &&
        session.connectedAt === target.connectedAt &&
        ['mysql', 'mariadb'].includes(session.engine)

    // =====================================
    // State
    // =====================================

    const [definition, setDefinition] =
        useState<DdlDefinition | null>(null)

    const [loadedTarget, setLoadedTarget] =
        useState<DdlViewerTarget | null>(null)

    const [loading, setLoading] = useState(true)

    const [error, setError] = useState('')

    const [revision, setRevision] = useState(0)

    const [actionMessage, setActionMessage] =
        useState('')

    const [actionError, setActionError] =
        useState('')

    // =====================================
    // Connection validation
    // =====================================

    function isConnectionValid(): boolean {
        const state =
            useConnectionSessionStore.getState()

        const current =
            state.sessions[target.connectionId]

        return (
            !state.pendingIds.includes(
                target.connectionId
            ) &&
            current?.status === 'connected' &&
            current.connectedAt === target.connectedAt &&
            ['mysql', 'mariadb'].includes(current.engine)
        )
    }

    // =====================================
    // Load definition
    // =====================================

    useEffect(() => {

        let active = true

        setDefinition(null)
        setLoadedTarget(null)
        setError('')
        setActionMessage('')
        setActionError('')
        setLoading(live)

        if (live) {

            void (async () => {

                try {

                    const result =
                        await window.dataforge.database
                            .metadata.ddlDefinition(
                                target.connectionId,
                                target.connectedAt,
                                target.object
                            )

                    if (!active) return

                    const state =
                        useConnectionSessionStore.getState()

                    const current =
                        state.sessions[target.connectionId]

                    if (
                        state.pendingIds.includes(
                            target.connectionId
                        ) ||
                        current?.status !== 'connected' ||
                        current.connectedAt !== target.connectedAt
                    ) {
                        throw new Error(
                            'Connection changed. Reopen the viewer.'
                        )
                    }

                    if (!result.success) {
                        throw new Error(
                            result.error.message
                        )
                    }

                    setDefinition(result.data)
                    setLoadedTarget(target)

                } catch (e) {

                    if (active) {
                        setError(
                            e instanceof Error
                                ? e.message
                                : String(e)
                        )
                    }

                } finally {

                    if (active) {
                        setLoading(false)
                    }
                }

            })()
        }

        return () => {
            active = false
        }

    }, [target, live, revision])

    // =====================================
    // Derived values
    // =====================================

    const name =
        target.object.kind === 'database'
            ? target.object.databaseName
            : `${target.object.databaseName}.${target.object.objectName}`

    const visible =
        live && !loading && loadedTarget === target
            ? definition
            : null

    // =====================================
    // Refresh
    // =====================================

    function refresh(): void {

        if (!isConnectionValid()) return

        setLoading(true)
        setDefinition(null)
        setLoadedTarget(null)
        setActionMessage('')
        setActionError('')

        setRevision(value => value + 1)
    }

    // =====================================
    // Copy SQL
    // =====================================

    async function copy(): Promise<void> {

        if (!visible) return

        setActionMessage('')
        setActionError('')

        if (!isConnectionValid()) {
            setActionError(
                'Connection changed. Reopen the viewer.'
            )
            return
        }

        try {

            await navigator.clipboard.writeText(
                visible.sql
            )

            setActionMessage('SQL copied')

        } catch {

            setActionError(
                'Clipboard unavailable. Select and copy the SQL in the editor.'
            )
        }
    }

    // =====================================
    // Export SQL
    // =====================================

    function exportSql(): void {

        if (!visible) return

        setActionMessage('')
        setActionError('')

        if (!isConnectionValid()) {
            setActionError(
                'Connection changed. Reopen the viewer.'
            )
            return
        }

        let url: string | null = null

        let link: HTMLAnchorElement | null = null

        try {

            const filename =
                createExportFilename(visible.target)

            // Preserve the original server definition.
            const blob = new Blob(
                [visible.sql],
                {
                    type: 'text/plain;charset=utf-8'
                }
            )

            url = URL.createObjectURL(blob)

            link = document.createElement('a')

            link.href = url
            link.download = filename

            document.body.appendChild(link)

            link.click()

            setActionMessage(
                `Download requested: ${filename}`
            )

        } catch {

            setActionError(
                'Unable to export the SQL definition.'
            )

        } finally {

            link?.remove()

            if (url) {
                const downloadUrl = url

                window.setTimeout(() => {
                    URL.revokeObjectURL(downloadUrl)
                }, 1000)
            }
        }
    }

    // =====================================
    // Metadata
    // =====================================

    const metadata = visible
        ? {
            'SQL mode': visible.sqlMode,

            'Client character set':
                visible.characterSetClient,

            'Connection collation':
                visible.collationConnection,

            'Database collation':
                visible.databaseCollation,

            'Time zone':
                visible.timeZone
        }
        : {}

    // =====================================
    // Render
    // =====================================

    return (
        <Dialog
            open
            title="DDL Viewer"
            description={`${target.object.kind.toUpperCase()} · ${name}`}
            onClose={onClose}
            className="no-drag max-w-[min(1000px,95vw)]"
            footer={
                <div className="flex w-full flex-wrap items-center gap-2">

                    <Button
                        variant="outline"
                        disabled={!live || loading}
                        onClick={refresh}
                    >
                        <RefreshCw size={14} />
                        Refresh
                    </Button>

                    <Button
                        variant="outline"
                        disabled={!visible}
                        onClick={() => void copy()}
                    >
                        <Copy size={14} />
                        Copy SQL
                    </Button>

                    <Button
                        variant="outline"
                        disabled={!visible}
                        onClick={exportSql}
                    >
                        <Download size={14} />
                        Export SQL
                    </Button>

                    <span
                        role="status"
                        className="min-w-0 break-all text-xs text-muted"
                    >
                        {visible ? actionMessage : ''}
                    </span>

                    <div className="flex-1" />

                    <Button
                        variant="ghost"
                        onClick={onClose}
                    >
                        Close
                    </Button>

                </div>
            }
        >

            <div className="space-y-3">

                <p className="text-sm text-muted">
                    Read-only server definition.
                    May contain definers or sensitive literals.
                    Not a portable migration script.
                </p>

                {!live && (
                    <p
                        role="alert"
                        className="text-sm text-danger"
                    >
                        Connection unavailable or changed.
                        Reopen the viewer.
                    </p>
                )}

                {live && loading && (
                    <p
                        role="status"
                        className="text-sm text-muted"
                    >
                        Loading definition…
                    </p>
                )}

                {live && error && (
                    <p
                        role="alert"
                        className="text-sm text-danger"
                    >
                        {error}
                    </p>
                )}

                {visible && (
                    <>

                        <dl className="
                            grid grid-cols-2 gap-2
                            rounded border border-border
                            p-3 text-xs
                        ">

                            {Object.entries(metadata).map(
                                ([key, value]) => (
                                    <div
                                        key={key}
                                        className="min-w-0"
                                    >
                                        <dt className="text-muted">
                                            {key}
                                        </dt>

                                        <dd className="break-all">
                                            {value ?? 'Unavailable'}
                                        </dd>
                                    </div>
                                )
                            )}

                        </dl>

                        <div className="
                            h-[min(45vh,420px)]
                            min-h-[160px]
                            overflow-hidden
                            rounded
                            border border-border
                            bg-background
                        ">

                            <SqlEditor
                                value={visible.sql}
                                onChange={() => {}}
                                readOnly
                                fontSize={preferences.fontSize}
                                tabSize={preferences.tabSize}
                                wordWrap={preferences.wordWrap}
                            />

                        </div>

                    </>
                )}

                {actionError && visible && (
                    <p
                        role="alert"
                        className="text-sm text-danger"
                    >
                        {actionError}
                    </p>
                )}

            </div>

        </Dialog>
    )
}