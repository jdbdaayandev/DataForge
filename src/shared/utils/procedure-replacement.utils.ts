import type { ProcedureMetadata } from '../types/procedure-metadata.types'
import type { ProcedureDefinition } from '../types/procedure-designer.types'
import { generateProtectedProcedureDDL } from './procedure-create.utils'

/** Review artifact only: never execute or automatically restore this bundle. */
export function prepareProcedureReplacement(original: ProcedureMetadata, fresh: ProcedureMetadata, draft: ProcedureDefinition) {
    if (!original.createSql || !original.definer || original.sqlMode === null || !original.characterSetClient || !original.collationConnection || !original.databaseCollation) throw new Error('Complete original definition and creation settings are required.')
    if (JSON.stringify(original) !== JSON.stringify(fresh)) throw new Error('Routine metadata changed. Reload before preparing replacement.')
    if (draft.databaseName !== original.databaseName || draft.procedureName !== original.procedureName) throw new Error('Replacement cannot rename or move a procedure.')
    return {
        formatVersion: 1,
        purpose: 'manual-review-only',
        original,
        candidateCreateSql: generateProtectedProcedureDDL(draft),
        warnings: ['Not an executable replacement script.', 'Routine grants are not captured.', 'Candidate does not preserve the original definer or creation settings.', 'Review permissions and recovery with a database administrator before replacing.']
    }
}
