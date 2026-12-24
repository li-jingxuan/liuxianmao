import assert from 'node:assert/strict'
import { it, type TestContext } from 'node:test'
import {
  createRecognitionModel,
  ModelOutputError
} from '../dist/image-to-lxmscore/model/index.js'

const image = {
  pageNumber: 1,
  mediaType: 'image/png',
  data: Buffer.from('private-image')
}
const signal = new AbortController().signal
const noTab = JSON.stringify({
  kind: 'not_tab',
  reason: 'private-result',
  tab: null
})

// 拦截 SDK 实际发送的 Responses 请求，连同结构化输出适配器一起测试，避免只验证本地 Zod 结构。
function fixture(t: TestContext) {
  const requests = []
  const logs = []
  const queue: Response[] = []
  const baseURL = 'https://example.test/gateway/v1'
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    // 首轮和复核都应保留配置的网关前缀，且只追加一次接口路径。
    assert.equal(String(url), `${baseURL}/responses`)
    requests.push(JSON.parse(init.body))
    return queue.shift() ?? new Response('unavailable', { status: 503 })
  })
  const model = createRecognitionModel('test-key', 'gpt-6.3-astra', baseURL, {
    write: (_level, _name, fields) => logs.push(fields)
  })
  function stream(delta: string, limited = false, reported = true) {
    const item = { id: 'm1', type: 'message' }
    const chunks = [
      { type: 'response.output_item.added', output_index: 0, item },
      {
        type: 'response.output_text.delta',
        item_id: item.id,
        output_index: 0,
        delta
      },
      { type: 'response.output_item.done', output_index: 0, item },
      {
        type: limited ? 'response.incomplete' : 'response.completed',
        response: {
          incomplete_details: limited ? { reason: 'max_output_tokens' } : null,
          usage: reported ? { input_tokens: 31, output_tokens: 19 } : null
        }
      }
    ]
    queue.push(
      new Response(
        chunks.map((data) => `data: ${JSON.stringify(data)}\n\n`).join(''),
        { headers: { 'Content-Type': 'text/event-stream' } }
      )
    )
  }
  const review = () =>
    model.review(
      image,
      {
        kind: 'tab',
        measures: [{ beats: [] }, { beats: [], partial: 'closing' }]
      },
      {
        pageNumber: 1,
        ranges: [{ field: 'numbered', first: 1, last: 1, reason: '缺简谱' }]
      },
      signal
    )
  return { model, review, logs, requests, stream }
}

it('首轮及复核发送不同的严格结构，限定目标小节，日志只保留用量和阶段', async (t) => {
  const { model, review, logs, requests, stream } = fixture(t)
  stream(noTab)
  stream('{"pageNumber":1,"changes":[]}', false, false)
  assert.equal((await model(image, signal)).kind, 'not_tab')
  assert.deepEqual(await review(), { pageNumber: 1, changes: [] })
  assert.equal(requests.length, 2)
  for (const [i, request] of requests.entries()) {
    assert.equal(request.store, false)
    assert.equal(request.stream, true)
    assert.equal(request.text.format.strict, true)
    assert.match(JSON.stringify(request.input), /"detail":"high"/)
    const schema = request.text.format.schema
    assert.deepEqual(
      schema.required,
      i ? ['pageNumber', 'changes'] : ['kind', 'reason', 'tab']
    )
    assert.match(JSON.stringify(schema), /"anyOf"/)
    // 上游不接受 oneOf，严格模式下对象的每个字段都必须出现，空值由 nullable 表达。
    function check(node, depth = 0) {
      if (!node || typeof node !== 'object') return
      assert.equal(node.oneOf, undefined)
      if (node.type === 'object') {
        assert.ok(++depth <= 10)
        assert.equal(node.additionalProperties, false)
        assert.deepEqual(node.required, Object.keys(node.properties))
      }
      for (const value of Object.values(node)) check(value, depth)
    }
    check(schema)
  }
  const input = requests[1].input.find((entry) => entry.role === 'user')
    .content[0].text
  assert.deepEqual(
    JSON.parse(input).measures.map((entry) => entry.measure),
    [1]
  )
  assert.deepEqual(
    logs.map((x) => [x.stage, x.finishReason, x.inputTokens, x.outputTokens]),
    [
      ['transcribe', 'stop', 31, 19],
      ['review', 'stop', null, null]
    ]
  )
  assert.doesNotMatch(JSON.stringify(logs), /private|test-key/)
})

it('即使截断时恰好形成合法 JSON 也拒绝首轮和复核，残缺响应不交付', async (t) => {
  const { model, review, logs, stream } = fixture(t)
  for (const partial of [false, true]) {
    stream(partial ? '{' : noTab, true)
    await assert.rejects(model(image, signal), ModelOutputError)
    stream(partial ? '{' : '{"pageNumber":1,"changes":[]}', true)
    await assert.rejects(review(), ModelOutputError)
  }
  assert.ok(
    logs.every((x) => x.finishReason === 'length' && x.outputTokens === 19)
  )
  stream('{')
  await assert.rejects(model(image, signal))
  stream('{"kind":"tab","reason":null,"tab":{"measures":[]}}')
  await assert.rejects(model(image, signal))
})

it('上游 503 不自动发起第二个请求，未知用量不能记成零', async (t) => {
  const { model, requests, logs } = fixture(t)
  await assert.rejects(model(image, signal), { statusCode: 503 })
  assert.equal(requests.length, 1)
  assert.equal(logs[0].outputTokens, null)
})
