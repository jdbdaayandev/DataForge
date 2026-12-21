import {
    Database,
    CheckCircle2
} from 'lucide-react'

import { cn } from '@/lib/utils'

import {
    CONNECTION_ENGINES
} from '../constants/connection.constants'

import type {
    SupportedEngine
} from '../types/connection-form.types'

interface ConnectionEngineSelectorProps {

    value: SupportedEngine

    onChange: (engine: SupportedEngine) => void
}

export default function ConnectionEngineSelector({

    value,

    onChange

}: ConnectionEngineSelectorProps): React.JSX.Element {

    return (

        <div className="grid grid-cols-2 gap-3">

            {CONNECTION_ENGINES.map(engine => {

                const selected = value === engine.id

                return (

                    <button
                        key={engine.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => onChange(engine.id)}
                        className={cn(

                            'relative flex items-center gap-3',

                            'rounded-lg border p-4 text-left',

                            'transition-colors',

                            selected
                                ? 'border-primary bg-selection'
                                : 'border-border hover:bg-secondary'
                        )}
                    >

                        <div
                            className="flex size-10 shrink-0 items-center justify-center rounded-lg"
                            style={{
                                backgroundColor: `${engine.color}18`,
                                color: engine.color
                            }}
                        >

                            <Database
                                size={23}
                                strokeWidth={1.7}
                            />

                        </div>

                        <div className="min-w-0 flex-1">

                            <div className="font-semibold">

                                {engine.name}

                            </div>

                            <div className="mt-1 text-[11px] text-muted">

                                {engine.description}

                            </div>

                        </div>

                        {selected && (

                            <CheckCircle2
                                size={16}
                                className="absolute right-2 top-2 text-primary"
                            />

                        )}

                    </button>
                )
            })}

        </div>
    )
}