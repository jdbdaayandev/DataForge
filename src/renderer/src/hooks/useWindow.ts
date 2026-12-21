import {
    useEffect,
    useState,
    useCallback
} from 'react'

export function useWindow() {

    const [isMaximized, setIsMaximized] =
        useState(false)

    useEffect(() => {

        let active = true

        const unsubscribe =
            window.dataforge.window.onStateChanged(
                (maximized) => {
                    if (active) {
                        setIsMaximized(maximized)
                    }
                }
            )

        window.dataforge.window
            .isMaximized()
            .then((maximized) => {

                if (active) {
                    setIsMaximized(maximized)
                }
            })
            .catch(console.error)

        return () => {
            active = false
            unsubscribe()
        }

    }, [])

    const minimize = useCallback((): void => {

        void window.dataforge.window
            .minimize()
            .catch(console.error)

    }, [])

    const maximize = useCallback((): void => {

        void window.dataforge.window
            .maximize()
            .then(setIsMaximized)
            .catch(console.error)

    }, [])

    const close = useCallback((): void => {

        void window.dataforge.window
            .close()
            .catch(console.error)

    }, [])

    return {
        isMaximized,
        minimize,
        maximize,
        close
    }
}