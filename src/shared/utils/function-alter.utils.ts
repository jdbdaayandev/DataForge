import { generateFunctionDropDDL } from './function-designer.utils'
export function generateFunctionCommentDDL(database: string, name: string, comment: string): string {
    if (typeof comment !== 'string' || comment.length > 64 || !/^[A-Za-z0-9 .,!?_():-]*$/.test(comment)) throw new Error('Use up to 64 simple ASCII comment characters.')
    return `ALTER FUNCTION ${generateFunctionDropDDL(database, name).slice('DROP FUNCTION '.length, -1)} COMMENT '${comment}';`
}
