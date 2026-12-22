export interface PlanInput {
    columns: readonly { name: string }[]
    rows: readonly (readonly unknown[])[]
}
export interface PlanFinding {
    step: number
    table: string
    severity: 'warning' | 'info' | 'positive'
    title: string
    detail: string
}
export function analyzeExecutionPlan(plan: PlanInput): PlanFinding[] {
    const indexes = new Map(plan.columns.map((c, i) => [c.name.toLowerCase(), i]))
    const findings: PlanFinding[] = []
    plan.rows.forEach((row, step) => {
        const get = (name: string): string => {
            const value = row[indexes.get(name) ?? -1]
            return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''
        }
        const table = get('table') || 'Unknown table'
        const access = get('type').toUpperCase()
        const key = get('key')
        const extra = get('extra')
        const rows = get('rows')
        const add = (severity: PlanFinding['severity'], title: string, detail: string) => findings.push({ step: step + 1, table, severity, title, detail })
        if (access === 'ALL') add('warning', 'Full table scan', 'Review predicates and candidate indexes. A scan may be optimal for small tables or queries returning many rows.')
        if (access === 'INDEX') add('info', 'Full index scan', 'The optimizer scans an index rather than performing a selective lookup. Review filtering and index order.')
        if (indexes.has('key') && !key && get('possible_keys') && !['CONST', 'SYSTEM', 'NULL'].includes(access)) add('info', 'Candidate index not selected', 'The optimizer may prefer another access path. Review selectivity and statistics before changing indexes.')
        if (/\bUsing filesort\b/i.test(extra)) add('info', 'Additional sorting', 'Review ORDER BY and compatible indexes. Filesort does not necessarily mean disk I/O.')
        if (/\bUsing temporary\b/i.test(extra)) add('info', 'Temporary table', 'Review grouping, DISTINCT and sorting. Temporary tables can be appropriate and may remain in memory.')
        if (/^\d+$/.test(rows) && Number(rows) >= 10000) add('warning', 'High estimated row count', `Optimizer estimates ${rows} rows for this access step. Review selectivity; this is not an actual measured count.`)
        if (access === 'RANGE') add('positive', 'Range access', 'The optimizer selected a range access path. Actual efficiency depends on the number of matching rows.')
        if (/(?:^|;\s*)Using index(?:\s*;|$)/i.test(extra)) add('positive', 'Covering index', 'The plan reports index-only access for this step.')
    })
    return findings
}
