import type { ReactNode } from 'react'

interface PreferenceRowProps {
    title: string
    description?: string
    children: ReactNode
}

export default function PreferenceRow({

    title,

    description,

    children

}: PreferenceRowProps): React.JSX.Element {

    return (

        <div
            className="
                flex items-center justify-between
                gap-5 border-b border-border
                py-4 last:border-b-0
            "
        >

            <div className="min-w-0 flex-1">

                <p className="text-xs font-medium">

                    {title}

                </p>

                {description && (

                    <p
                        className="
                            mt-1 text-[11px]
                            leading-relaxed text-muted
                        "
                    >

                        {description}

                    </p>

                )}

            </div>

            <div className="shrink-0">

                {children}

            </div>

        </div>
    )
}