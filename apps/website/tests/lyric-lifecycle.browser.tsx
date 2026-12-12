import { createRef, useState, type ComponentProps } from 'react'
import { createRoot } from 'react-dom/client'
import { EXAMPLE_MVP_6_DOCUMENT } from '../../../packages/lxm-editor/example/fixtures'
import {
  MusicTextSidebar,
  type MusicTextController
} from '../../../packages/lxm-editor-react/src/EditorShell/music-text/MusicTextSidebar'
import { EditorSessionRuntime } from '../../../packages/lxm-editor-react/src/EditorShell/session/EditorSessionRuntime'
import { EditorStoreContext } from '../../../packages/lxm-editor-react/src/stores/editor-context'
import { createEditorSessionStore as createEditorSession } from '../../../packages/lxm-editor-react/src/stores/editor-store'
import '../app/globals.scss'

const document = structuredClone(EXAMPLE_MVP_6_DOCUMENT)
document.score.meta.lyricVerseCount = 1
document.score.tracks.forEach((track) =>
  track.measures.forEach((measure) => {
    measure.lyrics = []
  })
)
const track = document.score.tracks[0]!
const measure = track.measures[0]!
measure.lyrics = measure.numberedVoice.events
  .slice(0, 3)
  .map((event, index) => ({
    id: `word-${index}`,
    eventId: event.id,
    verse: 1,
    text: ['原词', '旧词', '末词'][index]!
  }))
if (new URLSearchParams(location.search).has('advance')) {
  track.measures = track.measures.slice(0, 2)
  track.numberedMarks = []
  track.techniques = []
  for (const [index, item] of track.measures.entries()) {
    item.timeSignature = { numerator: 4, denominator: 4 }
    item.beats = Array.from({ length: 4 }, (_, beat) => ({
      id: `advance-tab-${index}-${beat}`,
      tick: beat * 960,
      rhythm: { base: 'quarter', dots: 0 },
      kind: 'rest',
      notes: []
    }))
    item.tuplets = []
    item.chordSymbols = []
    item.lyrics = index
      ? [
          {
            id: 'advance-word',
            eventId: 'advance-occupied',
            verse: 1,
            text: '已有'
          }
        ]
      : []
    item.numberedVoice = {
      tuplets: [],
      events: index
        ? [
            {
              id: 'advance-start',
              tick: 0,
              rhythm: { base: 'quarter', dots: 0 },
              kind: 'notes',
              items: [{ id: 'advance-note-0', token: '2' }]
            },
            {
              id: 'advance-occupied',
              tick: 960,
              rhythm: { base: 'quarter', dots: 0 },
              kind: 'notes',
              items: [{ id: 'advance-note-1', token: '3' }]
            },
            {
              id: 'advance-gap',
              tick: 1920,
              rhythm: { base: 'quarter', dots: 0 },
              kind: 'gap',
              items: []
            },
            {
              id: 'advance-end',
              tick: 2880,
              rhythm: { base: 'quarter', dots: 0 },
              kind: 'notes',
              items: [{ id: 'advance-note-3', token: '4' }]
            }
          ]
        : []
    }
  }
}
const session = createEditorSession(document)
const controller = createRef<MusicTextController>()
const noop = () => {}
let lyricTargetUpdates = 0
const reportTarget: ComponentProps<
  typeof MusicTextSidebar
>['onTargetChange'] = (value) => {
  if (value?.kind === 'lyric') lyricTargetUpdates += 1
  Object.assign(window, { lyricActive: value, lyricTargetUpdates })
}
const target = (index = 0, verse: 1 | 2 | 3 | 4 = 1) => ({
  kind: 'lyric' as const,
  trackId: track.id,
  measureId: measure.id,
  eventId: measure.numberedVoice.events[index]!.id,
  verse
})
const Harness = () => {
  const [collapsed, setCollapsed] = useState(false)
  Object.assign(window, {
    lyricTest: { session, controller, target, collapse: setCollapsed }
  })
  return (
    <EditorStoreContext.Provider value={session}>
      <EditorSessionRuntime session={session}>
        <div style={{ display: 'flex', height: 850 }}>
          <main style={{ flex: 1 }}>
            <button id='score-focus'>谱面位置</button>
          </main>
          <MusicTextSidebar
            ref={controller}
            collapsed={collapsed}
            onOpen={noop}
            onEditingChange={noop}
            onPopoverHiddenChange={noop}
            onNumberedActionBlockedChange={noop}
            onTargetChange={reportTarget}
            onScoreFocus={() =>
              globalThis.document.getElementById('score-focus')?.focus()
            }
            onScoreSelection={noop}
            getNumberedBeatEventIds={() => []}
            getFloatingAnchor={() => ({
              left: 240,
              top: 130,
              right: 280,
              bottom: 160,
              width: 40,
              height: 30
            })}
            getFloatingViewport={() => ({
              left: 0,
              top: 0,
              right: 1000,
              bottom: 850,
              width: 1000,
              height: 850
            })}
          />
        </div>
      </EditorSessionRuntime>
    </EditorStoreContext.Provider>
  )
}
createRoot(globalThis.document.getElementById('root')!).render(<Harness />)
