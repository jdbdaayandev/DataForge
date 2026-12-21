import {
    Database,
    Plus
} from 'lucide-react'

import { Button } from '@/components/ui'

import {
    getCommand,
    executeCommand
} from '@/commands/command.registry'

export default function ExplorerEmpty(): React.JSX.Element {

    const command = getCommand('connection.new')

    return (
        <div
            className="
                flex flex-col items-center
                px-4 py-10 text-center
            "
        >

            <div
                className="
                    mb-3 flex size-12
                    items-center justify-center
                    rounded-xl bg-secondary
                    text-muted
                "
            >

                <Database
                    size={24}
                    strokeWidth={1.5}
                />

            </div>

            <h3 className="text-xs font-semibold">

                No connections

            </h3>

            <p className="mt-2 text-xs leading-relaxed text-muted">

                Create a database connection
                to start exploring your data.

            </p>

            <Button
                size="sm"
                className="mt-4"
                disabled={command.enabled === false}
                onClick={() => {

                    void executeCommand('connection.new')
                }}
            >

                <Plus size={14} />

                New Connection

            </Button>

        </div>
    )
}