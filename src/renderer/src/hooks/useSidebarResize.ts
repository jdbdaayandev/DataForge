import {
    useEffect,
    useRef,
    useState
} from 'react'

import type {
    PointerEvent as ReactPointerEvent
} from 'react'

import {
    useWorkspaceStore,
    SIDEBAR_MIN_WIDTH,
    SIDEBAR_MAX_WIDTH
} from '@/stores/workspace.store'

interface ResizeSession {
    pointerId: number
    startX: number
    startWidth: number
}

export function useSidebarResize() {

    const sidebarWidth = useWorkspaceStore(
        (state) => state.sidebarWidth
    )

    const setSidebarWidth = useWorkspaceStore(
        (state) => state.setSidebarWidth
    )

    const [isResizing, setIsResizing] =
        useState(false)

    const [previewWidth, setPreviewWidth] =
        useState<number | null>(null)

    const session = useRef<ResizeSession | null>(null)

    const currentWidth = useRef(sidebarWidth)

    function handlePointerDown(
        event: ReactPointerEvent<HTMLDivElement>
    ): void {

        if (event.button !== 0) {
            return
        }

        event.preventDefault()

        event.currentTarget.setPointerCapture(
            event.pointerId
        )

        session.current = {

            pointerId: event.pointerId,

            startX: event.clientX,

            startWidth: sidebarWidth
        }

        currentWidth.current = sidebarWidth

        setPreviewWidth(sidebarWidth)

        setIsResizing(true)
    }

    function handlePointerMove(
        event: ReactPointerEvent<HTMLDivElement>
    ): void {

        const active = session.current

        if (
            !active ||
            active.pointerId !== event.pointerId
        ) {
            return
        }

        const width = Math.min(

            SIDEBAR_MAX_WIDTH,

            Math.max(

                SIDEBAR_MIN_WIDTH,

                active.startWidth +
                event.clientX -
                active.startX
            )
        )

        currentWidth.current = width

        setPreviewWidth(width)
    }

    function finishResize(): void {

        if (!session.current) {
            return
        }

        session.current = null

        setSidebarWidth(currentWidth.current)

        setPreviewWidth(null)

        setIsResizing(false)
    }

    useEffect(() => {

        if (!isResizing) {
            return
        }

        const previousCursor = document.body.style.cursor

        const previousSelection =
            document.body.style.userSelect

        document.body.style.cursor = 'col-resize'

        document.body.style.userSelect = 'none'

        return () => {

            document.body.style.cursor = previousCursor

            document.body.style.userSelect =
                previousSelection
        }

    }, [isResizing])

    return {

        width: previewWidth ?? sidebarWidth,

        isResizing,

        handlePointerDown,

        handlePointerMove,

        finishResize
    }
}