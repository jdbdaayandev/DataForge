import type { ReactNode } from 'react'

import ExplorerSidebar from
    '@/features/explorer/components/ExplorerSidebar'

import ExplorerContextMenu from
    '@/features/explorer/components/ExplorerContextMenu'

import {
    useSidebarResize
} from '@/hooks/useSidebarResize'

import {
    useWorkspaceStore,
    SIDEBAR_MIN_WIDTH,
    SIDEBAR_MAX_WIDTH
} from '@/stores/workspace.store'

import { cn } from '@/lib/utils'

interface WorkspaceLayoutProps {
    children: ReactNode
}

export default function WorkspaceLayout({

    children

}: WorkspaceLayoutProps): React.JSX.Element {

    const sidebarVisible = useWorkspaceStore(
        (state) => state.sidebarVisible
    )

    const setSidebarWidth = useWorkspaceStore(
        (state) => state.setSidebarWidth
    )

    const resetSidebarWidth = useWorkspaceStore(
        (state) => state.resetSidebarWidth
    )

    const {

        width,

        isResizing,

        handlePointerDown,

        handlePointerMove,

        finishResize

    } = useSidebarResize()

    return (
        <div className="flex h-full w-full overflow-hidden">

            {sidebarVisible && (

                <>

                    <div
                        className="h-full shrink-0 overflow-hidden"
                        style={{
                            width
                        }}
                    >

                        <ExplorerSidebar />

                    </div>

                    {/* Sidebar resize handle */}

                    <div
                        role="separator"
                        aria-label="Resize sidebar"
                        aria-orientation="vertical"
                        aria-valuemin={SIDEBAR_MIN_WIDTH}
                        aria-valuemax={SIDEBAR_MAX_WIDTH}
                        aria-valuenow={Math.round(width)}
                        tabIndex={0}

                        title="Drag to resize. Double-click to reset."

                        onPointerDown={handlePointerDown}

                        onPointerMove={handlePointerMove}

                        onPointerUp={finishResize}

                        onPointerCancel={finishResize}

                        onLostPointerCapture={finishResize}

                        onDoubleClick={resetSidebarWidth}

                        onKeyDown={(event) => {

                            if (event.key === 'ArrowLeft') {

                                event.preventDefault()

                                setSidebarWidth(width - 10)
                            }

                            if (event.key === 'ArrowRight') {

                                event.preventDefault()

                                setSidebarWidth(width + 10)
                            }

                            if (event.key === 'Home') {

                                event.preventDefault()

                                resetSidebarWidth()
                            }
                        }}

                        className={cn(

                            'group relative w-1 shrink-0',
                            'cursor-col-resize touch-none',
                            'bg-border hover:bg-primary',
                            'transition-colors',

                            isResizing && 'bg-primary'
                        )}
                    >

                        <div
                            className="
                                absolute inset-y-0
                                -left-0.5 -right-0.5
                            "
                        />

                    </div>

                </>
            )}

            {/* Main workspace */}

            <section
                className="
                    min-h-0 min-w-0 flex-1
                    overflow-hidden bg-background
                "
            >

                {children}

            </section>

            {sidebarVisible && <ExplorerContextMenu />}

        </div>
    )
}