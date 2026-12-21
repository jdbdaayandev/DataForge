import type {
    AppPreferences
} from '../types/preferences.types'

export const DEFAULT_PREFERENCES: AppPreferences = {

    appearance: {
        fontSize: 13
    },

    workspace: {
        showStatusBar: true
    },

    editor: {
        fontSize: 14,
        tabSize: 4,
        wordWrap: false,
        lineNumbers: true
    },

    dataGrid: {
        pageSize: 1000,
        rowDensity: 'comfortable',
        showRowNumbers: true
    },

    database: {
        connectionTimeout: 10,
        queryTimeout: 30
    }
}