import type {
    ObjectTab
} from '../types/tab.types'

import {
    getNodeIcon,
    getNodeColor
} from '@/features/explorer/utils/explorer.utils'

import { cn } from '@/lib/utils'

interface ObjectPageProps {
    tab: ObjectTab
}

export default function ObjectPage({

    tab

}: ObjectPageProps): React.JSX.Element {

    const Icon = getNodeIcon(tab.node.type)

    return (

        <div className="flex h-full flex-col">

            <div
                className="
                    flex h-10 shrink-0
                    items-center gap-2 border-b
                    border-border px-4
                "
            >

                <Icon
                    size={16}
                    className={getNodeColor(tab.node.type)}
                />

                <span className="text-xs font-medium">

                    {tab.title}

                </span>

                <span className="text-xs capitalize text-muted">

                    ({tab.node.type})

                </span>

            </div>

            <div
                className="
                    flex min-h-0 flex-1
                    items-center justify-center p-6
                "
            >

                <div className="text-center">

                    <Icon
                        size={40}
                        strokeWidth={1.5}
                        className={cn(

                            'mx-auto mb-4',

                            getNodeColor(tab.node.type)
                        )}
                    />

                    <h2 className="text-lg font-semibold">

                        {tab.title}

                    </h2>

                    <p className="mt-2 text-xs capitalize text-muted">

                        Database {tab.node.type}

                    </p>

                    <p className="mt-4 text-xs text-muted">

                        Object management will be available
                        after database integration.

                    </p>

                </div>

            </div>

        </div>
    )
}