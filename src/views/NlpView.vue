<script setup lang="ts">
import { NButton, NCard, NProgress, NTag, useMessage } from 'naive-ui'
import { computed, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import ChatTranscript, { type ChatMessageItem } from '@/components/nlp/ChatTranscript.vue'
import NlpToolTabs from '@/components/nlp/NlpToolTabs.vue'
import MetricTile from '@/components/ui/MetricTile.vue'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import { defaultNlpToolKey, getNlpTool, nlpTools, type NlpToolKey } from '@/data/nlp'

interface NlpWorkerResponse {
  type: 'item-start' | 'model-progress' | 'runtime' | 'success' | 'error'
  id?: string
  tool?: NlpToolKey
  device?: 'webgpu' | 'wasm'
  error?: string
  data?: {
    file?: string
    progress?: number
    status?: string
  }
  result?: Record<string, string | number>
}

const selectedTool = ref<NlpToolKey>(defaultNlpToolKey)
const inputText = ref('')
const contextText = ref('')
const resultText = ref('')
const runtimeDevice = ref('自动选择')
const isRunning = ref(false)
const messageApi = useMessage()
const { t } = useI18n()

const progress = ref(0)
const statusText = ref(t('nlp.status.ready'))
const chatMessages = ref<ChatMessageItem[]>([
  { id: 'welcome', role: 'assistant', content: t('nlp.welcomeMessage') },
])

let worker: Worker | null = null
let pendingAssistantId: string | null = null

const currentTool = computed(() => getNlpTool(selectedTool.value))
const needsContext = computed(() => selectedTool.value === 'qa')
const inputPlaceholder = computed(() => {
  if (selectedTool.value === 'chat') return t('nlp.placeholder.chat')
  if (selectedTool.value === 'classification') return t('nlp.placeholder.classification')
  if (selectedTool.value === 'summary') return t('nlp.placeholder.summary')
  if (selectedTool.value === 'translation') return t('nlp.placeholder.translation')
  return t('nlp.placeholder.qa')
})

const ensureWorker = () => {
  if (worker) return worker

  worker = new Worker(new URL('../workers/nlp.worker.ts', import.meta.url), { type: 'module' })
  worker.addEventListener('message', handleWorkerMessage)
  return worker
}

const formatResult = (response: NlpWorkerResponse) => {
  const result = response.result ?? {}

  if (response.tool === 'classification') {
    const score = typeof result.score === 'number' ? `${Math.round(result.score * 100)}%` : '-'
    return `标签：${result.label ?? '-'}\n置信度：${score}`
  }

  if (response.tool === 'qa') {
    const score = typeof result.score === 'number' ? `${Math.round(result.score * 100)}%` : '-'
    return `答案：${result.answer ?? ''}\n置信度：${score}`
  }

  return String(result.text ?? '')
}

function handleWorkerMessage(event: MessageEvent<NlpWorkerResponse>) {
  const message = event.data

  if (message.type === 'item-start') {
    isRunning.value = true
    statusText.value = t('nlp.status.processing')
    return
  }

  if (message.type === 'runtime') {
    runtimeDevice.value = message.device === 'webgpu' ? 'WebGPU' : 'WASM'
    return
  }

  if (message.type === 'model-progress') {
    const value = message.data?.progress
    if (typeof value === 'number') {
      progress.value = Math.min(99, Math.round(value))
      statusText.value = t('nlp.status.downloading', { progress: progress.value })
    } else {
      statusText.value = message.data?.file ? t('nlp.status.loading', { file: message.data.file }) : t('nlp.status.preparing')
    }
    return
  }

  if (message.type === 'success') {
    const text = formatResult(message)

    if (message.tool === 'chat' && pendingAssistantId) {
      const pendingMessage = chatMessages.value.find((item) => item.id === pendingAssistantId)
      if (pendingMessage) {
        pendingMessage.content = text || t('nlp.noContent')
      }
      pendingAssistantId = null
    } else {
      resultText.value = text
    }

    progress.value = 100
    statusText.value = t('nlp.status.done')
    isRunning.value = false
    messageApi.success(t('nlp.status.done'))
    return
  }

  if (message.type === 'error') {
    const text = message.error ?? t('nlp.status.failed')
    resultText.value = text

    if (pendingAssistantId) {
      const pendingMessage = chatMessages.value.find((item) => item.id === pendingAssistantId)
      if (pendingMessage) {
        pendingMessage.content = text
      }
      pendingAssistantId = null
    }

    statusText.value = t('nlp.status.failed')
    isRunning.value = false
    messageApi.error(text)
  }
}

const buildPayload = () => {
  if (selectedTool.value === 'chat') {
    return {
      messages: chatMessages.value
        .filter((message) => message.id !== 'welcome')
        .map((message) => `${message.role === 'user' ? '用户' : '助手'}：${message.content}`),
    }
  }

  if (selectedTool.value === 'qa') {
    return {
      question: inputText.value,
      context: contextText.value,
    }
  }

  if (selectedTool.value === 'translation') {
    return {
      text: inputText.value,
      srcLang: 'eng_Latn',
      tgtLang: 'zho_Hans',
    }
  }

  return { text: inputText.value }
}

const runTool = () => {
  if (!inputText.value.trim() || (needsContext.value && !contextText.value.trim())) return

  const currentWorker = ensureWorker()
  const id = crypto.randomUUID()
  const text = inputText.value.trim()

  resultText.value = ''
  statusText.value = t('nlp.status.preparing')
  progress.value = 0
  isRunning.value = true

  if (selectedTool.value === 'chat') {
    chatMessages.value.push({ id: crypto.randomUUID(), role: 'user', content: text })
    pendingAssistantId = crypto.randomUUID()
    chatMessages.value.push({ id: pendingAssistantId, role: 'assistant', content: t('nlp.thinking') })
  }

  currentWorker.postMessage({
    action: 'run',
    id,
    tool: selectedTool.value,
    model: currentTool.value.model,
    payload: buildPayload(),
  })

  inputText.value = ''
}

const clearCurrent = () => {
  inputText.value = ''
  resultText.value = ''
  if (selectedTool.value === 'chat') {
    chatMessages.value = [
      { id: 'welcome', role: 'assistant', content: t('nlp.welcomeMessage') },
    ]
  }
}

onBeforeUnmount(() => {
  worker?.removeEventListener('message', handleWorkerMessage)
  worker?.terminate()
})
</script>

<template>
  <main class="flex h-full w-full flex-col lg:flex-row">
    <div class="flex flex-1 flex-col overflow-hidden relative">
      <header class="flex shrink-0 items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-zinc-800 dark:bg-[#18181b]">
        <div class="flex items-center gap-2">
          <span class="flex size-6 items-center justify-center rounded bg-slate-200 text-slate-700 dark:bg-zinc-800 dark:text-slate-300">
            <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"></path></svg>
          </span>
          <h2 class="text-sm font-semibold text-slate-900 dark:text-slate-100">{{ t('nlp.title') }}</h2>
          <span class="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-zinc-800 dark:text-slate-400">Lab Session</span>
        </div>
        <button @click="clearCurrent" class="flex items-center gap-1.5 rounded px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-zinc-800 transition">
          <svg class="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
          {{ t('nlp.clear') }}
        </button>
      </header>

      <div class="flex-1 overflow-hidden relative flex flex-col">
        <div class="flex-1 overflow-auto p-4 sm:p-6">
          <div v-if="selectedTool === 'chat'" class="mx-auto max-w-4xl">
            <ChatTranscript :messages="chatMessages" />
          </div>
          <div v-else class="mx-auto max-w-4xl h-full flex flex-col">
            <div class="flex-1 whitespace-pre-wrap rounded-md bg-slate-50 border border-slate-200 p-4 text-sm leading-7 text-slate-800 dark:bg-[#18181b] dark:border-zinc-800 dark:text-slate-200">
              {{ resultText || 'Result will appear here...' }}
            </div>
          </div>
        </div>

        <div class="shrink-0 border-t border-slate-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#1e1e20]">
          <div class="mx-auto max-w-4xl">
            <textarea
              v-if="needsContext"
              v-model="contextText"
              class="mb-2 min-h-[60px] w-full resize-y rounded-md border border-slate-300 bg-white p-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-slate-100 dark:focus:border-indigo-500"
              :placeholder="t('nlp.placeholder.context')"
            />
            <div class="relative flex flex-col rounded-md border border-slate-300 bg-white p-1 focus-within:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:focus-within:border-indigo-500">
              <textarea
                v-model="inputText"
                class="max-h-[200px] min-h-[40px] w-full resize-none bg-transparent pl-3 pr-10 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-500 dark:text-slate-100"
                :placeholder="inputPlaceholder"
                @keydown.enter.exact.prevent="runTool"
              />
              <div class="absolute right-1 bottom-1 flex items-center">
                <button
                  :disabled="isRunning || !inputText.trim() || (needsContext && !contextText.trim())"
                  @click="runTool"
                  class="flex size-7 items-center justify-center rounded bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-30 disabled:cursor-not-allowed dark:bg-indigo-500 dark:hover:bg-indigo-600"
                >
                  <svg class="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 19V5m0 0l-7 7m7-7l7 7"></path></svg>
                </button>
              </div>
            </div>
            <div class="mt-1 flex justify-between px-1">
              <span class="text-[10px] text-slate-400 dark:text-slate-500">Codex Editor Mode</span>
              <span class="text-[10px] text-slate-400 dark:text-slate-500">Enter to send, Shift+Enter for newline</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <aside class="w-full shrink-0 border-l border-slate-200 bg-slate-50 p-4 lg:w-[320px] dark:border-zinc-800 dark:bg-[#18181b] overflow-auto">
      <h3 class="mb-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Controls</h3>
      
      <div class="space-y-4">
        <div>
          <p class="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">Tool Selection</p>
          <div class="rounded-md p-1.5 border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <NlpToolTabs v-model="selectedTool" :tools="nlpTools" />
          </div>
        </div>

        <div class="rounded-md p-3 border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <p class="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">Model Info</p>
          <h2 class="text-sm font-medium text-slate-900 dark:text-slate-100 transition-colors">{{ currentTool.title }}</h2>
          <p class="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400 transition-colors">{{ currentTool.description }}</p>
          <div class="mt-3">
            <NTag size="small" :bordered="false">{{ currentTool.model }}</NTag>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <MetricTile label="Tool" :value="selectedTool" />
          <MetricTile label="Runtime" :value="runtimeDevice" />
        </div>

        <div class="rounded-md p-3 border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <p class="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">Status</p>
          <div class="flex items-center justify-between text-sm">
            <span class="font-medium text-slate-900 dark:text-slate-100">{{ statusText }}</span>
            <span class="text-slate-500 dark:text-slate-400">{{ progress }}%</span>
          </div>
          <NProgress class="mt-2" type="line" :percentage="progress" :show-indicator="false" />
          <p class="mt-2 text-[10px] leading-5 text-slate-500 dark:text-slate-400">{{ t('nlp.cacheHint') }}</p>
        </div>
      </div>
    </aside>
  </main>
</template>
