import '../config/monaco.config'

import Editor from '@monaco-editor/react'
import type { OnMount } from '@monaco-editor/react'

import { useRef } from 'react'
import { LoaderCircle } from 'lucide-react'

import type {
    SqlEditorProps
} from '../types/sql-editor.types'

export default function SqlEditor({
    value,
    onChange,
    onMount,
    onPositionChange,
    theme = 'light',
    readOnly = false,
    fontSize = 13,
    tabSize = 4,
    minimap = false,
    wordWrap = false,
    onExecute
}: SqlEditorProps): React.JSX.Element {

    const executeRef = useRef(onExecute)
    const positionRef = useRef(onPositionChange)

    executeRef.current = onExecute
    positionRef.current = onPositionChange

    const handleMount: OnMount = (
        instance,
        monaco
    ) => {

        instance.addCommand(
            monaco.KeyMod.CtrlCmd |
            monaco.KeyCode.Enter,
            () => executeRef.current?.()
        )

        instance.onDidChangeCursorPosition(event => {
            positionRef.current?.({
                lineNumber: event.position.lineNumber,
                column: event.position.column
            })
        })

        const position = instance.getPosition()

        if (position) {
            positionRef.current?.({
                lineNumber: position.lineNumber,
                column: position.column
            })
        }

        onMount?.(instance)
    }

    return (
        <div
            className="
                relative h-full min-h-0 min-w-0
                overflow-hidden bg-background
            "
        >
            <Editor
                height="100%"
                width="100%"
                language="sql"
                theme={theme === 'dark' ? 'vs-dark' : 'vs'}
                value={value}
                onChange={next => onChange(next ?? '')}
                onMount={handleMount}
                loading={
                    <div className="flex items-center gap-2 text-xs text-muted">
                        <LoaderCircle
                            size={16}
                            className="animate-spin"
                        />
                        Initializing SQL editor...
                    </div>
                }
                options={{
                    automaticLayout: true,
                    ariaLabel: 'SQL query editor',
                    readOnly,
                    fontSize,
                    tabSize,
                    detectIndentation: false,
                    insertSpaces: true,

                    fontFamily:
                        "'Cascadia Code', Consolas, monospace",

                    fontLigatures: true,
                    lineNumbers: 'on',
                    glyphMargin: false,
                    folding: true,
                    foldingHighlight: true,

                    minimap: {
                        enabled: minimap
                    },

                    wordWrap: wordWrap ? 'on' : 'off',
                    scrollBeyondLastLine: false,
                    renderLineHighlight: 'all',
                    renderWhitespace: 'selection',
                    smoothScrolling: true,
                    cursorBlinking: 'smooth',
                    cursorSmoothCaretAnimation: 'on',

                    bracketPairColorization: {
                        enabled: true
                    },

                    guides: {
                        bracketPairs: true,
                        indentation: true
                    },

                    matchBrackets: 'always',
                    autoClosingBrackets: 'always',
                    autoClosingQuotes: 'always',
                    suggestOnTriggerCharacters: true,
                    quickSuggestions: true,
                    acceptSuggestionOnEnter: 'on',

                    padding: {
                        top: 12,
                        bottom: 12
                    },

                    scrollbar: {
                        verticalScrollbarSize: 10,
                        horizontalScrollbarSize: 10
                    },

                    overviewRulerBorder: false,
                    contextmenu: true,
                    mouseWheelZoom: true
                }}
            />
        </div>
    )
}