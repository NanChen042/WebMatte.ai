<script setup lang="ts">
import { NConfigProvider, NMessageProvider, darkTheme } from 'naive-ui'
import { RouterView } from 'vue-router'
import { useDark } from '@vueuse/core'
import { computed } from 'vue'

import AppSidebar from '@/components/AppSidebar.vue'

const isDark = useDark({
  selector: 'html',
  attribute: 'class',
  valueDark: 'dark',
  valueLight: 'light'
})

const naiveTheme = computed(() => (isDark.value ? darkTheme : null))
</script>

<template>
  <NConfigProvider :theme="naiveTheme">
    <NMessageProvider>
      <div class="flex h-screen w-screen overflow-hidden text-slate-900 dark:text-slate-100 transition-colors duration-300">
        <AppSidebar />
        <main class="flex-1 overflow-auto">
          <RouterView />
        </main>
      </div>
    </NMessageProvider>
  </NConfigProvider>
</template>
