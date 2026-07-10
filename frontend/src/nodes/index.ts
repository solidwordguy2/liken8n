import type { NodeTypes } from '@xyflow/react'
import { StartNode } from './StartNode.tsx'
import { RequestNode } from './RequestNode.tsx'
import { ConditionNode } from './ConditionNode.tsx'
import { ExtractNode } from './ExtractNode.tsx'
import { SetVarNode } from './SetVarNode.tsx'
import { DelayNode } from './DelayNode.tsx'

export const nodeTypes: NodeTypes = {
  start: StartNode,
  request: RequestNode,
  condition: ConditionNode,
  extract: ExtractNode,
  setVar: SetVarNode,
  delay: DelayNode,
}
