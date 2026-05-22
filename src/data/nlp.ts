export type NlpToolKey = 'chat' | 'classification' | 'summary' | 'translation' | 'qa'

export interface NlpToolConfig {
  key: NlpToolKey
  label: string
  model: string
  title: string
  description: string
}

export const nlpTools: NlpToolConfig[] = [
  {
    key: 'chat',
    label: '聊天',
    model: 'local-rule-assistant',
    title: '聊天机器人',
    description: '轻量对话入口，不下载大型 ONNX 文件。',
  },
  {
    key: 'classification',
    label: '分类',
    model: 'Xenova/distilbert-base-uncased-finetuned-sst-2-english',
    title: '文本分类',
    description: '情绪、标签、评论判断。',
  },
  {
    key: 'summary',
    label: '摘要',
    model: 'Xenova/distilbart-cnn-6-6',
    title: '文本摘要',
    description: '把长文本压缩成可读摘要。',
  },
  {
    key: 'translation',
    label: '翻译',
    model: 'Xenova/nllb-200-distilled-600M',
    title: '文本翻译',
    description: '中英双向翻译，适合文案和资料。',
  },
  {
    key: 'qa',
    label: '问答',
    model: 'Xenova/distilbert-base-cased-distilled-squad',
    title: '文档问答',
    description: '基于上下文抽取答案片段。',
  },
]

export const defaultNlpToolKey: NlpToolKey = 'chat'

export const getNlpTool = (key: NlpToolKey) => nlpTools.find((tool) => tool.key === key) ?? nlpTools[0]!
