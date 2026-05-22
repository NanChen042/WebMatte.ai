<script setup lang="ts">
defineProps<{
  title: string
  description?: string
}>()
</script>

<template>
  <div class="flex flex-col gap-3 border-b border-slate-200/80 pb-4 lg:flex-row lg:items-end lg:justify-between">
    <div>
      <h2 class="text-lg font-semibold text-slate-950">{{ title }}</h2>
      <p v-if="description" class="mt-1 max-w-3xl text-sm leading-6 text-slate-500">
        {{ description }}
      </p>
    </div>
    <slot />
  </div>
</template>
