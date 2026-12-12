import type { GuitarAdvancedExam } from '../../lib/guitar-advanced/model'

/** 固定题库：题目和选项 ID 均为持久化契约，文案调整不得复用已变更的语义。 */
export const GUITAR_ADVANCED_EXAM = {
  id: 'guitar-advanced-final-v1',
  title: '吉他进阶综合考试',
  passingScore: 80,
  maxScore: 100,
  questions: [
    {
      id: 'exam-rhythm-note-value',
      order: 1,
      points: 9,
      type: 'singleChoice',
      moduleId: 'rhythm-and-beat',
      lessonId: 'rhythm-eighth-sixteenth',
      relatedLessonId: 'rhythm-eighth-sixteenth',
      reviewLessonIds: ['rhythm-eighth-sixteenth'],
      title: '八分音符时值',
      prompt: '4/4 拍以四分音符为一拍时，两个八分音符合计多久？',
      options: [
        { id: 'half-beat', label: '半拍' },
        { id: 'one-beat', label: '一拍' },
        { id: 'two-beats', label: '两拍' },
        { id: 'four-beats', label: '四拍' }
      ],
      answer: { type: 'singleChoice', optionId: 'one-beat' },
      explanation: '每个八分音符占半拍，两个合计一拍。'
    },
    {
      id: 'exam-rhythm-triplet',
      order: 2,
      points: 8,
      type: 'singleChoice',
      moduleId: 'rhythm-and-beat',
      lessonId: 'rhythm-syncopation-triplets',
      relatedLessonId: 'rhythm-syncopation-triplets',
      reviewLessonIds: ['rhythm-syncopation-triplets'],
      title: '三连音分组',
      prompt: '一拍内均匀演奏三个八分三连音，每个音占几分之一拍？',
      options: [
        { id: 'half-beat', label: '半拍' },
        { id: 'third-beat', label: '三分之一拍' },
        { id: 'quarter-beat', label: '四分之一拍' },
        { id: 'sixth-beat', label: '六分之一拍' }
      ],
      answer: { type: 'singleChoice', optionId: 'third-beat' },
      explanation: '三个相等的三连音音符共同占一拍，因此每个占三分之一拍。'
    },
    {
      id: 'exam-rhythm-tie',
      order: 3,
      points: 8,
      type: 'singleChoice',
      moduleId: 'rhythm-and-beat',
      lessonId: 'rhythm-syncopation-triplets',
      relatedLessonId: 'rhythm-syncopation-triplets',
      reviewLessonIds: ['rhythm-syncopation-triplets'],
      title: '切分连音',
      prompt:
        '一个音由第一拍后半通过连音线延至第二拍前半，第二拍前半需要重新拨弦吗？',
      options: [
        { id: 'reattack', label: '需要重新拨弦' },
        { id: 'continue-same-note', label: '不需要，同一个音继续延长' },
        { id: 'silence-next-half', label: '第二拍前半应休止' }
      ],
      answer: { type: 'singleChoice', optionId: 'continue-same-note' },
      explanation: '连音线延续同一个音；第二拍仍继续计拍，但不重新拨弦。'
    },
    {
      id: 'exam-chords-triad-tones',
      order: 4,
      points: 9,
      type: 'multipleChoice',
      moduleId: 'chords-and-progressions',
      lessonId: 'chords-triad-construction',
      relatedLessonId: 'chords-triad-construction',
      reviewLessonIds: ['chords-triad-construction'],
      title: '大三和弦构成音',
      prompt: '从下列音名中选择组成 C 大三和弦的全部音。',
      options: [
        { id: 'c', label: 'C' },
        { id: 'd', label: 'D' },
        { id: 'e', label: 'E' },
        { id: 'f', label: 'F' },
        { id: 'g', label: 'G' },
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' }
      ],
      answer: { type: 'multipleChoice', optionIds: ['c', 'e', 'g'] },
      explanation: 'C 大三和弦由根音 C、大三音 E 和纯五音 G 构成。'
    },
    {
      id: 'exam-chords-degree-map',
      order: 5,
      points: 8,
      type: 'singleChoice',
      moduleId: 'chords-and-progressions',
      lessonId: 'chords-common-progressions',
      relatedLessonId: 'chords-common-progressions',
      reviewLessonIds: ['chords-common-progressions'],
      title: '级数与和弦',
      prompt: 'C 大调 I、IV、V 分别对应什么和弦？',
      options: [
        { id: 'c-f-g', label: 'C、F、G' },
        { id: 'c-g-f', label: 'C、G、F' },
        { id: 'a-d-e', label: 'Am、Dm、Em' },
        { id: 'g-c-d', label: 'G、C、D' }
      ],
      answer: { type: 'singleChoice', optionId: 'c-f-g' },
      explanation: 'C 大调的 I、IV、V 级分别以 C、F、G 为根音。'
    },
    {
      id: 'exam-chords-progression-order',
      order: 6,
      points: 8,
      type: 'ordering',
      moduleId: 'chords-and-progressions',
      lessonId: 'chords-common-progressions',
      relatedLessonId: 'chords-common-progressions',
      reviewLessonIds: ['chords-common-progressions'],
      title: '排列和弦进行',
      prompt: '按 C 大调 I → IV → V 排列和弦。',
      items: [
        { id: 'c', label: 'C' },
        { id: 'f', label: 'F' },
        { id: 'g', label: 'G' }
      ],
      initialOrderIds: ['g', 'c', 'f'],
      answer: { type: 'ordering', orderedIds: ['c', 'f', 'g'] },
      explanation: 'C 大调 I、IV、V 依次为 C、F、G。'
    },
    {
      id: 'exam-scales-pentatonic-notes',
      order: 7,
      points: 9,
      type: 'multipleChoice',
      moduleId: 'scales-and-fretboard',
      lessonId: 'scales-a-minor-pentatonic',
      relatedLessonId: 'scales-a-minor-pentatonic',
      reviewLessonIds: ['scales-a-minor-pentatonic'],
      title: '小调五声音阶音集',
      prompt: '从下列音名中选择 A 小调五声音阶的全部音。',
      options: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
        { id: 'c', label: 'C' },
        { id: 'd', label: 'D' },
        { id: 'e', label: 'E' },
        { id: 'f', label: 'F' },
        { id: 'g', label: 'G' }
      ],
      answer: { type: 'multipleChoice', optionIds: ['a', 'c', 'd', 'e', 'g'] },
      explanation: 'A 小调五声音阶由 A、C、D、E、G 五个音组成。'
    },
    {
      id: 'exam-scales-root-position',
      order: 8,
      points: 8,
      type: 'targetSelection',
      moduleId: 'scales-and-fretboard',
      lessonId: 'scales-root-note-locations',
      relatedLessonId: 'scales-root-note-locations',
      reviewLessonIds: ['scales-root-note-locations'],
      title: '定位根音 A',
      prompt: '在图示的第 6、5 弦 0–5 品范围内，选择音名为 A 的全部位置。',
      diagramId: 'a-minor-fretboard',
      targetIds: [
        'string-6-fret-0',
        'string-6-fret-1',
        'string-6-fret-2',
        'string-6-fret-3',
        'string-6-fret-4',
        'string-6-fret-5',
        'string-5-fret-0',
        'string-5-fret-1',
        'string-5-fret-2',
        'string-5-fret-3',
        'string-5-fret-4',
        'string-5-fret-5'
      ],
      answer: {
        type: 'targetSelection',
        targetIds: ['string-6-fret-5', 'string-5-fret-0']
      },
      explanation: '第 6 弦 5 品和第 5 弦空弦都是 A 音。'
    },
    {
      id: 'exam-scales-minor-third',
      order: 9,
      points: 8,
      type: 'singleChoice',
      moduleId: 'scales-and-fretboard',
      lessonId: 'scales-a-minor-pentatonic',
      relatedLessonId: 'scales-a-minor-pentatonic',
      reviewLessonIds: ['scales-a-minor-pentatonic'],
      title: '小三度音程',
      prompt: 'A 小调五声音阶中，A 到下一个音 C 相隔多少个半音？',
      options: [
        { id: 'one-semitone', label: '1 个半音' },
        { id: 'two-semitones', label: '2 个半音' },
        { id: 'three-semitones', label: '3 个半音' },
        { id: 'four-semitones', label: '4 个半音' }
      ],
      answer: { type: 'singleChoice', optionId: 'three-semitones' },
      explanation: 'A 到 C 是小三度，相隔 3 个半音。'
    },
    {
      id: 'exam-techniques-hammer',
      order: 10,
      points: 9,
      type: 'singleChoice',
      moduleId: 'playing-techniques',
      lessonId: 'techniques-hammer-pull-slide',
      relatedLessonId: 'techniques-hammer-pull-slide',
      reviewLessonIds: ['techniques-hammer-pull-slide'],
      title: '击弦记谱',
      prompt: '六线谱音符之间标记 H 通常表示哪种连接技巧？',
      options: [
        { id: 'hammer-on', label: '击弦（hammer-on）' },
        { id: 'pull-off', label: '勾弦（pull-off）' },
        { id: 'slide', label: '滑音' },
        { id: 'bend', label: '推弦' }
      ],
      answer: { type: 'singleChoice', optionId: 'hammer-on' },
      explanation: 'H 表示从先弹出的音击到后续品位。'
    },
    {
      id: 'exam-techniques-slide-bend',
      order: 11,
      points: 8,
      type: 'singleChoice',
      moduleId: 'playing-techniques',
      lessonId: 'techniques-bend-muted-notes',
      relatedLessonId: 'techniques-bend-muted-notes',
      reviewLessonIds: [
        'techniques-hammer-pull-slide',
        'techniques-bend-muted-notes'
      ],
      title: '滑音与推弦记号',
      prompt: '六线谱同时出现 `5/7` 与 `7b`，哪项解释正确？',
      options: [
        { id: 'slide-then-bend', label: '5 品向上滑到 7 品；7 品推弦升高音高' },
        { id: 'bend-then-slide', label: '5/7 表示推弦；7b 表示滑音' },
        { id: 'hammer-pull', label: '分别表示击弦和勾弦' },
        { id: 'slide-vibrato', label: '分别表示滑音和颤音' }
      ],
      answer: { type: 'singleChoice', optionId: 'slide-then-bend' },
      explanation: '斜线表示从一个品位滑向另一个品位；b 表示推弦。'
    },
    {
      id: 'exam-techniques-muted-note',
      order: 12,
      points: 8,
      type: 'multipleChoice',
      moduleId: 'playing-techniques',
      lessonId: 'techniques-bend-muted-notes',
      relatedLessonId: 'techniques-bend-muted-notes',
      reviewLessonIds: ['techniques-bend-muted-notes'],
      title: '闷音与节拍',
      prompt: '六线谱某弦的品位标为 `x` 时，哪些描述正确？',
      options: [
        { id: 'muted-no-pitch', label: '该弦发闷音，没有明确音高' },
        { id: 'keeps-rhythm-slot', label: '该拍点仍然占据对应时值' },
        { id: 'is-full-rest', label: 'x 等同于整拍休止' },
        { id: 'shortens-measure', label: 'x 会自动缩短小节时值' }
      ],
      answer: {
        type: 'multipleChoice',
        optionIds: ['muted-no-pitch', 'keeps-rhythm-slot']
      },
      explanation: 'x 表示该弦闷音；节奏位置仍按谱面保留，不等同于小节休止。'
    }
  ]
} as const satisfies GuitarAdvancedExam
