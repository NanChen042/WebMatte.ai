<script setup lang="ts">
import { NCard, NRadioButton, NRadioGroup, NSpace, NTag } from 'naive-ui'

import type { BackgroundRemovalMode, BackgroundRemovalModeKey } from '@/data/backgroundRemoval'

defineProps<{
  modes: BackgroundRemovalMode[]
  modelValue: BackgroundRemovalModeKey
}>()

defineEmits<{
  'update:modelValue': [value: BackgroundRemovalModeKey]
}>()
</script>

<template>
  <div class="space-y-2">
    <button
      v-for="mode in modes"
      :key="mode.key"
      class="flex w-full items-start gap-2 rounded-md border p-2 text-left transition-colors"
      :class="modelValue === mode.key ? 'border-indigo-500 bg-indigo-50/50 dark:border-indigo-500/50 dark:bg-indigo-500/10' : 'border-slate-200 bg-white hover:border-slate-300 dark:border-zinc-700 dark:bg-zinc-800/50 dark:hover:border-zinc-600'"
      @click="$emit('update:modelValue', mode.key)"
    >
      <div class="flex h-4 items-center mt-0.5">
        <div class="flex size-3.5 items-center justify-center rounded-full border transition-colors" :class="modelValue === mode.key ? 'border-indigo-500 bg-indigo-500 dark:border-indigo-400 dark:bg-indigo-400' : 'border-slate-300 dark:border-zinc-600'">
          <div v-if="modelValue === mode.key" class="size-1.5 rounded-full bg-white dark:bg-zinc-900" />
        </div>
      </div>
      <div class="flex min-w-0 flex-col gap-0.5">
        <div class="flex items-center gap-2">
          <span class="text-xs font-medium text-slate-900 dark:text-slate-200">{{ mode.label }}</span>
          <span class="rounded bg-slate-100 px-1 text-[9px] font-medium text-slate-500 dark:bg-zinc-700 dark:text-slate-400">{{ mode.badge }}</span>
        </div>
        <span class="text-[10px] text-slate-500 dark:text-slate-500">{{ mode.note }}</span>
      </div>
    </button>
  </div>
</template>
