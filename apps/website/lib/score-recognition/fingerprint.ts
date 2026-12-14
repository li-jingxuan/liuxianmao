// @env browser

/** 在用户主动进入识谱后才加载本地依赖。只返回摘要，不上报环境明细或发送监测请求。 */
export async function readFingerprint(): Promise<string> {
  const { load } = await import('@fingerprintjs/fingerprintjs')
  const agent = await load({ monitoring: false })
  const { visitorId } = await agent.get()
  if (!/^[a-f0-9]{32}$/.test(visitorId)) throw new Error('无法确认浏览器环境')
  return visitorId
}
