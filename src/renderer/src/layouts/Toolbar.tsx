import TableDesignerDialog, { useTableDesigner } from '@/features/table-designer/TableDesignerDialog'
import { Fragment, useState } from 'react'
import { PanelLeft, Settings, Info, History, BookOpen } from 'lucide-react'
import ToolbarButton from '@/components/common/ToolbarButton'
import { IconButton, Separator } from '@/components/ui'
import { toolbarGroups } from '@/commands/toolbar.config'
import { executeCommand, getCommand } from '@/commands/command.registry'
import { useWorkspaceStore } from '@/stores/workspace.store'
import QueryHistoryDialog from '@/features/query-history/components/QueryHistoryDialog'

import SavedQueriesDialog from '@/features/saved-queries/components/SavedQueriesDialog'

export default function Toolbar(): React.JSX.Element {
    const target = useTableDesigner(state => state.target)
    const closeDesigner = useTableDesigner(state => state.close)
    const sidebarVisible = useWorkspaceStore(state => state.sidebarVisible)
    const preferencesCommand = getCommand('app.preferences')
    const [historyOpen, setHistoryOpen] = useState(false)
    const [savedOpen, setSavedOpen] = useState(false)
    return (
        <div role="toolbar" aria-label="Main toolbar" className="no-drag relative flex h-[72px] shrink-0 items-center border-b bg-background px-2">
            <div className="no-drag flex min-w-0 flex-1 items-center gap-1 overflow-x-auto overflow-y-hidden">
                {toolbarGroups.map((group, index) => (
                    <Fragment key={group.id}>
                        {index > 0 && <Separator orientation="vertical" className="mx-1 my-3"/>}
                        <div className="flex shrink-0 items-center gap-0.5">
                            {group.items.map(item => <ToolbarButton key={item.command} command={item.command} label={item.label}/>)}
                        </div>
                    </Fragment>
                ))}
                <Separator orientation="vertical" className="mx-1 my-3"/>
                <button type="button" title="Query History" aria-label="Query History" onClick={() => setHistoryOpen(true)} className="no-drag flex h-14 min-w-16 shrink-0 flex-col items-center justify-center gap-1.5 rounded-md px-3 hover:bg-secondary active:bg-selection">
                    <History size={23} strokeWidth={1.6} className="text-primary"/>
                    <span className="whitespace-nowrap text-[11px] font-medium leading-none">History</span>
                </button>
                <button type="button" title="Saved Queries and Snippets" aria-label="Saved Queries and Snippets" onClick={() => setSavedOpen(true)} className="no-drag flex h-14 min-w-16 shrink-0 flex-col items-center justify-center gap-1.5 rounded-md px-3 hover:bg-secondary active:bg-selection">
                    <BookOpen size={23} strokeWidth={1.6} className="text-primary"/>
                    <span className="whitespace-nowrap text-[11px] font-medium leading-none">Saved SQL</span>
                </button>
            </div>
            <div className="no-drag ml-2 flex shrink-0 items-center gap-1">
                <Separator orientation="vertical" className="mr-2 h-8"/>
                <IconButton icon={PanelLeft} label="Toggle sidebar (Ctrl+B)" active={sidebarVisible} onClick={() => { void executeCommand('view.toggleSidebar') }}/>
                <IconButton icon={Settings} label="Preferences" disabled={preferencesCommand.enabled === false} onClick={() => { void executeCommand('app.preferences') }}/>
                <IconButton icon={Info} label="About DataForge Studio" onClick={() => { void executeCommand('help.about') }}/>
            </div>
            {target && <TableDesignerDialog target={target} onClose={closeDesigner}/>}
            {savedOpen && <SavedQueriesDialog onClose={() => setSavedOpen(false)}/>}
            {historyOpen && <QueryHistoryDialog onClose={() => setHistoryOpen(false)}/>}
        </div>
    )
}
