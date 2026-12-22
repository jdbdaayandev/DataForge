import Select from '@/components/ui/Select'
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

                <Select
                    aria-label="Connection timeout"
                    value={database.connectionTimeout}
                    className="min-w-[140px]"
                    onChange={event => {

                        updatePreference('database', {

                            connectionTimeout:
                                Number(event.target.value)
                        })
                    }}    options={[5, 10, 15, 30, 60].map(seconds => ({ value: String(seconds), label: `${seconds} seconds` }))}
                />

            </PreferenceRow>

            <PreferenceRow
                title="Query timeout"
                description="Default timeout for future query execution."
            >

                <Select
                    aria-label="Query timeout"
                    value={database.queryTimeout}
                    className="min-w-[140px]"
                    onChange={event => {

                        updatePreference('database', {

                            queryTimeout:
                                Number(event.target.value)
                        })
                    }}    options={[15, 30, 60, 120, 300].map(seconds => ({ value: String(seconds), label: `${seconds} seconds` }))}
                />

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