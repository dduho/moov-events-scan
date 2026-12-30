// QR decoding: ZXing (WebAssembly) first, the browser's own detector when it cannot load.
let engine = null

async function loadEngine() {
  try {
    const [{ prepareZXingModule, readBarcodes }, { default: wasmUrl }] = await Promise.all([
      import('zxing-wasm/reader'),
      import('zxing-wasm/reader/zxing_reader.wasm?url'),
    ])
    await prepareZXingModule({
      overrides: { locateFile: (path, prefix) => (path.endsWith('.wasm') ? wasmUrl : prefix + path) },
      fireImmediately: true,
    })
    const options = { formats: ['QRCode'], tryHarder: true, maxNumberOfSymbols: 1 }
    return async (canvas, ctx) => {
      const [found] = await readBarcodes(ctx.getImageData(0, 0, canvas.width, canvas.height), options)
      return found?.text || ''
    }
  } catch (err) {
    const native = await window.BarcodeDetector?.getSupportedFormats?.().catch(() => [])
    if (!native?.includes('qr_code')) throw err
    engine = null // ZXing is tried again at the next opening
    const detector = new window.BarcodeDetector({ formats: ['qr_code'] })
    return async (canvas) => (await detector.detect(canvas))[0]?.rawValue || ''
  }
}

/** Shared engine; a failed load is retried on the next call. */
export function getDecoder() {
  engine ||= loadEngine().catch((err) => { engine = null; throw err })
  return engine
}
