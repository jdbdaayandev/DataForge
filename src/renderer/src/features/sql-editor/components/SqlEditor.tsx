import '../config/monaco.config'

import Editor from '@monaco-editor/react'

import type {
    BeforeMount,
    OnMount
} from '@monaco-editor/react'

import {
    useEffect,
    useRef
} from 'react'

import {
    LoaderCircle
} from 'lucide-react'

import type {
    SqlEditorProps
} from '../types/sql-editor.types'

import {
    DATAFORGE_LIGHT_THEME,
    DATAFORGE_DARK_THEME,
    registerSqlEditorThemes
} from '../themes/sql-editor.themes'

// =========================================
// Register themes before editor creation
// =========================================

const handleBeforeMount: BeforeMount = monaco => {

    registerSqlEditorThemes(monaco)
}

// =========================================
// SQL editor
// =========================================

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

    useEffect(() => {

        executeRef.current = onExecute

        positionRef.current = onPositionChange

    }, [
        onExecute,
        onPositionChange
    ])

    // -------------------------------------
    // Resolve editor theme
    // -------------------------------------

    const editorTheme = theme === 'dark'

        ? DATAFORGE_DARK_THEME

        : DATAFORGE_LIGHT_THEME

    // -------------------------------------
    // Editor mount
    // -------------------------------------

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

                lineNumber:
                    event.position.lineNumber,

                column:
                    event.position.column
            })
        })

        const position = instance.getPosition()

        if (position) {

            positionRef.current?.({

                lineNumber:
                    position.lineNumber,

                column:
                    position.column
            })
        }

        onMount?.(instance)
    }

    // -------------------------------------
    // Render
    // -------------------------------------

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

                theme={editorTheme}

                value={value}

                beforeMount={handleBeforeMount}

                onMount={handleMount}

                onChange={next => {

                    onChange(next ?? '')
                }}

                loading={

                    <div
                        className="
                            flex items-center gap-2
                            text-xs text-muted
                        "
                    >

                        <LoaderCircle
                            size={16}
                            className="animate-spin"
                        />

                        Initializing SQL editor...

                    </div>
                }

                options={{

                    // ---------------------
                    // General
                    // ---------------------

                    automaticLayout: true,

                    ariaLabel: 'SQL query editor',

                    readOnly,

                    // ---------------------
                    // Typography
                    // ---------------------

                    fontSize,

                    fontFamily:
                        "'Cascadia Code', Consolas, monospace",

                    fontLigatures: true,

                    fontWeight: '400',

                    lineHeight: Math.round(
                        fontSize * 1.65
                    ),

                    // ---------------------
                    // Indentation
                    // ---------------------

                    tabSize,

                    detectIndentation: false,

                    insertSpaces: true,

                    autoIndent: 'full',

                    // ---------------------
                    // Line appearance
                    // ---------------------

                    lineNumbers: 'on',

                    lineNumbersMinChars: 4,

                    glyphMargin: false,

                    renderLineHighlight: 'all',

                    renderWhitespace: 'selection',

                    // ---------------------
                    // Folding
                    // ---------------------

                    folding: true,

                    foldingHighlight: true,

                    showFoldingControls: 'mouseover',

                    // ---------------------
                    // Cursor
                    // ---------------------

                    cursorBlinking: 'smooth',

                    cursorSmoothCaretAnimation: 'on',

                    cursorStyle: 'line',

                    cursorWidth: 2,

                    // ---------------------
                    // Brackets
                    // ---------------------

                    bracketPairColorization: {

                        enabled: true
                    },

                    guides: {

                        bracketPairs: true,

                        indentation: true,

                        highlightActiveIndentation: true
                    },

                    matchBrackets: 'always',

                    autoClosingBrackets: 'always',

                    autoClosingQuotes: 'always',

                    autoSurround: 'languageDefined',

                    // ---------------------
                    // Suggestions
                    // ---------------------

                    suggestOnTriggerCharacters: true,

                    quickSuggestions: {

                        other: true,

                        comments: false,

                        strings: false
                    },

                    quickSuggestionsDelay: 100,

                    acceptSuggestionOnEnter: 'on',

                    wordBasedSuggestions: 'currentDocument',

                    suggestSelection: 'recentlyUsed',

                    // ---------------------
                    // Minimap
                    // ---------------------

                    minimap: {

                        enabled: minimap,

                        renderCharacters: false
                    },

                    // ---------------------
                    // Scrolling
                    // ---------------------

                    wordWrap: wordWrap
                        ? 'on'
                        : 'off',

                    smoothScrolling: true,

                    scrollBeyondLastLine: false,

                    scrollbar: {

                        verticalScrollbarSize: 10,

                        horizontalScrollbarSize: 10
                    },

                    // ---------------------
                    // Appearance
                    // ---------------------

                    padding: {

                        top: 12,

                        bottom: 12
                    },

                    overviewRulerBorder: false,

                    contextmenu: true,

                    mouseWheelZoom: true,

                    roundedSelection: true,

                    renderControlCharacters: false,

                    links: false,

                    occurrencesHighlight: 'singleFile',

                    selectionHighlight: true
                }}
            />

        </div>
    )
}