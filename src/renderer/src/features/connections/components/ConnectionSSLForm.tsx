import {
    ShieldCheck,
    ShieldAlert,
    LockKeyhole
} from 'lucide-react'

import { cn } from '@/lib/utils'

import type {
    ConnectionFormProps
} from '../types/connection-form.types'

interface CertificateFieldProps {

    label: string

    value: string

    placeholder: string

    error?: string

    onChange: (value: string) => void
}

function CertificateField({

    label,

    value,

    placeholder,

    error,

    onChange

}: CertificateFieldProps): React.JSX.Element {

    return (

        <label className="block space-y-1.5">

            <span className="text-xs font-medium">

                {label}

            </span>

            <textarea
                value={value}
                placeholder={placeholder}
                spellCheck={false}
                autoComplete="off"
                rows={3}
                maxLength={262144}
                onChange={event =>
                    onChange(event.target.value)
                }
                className={cn(

                    'w-full resize-y rounded-md border',

                    'bg-background px-3 py-2',

                    'font-mono text-xs text-foreground',

                    'placeholder:text-muted',

                    'focus:border-primary focus:outline-none',

                    error
                        ? 'border-danger'
                        : 'border-border'
                )}
            />

            {error && (

                <span className="block text-xs text-danger">

                    {error}

                </span>

            )}

        </label>
    )
}

export default function ConnectionSSLForm({

    values,

    errors,

    onChange

}: ConnectionFormProps): React.JSX.Element {

    return (

        <div className="space-y-4">

            <label className="flex items-start gap-3 rounded-lg border border-border bg-surface p-4">

                <input
                    type="checkbox"
                    checked={values.sslEnabled}
                    onChange={event =>
                        onChange(
                            'sslEnabled',
                            event.target.checked
                        )
                    }
                    className="mt-0.5 size-4 accent-primary"
                />

                <div>

                    <div className="font-medium">

                        Enable SSL connection

                    </div>

                    <p className="mt-1 text-xs leading-relaxed text-muted">

                        Encrypt communication between
                        DataForge Studio and the database server.

                    </p>

                </div>

            </label>

            {values.sslEnabled ? (

                <>

                    <div className="flex items-center gap-2 text-xs text-success">

                        <ShieldCheck size={17} />

                        Server certificate verification enabled

                    </div>

                    <CertificateField
                        label="CA certificate (PEM)"
                        value={values.sslCA}
                        error={errors.sslCA}
                        placeholder="-----BEGIN CERTIFICATE-----"
                        onChange={value =>
                            onChange('sslCA', value)
                        }
                    />

                    <CertificateField
                        label="Client certificate (optional)"
                        value={values.sslCert}
                        error={errors.sslCert}
                        placeholder="-----BEGIN CERTIFICATE-----"
                        onChange={value =>
                            onChange('sslCert', value)
                        }
                    />

                    <CertificateField
                        label="Client private key (optional)"
                        value={values.sslKey}
                        error={errors.sslKey}
                        placeholder="-----BEGIN PRIVATE KEY-----"
                        onChange={value =>
                            onChange('sslKey', value)
                        }
                    />

                    <div className="flex items-start gap-2 rounded-md bg-surface p-3">

                        <LockKeyhole
                            size={15}
                            className="shrink-0 text-primary"
                        />

                        <p className="text-[11px] text-muted">

                            Private keys are encrypted before
                            being saved to local connection storage.

                        </p>

                    </div>

                </>

            ) : (

                <div className="flex items-start gap-2 rounded-lg border border-border p-3">

                    <ShieldAlert
                        size={17}
                        className="shrink-0 text-warning"
                    />

                    <p className="text-xs leading-relaxed text-muted">

                        SSL is disabled. Database traffic may
                        be transmitted without encryption.
                        Enable SSL when connecting to remote
                        database servers.

                    </p>

                </div>

            )}

        </div>
    )
}