import {
    usePreferencesStore
} from '../stores/preferences.store'

import PreferenceRow from '../components/PreferenceRow'

export default function EditorSettings():
    React.JSX.Element {

    const editor = usePreferencesStore(
        state => state.preferences.editor
    )

    const updatePreference = usePreferencesStore(
        state => state.updatePreference
    )

    const selectClass = `
        h-8 rounded-md border border-border
        bg-background px-3 text-xs
    `

    return (

        <div>

            <PreferenceRow
                title="Font size"
                description="Font size used in the SQL editor."
            >

                <select
                    aria-label="Editor font size"
                    value={editor.fontSize}
                    className={selectClass}
                    onChange={event => {

                        updatePreference('editor', {

                            fontSize: Number(event.target.value)
                        })
                    }}
                >

                    {[12, 13, 14, 15, 16, 18, 20].map(size => (

                        <option key={size} value={size}>

                            {size}px

                        </option>

                    ))}

                </select>

            </PreferenceRow>

            <PreferenceRow
                title="Tab size"
                description="Number of spaces used for indentation."
            >

                <select
                    aria-label="Editor tab size"
                    value={editor.tabSize}
                    className={selectClass}
                    onChange={event => {

                        updatePreference('editor', {

                            tabSize: Number(event.target.value)
                        })
                    }}
                >

                    {[2, 4, 8].map(size => (

                        <option key={size} value={size}>

                            {size} spaces

                        </option>

                    ))}

                </select>

            </PreferenceRow>

            <PreferenceRow
                title="Word wrap"
                description="Wrap long SQL statements within the editor."
            >

                <input
                    type="checkbox"
                    aria-label="Editor word wrap"
                    checked={editor.wordWrap}
                    onChange={event => {

                        updatePreference('editor', {

                            wordWrap: event.target.checked
                        })
                    }}
                    className="size-4 accent-primary"
                />

            </PreferenceRow>

            <PreferenceRow
                title="Line numbers"
                description="Display line numbers in the future Monaco editor."
            >

                <input
                    type="checkbox"
                    aria-label="Editor line numbers"
                    checked={editor.lineNumbers}
                    onChange={event => {

                        updatePreference('editor', {

                            lineNumbers: event.target.checked
                        })
                    }}
                    className="size-4 accent-primary"
                />

            </PreferenceRow>

            <div
                className="
                    mt-5 overflow-hidden rounded-lg
                    border border-border bg-surface
                "
            >

                <div
                    className="
                        border-b border-border
                        px-3 py-2 text-[11px] text-muted
                    "
                >

                    Editor preview

                </div>

                <div
                    className="overflow-auto p-4 font-mono"
                    style={{
                        fontSize: editor.fontSize,
                        tabSize: editor.tabSize,
                        whiteSpace: editor.wordWrap
                            ? 'pre-wrap'
                            : 'pre'
                    }}
                >

                    {[
                        'SELECT id, name, email',
                        'FROM users',
                        'WHERE active = 1;'
                    ].map((line, index) => (

                        <div
                            key={index}
                            className="flex gap-3 leading-relaxed"
                        >

                            {editor.lineNumbers && (

                                <span
                                    className="
                                        w-5 shrink-0
                                        text-right text-muted
                                    "
                                >

                                    {index + 1}

                                </span>

                            )}

                            <span>{line}</span>

                        </div>

                    ))}

                </div>

            </div>

        </div>
    )
}