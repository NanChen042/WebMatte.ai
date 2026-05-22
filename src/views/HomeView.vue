<script setup lang="ts">
import JSZip from 'jszip'
import { NButton, NCard, NProgress, NSpace, useMessage } from 'naive-ui'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import ImageEditorModal from '@/components/background/ImageEditorModal.vue'
import ImagePreviewModal from '@/components/background/ImagePreviewModal.vue'
import BackgroundModeSelector from '@/components/background/BackgroundModeSelector.vue'
import ImageResultCard, {
  type ImageItemStatus,
  type ImageResultItem,
} from '@/components/background/ImageResultCard.vue'
import MetricTile from '@/components/ui/MetricTile.vue'
import {
  backgroundRemovalModes,
  defaultBackgroundRemovalModeKey,
  getBackgroundRemovalMode,
  type BackgroundRemovalModeKey,
} from '@/data/backgroundRemoval'
import { dataUrlToBlob, rawImageToDataUrl, type MaskPayload } from '@/utils/imageProcess'

interface WorkerMessage {
  type:
    | 'item-start'
    | 'model-progress'
    | 'runtime'
    | 'model-ready'
    | 'inference-start'
    | 'success'
    | 'error'
  id?: string
  error?: string
  device?: 'webgpu' | 'wasm'
  data?: {
    file?: string
    progress?: number
    status?: string
  }
  image?: MaskPayload
}

const imageList = ref<ImageResultItem[]>([])
const isDragging = ref(false)
const isZipping = ref(false)
const modelProgress = ref(0)
const modelStatus = ref('等待选择图片')
const runtimeDevice = ref('自动选择')
const previewItem = ref<ImageResultItem | null>(null)
const editingItem = ref<ImageResultItem | null>(null)
const fileInputRef = ref<HTMLInputElement | null>(null)
const selectedModeKey = ref<BackgroundRemovalModeKey>(defaultBackgroundRemovalModeKey)
const message = useMessage()
const { t } = useI18n()

let worker: Worker | null = null

const totalCount = computed(() => imageList.value.length)
const queuedCount = computed(() => imageList.value.filter((item) => item.status === 'queued').length)
const doneCount = computed(() => imageList.value.filter((item) => item.status === 'done').length)
const processingCount = computed(
  () => imageList.value.filter((item) => ['queued', 'processing', 'compositing'].includes(item.status)).length,
)
const failedCount = computed(() => imageList.value.filter((item) => item.status === 'error').length)
const canDownloadZip = computed(() => doneCount.value > 0 && !isZipping.value)
const selectedMode = computed(() => getBackgroundRemovalMode(selectedModeKey.value))

const updateItem = (id: string, patch: Partial<ImageResultItem>) => {
  const item = imageList.value.find((entry) => entry.id === id)
  if (!item) return

  Object.assign(item, patch)
}

