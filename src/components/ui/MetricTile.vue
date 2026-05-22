<script setup lang="ts">
defineProps<{
  label: string
  value: string | number
  tone?: 'default' | 'success' | 'info' | 'warning' | 'danger'
}>()

const valueClass = {
  default: 'text-slate-950 dark:text-slate-100',
  success: 'text-emerald-700 dark:text-emerald-400',
  info: 'text-cyan-700 dark:text-cyan-400',
  warning: 'text-amber-700 dark:text-amber-400',
  danger: 'text-rose-700 dark:text-rose-400',
}
</script>

<template>
  <div class="rounded-md border border-slate-200 bg-white p-2.5 dark:border-zinc-800 dark:bg-zinc-900/50">
    <p class="text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-0.5">{{ label }}</p>
    <p class="text-base font-mono tracking-tight" :class="valueClass[tone ?? 'default']">{{ value }}</p>
  </div>
</template>
