import { formFieldClass } from '@/components/ui/form-control.styles'
import Select from '@/components/ui/Select'
import type { TableDesign, ReferentialAction, DesignerIndex, DesignerForeignKey } from '@shared/types/table-designer.types'
const field = formFieldClass
const button = 'rounded border border-border px-2 py-1 text-sm hover:bg-secondary disabled:opacity-40'
const actions: ReferentialAction[] = ['RESTRICT','CASCADE','SET NULL','NO ACTION']
const split = (value: string): string[] => value.split(',').map(s => s.trim())
export default function KeyEditor({design,change}:{design:TableDesign;change:(fn:(d:TableDesign)=>TableDesign)=>void}): React.JSX.Element {
 const indexes=design.indexes??[], foreignKeys=design.foreignKeys??[]
 const updateIndex=(i:number,patch:Partial<DesignerIndex>)=>change(d=>({...d,indexes:(d.indexes??[]).map((v,j)=>i===j?{...v,...patch}:v)}))
 const updateForeign=(i:number,patch:Partial<DesignerForeignKey>)=>change(d=>({...d,foreignKeys:(d.foreignKeys??[]).map((v,j)=>i===j?{...v,...patch}:v)}))
 return <section className="mt-4 space-y-3 rounded border border-border p-3 text-foreground">
 <p className="text-xs">Enter column names in key order, separated by commas. Available: {design.columns.map(c=>c.name).join(', ')}. Review keys after renaming or removing columns.</p>
 <details open><summary className="cursor-pointer font-medium">Indexes ({indexes.length})</summary>
 {indexes.map((v,i)=><div key={i} className="my-2 flex flex-wrap items-center gap-2">
 <input aria-label="Index name" className={field} value={v.name} onChange={e=>updateIndex(i,{name:e.target.value})}/>
 <input aria-label="Index columns" className={field} value={v.columns.join(',')} onChange={e=>updateIndex(i,{columns:split(e.target.value)})}/>
 <label className="text-sm"><input type="checkbox" checked={v.unique} onChange={e=>updateIndex(i,{unique:e.target.checked})}/> Unique</label>
 <button className={button} onClick={()=>change(d=>({...d,indexes:(d.indexes??[]).filter((_,j)=>j!==i)}))}>Remove</button></div>)}
 <button className={button} disabled={indexes.length>=32} onClick={()=>change(d=>({...d,indexes:[...(d.indexes??[]),{name:'',unique:false,columns:[]}]}))}>+ Add index</button></details>
 <details open><summary className="cursor-pointer font-medium">Foreign keys ({foreignKeys.length})</summary>
 {foreignKeys.map((v,i)=><div key={i} className="my-2 grid grid-cols-2 gap-2 rounded border border-border p-2">
 {(['name','referencedTable'] as const).map(k=><label key={k} className="flex flex-col text-xs">{k==='name'?'Constraint name':'Referenced table'}<input className={field} value={v[k]} onChange={e=>updateForeign(i,{[k]:e.target.value})}/></label>)}
 {(['columns','referencedColumns'] as const).map(k=><label key={k} className="flex flex-col text-xs">{k==='columns'?'Local columns':'Referenced columns'}<input className={field} value={v[k].join(',')} onChange={e=>updateForeign(i,{[k]:split(e.target.value)})}/></label>)}
 {(['onDelete','onUpdate'] as const).map(k=><label key={k} className="flex flex-col text-xs">{k==='onDelete'?'ON DELETE':'ON UPDATE'}<Select className="min-w-[120px]" value={v[k]} onChange={e=>updateForeign(i,{[k]:e.target.value as ReferentialAction})} aria-label={k==='onDelete'?'ON DELETE':'ON UPDATE'} options={actions.map(a=>({label:a,value:a}))}/></label>)}
 <button className={button} onClick={()=>change(d=>({...d,foreignKeys:(d.foreignKeys??[]).filter((_,j)=>j!==i)}))}>Remove foreign key</button></div>)}
 <button className={button} disabled={foreignKeys.length>=32} onClick={()=>change(d=>({...d,foreignKeys:[...(d.foreignKeys??[]),{name:'',columns:[],referencedTable:'',referencedColumns:[],onDelete:'RESTRICT',onUpdate:'RESTRICT'}]}))}>+ Add foreign key</button></details>
 <p className="text-xs">Referenced tables, column compatibility and index limits require server verification. CASCADE can modify related records.</p>
 </section>
}
