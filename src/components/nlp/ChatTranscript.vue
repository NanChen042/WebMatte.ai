<script setup lang="ts">
export interface ChatMessageItem {
  id: string
  role: 'user' | 'assistant'
  content: string
}

defineProps<{
  messages: ChatMessageItem[]
}>()
</script>

<template>
  <div class="flex flex-col">
    <div
      v-for="message in messages"
      :key="message.id"
      class="flex gap-3 w-full py-4 px-2 border-b border-slate-100 dark:border-zinc-800/50 last:border-0"
    >
      <div
        class="flex size-6 shrink-0 items-center justify-center rounded bg-slate-200 text-[10px] font-bold text-slate-700 dark:bg-zinc-700 dark:text-slate-200 mt-0.5"
        :class="message.role === 'user' ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-400' : ''"
      >
        {{ message.role === 'user' ? 'US' : 'AI' }}
      </div>
      
      <div class="flex-1 min-w-0 text-sm leading-relaxed text-slate-800 dark:text-slate-300">
        {{ message.content }}
      </div>
    </div>
  </div>
</template>
