import {
    Play,
    Square,
    Save,
    Database,
    Server,
    Undo2,
    Redo2,
    WrapText
} from 'lucide-react'

import { Button } from '@/components/ui'

interface Props {
    connectionId?: string
    databaseName?: string
    wordWrap: boolean
    editorReady: boolean
    onUndo: () => void
    onRedo: () => void
    onToggleWordWrap: () => void
}

export default function SqlEditorToolbar({
    connectionId,
    databaseName,
    wordWrap,
    editorReady,
    onUndo,
    onRedo,
    onToggleWordWrap
}: Props): React.JSX.Element {

    return (
        <div
            className="
                flex min-h-11 shrink-0 flex-wrap
                items-center gap-1 border-b
                border-border bg-surface px-2 py-1
            "
        >
            <Button size="sm" variant="ghost" disabled>
                <Play size={15} className="text-success" />
                Run
            </Button>

            <Button size="sm" variant="ghost" disabled>
                <Square size={14} />
                Stop
            </Button>

            <Button size="sm" variant="ghost" disabled>
                <Save size={14} />
                Save
            </Button>

            <div className="mx-1 h-5 w-px bg-border" />

            <Button
                size="sm"
                variant="ghost"
                disabled={!editorReady}
                onClick={onUndo}
            >
                <Undo2 size={14} />
                Undo
            </Button>

            <Button
                size="sm"
                variant="ghost"
                disabled={!editorReady}
                onClick={onRedo}
            >
                <Redo2 size={14} />
                Redo
            </Button>

            <div className="mx-1 h-5 w-px bg-border" />

            <button
                type="button"
                title="Toggle word wrap"
                aria-pressed={wordWrap}
                onClick={onToggleWordWrap}
                className={`
                    flex h-7 items-center gap-1.5
                    rounded px-2 text-xs
                    hover:bg-secondary
                    ${wordWrap
                        ? 'bg-secondary text-primary'
                        : 'text-muted'}
                `}
            >
                <WrapText size={14} />
                Wrap
            </button>

            <div className="flex-1" />

            <div
                className="flex items-center gap-1.5 px-2 text-xs text-muted"
                title={connectionId ?? 'No connection assigned'}
            >
                <Server size={14} />

                <span>
                    {connectionId
                        ? 'Connection assigned'
                        : 'No connection'}
                </span>
            </div>

            <div className="h-5 w-px bg-border" />

            <div className="flex items-center gap-1.5 px-2 text-xs text-muted">
                <Database size={14} />

                <span className="font-medium text-foreground">
                    {databaseName ?? 'No database selected'}
                </span>
            </div>
        </div>
    )
}