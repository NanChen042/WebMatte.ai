<script setup lang="ts">
import { NDropdown } from 'naive-ui'
import { RouterLink, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useDark, useToggle } from '@vueuse/core'
import { computed, ref } from 'vue'

const route = useRoute()
const { t, locale } = useI18n()

const isDark = useDark({
  selector: 'html',
  attribute: 'class',
  valueDark: 'dark',
  valueLight: 'light'
})
const toggleDark = useToggle(isDark)

const isCollapsed = ref(false)
const toggleCollapse = () => {
  isCollapsed.value = !isCollapsed.value
}

const navItems = computed(() => [
  { 
    label: t('header.imageStudio'), 
    path: '/',
    icon: `<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>`
  },
  { 
    label: t('header.textLab'), 
    path: '/nlp-workbench',
    icon: `<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"></path></svg>`
  },
])

const langOptions = [
  { label: '中文', key: 'zh' },
  { label: 'English', key: 'en' }
]

const handleLangChange = (key: string) => {
  locale.value = key
}
</script>

<template>
  <aside 
    class="flex shrink-0 flex-col border-r border-slate-200 bg-slate-50 transition-all duration-300 dark:border-zinc-800 dark:bg-[#18181b] z-50"
    :class="isCollapsed ? 'w-14' : 'w-64'"
  >
    <div class="flex h-12 shrink-0 items-center border-b border-slate-200 dark:border-zinc-800" :class="isCollapsed ? 'justify-center' : 'justify-between px-3'">
      <div v-if="!isCollapsed" class="flex items-center gap-2 overflow-hidden">
        <span class="flex size-5 shrink-0 items-center justify-center rounded-sm bg-slate-800 text-[10px] font-bold text-white dark:bg-white dark:text-slate-900">
          W
        </span>
        <span class="text-sm font-medium tracking-tight truncate">{{ t('header.title') }}</span>
      </div>
      <button @click="toggleCollapse" class="p-1.5 text-slate-500 hover:bg-slate-200 rounded dark:hover:bg-zinc-800 transition-colors">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16"></path></svg>
      </button>
    </div>

    <div class="flex-1 py-3 overflow-y-auto overflow-x-hidden flex flex-col gap-1 px-2">
      <p v-if="!isCollapsed" class="mb-1 px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Explorer</p>
      <nav class="flex flex-col gap-0.5" aria-label="Primary">
        <RouterLink
          v-for="item in navItems"
          :key="item.path"
          :to="item.path"
          class="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-all"
          :class="route.path === item.path ? 'bg-indigo-50/50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400 font-medium' : 'text-slate-600 hover:bg-slate-200/50 dark:text-slate-400 dark:hover:bg-zinc-800/50'"
          :title="isCollapsed ? item.label : ''"
        >
          <div class="shrink-0 flex items-center justify-center" :class="isCollapsed ? 'mx-auto' : ''" v-html="item.icon"></div>
          <span v-if="!isCollapsed" class="truncate">{{ item.label }}</span>
        </RouterLink>
      </nav>
    </div>

    <div class="flex shrink-0 flex-col gap-2 border-t border-slate-200 p-2 dark:border-zinc-800">
      <div class="flex flex-col gap-1">
        <button 
          @click="toggleDark()" 
          class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-slate-600 hover:bg-slate-200/50 dark:text-slate-400 dark:hover:bg-zinc-800/50 transition-colors"
          :title="isCollapsed ? 'Theme' : ''"
        >
          <svg v-if="isDark" class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"></path></svg>
          <svg v-else class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"></path></svg>
          <span v-if="!isCollapsed">{{ isDark ? 'Light' : 'Dark' }}</span>
        </button>
        <NDropdown trigger="click" :options="langOptions" @select="handleLangChange" placement="right-end">
          <button 
            class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-slate-600 hover:bg-slate-200/50 dark:text-slate-400 dark:hover:bg-zinc-800/50 transition-colors"
            :title="isCollapsed ? 'Language' : ''"
          >
            <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129"></path></svg>
            <span v-if="!isCollapsed">{{ locale === 'zh' ? '中文' : 'EN' }}</span>
          </button>
        </NDropdown>
      </div>
    </div>
  </aside>
</template>
