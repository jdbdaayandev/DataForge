import { usePreferencesStore } from '@/features/preferences/stores/preferences.store'
import SqlEditor from '@/features/sql-editor/components/SqlEditor'

interface SqlDefinitionEditorProps {
    sql: string
}

/**
 * Read-only SQL definition displayed by TableDefinitionPanel.
 * Share DataForge's Monaco configuration and theme with Query Editor.
 * A standalone <Editor theme="vs-dark" /> would override every Monaco
 * instance because Monaco themes are global.
 */
export default function SqlDefinitionEditor({
    sql
}: SqlDefinitionEditorProps): React.JSX.Element {
    const preferences = usePreferencesStore(
        state => state.preferences.editor
    )

    return (
        <div className="h-full min-h-0 min-w-0 overflow-hidden bg-background">
            <SqlEditor
                value={sql}
                onChange={() => {}}
                readOnly
                fontSize={preferences.fontSize}
                tabSize={preferences.tabSize}
                wordWrap={preferences.wordWrap}
                minimap={false}
            />
        </div>
    )
}
