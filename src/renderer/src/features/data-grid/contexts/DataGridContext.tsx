import {
    createContext,
    useContext
} from 'react'

import type {
    ReactNode
} from 'react'

const DataGridContext =
    createContext<string | null>(null)

interface DataGridProviderProps {
    gridId: string
    children: ReactNode
}

export function DataGridProvider({
    gridId,
    children
}: DataGridProviderProps): React.JSX.Element {
    return (
        <DataGridContext.Provider value={gridId}>
            {children}
        </DataGridContext.Provider>
    )
}

export function useDataGridId(): string | null {
    return useContext(DataGridContext)
}