<script setup lang="ts">
const props = defineProps<{
  label: string
  tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'brand'
  bordered?: boolean
}>()

const knownTone: Record<string, NonNullable<typeof props.tone>> = {
  '队列中': 'neutral',
  '模型推理': 'info',
  '合成 PNG': 'warning',
  '已完成': 'success',
  '失败': 'danger',
  '已上线': 'success',
  '实验': 'warning',
  '可接入': 'neutral',
}

const toneClass = {
  neutral: 'bg-slate-100 text-slate-700',
  info: 'bg-cyan-100 text-cyan-800',
  success: 'bg-emerald-100 text-emerald-800',
  warning: 'bg-amber-100 text-amber-800',
  danger: 'bg-rose-100 text-rose-800',
  brand: 'bg-teal-50 text-teal-800',
}
</script>

<template>
  <span
    class="inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold"
    :class="[toneClass[tone ?? knownTone[label] ?? 'neutral'], bordered ? 'border border-current/20' : '']"
  >
    {{ label }}
  </span>
</template>
