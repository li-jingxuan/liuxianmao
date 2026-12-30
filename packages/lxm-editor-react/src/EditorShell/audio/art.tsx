import { useId, type ReactNode } from 'react'
const icons = {
  wave: 'M3 10v4M7 6v12M12 2v20M17 7v10M21 9v6',
  notes:
    'M9 17V6l11-2v11M9 17a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0M20 15a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0M9 10l11-2',
  folder: 'M3 18V5h7l2 3h9v4M3 19l3-7h16l-3 7H3Z',
  back: 'm14 6-6 6 6 6',
  next: 'm10 6 6 6-6 6',
  down: 'm6 9 6 6 6-6',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  play: 'M6 4v16l13-8Z',
  pause: 'M8 5v14M16 5v14',
  stop: 'M5 5h14v14H5Z',
  loop: 'M3 12V9q0-3 3-3h14m-3-3 3 3-3 3M21 12v3q0 3-3 3H4m3-3-3 3 3 3',
  check: 'm4 12 5 5L20 6',
  flag: 'M5 21V4q4-3 7 0t7 0v10q-4 3-7 0t-7 0',
  clock: 'M3 4v6h6M3.5 10a8.7 8.7 0 1 1 .9 7M12 7v5l3 2',
  close: 'M6 6l12 12M18 6 6 18',
  sliders:
    'M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  plus: 'M4 12h16M12 4v16'
}

export function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg viewBox='0 0 24 24' aria-hidden='true'>
      <path d={icons[name]} />
    </svg>
  )
}
const seq = (count: number, draw: (i: number) => ReactNode) =>
  Array.from({ length: count }, (_, i) => draw(i))
// 沿用交互稿的本地装饰图，波形只说明入口和传输状态，不代表用户文件或真实进度。
export function WelcomeArt() {
  return (
    <div className='art'>
      <svg viewBox='0 0 210 96' aria-hidden='true'>
        {seq(48, (i) => {
          const h =
            (8 + Math.sin(i * 0.32) ** 2 * 54) *
            (0.6 + 0.4 * Math.cos(i * 3) ** 2)
          return (
            <path
              key={i}
              strokeWidth='2.6'
              // 浏览器与服务端的三角函数末位可能不同，统一精度以避免首屏水合差异。
              d={`M${10 + 4 * i} ${(48 - h / 2).toFixed(2)}v${h.toFixed(2)}`}
            />
          )
        })}
      </svg>
    </div>
  )
}
export function UploadArt() {
  return (
    <svg className='uploadArt' viewBox='0 0 224 112' aria-hidden='true'>
      <rect
        x='0'
        y='0'
        width='224'
        height='112'
        rx='14'
        fill='#f0f5ff'
        stroke='none'
      />
      <g className='pulse' strokeWidth='3'>
        {seq(35, (i) => {
          const h =
            8 +
            42 * Math.sin(i * 0.21) ** 2 * (0.5 + 0.5 * Math.cos(i * 1.6) ** 2)
          return <path key={i} d={`M${10 + 6 * i} ${56 - h / 2}v${h}`} />
        })}
      </g>
      <circle cx='112' cy='56' r='33' fill='white' stroke='none' />
      <circle cx='112' cy='56' r='28' fill='currentColor' stroke='none' />
      <g stroke='white' strokeWidth='3'>
        <path className='rise' d='M112 59V41m-8 8 8-8 8 8' />
        <path d='M100 61v6h24v-6' />
      </g>
    </svg>
  )
}
// 光束和裁切边界共享同一段位移。扫过频谱后露出六条弦上的音符，
// 往返只示意旋律提取，不对应任务百分比；静态模式停在频谱与旋律同时可见的位置。
export function RecognitionArt() {
  const id = useId()
  const notes = [54, 46, 30, 38, 22, 38, 46, 30, 22, 38, 54]
  return (
    <svg className='recognitionArt' viewBox='0 0 240 80' aria-hidden='true'>
      <defs>
        <linearGradient
          id={id + 'spectrumInk'}
          gradientUnits='userSpaceOnUse'
          x2='240'
        >
          <stop stopColor='#4773ff' />
          <stop offset='.55' stopColor='#2d70ef' />
          <stop offset='1' stopColor='#714bea' />
        </linearGradient>
        <linearGradient id={id + 'scannerLight'}>
          <stop stopColor='#499aff' stopOpacity='0' />
          <stop offset='.5' stopColor='#3acfff' stopOpacity='.55' />
          <stop offset='1' stopColor='#55a9ff' stopOpacity='0' />
        </linearGradient>
        <clipPath id={id + 'melodyMask'}>
          <rect className='sweep' x='-240' width='240' height='80' />
        </clipPath>
      </defs>
      <g stroke='none'>
        <rect width='240' height='80' fill='#edf3ff' />
        <path stroke='#d3e3ff' strokeWidth='1' d='M0 40h240' />
        <g
          className='spectrum'
          stroke={`url(#${id}spectrumInk)`}
          strokeWidth='2.6'
        >
          {seq(57, (i) => {
            const h =
              5 +
              41 *
                Math.sin(i * 0.29) ** 2 *
                (0.55 + 0.45 * Math.cos(i * 1.3) ** 2)
            return <path key={i} d={`M${8 + 4 * i} ${40 - h / 2}v${h}`} />
          })}
        </g>
        <g clipPath={`url(#${id}melodyMask)`}>
          <rect width='240' height='80' fill='#eaf5ff' />
          {seq(6, (i) => (
            <path
              key={i}
              stroke='#abc9ed'
              strokeWidth='.9'
              d={`M0 ${22 + 8 * i}h240`}
            />
          ))}
          <polyline
            points={notes.map((y, i) => `${16 + 21 * i},${y}`).join(' ')}
            stroke='#64a0fb'
            strokeWidth='1.5'
          />
          {notes.map((y, i) => (
            <g key={i} transform={`translate(${16 + i * 21} ${y})`}>
              <path stroke='#234ee3' strokeWidth='1.7' d='M4 0v-15' />
              <ellipse rx='5' ry='3.6' transform='rotate(-20)' fill='#234ee3' />
            </g>
          ))}
        </g>
        <g className='sweep beam'>
          <rect
            x='-16'
            width='32'
            height='80'
            fill={`url(#${id}scannerLight)`}
          />
          <path d='M0 0v80' stroke='#2187ff' strokeWidth='3' />
          <path d='M0 0v80' stroke='white' strokeWidth='1.5' />
          <path d='M-4 0h8L0 6zM-4 80h8L0 74z' fill='#234ee3' />
        </g>
      </g>
    </svg>
  )
}
