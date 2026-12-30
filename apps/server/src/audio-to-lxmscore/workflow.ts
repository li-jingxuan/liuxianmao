// @env node
import { join } from 'node:path'
import { Annotation, START, END, StateGraph } from '@langchain/langgraph'
import type { SqliteSaver } from '@langchain/langgraph-checkpoint-sqlite'
import type { ModelQueue } from '../model-runtime/queue.ts'
import { windows, assemble, requireComplete, type Answer } from './analysis.ts'
import {
  acceptedInput,
  admission,
  digest,
  CallJournal
} from './call-journal.ts'
import { integratePerformance, type FinalAnalysis } from './integration.ts'
import type { Job } from './jobs.ts'
import type { AudioChannel } from './model.ts'
import { Recognition } from './recognition.ts'
import { reviewAnswers } from './review.ts'

// 保持原有受理入口，避免调用方依赖日志的内部组织方式。
export { admission }

// 旧线程会在更新后继续运行，节点名和检查点字段必须保持兼容。音频和请求上下文不写入状态。
const state = Annotation.Root({
  signature: Annotation<string>(),
  plan: Annotation<ReturnType<typeof windows>>(),
  answers: Annotation<Answer[]>(),
  reviewed: Annotation<Answer | null>(),
  // 只给采用新规则合并的多窗任务写版本。恢复时必须据此重算，不能拿旧算法的
  // 另一份合法输出替换本次成品，原始输入签名和受理、预算、调用日志仍沿用旧约定。
  pulseVersion: Annotation<number>(),
  final: Annotation<FinalAnalysis>()
})
type WorkflowState = typeof state.State

/** 受理凭据绑定原音和渠道；执行签名再绑定授权帧范围、分窗与费用上限，换代不改变签名。 */
async function prepareWorkflow(row: Job, dir: string, channel: AudioChannel) {
  const path = join(dir, 'source.mp3')
  const input = await acceptedInput(dir, channel.identity)
  const performance = input.performance === true
  const revision: 1 | 2 = input.revision ?? 1
  requireComplete(!performance || channel.recognizePerformance)
  const source = {
    fileSha256: input.fileSha256,
    sampleRate: row.sample_rate,
    validFrames: row.valid_frames,
    startFrame: row.start_frame,
    endFrame: row.end_frame
  }
  const plan = windows(source)
  const signature = digest({
    // 签名 1/2 原样保留；二期分层独占签名 3。升降级首行后，原有调用日志和
    // 检查点均无法复用，失败时不能为凑齐结果再派发一次已计费的识别。
    version: performance ? (revision === 2 ? 3 : 2) : 1,
    source,
    plan,
    channel: channel.identity,
    budget: channel.budget,
    price: channel.maxCostPerCall
  })
  const journal = new CallJournal({
    dir,
    input,
    signature,
    channel,
    windowCount: plan.length,
    runVersion: row.run_version
  })
  return { path, source, plan, signature, journal, performance, revision }
}
type WorkflowContext = Awaited<ReturnType<typeof prepareWorkflow>>

/** 汇合前和读回检查点后都要核验原答。复核只替换本次拼接的输入，首轮答案仍独立保留。 */
function verifiedAnswers(
  { journal }: WorkflowContext,
  { answers, reviewed }: Pick<WorkflowState, 'answers' | 'reviewed'>
) {
  journal.verifyAnswers(answers, reviewed)
  return reviewed ? answers.with(reviewed.windowId, reviewed) : answers
}

/** 新单汇合和重启复算共用同一条路径。原音只进入内存，检查点只存有限的事件帧。 */
async function mergeAnswers(
  context: WorkflowContext,
  recognition: Recognition,
  answers: Answer[]
) {
  requireComplete(
    answers.every((a) => Boolean(a.performance) === context.performance)
  )
  const draft = assemble(
    context.source,
    answers,
    false,
    await recognition.evidence(context.source)
  )
  return context.performance
    ? integratePerformance(
        draft,
        answers,
        await recognition.samples(),
        context.revision
      )
    : draft
}

