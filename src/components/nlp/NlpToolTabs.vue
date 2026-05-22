<script setup lang="ts">
import { NTabs, NTabPane } from 'naive-ui'

import type { NlpToolConfig, NlpToolKey } from '@/data/nlp'

defineProps<{
  tools: NlpToolConfig[]
  modelValue: NlpToolKey
}>()

defineEmits<{
  'update:modelValue': [value: NlpToolKey]
}>()
</script>

<template>
  <div class="flex flex-wrap gap-0.5 rounded p-0.5 bg-slate-100 dark:bg-zinc-800/50">
    <button
      v-for="tool in tools"
      :key="tool.key"
      class="flex-1 rounded-sm px-2 py-1 text-[11px] font-medium transition-colors"
      :class="modelValue === tool.key ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-700 dark:text-slate-100' : 'text-slate-500 hover:bg-slate-200/50 dark:text-slate-400 dark:hover:bg-zinc-700/50'"
      @click="$emit('update:modelValue', tool.key)"
    >
      {{ tool.label }}
    </button>
  </div>
</template>
