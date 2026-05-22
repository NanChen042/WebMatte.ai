<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'

import type { ImageResultItem } from '@/components/background/ImageResultCard.vue'

type EditTool = 'erase' | 'restore'

const props = defineProps<{
  item: ImageResultItem
}>()

const emit = defineEmits<{
  close: []
  save: [payload: { id: string; resultUrl: string }]
}>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const tool = ref<EditTool>('erase')
const brushSize = ref(32)
const isDrawing = ref(false)
const undoStack = ref<string[]>([])
const redoStack = ref<string[]>([])

let originalImage: HTMLImageElement | null = null
let resultImage: HTMLImageElement | null = null

const canUndo = computed(() => undoStack.value.length > 0)
const canRedo = computed(() => redoStack.value.length > 0)

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('图片加载失败'))
    image.src = src
  })

const getCanvasContext = () => {
  const canvas = canvasRef.value
  const context = canvas?.getContext('2d', { willReadFrequently: true })

  if (!canvas || !context) {
    throw new Error('当前浏览器不支持 Canvas 编辑')
  }

  return { canvas, context }
}

const drawInitialImage = async () => {
  if (!props.item.resultUrl) return

  const [loadedOriginal, loadedResult] = await Promise.all([
    loadImage(props.item.originalUrl),
    loadImage(props.item.resultUrl),
  ])

  originalImage = loadedOriginal
  resultImage = loadedResult

  await nextTick()
  const { canvas, context } = getCanvasContext()
  canvas.width = loadedResult.naturalWidth
  canvas.height = loadedResult.naturalHeight
  context.clearRect(0, 0, canvas.width, canvas.height)
  context.drawImage(loadedResult, 0, 0, canvas.width, canvas.height)
  undoStack.value = []
  redoStack.value = []
}

const pointerPosition = (event: PointerEvent) => {
  const { canvas } = getCanvasContext()
  const rect = canvas.getBoundingClientRect()

  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  }
}

const snapshot = () => {
  const { canvas } = getCanvasContext()
  return canvas.toDataURL('image/png')
}

const restoreSnapshot = async (dataUrl: string) => {
  const image = await loadImage(dataUrl)
  const { canvas, context } = getCanvasContext()
  context.clearRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
}

const applyBrush = (event: PointerEvent) => {
  const { x, y } = pointerPosition(event)
  const { context } = getCanvasContext()
  const radius = brushSize.value / 2

  context.save()
  context.beginPath()
  context.arc(x, y, radius, 0, Math.PI * 2)
  context.clip()

  if (tool.value === 'erase') {
    context.globalCompositeOperation = 'destination-out'
    context.fillStyle = '#000'
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  } else if (originalImage) {
    context.globalCompositeOperation = 'source-over'
    context.drawImage(originalImage, 0, 0, context.canvas.width, context.canvas.height)
  }

  context.restore()
}

const startDrawing = (event: PointerEvent) => {
  if (!props.item.resultUrl) return

  undoStack.value.push(snapshot())
  redoStack.value = []
  isDrawing.value = true
  canvasRef.value?.setPointerCapture(event.pointerId)
  applyBrush(event)
}

const continueDrawing = (event: PointerEvent) => {
  if (!isDrawing.value) return
  applyBrush(event)
}

const stopDrawing = (event: PointerEvent) => {
  isDrawing.value = false
  canvasRef.value?.releasePointerCapture(event.pointerId)
}

const undo = async () => {
  if (!canUndo.value) return

  redoStack.value.push(snapshot())
  const previous = undoStack.value.pop()
  if (previous) {
    await restoreSnapshot(previous)
  }
}

const redo = async () => {
  if (!canRedo.value) return

  undoStack.value.push(snapshot())
  const next = redoStack.value.pop()
  if (next) {
    await restoreSnapshot(next)
  }
}

const reset = async () => {
  if (!resultImage) return

  undoStack.value.push(snapshot())
  redoStack.value = []
  const { canvas, context } = getCanvasContext()
  context.clearRect(0, 0, canvas.width, canvas.height)
  context.drawImage(resultImage, 0, 0, canvas.width, canvas.height)
}

const save = () => {
  emit('save', {
    id: props.item.id,
    resultUrl: snapshot(),
  })
}

onMounted(drawInitialImage)

watch(() => props.item.id, drawInitialImage)
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4" @click.self="$emit('close')">
    <section class="grid max-h-[92vh] w-full max-w-6xl overflow-hidden rounded-lg bg-white shadow-2xl lg:grid-cols-[minmax(0,1fr)_280px]">
      <div class="flex min-h-[420px] flex-col">
        <div class="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div class="min-w-0">
            <h2 class="truncate text-base font-semibold text-slate-950">{{ item.fileName }}</h2>
            <p class="text-sm text-slate-500">手动修边</p>
          </div>
          <button
            class="rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            @click="$emit('close')"
          >
            关闭
          </button>
        </div>

        <div class="checkerboard flex min-h-0 flex-1 items-center justify-center overflow-auto p-4">
          <canvas
            ref="canvasRef"
            class="max-h-[70vh] max-w-full touch-none object-contain shadow-sm"
            @pointerdown.prevent="startDrawing"
            @pointermove.prevent="continueDrawing"
            @pointerup.prevent="stopDrawing"
            @pointercancel.prevent="stopDrawing"
          />
        </div>
      </div>

      <aside class="border-t border-slate-200 bg-slate-50 p-4 lg:border-l lg:border-t-0">
        <div>
          <h3 class="text-sm font-semibold text-slate-950">工具</h3>
          <div class="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              class="rounded-md px-3 py-2 text-sm font-semibold transition"
              :class="tool === 'erase' ? 'bg-slate-950 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'"
              @click="tool = 'erase'"
            >
              擦除
            </button>
            <button
              type="button"
              class="rounded-md px-3 py-2 text-sm font-semibold transition"
              :class="tool === 'restore' ? 'bg-slate-950 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'"
              @click="tool = 'restore'"
            >
              恢复
            </button>
          </div>
        </div>

        <label class="mt-5 block">
          <span class="flex items-center justify-between text-sm font-semibold text-slate-700">
            <span>笔刷大小</span>
            <span>{{ brushSize }}px</span>
          </span>
          <input v-model.number="brushSize" class="mt-3 w-full accent-slate-950" type="range" min="8" max="120" step="2" />
        </label>

        <div class="mt-5 grid grid-cols-2 gap-2">
          <button
            type="button"
            class="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="!canUndo"
            @click="undo"
          >
            撤销
          </button>
          <button
            type="button"
            class="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="!canRedo"
            @click="redo"
          >
            重做
          </button>
          <button
            type="button"
            class="col-span-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            @click="reset"
          >
            还原自动结果
          </button>
        </div>

        <div class="mt-6 space-y-2">
          <button
            type="button"
            class="w-full rounded-md bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
            @click="save"
          >
            保存修改
          </button>
          <button
            type="button"
            class="w-full rounded-md border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-white"
            @click="$emit('close')"
          >
            取消
          </button>
        </div>
      </aside>
    </section>
  </div>
</template>
