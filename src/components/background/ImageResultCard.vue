<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import StatusBadge from '@/components/ui/StatusBadge.vue'

export type ImageItemStatus = 'queued' | 'processing' | 'compositing' | 'done' | 'error'

export interface ImageResultItem {
  id: string
  fileName: string
  fileSize: number
  originalUrl: string
  resultUrl: string | null
  status: ImageItemStatus
  error: string | null
}

defineProps<{
  item: ImageResultItem
}>()

defineEmits<{
  preview: [item: ImageResultItem]
  edit: [item: ImageResultItem]
}>()

const { t } = useI18n()

const statusText = computed(() => ({
  queued: t('home.card.queued'),
  processing: t('home.card.processing'),
  compositing: t('home.card.compositing'),
  done: t('home.card.done'),
  error: t('home.card.error'),
}))

const formatBytes = (bytes: number) => {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }

  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

const fileBaseName = (fileName: string) => fileName.replace(/\.[^.]+$/, '') || 'image'
</script>

<template>
  <article class="overflow-hidden rounded-xl border border-slate-200/80 bg-white/70 shadow-sm backdrop-blur-md transition-colors dark:border-white/10 dark:bg-slate-900/40">
    <div class="checkerboard relative aspect-square">
      <img :src="item.resultUrl || item.originalUrl" :alt="item.fileName" class="h-full w-full object-contain" />
      <div
        v-if="['queued', 'processing', 'compositing'].includes(item.status)"
        class="absolute inset-0 flex items-center justify-center bg-slate-950/45 backdrop-blur-[1px]"
      >
        <StatusBadge :label="statusText[item.status]" />
      </div>
    </div>

    <div class="space-y-3 p-3">
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="truncate text-sm font-semibold text-slate-900 dark:text-slate-100 transition-colors" :title="item.fileName">{{ item.fileName }}</p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400 transition-colors">{{ formatBytes(item.fileSize) }}</p>
        </div>
        <StatusBadge v-if="!['queued', 'processing', 'compositing'].includes(item.status)" :label="statusText[item.status]" />
      </div>

      <p v-if="item.error" class="rounded-md bg-rose-50 p-2 text-xs leading-5 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400 transition-colors">{{ item.error }}</p>

      <a
        v-if="item.resultUrl"
        :href="item.resultUrl"
        :download="`${fileBaseName(item.fileName)}-transparent.png`"
        class="block rounded-md bg-slate-950 px-3 py-2 text-center text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700"
      >
        {{ t('home.card.download') }}
      </a>
      <button
        v-if="item.resultUrl"
        class="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:border-slate-500"
        @click="$emit('edit', item)"
      >
        {{ t('home.card.edit') }}
      </button>
      <button
        v-if="item.resultUrl"
        class="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:border-slate-500"
        @click="$emit('preview', item)"
      >
        {{ t('home.card.preview') }}
      </button>
    </div>
  </article>
</template>
