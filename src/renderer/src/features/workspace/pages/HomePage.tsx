import {
    Database,
    Plus,
    FileCode,
    FolderOpen
} from 'lucide-react'

import { Button } from '@/components/ui'

import {
    getCommand,
    executeCommand
} from '@/commands/command.registry'

export default function HomePage(): React.JSX.Element {

    return (

        <div
            className="
                flex h-full w-full
                items-center justify-center
                overflow-auto p-8
            "
        >

            <div className="w-full max-w-lg text-center">

                <div
                    className="
                        mx-auto mb-6 flex size-20
                        items-center justify-center
                        rounded-2xl bg-primary/10
                        text-primary
                    "
                >

                    <Database
                        size={40}
                        strokeWidth={1.5}
                    />

                </div>

                <h1 className="text-2xl font-semibold tracking-tight">

                    Welcome to DataForge Studio

                </h1>

                <p className="mt-2 text-sm text-muted">

                    One workspace. Every database.

                </p>

                <div className="mt-8 flex flex-wrap justify-center gap-2">

                    <Button
                        disabled={
                            getCommand('connection.new')
                                .enabled === false
                        }
                        onClick={() => {

                            void executeCommand(
                                'connection.new'
                            )
                        }}
                    >

                        <Plus size={16} />

                        New Connection

                    </Button>

                    <Button
                        variant="outline"
                        onClick={() => {

                            void executeCommand('query.new')
                        }}
                    >

                        <FileCode size={16} />

                        New Query

                    </Button>

                    <Button
                        variant="outline"
                        disabled={
                            getCommand('connection.open')
                                .enabled === false
                        }
                        onClick={() => {

                            void executeCommand(
                                'connection.open'
                            )
                        }}
                    >

                        <FolderOpen size={16} />

                        Open Connection

                    </Button>

                </div>

                <div className="mx-auto mt-10 max-w-sm border-t border-border pt-5">

                    <p className="text-xs text-muted">

                        Double-click a database object in the
                        explorer to open it in a new tab.

                    </p>

                </div>

                <p className="mt-8 text-[11px] text-muted">

                    DataForge Studio v0.1.0

                </p>

            </div>

        </div>
    )
}