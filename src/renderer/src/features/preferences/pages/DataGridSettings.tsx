import {
    usePreferencesStore
} from '../stores/preferences.store'

import type {
    RowDensity
} from '../types/preferences.types'

import PreferenceRow from '../components/PreferenceRow'

export default function DataGridSettings():
    React.JSX.Element {

    const dataGrid = usePreferencesStore(
        state => state.preferences.dataGrid
    )

    const updatePreference = usePreferencesStore(
        state => state.updatePreference
    )

    const selectClass = `
        h-8 rounded-md border border-border
        bg-background px-3 text-xs
    `

    const rowHeight = {

        compact: 'h-6',

        comfortable: 'h-8',

        spacious: 'h-11'

    }[dataGrid.rowDensity]

    return (

        <div>

            <PreferenceRow
                title="Rows per page"
                description="Default number of records loaded per page."
            >

                <select
                    aria-label="Rows per page"
                    value={dataGrid.pageSize}
                    className={selectClass}
                    onChange={event => {

                        updatePreference('dataGrid', {

                            pageSize: Number(event.target.value)
                        })
                    }}
                >

                    {[100, 250, 500, 1000, 5000].map(size => (

                        <option key={size} value={size}>

                            {size.toLocaleString()}

                        </option>

                    ))}

                </select>

            </PreferenceRow>

            <PreferenceRow
                title="Row density"
                description="Control the height of data grid rows."
            >

                <select
                    aria-label="Row density"
                    value={dataGrid.rowDensity}
                    className={selectClass}
                    onChange={event => {

                        updatePreference('dataGrid', {

                            rowDensity:
                                event.target.value as RowDensity
                        })
                    }}
                >

                    <option value="compact">

                        Compact

                    </option>

                    <option value="comfortable">

                        Comfortable

                    </option>

                    <option value="spacious">

                        Spacious

                    </option>

                </select>

            </PreferenceRow>

            <PreferenceRow
                title="Row numbers"
                description="Display record position in the data grid."
            >

                <input
                    type="checkbox"
                    aria-label="Show row numbers"
                    checked={dataGrid.showRowNumbers}
                    onChange={event => {

                        updatePreference('dataGrid', {

                            showRowNumbers: event.target.checked
                        })
                    }}
                    className="size-4 accent-primary"
                />

            </PreferenceRow>

            <div
                className="
                    mt-5 overflow-hidden rounded-lg
                    border border-border
                "
            >

                <div
                    className="
                        border-b border-border
                        bg-surface px-3 py-2
                        text-[11px] text-muted
                    "
                >

                    Data grid preview

                </div>

                <table className="w-full text-left text-xs">

                    <thead className="bg-secondary">

                        <tr className="h-8">

                            {dataGrid.showRowNumbers && (

                                <th className="w-10 px-3">#</th>

                            )}

                            <th className="px-3">id</th>

                            <th className="px-3">name</th>

                            <th className="px-3">status</th>

                        </tr>

                    </thead>

                    <tbody>

                        {['Admin', 'Editor', 'Viewer'].map(
                            (name, index) => (

                                <tr
                                    key={name}
                                    className={`
                                        ${rowHeight}
                                        border-t border-border
                                    `}
                                >

                                    {dataGrid.showRowNumbers && (

                                        <td className="px-3 text-muted">

                                            {index + 1}

                                        </td>

                                    )}

                                    <td className="px-3">

                                        {index + 1}

                                    </td>

                                    <td className="px-3">

                                        {name}

                                    </td>

                                    <td className="px-3 text-success">

                                        Active

                                    </td>

                                </tr>

                            )
                        )}

                    </tbody>

                </table>

            </div>

            <p className="mt-3 text-[11px] text-muted">

                These defaults will be used by the database
                data grid when it is implemented.

            </p>

        </div>
    )
}