import { Database } from 'lucide-react'

import {
    Button,
    Dialog
} from '@/components/ui'

import {
    useWorkspaceStore
} from '@/stores/workspace.store'

export default function AboutDialog(): React.JSX.Element {

    const open = useWorkspaceStore(
        (state) => state.aboutOpen
    )

    const setOpen = useWorkspaceStore(
        (state) => state.setAboutOpen
    )

    return (
        <Dialog
            open={open}
            title="About DataForge Studio"
            onClose={() => setOpen(false)}
            className="max-w-sm"
            footer={
                <Button
                    onClick={() => setOpen(false)}
                >
                    Close
                </Button>
            }
        >

            <div className="py-5 text-center">

                <div
                    className="
                        mx-auto mb-4 flex size-16
                        items-center justify-center
                        rounded-2xl bg-primary/10
                        text-primary
                    "
                >
                    <Database
                        size={32}
                        strokeWidth={1.5}
                    />
                </div>

                <h2 className="text-xl font-semibold">
                    DataForge Studio
                </h2>

                <p className="mt-1 text-sm text-muted">
                    Version 0.1.0 — Development
                </p>

                <p className="mt-5 text-sm">
                    One workspace. Every database.
                </p>

                <p className="mt-2 text-xs leading-relaxed text-muted">
                    A modern desktop database management
                    application designed for developers
                    and database administrators.
                </p>

                <div className="mt-5 border-t pt-4">

                    <p className="text-xs text-muted">
                        Built with Electron, React
                        and TypeScript.
                    </p>

                </div>

            </div>

        </Dialog>
    )
}