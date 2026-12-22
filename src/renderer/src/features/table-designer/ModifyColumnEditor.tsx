import { formFieldClass } from '@/components/ui/form-control.styles'
import Select from '@/components/ui/Select'
import { useState } from 'react'
import type { DesignerColumn, DesignerDataType } from '@shared/types/table-designer.types'
const field = formFieldClass
export default function ModifyColumnEditor({initial,initialComment,onChange}:{initial:DesignerColumn;initialComment:string;onChange:(draft:DesignerColumn,comment:string)=>void}):React.JSX.Element {
 const [draft,setDraft]=useState(initial)
 const [comment,setComment]=useState(initialComment)
 function update(p:Partial<DesignerColumn>){const next={...draft,...p};setDraft(next);onChange(next,comment)}
 const types:DesignerDataType[]=['VARCHAR','CHAR'].includes(initial.type)?['VARCHAR','CHAR']:['INT','BIGINT','DECIMAL']
 return <div className="flex flex-wrap gap-3">
 <label>Type <Select className="min-w-[120px]" value={draft.type} onChange={e=>{const type=e.target.value as DesignerDataType;update({type,length:type==='DECIMAL'?10:['VARCHAR','CHAR'].includes(type)?100:undefined,scale:type==='DECIMAL'?2:undefined,defaultValue:{kind:'none'}})}} searchable aria-label="Data type" options={types.map(t=>({label:t,value:t}))}/></label>
 {draft.length!==undefined&&<label>Length / precision <input className={field+' w-24'} type="number" value={draft.length} onChange={e=>update({length:Number(e.target.value)})}/></label>}
 {draft.type==='DECIMAL'&&<label>Scale <input className={field+' w-20'} type="number" value={draft.scale} onChange={e=>update({scale:Number(e.target.value)})}/></label>}
 <label><input type="checkbox" checked={draft.nullable} onChange={e=>update({nullable:e.target.checked,defaultValue:{kind:'none'}})}/> Nullable</label>
 {!['VARCHAR','CHAR'].includes(draft.type)&&<label><input type="checkbox" checked={draft.unsigned} onChange={e=>update({unsigned:e.target.checked})}/> Unsigned</label>}
 <label>Default <Select className="min-w-[120px]" value={draft.defaultValue.kind} onChange={e=>update({defaultValue:e.target.value==='literal'?{kind:'literal',value:''}:e.target.value==='null'?{kind:'null'}:{kind:'none'}})} aria-label="Default kind" options={[{label:'None',value:'none'},...(draft.nullable?[{label:'NULL',value:'null'}]:[]),{label:'Literal',value:'literal'}]}/></label>
 {draft.defaultValue.kind==='literal'&&<input aria-label="Default value" className={field} value={draft.defaultValue.value} onChange={e=>update({defaultValue:{kind:'literal',value:e.target.value}})}/>}
 <label>Comment <input className={field} value={comment} onChange={e=>{setComment(e.target.value);onChange(draft,e.target.value)}}/></label>
 </div>
}
