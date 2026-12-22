import { useEffect, useRef, useState } from 'react'
import type { ConnectionEnvironment } from '@shared/types/connection-protection.types'
import type { ConnectionProfile } from '@shared/types/database.types'
import { CONNECTION_ENVIRONMENTS, isConnectionEnvironment } from '@shared/utils/connection-protection.utils'

export default function ConnectionProtectionDialog({ onClose }: { onClose: () => void }): React.JSX.Element {
    const dialog = useRef<HTMLDialogElement>(null)
    const [profiles, setProfiles] = useState<ConnectionProfile[]>([])
    const [id, setId] = useState('')
    const [loaded, setLoaded] = useState<{ id: string; environment: ConnectionEnvironment }>()
    const [environment, setEnvironment] = useState<ConnectionEnvironment>('unclassified')
    const [busy, setBusy] = useState(false)
    const [message, setMessage] = useState('')
    const saving = useRef(false)
    useEffect(() => {
        const node = dialog.current
        node?.showModal()
        let live = true
        void window.dataforge.database.profiles.list().then(result => {
            if (!live) return
            if (result.success) setProfiles(result.data)
            else setMessage(result.error.message)
        }).catch(error => { if (live) setMessage(String(error)) })
        return () => { live = false; if (node?.open) node.close() }
    }, [])
    useEffect(() => {
        let live = true
        setLoaded(undefined)
        setMessage('')
        if (id) void window.dataforge.database.protection.get(id).then(result => {
            if (!live) return
            if (result.success) { setLoaded({ id, environment: result.data.environment }); setEnvironment(result.data.environment) }
            else setMessage(result.error.message)
        }).catch(error => { if (live) setMessage(String(error)) })
        return () => { live = false }
    }, [id])
    async function save() {
        if (saving.current || loaded?.id !== id || loaded.environment === environment) return
        if (!window.confirm(`Change ${loaded.environment} to ${environment}? Disconnect the connection first. This changes application protection, not database permissions.`)) return
        saving.current = true
        setBusy(true)
        try {
            const result = await window.dataforge.database.protection.set(id, environment)
            if (!result.success) { setMessage(result.error.message); return }
            setLoaded({ id, environment: result.data.environment })
            setMessage('Protection settings saved.')
        } catch (error) { setMessage(String(error)) }
        finally { saving.current = false; setBusy(false) }
    }
    return <dialog ref={dialog} onCancel={e => { e.preventDefault(); if (!saving.current) onClose() }} className="no-drag m-auto w-[min(480px,90vw)] rounded-lg border border-border bg-surface p-5 text-foreground shadow-xl backdrop:bg-black/60">
        <h2 className="text-lg font-semibold">Connection protection</h2>
        <p className="my-3 text-sm">Disconnect a connection before changing its environment.</p>
        <label className="flex flex-col gap-1 text-sm">Connection<select className="rounded border border-border bg-background p-2" value={id} disabled={busy} onChange={e => setId(e.target.value)}><option value="">Select a saved connection</option>{profiles.map(profile => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</select></label>
        <label className="mt-3 flex flex-col gap-1 text-sm">Environment<select className="rounded border border-border bg-background p-2" value={environment} disabled={busy || loaded?.id !== id} onChange={e => { if (isConnectionEnvironment(e.target.value)) setEnvironment(e.target.value) }}>{CONNECTION_ENVIRONMENTS.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
        <p className="my-3 text-sm">{environment === 'production' ? 'Production: SQL execution and mutations blocked.' : environment === 'staging' ? 'Staging: explicit SQL review required; mutations and manual transactions blocked.' : 'Standard Guardian protection.'}</p>
        <p role="status" className="break-words text-sm">{message}</p>
        <footer className="mt-4 flex justify-end gap-2"><button disabled={busy} onClick={onClose} className="rounded border border-border px-3 py-2">Close</button><button disabled={busy || !loaded || loaded.id !== id || loaded.environment === environment} onClick={() => void save()} className="rounded bg-primary px-3 py-2 text-white disabled:opacity-40">Save</button></footer>
    </dialog>
}
