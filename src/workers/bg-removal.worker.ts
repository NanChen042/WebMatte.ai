import { env, pipeline } from '@huggingface/transformers'

interface WorkerContext {
  postMessage(message: unknown, transfer?: Transferable[]): void
  addEventListener(type: 'message', listener: (event: MessageEvent<RemoveBackgroundMessage>) => void): void
}

const workerContext = self as unknown as WorkerContext

interface ProgressEvent {
  status?: string
  file?: string
  progress?: number
  loaded?: number
  total?: number
}

interface RemoveBackgroundMessage {
  action: 'remove_bg'
  id: string
  imageUrl: string
  model: string
}

interface RawImagePayload {
  data: Uint8ClampedArray | Uint8Array
  width: number
  height: number
  channels: number
}

interface BgRemovalInstance {
  (input: string): Promise<RawImagePayload | RawImagePayload[]>
}

env.allowLocalModels = false
env.useBrowserCache = true
if (env.backends.onnx.wasm) {
  env.backends.onnx.wasm.proxy = false
}

class BgRemovalPipeline {
  private static readonly task = 'background-removal'
  private static instances = new Map<string, Promise<BgRemovalInstance>>()

  static async getInstance(model: string, progressCallback: (event: ProgressEvent) => void) {
    if (!this.instances.has(model)) {
      const device = 'wasm'
      workerContext.postMessage({ type: 'runtime', device })

      const instance = pipeline(this.task, model, {
        device,
        dtype: 'fp32',
        progress_callback: progressCallback,
      }).then((segmenter) => {
        workerContext.postMessage({ type: 'model-ready' })
        return segmenter as unknown as BgRemovalInstance
      })

      this.instances.set(model, instance)
    }

    return this.instances.get(model)!
  }
}

const queue: RemoveBackgroundMessage[] = []
let active = false

const sendProgress = (data: ProgressEvent) => {
  workerContext.postMessage({ type: 'model-progress', data })
}

const normalizeImage = (image: RawImagePayload) => {
  const data = image.data instanceof Uint8ClampedArray ? image.data : new Uint8ClampedArray(image.data)

  return {
    data,
    width: image.width,
    height: image.height,
    channels: image.channels,
  }
}

const runNext = async () => {
  if (active) return

  const job = queue.shift()
  if (!job) return

  active = true
  workerContext.postMessage({ type: 'item-start', id: job.id })

  try {
    const remover = await BgRemovalPipeline.getInstance(job.model, sendProgress)
    workerContext.postMessage({ type: 'inference-start', id: job.id })
    const result = await remover(job.imageUrl)
    const outputImage = Array.isArray(result) ? result[0] : result

    if (!outputImage) {
      throw new Error('模型没有返回可用图片')
    }

    const payload = normalizeImage(outputImage)
    const transfer = payload.data.buffer instanceof ArrayBuffer ? [payload.data.buffer] : []

    workerContext.postMessage(
      {
        type: 'success',
        id: job.id,
        image: payload,
      },
      transfer,
    )
  } catch (error) {
    workerContext.postMessage({
      type: 'error',
      id: job.id,
      error: error instanceof Error ? error.message : String(error),
    })
  } finally {
    active = false
    runNext()
  }
}

workerContext.addEventListener('message', (event: MessageEvent<RemoveBackgroundMessage>) => {
  if (event.data.action !== 'remove_bg') return

  queue.push(event.data)
  runNext()
})
