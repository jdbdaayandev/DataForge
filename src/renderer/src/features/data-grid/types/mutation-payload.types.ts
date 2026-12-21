import type {
    TableReference,
    TableDataResult
} from '@shared/types/database.types'

import type {
    CellChanges
} from './data-edit.types'

import type {
    InsertedRecord,
    DeletedRecord
} from './record-mutation.types'

export interface MutationPayloadInput {

    table: TableReference

    result: TableDataResult

    changes: CellChanges

    inserted: InsertedRecord[]

    deleted: DeletedRecord[]
}

export interface PendingMutationSummary {

    inserted: number

    updated: number

    deleted: number

    total: number
}