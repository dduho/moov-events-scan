import { ref, nextTick, onBeforeUnmount } from 'vue'
import { getDecoder } from '../services/qrDecoder'

const CAMERA_KEY = 'moov-events-scan_camera'
const DECODE_SIZE = 720
const SCAN_DELAY_MS = 70
const BACK_LABEL = /back|rear|environment|arri[eè]re/i

const savedCamera = () => { try { return localStorage.getItem(CAMERA_KEY) || '' } catch { return '' } }
const saveCamera = (id) => { try { localStorage.setItem(CAMERA_KEY, id) } catch { /* storage unavailable */ } }

// Without an explicit size, browsers open the camera in 640x480.
const constraints = (deviceId) => ({
  audio: false,
  video: {
    ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: 'environment' } }),
    width: { ideal: 1920 },
    height: { ideal: 1080 },
  },
})

const stopStream = (stream) => stream?.getTracks().forEach((track) => track.stop())

// Android names its cameras "camera2 N, facing back"; the lowest N is the main lens (not the wide, macro or depth one).
const androidIndex = (camera) => {
  const match = /camera\d?\s+(\d+)/i.exec(camera.label)
  return match ? Number(match[1]) : null
}
function mainCamera(cameras) {
  const numbered = cameras.filter((camera) => androidIndex(camera) !== null)
  return numbered.sort((a, b) => androidIndex(a) - androidIndex(b))[0] || null
}

export function useQrCamera(videoEl, onDecoded) {
  const error = ref('')
  const cameras = ref([])
  const torchAvailable = ref(false)
  const torchOn = ref(false)

  let stream = null
  let run = 0 // identifies the current start; anything older gives up
  let timer = null
  let currentId = ''
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })

  async function openStream() {
    const saved = savedCamera()
    let opened = null
    if (saved) opened = await navigator.mediaDevices.getUserMedia(constraints(saved)).catch(() => null)
    if (!opened) opened = await navigator.mediaDevices.getUserMedia(constraints())

    // Labels are only readable once the permission is granted.
    const devices = await navigator.mediaDevices.enumerateDevices().catch(() => [])
    const backs = devices.filter((d) => d.kind === 'videoinput' && BACK_LABEL.test(d.label))
    const openedId = opened.getVideoTracks()[0].getSettings?.().deviceId || ''
    const main = mainCamera(backs)
    if (main && openedId !== main.deviceId && openedId !== saved) {
      stopStream(opened)
      opened = await navigator.mediaDevices.getUserMedia(constraints(main.deviceId))
        .catch(() => navigator.mediaDevices.getUserMedia(constraints()))
    }
    return { opened, backs }
  }

  // Each setting is optional and applied alone, so that a refused one does not cancel the others.
  async function tune(track) {
    const caps = track.getCapabilities?.() || {}
    const apply = (setting) => track.applyConstraints({ advanced: [setting] }).catch(() => {})
    if (caps.focusMode?.includes('continuous')) await apply({ focusMode: 'continuous' })
    // A light zoom keeps the phone far enough from the ticket for the lens to focus.
    if (caps.zoom?.max >= 1.5) await apply({ zoom: 1.5 })
    torchAvailable.value = !!caps.torch
  }

  // Alternates the whole visible square and its centre, which keeps the detail of a distant QR code.
  function grab(video, close) {
    const edge = Math.min(video.videoWidth, video.videoHeight)
    if (!edge) return false
    const side = close ? Math.round(edge * 0.6) : edge
    const size = Math.min(side, DECODE_SIZE)
    if (canvas.width !== size) canvas.width = canvas.height = size
    ctx.drawImage(video, (video.videoWidth - side) / 2, (video.videoHeight - side) / 2, side, side, 0, 0, size, size)
    return true
  }

  async function loop(id, decode) {
    let close = false
    const tick = async () => {
      if (id !== run) return
      try {
        if (videoEl.value && grab(videoEl.value, close)) {
          const text = await decode(canvas, ctx)
          if (text && id === run) await onDecoded(text)
        }
      } catch { /* unreadable frame, try the next one */ }
      close = !close
      if (id === run) timer = setTimeout(tick, SCAN_DELAY_MS)
    }
    tick()
  }

  function stop() {
    run++
    clearTimeout(timer)
    stopStream(stream)
    stream = null
    torchOn.value = false
    torchAvailable.value = false
    if (videoEl.value) videoEl.value.srcObject = null
  }

  async function start() {
    stop()
    const id = run
    error.value = ''
    await nextTick() // the same error twice in a row must still be seen as a change
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('camera unsupported')
      const { opened, backs } = await openStream()
      if (id !== run) return stopStream(opened)
      stream = opened
      cameras.value = backs
      const track = stream.getVideoTracks()[0]
      currentId = track.getSettings?.().deviceId || ''
      videoEl.value.srcObject = stream
      await videoEl.value.play().catch(() => {})
      await tune(track)
    } catch (err) {
      if (id !== run) return
      console.error('[scanner] camera', err)
      stop()
      error.value = err?.name === 'NotAllowedError'
        ? "L'accès à la caméra est refusé. Autorisez-le dans les réglages du navigateur, puis réessayez."
        : 'Caméra indisponible. Fermez les autres applications qui l’utilisent, puis réessayez.'
      return
    }
    try {
      const decode = await getDecoder()
      if (id === run) loop(id, decode)
    } catch (err) {
      if (id !== run) return
      console.error('[scanner] decoder', err)
      stop()
      error.value = 'Le lecteur de QR code n’a pas pu se charger. Vérifiez la connexion, puis réessayez.'
    }
  }

  async function switchCamera() {
    const list = cameras.value
    if (list.length < 2) return
    const index = list.findIndex((camera) => camera.deviceId === currentId)
    saveCamera(list[(index + 1) % list.length].deviceId)
    await start()
  }

  async function toggleTorch() {
    const track = stream?.getVideoTracks()[0]
    if (!track) return
    const next = !torchOn.value
    try {
      await track.applyConstraints({ advanced: [{ torch: next }] })
      torchOn.value = next
    } catch { torchAvailable.value = false }
  }

  // Locking the phone can end the camera: reopen it when the page comes back.
  function onVisible() {
    if (!document.hidden && stream?.getVideoTracks()[0]?.readyState === 'ended') start()
  }
  document.addEventListener('visibilitychange', onVisible)
  onBeforeUnmount(() => { document.removeEventListener('visibilitychange', onVisible); stop() })

  return { start, stop, error, cameras, switchCamera, torchAvailable, torchOn, toggleTorch }
}
