export interface SavedQuery {
    id: string
    name: string
    description: string
    folder: string
    kind: 'query' | 'snippet'
    sql: string
    favorite: boolean
    updatedAt: number
}
export type SavedQueryDraft = Omit<SavedQuery, 'id' | 'updatedAt'>
