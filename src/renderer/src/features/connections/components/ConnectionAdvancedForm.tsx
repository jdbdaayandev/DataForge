import {
    Clock,
    Info
} from 'lucide-react'

import { Input } from '@/components/ui'

import type {
    ConnectionFormProps
} from '../types/connection-form.types'

export default function ConnectionAdvancedForm({

    values,

    errors,

    onChange

}: ConnectionFormProps): React.JSX.Element {

    return (

        <div className="space-y-5">

            <div className="flex items-center gap-2">

                <Clock
                    size={17}
                    className="text-primary"
                />

                <h3 className="font-semibold">

                    Timeout Settings

                </h3>

            </div>

            <div>

                <Input
                    label="Connection timeout (seconds)"
                    inputMode="numeric"
                    value={values.connectionTimeout}
                    error={errors.connectionTimeout}
                    onChange={event =>
                        onChange(
                            'connectionTimeout',
                            event.target.value
                        )
                    }
                />

                <p className="mt-1 text-[11px] text-muted">

                    Maximum time allowed to establish a connection.

                </p>

            </div>

            <div>

                <Input
                    label="Query timeout (seconds)"
                    inputMode="numeric"
                    value={values.queryTimeout}
                    error={errors.queryTimeout}
                    onChange={event =>
                        onChange(
                            'queryTimeout',
                            event.target.value
                        )
                    }
                />

                <p className="mt-1 text-[11px] text-muted">

                    Default timeout for database query operations.

                </p>

            </div>

            <div className="border-t border-border pt-4">

                <h3 className="mb-3 font-semibold">

                    Connection Options

                </h3>

                <Input
                    label="Character set"
                    value="utf8mb4"
                    disabled
                    readOnly
                />

            </div>

            <div className="flex items-start gap-2 rounded-lg border border-border bg-surface p-3">

                <Info
                    size={16}
                    className="shrink-0 text-primary"
                />

                <p className="text-xs leading-relaxed text-muted">

                    The default timeout settings are suitable
                    for most local database connections.
                    Increase them when connecting to slower
                    remote database servers.

                </p>

            </div>

        </div>
    )
}