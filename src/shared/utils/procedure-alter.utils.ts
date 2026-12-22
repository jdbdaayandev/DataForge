import { generateProcedureDropDDL } from './procedure-designer.utils'

export function generateProcedureCommentDDL(database: string, procedure: string, comment: string): string {
    if (typeof database !== 'string' || typeof procedure !== 'string' || typeof comment !== 'string') throw new Error('Invalid routine comment request.')
    if (comment.length > 64 || !/^[A-Za-z0-9 .,!?_():-]*$/.test(comment)) throw new Error('Use up to 64 simple ASCII comment characters.')
    const target = generateProcedureDropDDL(database, procedure).slice('DROP PROCEDURE '.length, -1)
    return `ALTER PROCEDURE ${target} COMMENT '${comment}';`
}
