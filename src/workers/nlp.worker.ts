import { env, pipeline, type PipelineType } from '@huggingface/transformers'

import type { NlpToolKey } from '@/data/nlp'

interface WorkerContext {
  postMessage(message: unknown, transfer?: Transferable[]): void
  addEventListener(type: 'message', listener: (event: MessageEvent<NlpWorkerMessage>) => void): void
}

const workerContext = self as unknown as WorkerContext

interface NlpWorkerMessage {
  action: 'run'
  id: string
  tool: NlpToolKey
  model: string
  payload: Record<string, string | string[]>
}

interface ProgressEvent {
  status?: string
  file?: string
  progress?: number
}

interface PipelineInstance {
  (...args: any[]): Promise<any>
}

env.allowLocalModels = false
env.useBrowserCache = true
if (env.backends.onnx.wasm) {
  env.backends.onnx.wasm.proxy = false
}

const device = typeof navigator !== 'undefined' && 'gpu' in navigator ? 'webgpu' : 'wasm'
const modelCache = new Map<string, Promise<PipelineInstance>>()

const sendProgress = (tool: NlpToolKey, data: ProgressEvent) => {
  workerContext.postMessage({ type: 'model-progress', tool, data })
}

const taskByTool: Record<Exclude<NlpToolKey, 'chat'>, PipelineType> = {
  classification: 'text-classification',
  summary: 'summarization',
  translation: 'translation',
  qa: 'question-answering',
}

const loadPipeline = (tool: Exclude<NlpToolKey, 'chat'>, model: string) => {
  const cacheKey = `${tool}:${model}`
  if (!modelCache.has(cacheKey)) {
    workerContext.postMessage({ type: 'runtime', device, tool })
    const instance = pipeline(taskByTool[tool], model, {
      device,
      dtype: 'fp32',
      progress_callback: (event: ProgressEvent) => sendProgress(tool, event),
    }).then((instance) => instance as PipelineInstance)

    modelCache.set(cacheKey, instance)
  }

  return modelCache.get(cacheKey)!
}

const runTask = async (message: NlpWorkerMessage) => {
  if (message.tool === 'chat') {
    const conversation = Array.isArray(message.payload.messages) ? message.payload.messages : []
    const latest = conversation.at(-1)?.replace(/^用户：/, '') ?? ''

    return {
      text: latest
        ? `轻量助手已收到：${latest}\n\n大型聊天模型不再放在浏览器端直接下载，避免 Xet/CAS 大文件下载失败。`
        : '请输入要处理的问题。',
    }
  }

  const model = await loadPipeline(message.tool, message.model)

  if (message.tool === 'classification') {
    const text = String(message.payload.text ?? '')
    const result = await model(text)
    const top = Array.isArray(result) ? result[0] : result
    return {
      label: top?.label ?? 'unknown',
      score: typeof top?.score === 'number' ? top.score : 0,
    }
  }

  if (message.tool === 'summary') {
    const text = String(message.payload.text ?? '')
    const result = await model(text, { max_new_tokens: 120 })
    const top = Array.isArray(result) ? result[0] : result
    return {
      text: top?.summary_text ?? top?.generated_text ?? '',
    }
  }

  if (message.tool === 'translation') {
    const text = String(message.payload.text ?? '')
    const result = await model(text, {
      src_lang: message.payload.srcLang ?? 'eng_Latn',
      tgt_lang: message.payload.tgtLang ?? 'zho_Hans',
      max_new_tokens: 120,
    })
    const top = Array.isArray(result) ? result[0] : result
    return {
      text: top?.translation_text ?? top?.generated_text ?? '',
    }
  }

  const context = String(message.payload.context ?? '')
  const question = String(message.payload.question ?? '')
  const result = await model({ question, context })
  const top = Array.isArray(result) ? result[0] : result
  return {
    answer: top?.answer ?? '',
    score: typeof top?.score === 'number' ? top.score : 0,
  }
}

workerContext.addEventListener('message', async (event: MessageEvent<NlpWorkerMessage>) => {
  if (event.data.action !== 'run') return

  workerContext.postMessage({ type: 'item-start', id: event.data.id, tool: event.data.tool })

  try {
    const result = await runTask(event.data)
    workerContext.postMessage({
      type: 'success',
      id: event.data.id,
      tool: event.data.tool,
      result,
    })
  } catch (error) {
    workerContext.postMessage({
      type: 'error',
      id: event.data.id,
      tool: event.data.tool,
      error: error instanceof Error ? error.message : String(error),
    })
  }
})
