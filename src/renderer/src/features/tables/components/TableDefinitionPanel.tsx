import {
    RefreshCw,
    Copy,
    Download,
    FileCode,
    LoaderCircle,
    AlertCircle,
    Unplug,
    Lock
} from 'lucide-react'

import { cn } from '@/lib/utils'

import type {
    ExplorerNode
} from '@/features/explorer/types/explorer.types'

import {
    requestConnection
} from '@/features/connections/services/connection-actions'

import {
    notify
} from '@/features/notifications/stores/notification.store'

import {
    useTableDefinition
} from '../hooks/useTableDefinition'

import SqlDefinitionEditor
    from './SqlDefinitionEditor'

interface TableDefinitionPanelProps {

    node: ExplorerNode
}

export default function TableDefinitionPanel({

    node

}: TableDefinitionPanelProps): React.JSX.Element {

    const {

        sql,

        isLoading,

        error,

        isConnected,

        isPending,

        refresh

    } = useTableDefinition(node)

    const hasDefinition =
        Boolean(sql) &&
        !isLoading &&
        !error &&
        isConnected &&
        !isPending

    const lineCount =
        sql
            ? sql.split('\n').length
            : 0

    async function handleCopy(): Promise<void> {

        if (!hasDefinition) {
            return
        }

        try {

            await navigator.clipboard
                .writeText(sql)

            notify({
                type: 'success',
                title: 'SQL copied',
                message:
                    'The SQL definition was copied to the clipboard.'
            })

        } catch {

            notify({
                type: 'error',
                title: 'Copy failed',
                message:
                    'Unable to copy the SQL definition.'
            })
        }
    }

    function handleExport(): void {

        if (!hasDefinition) {
            return
        }

        let url: string | undefined

        try {

            const blob = new Blob(
                [sql + '\n'],
                {
                    type: 'text/plain;charset=utf-8'
                }
            )

            url = URL.createObjectURL(blob)

            const filename =
                node.name.replace(
                    /[^a-zA-Z0-9._-]/g,
                    '_'
                ) || 'definition'

            const anchor =
                document.createElement('a')

            anchor.href = url

            anchor.download =
                `${filename}.sql`

            document.body.appendChild(anchor)

            anchor.click()

            anchor.remove()

        } catch {

            notify({
                type: 'error',
                title: 'Export failed',
                message:
                    'Unable to initiate SQL export.'
            })

        } finally {

            if (url) {

                const objectUrl = url

                window.setTimeout(() => {

                    URL.revokeObjectURL(
                        objectUrl
                    )

                }, 1000)
            }
        }
    }

    return (

        <section className="flex h-full min-h-0 flex-col">

            {/* Toolbar */}

            <div className="flex h-10 shrink-0 items-center gap-2 border-b border-border bg-surface px-3">

                <button
                    type="button"
                    disabled={
                        !isConnected ||
                        isLoading ||
                        isPending
                    }
                    onClick={refresh}
                    className="flex h-7 items-center gap-2 rounded border border-border bg-background px-2.5 text-xs hover:bg-secondary disabled:opacity-40"
                >

                    <RefreshCw
                        size={13}
                        className={cn(
                            isLoading &&
                            'animate-spin'
                        )}
                    />

                    Refresh

                </button>

                <button
                    type="button"
                    disabled={!hasDefinition}
                    onClick={() => {
                        void handleCopy()
                    }}
                    className="flex h-7 items-center gap-2 rounded border border-border bg-background px-2.5 text-xs hover:bg-secondary disabled:opacity-40"
                >

                    <Copy size={13}/>

                    Copy SQL

                </button>

                <button
                    type="button"
                    disabled={!hasDefinition}
                    onClick={handleExport}
                    className="flex h-7 items-center gap-2 rounded border border-border bg-background px-2.5 text-xs hover:bg-secondary disabled:opacity-40"
                >

                    <Download size={13}/>

                    Export

                </button>

                <div className="ml-auto flex items-center gap-1.5 text-xs text-muted">

                    <Lock size={12}/>

                    Read-only

                </div>

            </div>

            {/* Content */}

            <div className="min-h-0 flex-1 overflow-hidden">

                {isPending ? (

                    <div className="flex h-full items-center justify-center gap-2 text-sm text-muted">

                        <LoaderCircle
                            size={18}
                            className="animate-spin text-primary"
                        />

                        Connection operation in progress...

                    </div>

                ) : !isConnected ? (

                    <div className="flex h-full flex-col items-center justify-center gap-3 p-6">

                        <Unplug
                            size={36}
                            className="text-muted"
                        />

                        <h3 className="font-semibold">

                            Database disconnected

                        </h3>

                        <p className="text-xs text-muted">

                            Connect to retrieve the SQL definition.

                        </p>

                        {node.connectionId && (

                            <button
                                type="button"
                                onClick={() => {

                                    if (node.connectionId) {

                                        void requestConnection(
                                            node.connectionId
                                        )
                                    }
                                }}
                                className="rounded bg-primary px-4 py-2 text-xs font-medium text-white hover:bg-primary-hover"
                            >

                                Connect

                            </button>

                        )}

                    </div>

                ) : isLoading ? (

                    <div className="flex h-full items-center justify-center gap-3 text-sm text-muted">

                        <LoaderCircle
                            size={20}
                            className="animate-spin text-primary"
                        />

                        Retrieving SQL definition...

                    </div>

                ) : error ? (

                    <div className="flex h-full flex-col items-center justify-center gap-3 p-6">

                        <AlertCircle
                            size={32}
                            className="text-danger"
                        />

                        <h3 className="font-semibold">

                            Unable to retrieve definition

                        </h3>

                        <p className="max-w-md break-words text-center text-xs text-muted">

                            {error}

                        </p>

                        <button
                            type="button"
                            onClick={refresh}
                            className="rounded border border-border px-4 py-2 text-xs hover:bg-secondary"
                        >

                            Retry

                        </button>

                    </div>

                ) : sql ? (

                    <SqlDefinitionEditor
                        sql={sql}
                    />

                ) : (

                    <div className="flex h-full flex-col items-center justify-center gap-3 text-muted">

                        <FileCode size={32}/>

                        No SQL definition available.

                    </div>

                )}

            </div>

            {/* Footer */}

            <div className="flex h-7 shrink-0 items-center gap-3 border-t border-border bg-surface px-3 text-[11px] text-muted">

                <FileCode size={12}/>

                SQL

                <span className="uppercase">

                    {node.engine ?? 'Unknown'}

                </span>

                <span className="ml-auto">

                    {lineCount} lines

                </span>

                <span>

                    {sql.length.toLocaleString()} characters

                </span>

                <span>

                    Read-only

                </span>

            </div>

        </section>
    )
}