function createWorkflowGraph(
  context: WorkflowContext,
  recognition: Recognition,
  saver: SqliteSaver,
  signal: AbortSignal
) {
  const { source, plan } = context
  return new StateGraph(state)
    .addNode('listen', async ({ answers }) => {
      // 一次只追加一个完整窗口，恢复时由已保存的答案数决定下一窗，不能从页面阶段推断。
      signal.throwIfAborted()
      return { answers: [...answers, await recognition.listen(answers.length)] }
    })
    .addNode('review', async ({ answers }) => ({
      reviewed: await reviewAnswers(
        source,
        answers,
        recognition,
        signal,
        await recognition.evidence(source),
        context.revision
      )
    }))
    .addNode('merge', async (current) => ({
      ...(plan.length > 1 ? { pulseVersion: 1 } : {}),
      final: await mergeAnswers(
        context,
        recognition,
        verifiedAnswers(context, current)
      )
    }))
    .addEdge(START, 'listen')
    .addConditionalEdges(
      'listen',
      (s) => (s.answers.length < plan.length ? 'listen' : 'review'),
      ['listen', 'review']
    )
    .addEdge('review', 'merge')
    .addEdge('merge', END)
    .compile({ checkpointer: saver })
}

/** 完成的线程也要从原答重建并核对完整摘要，不能直接交付检查点里的 final。 */
async function verifyResult(
  context: WorkflowContext,
  result: WorkflowState,
  alreadyFinished: boolean,
  recognition: Recognition
) {
  const { signature, plan, source } = context
  requireComplete(
    result.signature === signature &&
      result.final &&
      result.answers.length === plan.length
  )
  const answers = verifiedAnswers(context, result)
  const expected = digest(result.final)
  // 单窗与升级前已完成的多窗线程没有节拍版本。只接受可按原答完整复算的历史摘要。
  if (
    !context.performance &&
    alreadyFinished &&
    result.pulseVersion === undefined
  ) {
    const prior = assemble(source, answers)
    requireComplete(
      digest(prior) === expected ||
        digest(assemble(source, answers, 'beforeSeams')) === expected ||
        digest(assemble(source, answers, true)) === expected
    )
    return prior
  }
  requireComplete(plan.length === 1 || result.pulseVersion === 1)
  const verified = await mergeAnswers(context, recognition, answers)
  requireComplete(digest(verified) === expected)
  return verified
}

async function executeWorkflow(
  graph: ReturnType<typeof createWorkflowGraph>,
  context: WorkflowContext,
  threadId: string,
  signal: AbortSignal,
  recognition: Recognition
) {
  const { signature, plan, journal } = context
  const config = {
    configurable: { thread_id: threadId },
    durability: 'sync' as const,
    recursionLimit: 64,
    signal
  }
  const saved = await graph.getState(config)
  const existing = saved.values as Partial<WorkflowState>
  if (existing.signature !== undefined) {
    requireComplete(
      existing.signature === signature && digest(existing.plan) === digest(plan)
    )
    if (existing.answers) journal.verifyAnswers(existing.answers)
  } else {
    // 检查点丢失不能证明请求从未发出。只有日志也没有调用记录时，才能按新单启动。
    journal.assertNoCalls()
  }

  // 线程号始终为任务 ID，不含 run_version。未完成时传 null 续跑；已汇合时只读回核验。
  if (!existing.final)
    await graph.invoke(
      existing.signature ? null : { signature, plan, answers: [] },
      config
    )
  const result = await graph.getState(config)
  return verifyResult(
    context,
    result.values as WorkflowState,
    Boolean(existing.final),
    recognition
  )
}

/** 每个任务独立准备输入、执行器和图；只有经原调用回执与检查点双重核验的结果才可进入合谱。 */
export async function workflow(
  row: Job,
  dir: string,
  saver: SqliteSaver,
  channel: AudioChannel,
  queue: ModelQueue,
  signal: AbortSignal,
  recognizing: () => void
) {
  const context = await prepareWorkflow(row, dir, channel)
  const recognition = new Recognition({
    row,
    path: context.path,
    plan: context.plan,
    journal: context.journal,
    channel,
    performance: context.performance,
    queue,
    signal,
    recognizing
  })
  const graph = createWorkflowGraph(context, recognition, saver, signal)
  return executeWorkflow(graph, context, row.id, signal, recognition)
}
