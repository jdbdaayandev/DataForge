export type PreferenceCategory =
    | 'general'
    | 'appearance'
    | 'workspace'
    | 'editor'
    | 'dataGrid'
    | 'database'
    | 'security'
    | 'shortcuts'

export type RowDensity =
    | 'compact'
    | 'comfortable'
    | 'spacious'

export interface AppearancePreferences {
    fontSize: number
}

export interface WorkspacePreferences {
    showStatusBar: boolean
}

export interface EditorPreferences {
    fontSize: number
    tabSize: number
    wordWrap: boolean
    lineNumbers: boolean
}

export interface DataGridPreferences {
    pageSize: number
    rowDensity: RowDensity
    showRowNumbers: boolean
}

export interface DatabasePreferences {
    connectionTimeout: number
    queryTimeout: number
}

export interface AppPreferences {
    appearance: AppearancePreferences
    workspace: WorkspacePreferences
    editor: EditorPreferences
    dataGrid: DataGridPreferences
    database: DatabasePreferences
}