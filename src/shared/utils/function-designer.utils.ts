import type { FunctionDefinition } from '../types/function-designer.types'
import { normalizeProcedureType } from './procedure-designer.utils'

function identifier(value: string): string {
    if (typeof value !== 'string' || !/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(value)) throw new Error('Invalid function identifier.')
    return `\`${value}\``
}
function target(database: string, name: string): string {
    const qualified = `${identifier(database)}.${identifier(name)}`
    if (['mysql', 'information_schema', 'performance_schema', 'sys', 'ndbinfo'].includes(database.toLowerCase())) throw new Error('System databases are protected.')
    return qualified
}
/** Generates a deliberately narrow, structured NO SQL function. Not execution authorization. */
export function generateFunctionDDL(definition: FunctionDefinition): string {
    const { databaseName, functionName, parameters, returnType, security, deterministic, returnValue } = definition
    const qualified = target(databaseName, functionName)
    if (!['INVOKER', 'DEFINER'].includes(security) || typeof deterministic !== 'boolean') throw new Error('Invalid function characteristics.')
    if (!Array.isArray(parameters) || parameters.length > 128) throw new Error('Invalid parameter list.')
    const seen = new Map<string, string>()
    const args = parameters.map(parameter => {
        const name = identifier(parameter.name)
        const key = parameter.name.toLowerCase()
        if (seen.has(key)) throw new Error('Duplicate parameter.')
        seen.set(key, name)
        return `${name} ${normalizeProcedureType(parameter.dataType)}`
    })
    let expression: string
    switch (returnValue.kind) {
        case 'parameter': {
            const name = seen.get(returnValue.name.toLowerCase())
            if (!name) throw new Error('Unknown return parameter.')
            expression = name
            break
        }
        case 'integer':
            if (typeof returnValue.value !== 'string' || !/^-?(0|[1-9][0-9]{0,17})$/.test(returnValue.value)) throw new Error('Invalid integer literal.')
            expression = returnValue.value
            break
        case 'null': expression = 'NULL'; break
        default: throw new Error('Unsupported return expression.')
    }
    return `CREATE FUNCTION ${qualified}(${args.join(', ')})\nRETURNS ${normalizeProcedureType(returnType)}\n${deterministic ? 'DETERMINISTIC' : 'NOT DETERMINISTIC'}\nNO SQL\nSQL SECURITY ${security}\nRETURN ${expression};`
}
export function generateFunctionDropDDL(database: string, name: string): string {
    return `DROP FUNCTION ${target(database, name)};`
}
