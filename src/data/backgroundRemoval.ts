export type BackgroundRemovalModeKey = 'fast' | 'balanced'

export interface BackgroundRemovalMode {
  key: BackgroundRemovalModeKey
  label: string
  model: string
  note: string
  scenario: string
  badge: string
}

export const backgroundRemovalModes: BackgroundRemovalMode[] = [
  {
    key: 'fast',
    label: '快速',
    model: 'Xenova/modnet',
    note: '更轻，适合人像和简单主体，速度优先。',
    scenario: '人像、头像、边缘干净的单主体图',
    badge: '轻量',
  },
  {
    key: 'balanced',
    label: '通用',
    model: 'briaai/RMBG-1.4',
    note: '对商品图、盲盒、玩具和普通物体更均衡。',
    scenario: '电商图、通用物体、混合背景',
    badge: '推荐',
  },
]

export const defaultBackgroundRemovalModeKey: BackgroundRemovalModeKey = 'balanced'

export const getBackgroundRemovalMode = (key: BackgroundRemovalModeKey) =>
  backgroundRemovalModes.find((mode) => mode.key === key) ?? backgroundRemovalModes[1]!
