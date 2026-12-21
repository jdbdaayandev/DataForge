import type {
    SqlEditorPosition
} from '../types/sql-editor.types'

interface Props {
    position: SqlEditorPosition
    lineCount: number
    characterCount: number
    tabSize: number
    wordWrap: boolean
}

export default function SqlEditorStatusBar({
    position,
    lineCount,
    characterCount,
    tabSize,
    wordWrap
}: Props): React.JSX.Element {

    return (
        <div
            className="
                flex h-7 shrink-0 items-center
                gap-4 overflow-x-auto whitespace-nowrap
                border-t border-border bg-surface
                px-3 text-[11px] text-muted
            "
        >
            <span className="font-medium text-primary">
                SQL
            </span>

            <span>
                {lineCount.toLocaleString()} lines
            </span>

            <span>
                {characterCount.toLocaleString()} characters
            </span>

            <div className="flex-1" />

            <span className="tabular-nums">
                Ln {position.lineNumber},
                {' '}Col {position.column}
            </span>

            <span>Spaces: {tabSize}</span>

            <span>
                Wrap: {wordWrap ? 'On' : 'Off'}
            </span>

            <span>UTF-8</span>
        </div>
    )
}