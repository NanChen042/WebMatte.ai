export interface MaskPayload {
  data: Uint8ClampedArray
  width: number
  height: number
  channels: number
}

export const dataUrlToBlob = async (dataUrl: string) => {
  const response = await fetch(dataUrl)
  return response.blob()
}

export const rawImageToDataUrl = (image: MaskPayload): string => {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')

  if (!ctx) {
    throw new Error('当前浏览器不支持 Canvas 2D')
  }

  canvas.width = image.width
  canvas.height = image.height

  const rgba = ctx.createImageData(image.width, image.height)

  if (image.channels === 4) {
    rgba.data.set(image.data)
  } else {
    for (let i = 0; i < image.width * image.height; i += 1) {
      const source = i * image.channels
      const target = i * 4
      rgba.data[target] = image.data[source] ?? 0
      rgba.data[target + 1] = image.data[source + 1] ?? rgba.data[target]
      rgba.data[target + 2] = image.data[source + 2] ?? rgba.data[target]
      rgba.data[target + 3] = image.channels >= 4 ? (image.data[source + 3] ?? 255) : 255
    }
  }

  ctx.putImageData(rgba, 0, 0)
  return canvas.toDataURL('image/png')
}
