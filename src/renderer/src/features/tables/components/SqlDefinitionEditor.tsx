import { useEffect, useState } from 'react'
import Editor, { loader } from '@monaco-editor/react'
import * as monaco from 'monaco-editor'

import EditorWorker from 'monaco-editor/editor/editor.worker?worker'

import { useThemeStore } from '@/stores/theme.store'
import { usePreferencesStore } from '@/features/preferences/stores/preferences.store'

self.MonacoEnvironment = {
    getWorker() {
        return new EditorWorker()
    }
}

loader.config({ monaco })

interface SqlDefinitionEditorProps {
    sql: string
}

export default function SqlDefinitionEditor({
    sql
}: SqlDefinitionEditorProps): React.JSX.Element {
    const theme = useThemeStore(state => state.theme)

    const preferences = usePreferencesStore(
        state => state.preferences.editor
    )

    const [systemDark, setSystemDark] = useState(
        () => window.matchMedia(
            '(prefers-color-scheme: dark)'
        ).matches
    )

    useEffect(() => {
        const media = window.matchMedia(
            '(prefers-color-scheme: dark)'
        )

        function handleChange(event: MediaQueryListEvent): void {
            setSystemDark(event.matches)
        }

        media.addEventListener('change', handleChange)

        return () => {
            media.removeEventListener('change', handleChange)
        }
    }, [])

    const dark =
        theme === 'dark' ||
        (theme === 'system' && systemDark)

    return (
        <div className="h-full min-h-0">
            <Editor
                height="100%"
                language="sql"
                theme={dark ? 'vs-dark' : 'vs'}
                value={sql}
                loading={
                    <div className="text-xs text-muted">
                        Loading SQL editor...
                    </div>
                }
                options={{
                    readOnly: true,
                    domReadOnly: true,
                    automaticLayout: true,
                    minimap: {
                        enabled: false
                    },
                    fontSize: preferences.fontSize,
                    fontFamily: 'JetBrains Mono, Consolas, monospace',
                    tabSize: preferences.tabSize,
                    wordWrap: preferences.wordWrap ? 'on' : 'off',
                    lineNumbers: preferences.lineNumbers ? 'on' : 'off',
                    scrollBeyondLastLine: false,
                    folding: true,
                    renderLineHighlight: 'none',
                    roundedSelection: false,
                    contextmenu: true,
                    glyphMargin: false,
                    overviewRulerLanes: 0,
                    padding: {
                        top: 12,
                        bottom: 12
                    }
                }}
            />
        </div>
    )
}