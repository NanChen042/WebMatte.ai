import { createI18n } from 'vue-i18n'
import zh from './locales/zh.json'
import en from './locales/en.json'
import { useLocalStorage } from '@vueuse/core'

const savedLocale = useLocalStorage('webmatte-locale', 'zh')

export const i18n = createI18n({
  legacy: false,
  locale: savedLocale.value,
  fallbackLocale: 'en',
  messages: {
    zh,
    en
  }
})
