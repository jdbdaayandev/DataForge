import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface ColumnLayout {
    order: string[]
    hidden: string[]
}

interface ColumnLayoutState {
    layouts: Record<string, ColumnLayout>
    setLayout: (key: string, layout: ColumnLayout) => void
    resetLayout: (key: string) => void
}

export function resolveColumnLayout(
    columns: string[],
    saved?: ColumnLayout
): ColumnLayout {
    const names = [...new Set(columns)]
    const available = new Set(names)
    const order = [...new Set((saved?.order ?? []).filter(name => available.has(name)))]
    const included = new Set(order)
    order.push(...names.filter(name => !included.has(name)))
    const hidden = [...new Set((saved?.hidden ?? []).filter(name => available.has(name)))]
    return { order, hidden: hidden.length === names.length ? [] : hidden }
}

export const useColumnLayoutStore = create<ColumnLayoutState>()(
    persist(
        (set) => ({
            layouts: {},
            setLayout: (key, layout) => set(state => ({
                layouts: { ...state.layouts, [key]: {
                    order: [...layout.order], hidden: [...layout.hidden]
                } }
            })),
            resetLayout: key => set(state => {
                const layouts = { ...state.layouts }
                delete layouts[key]
                return { layouts }
            })
        }),
        { name: 'dataforge-column-layouts', version: 1 }
    )
)
