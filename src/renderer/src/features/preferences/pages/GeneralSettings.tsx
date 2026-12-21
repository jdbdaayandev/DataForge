import { Database } from 'lucide-react'

import PreferenceRow from '../components/PreferenceRow'

export default function GeneralSettings():
    React.JSX.Element {

    return (

        <div>

            <div
                className="
                    mb-5 flex items-center gap-4
                    rounded-lg border border-border
                    bg-surface p-4
                "
            >

                <div
                    className="
                        flex size-12 items-center
                        justify-center rounded-xl
                        bg-primary/10 text-primary
                    "
                >

                    <Database size={26} />

                </div>

                <div>

                    <h3 className="text-sm font-semibold">

                        DataForge Studio

                    </h3>

                    <p className="mt-1 text-xs text-muted">

                        One workspace. Every database.

                    </p>

                </div>

            </div>

            <PreferenceRow title="Version">

                <span className="text-xs text-muted">

                    0.1.0 Development

                </span>

            </PreferenceRow>

            <PreferenceRow title="Application type">

                <span className="text-xs text-muted">

                    Desktop database client

                </span>

            </PreferenceRow>

            <PreferenceRow title="Platform">

                <span className="text-xs text-muted">

                    Electron

                </span>

            </PreferenceRow>

            <PreferenceRow
                title="Storage"
                description="Application preferences are stored locally."
            >

                <span className="text-xs text-success">

                    Local

                </span>

            </PreferenceRow>

        </div>
    )
}