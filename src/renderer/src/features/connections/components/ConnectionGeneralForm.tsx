import { useState } from 'react'

import {
    Eye,
    EyeOff,
    ShieldCheck,
    ShieldAlert,
    LoaderCircle
} from 'lucide-react'

import { Input } from '@/components/ui'

import type {
    ConnectionFormProps
} from '../types/connection-form.types'

interface ConnectionGeneralFormProps
    extends ConnectionFormProps {

    credentialAvailable: boolean

    credentialLoading: boolean

    credentialMessage: string

    hasSavedPassword?: boolean
}

export default function ConnectionGeneralForm({

    values,

    errors,

    onChange,

    credentialAvailable,

    credentialLoading,

    credentialMessage,

    hasSavedPassword = false

}: ConnectionGeneralFormProps): React.JSX.Element {

    const [showPassword, setShowPassword] =
        useState(false)

    return (

        <div className="space-y-4">

            <Input
                label="Connection name"
                value={values.name}
                error={errors.name}
                maxLength={100}
                onChange={event =>
                    onChange('name', event.target.value)
                }
            />

            <div className="grid grid-cols-[1fr_120px] gap-3">

                <Input
                    label="Host"
                    value={values.host}
                    error={errors.host}
                    placeholder="127.0.0.1"
                    onChange={event =>
                        onChange('host', event.target.value)
                    }
                />

                <Input
                    label="Port"
                    inputMode="numeric"
                    value={values.port}
                    error={errors.port}
                    onChange={event =>
                        onChange('port', event.target.value)
                    }
                />

            </div>

            <Input
                label="Username"
                value={values.username}
                error={errors.username}
                autoComplete="off"
                onChange={event =>
                    onChange('username', event.target.value)
                }
            />

            <div className="relative">

                <Input
                    label="Password"
                    type={showPassword ? 'text' : 'password'}
                    value={values.password}
                    error={errors.password}
                    autoComplete="off"
                    placeholder={
                        hasSavedPassword
                            ? 'Leave empty to keep saved password'
                            : 'Enter database password'
                    }
                    className="pr-10"
                    onChange={event =>
                        onChange('password', event.target.value)
                    }
                />

                <button
                    type="button"
                    aria-label={
                        showPassword
                            ? 'Hide password'
                            : 'Show password'
                    }
                    onClick={() =>
                        setShowPassword(previous => !previous)
                    }
                    className="absolute right-2 top-6 flex size-7 items-center justify-center rounded text-muted hover:bg-secondary"
                >

                    {showPassword
                        ? <EyeOff size={16} />
                        : <Eye size={16} />
                    }

                </button>

            </div>

            {hasSavedPassword && (

                <p className="text-xs text-muted">

                    A password is already stored securely.
                    Enter a new password to replace it.

                </p>

            )}

            <label className="flex items-center gap-2 text-xs">

                <input
                    type="checkbox"
                    checked={values.savePassword}
                    disabled={
                        credentialLoading ||
                        (
                            !credentialAvailable &&
                            !values.savePassword
                        )
                    }
                    onChange={event =>
                        onChange(
                            'savePassword',
                            event.target.checked
                        )
                    }
                    className="size-4 accent-primary"
                />

                Save password securely

            </label>

            <div className="flex items-start gap-2 rounded-md border border-border bg-surface p-3">

                {credentialLoading ? (

                    <LoaderCircle
                        size={16}
                        className="shrink-0 animate-spin text-muted"
                    />

                ) : credentialAvailable ? (

                    <ShieldCheck
                        size={16}
                        className="shrink-0 text-success"
                    />

                ) : (

                    <ShieldAlert
                        size={16}
                        className="shrink-0 text-warning"
                    />

                )}

                <p className="text-xs leading-relaxed text-muted">

                    {credentialMessage}

                </p>

            </div>

            {errors.savePassword && (

                <p className="text-xs text-danger">

                    {errors.savePassword}

                </p>

            )}

            <Input
                label="Default database (optional)"
                value={values.database}
                error={errors.database}
                placeholder="Leave empty to browse all databases"
                onChange={event =>
                    onChange('database', event.target.value)
                }
            />

        </div>
    )
}