const handleWorkerMessage = async (event: MessageEvent<WorkerMessage>) => {
  const message = event.data

  if (message.type === 'item-start' && message.id) {
    updateItem(message.id, { status: 'processing', error: null })
    return
  }

  if (message.type === 'inference-start' && message.id) {
    updateItem(message.id, { status: 'processing', error: null })
    modelStatus.value = t('home.status.inferencing')
    return
  }

  if (message.type === 'model-progress') {
    const progress = message.data?.progress
    const file = message.data?.file
    const status = message.data?.status

    if (status === 'ready') {
      modelProgress.value = 100
      modelStatus.value = t('home.status.modelReady')
    } else if (typeof progress === 'number') {
      modelProgress.value = Math.max(modelProgress.value, Math.min(99, Math.round(progress)))
      modelStatus.value = t('home.status.downloading', { progress: modelProgress.value })
    } else {
      modelStatus.value = t('home.status.loading', { file: file || '' })
    }
    return
  }

  if (message.type === 'runtime') {
    runtimeDevice.value = message.device === 'webgpu' ? 'WebGPU' : 'WASM'
    return
  }

  if (message.type === 'model-ready') {
    modelProgress.value = 100
    modelStatus.value = t('home.status.modelReady')
    return
  }

  if (message.type === 'error' && message.id) {
    updateItem(message.id, {
      status: 'error',
      error: message.error ?? '处理失败',
    })
    return
  }

  if (message.type === 'success' && message.id && message.image) {
    updateItem(message.id, { status: 'compositing' })

    try {
      const resultUrl = rawImageToDataUrl(message.image)
      updateItem(message.id, { resultUrl, status: 'done', error: null })
      modelStatus.value = processingCount.value > 0 ? t('home.status.continueQueue') : t('home.status.batchComplete')
    } catch (error) {
      updateItem(message.id, {
        status: 'error',
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }
}

const ensureWorker = () => {
  if (worker) return worker

  worker = new Worker(new URL('../workers/bg-removal.worker.ts', import.meta.url), { type: 'module' })
  worker.addEventListener('message', handleWorkerMessage)
  return worker
}

const openFilePicker = () => {
  fileInputRef.value?.click()
}

const addFiles = (files: FileList | File[]) => {
  const validFiles = Array.from(files).filter((file) => file.type.startsWith('image/'))

  if (!validFiles.length) {
    modelStatus.value = t('home.status.waiting')
    message.warning(t('home.emptyList'))
    return
  }

  validFiles.forEach((file) => {
    const id = crypto.randomUUID()
    const originalUrl = URL.createObjectURL(file)

    imageList.value.unshift({
      id,
      fileName: file.name,
      fileSize: file.size,
      originalUrl,
      resultUrl: null,
      status: 'queued' satisfies ImageItemStatus,
      error: null,
    })
  })

  modelStatus.value = `${selectedMode.value.label}: ${t('home.status.modelReady')}`
  // message.success(`已加入 ${validFiles.length} 张图片`)
}

const startProcessing = () => {
  const queuedItems = imageList.value.filter((item) => item.status === 'queued')
  if (!queuedItems.length) {
    modelStatus.value = imageList.value.length ? t('home.status.noImages') : t('home.status.waiting')
    message.info(modelStatus.value)
    return
  }

  let currentWorker: Worker | null = null
  try {
    currentWorker = ensureWorker()
  } catch (error) {
    modelStatus.value = error instanceof Error ? error.message : '模型初始化失败'
    return
  }

  modelStatus.value = `${selectedMode.value.label}: ${t('home.status.processing')}`

  queuedItems.forEach((item) => {
    updateItem(item.id, { status: 'processing', error: null })

    currentWorker.postMessage({
      action: 'remove_bg',
      id: item.id,
      imageUrl: item.originalUrl,
      model: selectedMode.value.model,
    })
  })
}

const handleFiles = (event: Event) => {
  const input = event.target as HTMLInputElement
  if (input.files) {
    addFiles(input.files)
  }

  input.value = ''
}

const handleDrop = (event: DragEvent) => {
  isDragging.value = false
  if (event.dataTransfer?.files) {
    addFiles(event.dataTransfer.files)
  }
}

const downloadZip = async () => {
  const completed = imageList.value.filter((item) => item.resultUrl)
  if (!completed.length) return

  isZipping.value = true

  try {
    const zip = new JSZip()

    await Promise.all(
      completed.map(async (item, index) => {
        if (!item.resultUrl) return

        const blob = await dataUrlToBlob(item.resultUrl)
        const baseName = item.fileName.replace(/\.[^.]+$/, '') || `image-${index + 1}`
        zip.file(`${baseName}-transparent.png`, blob)
      }),
    )

    const zipBlob = await zip.generateAsync({ type: 'blob' })
    const url = URL.createObjectURL(zipBlob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `webmatte-transparent-${Date.now()}.zip`
    anchor.click()
    URL.revokeObjectURL(url)
  } finally {
    isZipping.value = false
  }
}

const clearAll = () => {
  imageList.value.forEach((item) => {
    URL.revokeObjectURL(item.originalUrl)
  })
  imageList.value = []
  previewItem.value = null
  editingItem.value = null
  modelStatus.value = worker ? t('home.status.modelReady') : t('home.status.waiting')
  message.success(t('home.reset'))
}

const saveEditedImage = (payload: { id: string; resultUrl: string }) => {
  const item = imageList.value.find((entry) => entry.id === payload.id)
  if (!item) return

  item.resultUrl = payload.resultUrl
  editingItem.value = null
}

onMounted(() => {
  modelStatus.value = t('home.status.waiting')
})

onBeforeUnmount(() => {
  worker?.removeEventListener('message', handleWorkerMessage)
  worker?.terminate()
  imageList.value.forEach((item) => URL.revokeObjectURL(item.originalUrl))
})
</script>

<template>
  <main class="flex h-full w-full flex-col lg:flex-row bg-white dark:bg-[#1e1e20]">
    <div class="flex flex-1 flex-col overflow-auto p-4 sm:p-6 relative">
      <div class="mb-4 max-w-3xl">
        <h1 class="text-xl font-medium tracking-tight text-slate-900 dark:text-slate-100">{{ t('home.title') }}</h1>
        <p class="mt-1 text-sm text-slate-500">{{ t('home.desc') }}</p>
      </div>

      <div class="flex-1 min-h-[400px] mb-10">
        <div
          class="magic-dropzone h-full w-full"
          :class="isDragging ? 'border-teal-500 bg-white/80 dark:bg-slate-800' : ''"
          @dragenter.prevent="isDragging = true"
          @dragover.prevent="isDragging = true"
          @dragleave.prevent="isDragging = false"
          @drop.prevent="handleDrop"
        >
          <span class="flex size-16 items-center justify-center rounded-lg bg-slate-950 text-white shadow-lg transition-colors dark:bg-white dark:text-slate-950">
            <svg class="h-8 w-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"></path></svg>
          </span>
          <span class="mt-6 text-base font-bold tracking-wider uppercase text-slate-900 dark:text-slate-100">{{ t('home.addAssets') }}</span>
          <span class="mt-2 text-xs text-slate-500 dark:text-slate-400">Max Size: 100MB | Formats: JPG, PNG, WEBP</span>
          <div class="mt-8">
            <NButton type="primary" size="medium" @click="openFilePicker">BROWSE FILES</NButton>
          </div>
          <input ref="fileInputRef" class="sr-only" type="file" accept="image/*" multiple @change="handleFiles" />
        </div>
      </div>

      <div class="flex flex-col gap-4 mt-auto">
        <div class="flex items-center justify-between border-b border-slate-200/50 pb-3 dark:border-white/10">
          <h2 class="text-base font-semibold text-slate-950 dark:text-slate-100">{{ t('home.outputTitle') }}</h2>
          <NButton v-if="doneCount > 0" size="small" type="primary" @click="downloadZip">{{ isZipping ? t('home.packaging') : t('home.download') }}</NButton>
        </div>
        <div v-if="!imageList.length" class="text-sm text-slate-500 dark:text-slate-400 py-4">{{ t('home.emptyDesc') }}</div>
        <div v-else class="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4">
          <ImageResultCard
            v-for="item in imageList"
            :key="item.id"
            :item="item"
            @edit="editingItem = $event"
            @preview="previewItem = $event"
          />
        </div>
      </div>
    </div>

    <aside class="w-full shrink-0 border-l border-slate-200 bg-slate-50 p-4 transition-colors lg:w-[320px] dark:border-zinc-800 dark:bg-[#18181b] overflow-auto">
      <h3 class="mb-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Controls</h3>
      
      <div class="space-y-4">
        <div>
          <p class="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">Model Configuration</p>
          <BackgroundModeSelector v-model="selectedModeKey" :modes="backgroundRemovalModes" />
        </div>

        <div class="rounded-md p-3 border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <p class="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">Status</p>
          <div class="flex items-center justify-between text-sm">
            <span class="font-medium text-slate-900 dark:text-slate-100">{{ modelStatus }}</span>
            <span class="text-slate-500 dark:text-slate-400">{{ modelProgress }}%</span>
          </div>
          <NProgress class="mt-2" type="line" :percentage="modelProgress" :show-indicator="false" />
          <p class="mt-2 text-[10px] leading-5 text-slate-500 dark:text-slate-400">{{ selectedMode.label }} / {{ selectedMode.model }}</p>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <MetricTile :label="t('home.assets')" :value="totalCount" />
          <MetricTile :label="t('home.queued')" :value="queuedCount" tone="warning" />
          <MetricTile label="Runtime" :value="runtimeDevice" />
          <MetricTile :label="t('home.failed')" :value="failedCount" tone="danger" />
        </div>

        <NButton class="mt-2 w-full !h-10 !text-sm !font-bold" type="primary" :disabled="!queuedCount" @click="startProcessing">
          PROCESS
        </NButton>

        <div class="mt-2">
          <NButton class="w-full !h-10" :disabled="!imageList.length" @click="clearAll">
              {{ t('home.reset') }}
          </NButton>
        </div>
      </div>
    </aside>

    <ImagePreviewModal v-if="previewItem" :item="previewItem" @close="previewItem = null" />
    <ImageEditorModal
      v-if="editingItem"
      :item="editingItem"
      @close="editingItem = null"
      @save="saveEditedImage"
    />
  </main>
</template>
