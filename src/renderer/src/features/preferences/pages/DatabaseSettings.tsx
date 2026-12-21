import {
    usePreferencesStore
} from '../stores/preferences.store'

import PreferenceRow from '../components/PreferenceRow'

export default function DatabaseSettings():
    React.JSX.Element {

    const database = usePreferencesStore(
        state => state.preferences.database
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
                title="Default database engine"
                description="First supported database engine."
            >

                <span className="text-xs text-muted">

                    MySQL / MariaDB

                </span>

            </PreferenceRow>

            <PreferenceRow
                title="Connection timeout"
                description="Maximum time allowed to establish a connection."
            >

                <select
                    aria-label="Connection timeout"
                    value={database.connectionTimeout}
                    className={selectClass}
                    onChange={event => {

                        updatePreference('database', {

                            connectionTimeout:
                                Number(event.target.value)
                        })
                    }}
                >

                    {[5, 10, 15, 30, 60].map(seconds => (

                        <option key={seconds} value={seconds}>

                            {seconds} seconds

                        </option>

                    ))}

                </select>

            </PreferenceRow>

            <PreferenceRow
                title="Query timeout"
                description="Default timeout for future query execution."
            >

                <select
                    aria-label="Query timeout"
                    value={database.queryTimeout}
                    className={selectClass}
                    onChange={event => {

                        updatePreference('database', {

                            queryTimeout:
                                Number(event.target.value)
                        })
                    }}
                >

                    {[15, 30, 60, 120, 300].map(seconds => (

                        <option key={seconds} value={seconds}>

                            {seconds} seconds

                        </option>

                    ))}

                </select>

            </PreferenceRow>

            <div
                className="
                    mt-5 rounded-md border border-border
                    bg-surface p-3 text-xs text-muted
                "
            >

                Connection settings will be applied when
                database drivers are implemented in Phase 2.

            </div>

        </div>
    )
}