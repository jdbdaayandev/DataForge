export type SupportedEngine = 'mysql' | 'mariadb'

export type ConnectionDialogMode = 'create' | 'edit'

export type ConnectionFormSection =
    | 'general'
    | 'advanced'
    | 'ssl'

export interface ConnectionFormValues {

    engine: SupportedEngine

    name: string

    host: string

    port: string

    username: string

    password: string

    savePassword: boolean

    database: string

    connectionTimeout: string

    queryTimeout: string

    sslEnabled: boolean

    sslCA: string

    sslCert: string

    sslKey: string
}

export type ConnectionFormErrors = Partial<
    Record<keyof ConnectionFormValues, string>
>

export type ConnectionFieldChange = <
    K extends keyof ConnectionFormValues
>(
    field: K,
    value: ConnectionFormValues[K]
) => void

export interface ConnectionFormProps {

    values: ConnectionFormValues

    errors: ConnectionFormErrors

    onChange: ConnectionFieldChange
}