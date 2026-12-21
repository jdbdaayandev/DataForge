import type { editor } from 'monaco-editor'

export type SqlEditorTheme = 'light' | 'dark'

export interface SqlEditorPosition {
    lineNumber: number
    column: number
}

export interface SqlEditorProps {
    value: string
    onChange: (value: string) => void

    onMount?: (
        instance: editor.IStandaloneCodeEditor
    ) => void

    onPositionChange?: (
        position: SqlEditorPosition
    ) => void

    theme?: SqlEditorTheme
    readOnly?: boolean
    fontSize?: number
    tabSize?: number
    minimap?: boolean
    wordWrap?: boolean
    onExecute?: () => void
}