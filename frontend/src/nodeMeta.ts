import type { NodeType, AnyNodeData } from './types.ts'

export interface NodeMeta {
  type: NodeType
  label: string
  color: string // accent color for the node type
  description: string
}

export const NODE_META: Record<NodeType, NodeMeta> = {
  start: {
    type: 'start',
    label: 'Start',
    color: '#22c55e', // green
    description: 'Entry point of the flow',
  },
  request: {
    type: 'request',
    label: 'Request',
    color: '#3b82f6', // blue
    description: 'Send an HTTP request',
  },
  condition: {
    type: 'condition',
    label: 'Condition',
    color: '#f59e0b', // amber
    description: 'Branch on true / false',
  },
  extract: {
    type: 'extract',
    label: 'Extract',
    color: '#a855f7', // purple
    description: 'Pull values into variables',
  },
  setVar: {
    type: 'setVar',
    label: 'Set Variable',
    color: '#14b8a6', // teal
    description: 'Assign variables',
  },
  delay: {
    type: 'delay',
    label: 'Delay',
    color: '#94a3b8', // gray
    description: 'Wait a number of ms',
  },
}

// Order shown in the palette.
export const PALETTE_ORDER: NodeType[] = [
  'start',
  'request',
  'condition',
  'extract',
  'setVar',
  'delay',
]

export function defaultData(type: NodeType): AnyNodeData {
  switch (type) {
    case 'start':
      return {}
    case 'request':
      return {
        method: 'GET',
        url: 'https://example.com/',
        headers: [],
        body: '',
      }
    case 'condition':
      return {
        match: 'all',
        checks: [{ source: 'status', op: 'equals', value: '200' }],
      }
    case 'extract':
      return {
        extractions: [
          { name: 'var', source: 'body', using: 'regex', expr: '', group: 1 },
        ],
      }
    case 'setVar':
      return { assignments: [{ name: 'var', value: '' }] }
    case 'delay':
      return { ms: 500 }
  }
}
