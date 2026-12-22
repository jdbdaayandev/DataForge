import Select, { type SelectOption } from './Select'

interface Props {
    label: string
    value: string
    options: SelectOption[]
    onChange: (value: string) => void
    disabled?: boolean
}

export default function SearchableSelect({ onChange, ...props }: Props): React.JSX.Element {
    return <Select {...props} searchable onValueChange={onChange} />
}
