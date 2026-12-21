import {
    ShieldCheck,
    LockKeyhole,
    Info
} from 'lucide-react'

import PreferenceRow from '../components/PreferenceRow'

export default function SecuritySettings():
    React.JSX.Element {

    return (

        <div>

            <div
                className="
                    mb-4 flex items-start gap-3
                    rounded-lg border border-border
                    bg-surface p-4
                "
            >

                <ShieldCheck
                    size={25}
                    className="shrink-0 text-success"
                />

                <div>

                    <h3 className="text-xs font-semibold">

                        Local-first architecture

                    </h3>

                    <p className="mt-1 text-xs leading-relaxed text-muted">

                        DataForge Studio does not require a
                        cloud account to manage databases.

                    </p>

                </div>

            </div>

            <PreferenceRow
                title="Unsaved changes protection"
                description="Warn before discarding unsaved workspace changes."
            >

                <span className="text-xs text-success">

                    Enabled

                </span>

            </PreferenceRow>

            <PreferenceRow
                title="Renderer isolation"
                description="Separate the interface from privileged Electron APIs."
            >

                <span className="text-xs text-success">

                    Enabled

                </span>

            </PreferenceRow>

            <PreferenceRow
                title="Credential storage"
                description="Secure storage for database passwords."
            >

                <LockKeyhole
                    size={16}
                    className="text-muted"
                />

            </PreferenceRow>

            <div
                className="
                    mt-4 flex items-start gap-2
                    rounded-md bg-secondary p-3
                    text-xs text-muted
                "
            >

                <Info size={15} className="shrink-0" />

                <p>

                    Database credential encryption will be
                    implemented with the connection manager.
                    Passwords must not be stored in renderer
                    local storage.

                </p>

            </div>

        </div>
    )
}