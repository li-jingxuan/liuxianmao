import type { LxmEditorResources } from '@liuxianmao/lxm-editor-react'

/** 显式使用官网的和弦清单和完整木吉他采样，桌面端仍可独立加载随包资源。 */
export const websiteEditorResources: LxmEditorResources = {
  chordCatalogDirectory: '/assets/chords',
  audioDirectory: '/assets/audio/meta-steel-guitar-v1',
  brandIconUrl: '/assets/brand/liuxianmao-128.png',
  musicIconBaseUrl: '/assets/svg/music-controls'
}
