<script setup lang="ts">
import type { ImageResultItem } from '@/components/background/ImageResultCard.vue'

defineProps<{
  item: ImageResultItem
}>()

defineEmits<{
  close: []
}>()

const fileBaseName = (fileName: string) => fileName.replace(/\.[^.]+$/, '') || 'image'
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4" @click.self="$emit('close')">
    <section class="w-full max-w-5xl overflow-hidden rounded-lg bg-white shadow-2xl">
      <div class="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div class="min-w-0">
          <h2 class="truncate text-base font-semibold text-slate-950">{{ item.fileName }}</h2>
          <p class="text-sm text-slate-500">透明 PNG 预览</p>
        </div>
        <button
          class="rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          @click="$emit('close')"
        >
          关闭
        </button>
      </div>

      <div class="checkerboard flex max-h-[72vh] items-center justify-center p-4">
        <img :src="item.resultUrl || item.originalUrl" :alt="item.fileName" class="max-h-[68vh] max-w-full object-contain" />
      </div>

      <div class="flex items-center justify-end gap-3 border-t border-slate-200 px-4 py-3">
        <a
          v-if="item.resultUrl"
          :href="item.resultUrl"
          :download="`${fileBaseName(item.fileName)}-transparent.png`"
          class="rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
        >
          下载这张
        </a>
      </div>
    </section>
  </div>
</template>
