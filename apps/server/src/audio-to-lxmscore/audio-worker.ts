// @env node
import { readFileSync } from 'node:fs'
import { MPEGDecoder } from 'mpg123-decoder'

// 只接收父进程传来的私有文件。逐帧检查 Layer III 边界，避免解码器自动跳过伪装、
// 截断内容或拼接的其他格式；ID3 只用于跳过标签，绝不采用其中声明的时长。
function checkFrames(data: Buffer) {
  let at = 0
  if (data.toString('ascii', 0, 3) === 'ID3') {
    at = 10
    let size = 0
    for (const b of data.subarray(6, 10)) {
      if (b >= 128) throw Error()
      size = size * 128 + b
    }
    at += size
  }
  let rate = 0
  while (at < data.length) {
    if (
      data.length - at === 128 &&
      data.toString('ascii', at, at + 3) === 'TAG'
    )
      break
    const h = data.readUInt32BE(at)
    const version = (h >>> 19) & 3
    const kbps = (
      version === 3
        ? [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]
        : [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]
    )[(h >>> 12) & 15]
    const hz =
      [44100, 48000, 32000][(h >>> 10) & 3] /
      (version === 3 ? 1 : version === 2 ? 2 : 4)
    if (
      h >>> 21 !== 2047 ||
      ((h >>> 17) & 3) !== 1 ||
      version === 1 ||
      !kbps ||
      !hz ||
      (rate && hz !== rate)
    )
      throw Error()
    rate = hz
    at +=
      Math.floor(((version === 3 ? 144000 : 72000) * kbps) / rate) +
      ((h >>> 9) & 1)
    if (at > data.length) throw Error()
  }
  if (!rate) throw Error()
  return rate
}

async function decode() {
  const data = readFileSync(process.argv[2])
  const rate = checkFrames(data)
  const decoder = new MPEGDecoder({ enableGapless: true })
  await decoder.ready
  const start = Number(process.argv[3]),
    end = Number(process.argv[4])
  let count = 0
  // 探测只计有效帧，运行时仅输出选区内的单声道 PCM。分块计数，在超限时立即退出，
  // 不为压缩炸弹分配整首浮点数组，也不重复扣除解码器已处理的编码延迟。
  for (let i = 0; i < data.length; i += 16384) {
    const {
      samplesDecoded: n,
      channelData,
      sampleRate,
      errors
    } = decoder.decode(data.subarray(i, i + 16384))
    if (errors.length) throw Error()
    if (!n) continue
    if (sampleRate !== rate || channelData.length < 1 || channelData.length > 2)
      throw Error()
    const from = Math.max(0, start - count),
      to = Math.min(n, end - count)
    if (to > from) {
      const pcm = Buffer.alloc((to - from) * 2)
      const [left, right = left] = channelData
      for (let j = from; j < to; j++)
        pcm.writeInt16LE(
          Math.max(
            -32768,
            Math.min(32767, Math.round((left[j] + right[j]) * 16384))
          ),
          2 * (j - from)
        )
      process.stdout.write(pcm)
    }
    count += n
    if (count > 600 * rate) {
      process.exitCode = 2
      return
    }
  }
  if (!count) throw Error()
  const info = Buffer.alloc(8)
  info.writeUInt32BE(rate)
  info.writeUInt32BE(count, 4)
  process.stdout.write(info)
}
decode().catch(() => {
  process.exitCode = 1
})
