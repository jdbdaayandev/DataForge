import { useMemo } from 'react'

import { SearchX } from 'lucide-react'

import ExplorerTreeNode from './ExplorerTreeNode'

import ExplorerEmpty from './ExplorerEmpty'

import {
    useExplorerStore
} from '../stores/explorer.store'

import {
    filterExplorerNodes
} from '../utils/explorer.utils'

export default function ExplorerTree(): React.JSX.Element {

    const nodes = useExplorerStore(
        (state) => state.nodes
    )

    const search = useExplorerStore(
        (state) => state.search
    )

    const filteredNodes = useMemo(

        () => filterExplorerNodes(nodes, search),

        [nodes, search]
    )

    if (nodes.length === 0) {

        return <ExplorerEmpty />
    }

    if (filteredNodes.length === 0) {

        return (
            <div className="px-4 py-10 text-center">

                <SearchX
                    size={26}
                    className="mx-auto mb-3 text-muted"
                />

                <p className="text-xs font-medium">

                    No matching objects

                </p>

                <p className="mt-1 text-xs text-muted">

                    Try a different search.

                </p>

            </div>
        )
    }

    return (
        <div className="min-w-0 px-1 py-2">

            {filteredNodes.map((node) => (

                <ExplorerTreeNode
                    key={node.id}
                    node={node}
                    isSearching={Boolean(search.trim())}
                />

            ))}

        </div>
    )
}