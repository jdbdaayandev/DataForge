import { useEffect, useState } from 'react'
import type { ConnectionProtectionPolicy } from '@shared/types/connection-protection.types'

export function useConnectionProtection(id: string | undefined, active: boolean, epoch?: number) {
    const [state, setState] = useState<{ id: string; epoch?: number; policy?: ConnectionProtectionPolicy; error?: string }>()
    useEffect(() => {
        let live = true
        setState(undefined)
        if (id && active) {
            void window.dataforge.database.protection.get(id).then(result => {
                if (live) setState(result.success ? { id, epoch, policy: result.data } : { id, epoch, error: result.error.message })
            }).catch(error => { if (live) setState({ id, epoch, error: String(error) }) })
        }
        return () => { live = false }
    }, [id, active, epoch])
    return active && state?.id === id && state?.epoch === epoch ? state : undefined
}
