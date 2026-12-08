<template>
  <div class="min-h-dvh flex flex-col relative z-10">
    <header class="glass mx-3 mt-3 rounded-2xl px-4 py-3 flex items-center justify-between">
      <div class="min-w-0">
        <p class="font-display font-bold text-sm truncate">{{ eventTitle || `Code ${code}` }}</p>
        <p class="text-[11px]" style="color:var(--text-tertiary);">
          {{ eventTitle ? `Code ${code} · ` : '' }}{{ scannedCount }} scan(s) cette session
        </p>
      </div>
      <div class="flex items-center gap-1.5 shrink-0">
        <button type="button" class="btn-ghost text-xs px-3 py-2" @click="openHistory">Historique</button>
        <button type="button" class="btn-ghost text-xs px-3 py-2" @click="$emit('logout')">Changer</button>
        <button type="button"
          class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 active:scale-90"
          style="color:var(--text-secondary);"
          :title="isLight ? 'Passer en theme sombre' : 'Passer en theme clair'"
          @click="toggleTheme"
        >
          <svg v-if="isLight" class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"/>
          </svg>
          <svg v-else class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="4"/>
            <path stroke-linecap="round" d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/>
          </svg>
        </button>
      </div>
    </header>

    <!-- Historique persistant des scans effectues avec ce code (survit a un
         rechargement de page, contrairement aux compteurs de session
         ci-dessous), demande explicite : ne pas se limiter a la session. -->
    <div v-if="historyMode" class="flex-1 px-3 py-4 overflow-y-auto">
      <input v-model="historyQuery" type="search" class="input-glass w-full text-sm mb-3" placeholder="Rechercher : code du ticket, fin du numéro, type…" @input="onHistorySearch" />
      <div v-if="historyLoading" class="text-center py-10 text-sm" style="color:var(--text-tertiary);">Chargement…</div>
      <div v-else-if="!history.length" class="text-center py-10 text-sm" style="color:var(--text-tertiary);">
        {{ historyQuery ? 'Aucun scan ne correspond à cette recherche.' : 'Aucun scan enregistré pour ce code.' }}
      </div>
      <div v-else class="space-y-2">
        <div v-for="h in history" :key="h.id" class="glass rounded-xl px-3 py-2.5 flex items-center justify-between gap-3">
          <div class="min-w-0">
            <p class="text-xs font-semibold truncate">
              <span v-if="h.couponCode" class="font-future tracking-wide">{{ h.couponCode }}</span>
              <span v-else-if="h.ticketId" class="font-future tracking-wide">{{ h.ticketId }}</span>
              <span v-else>Ticket non identifié</span>
              <span v-if="h.ticketLabel" class="font-normal" style="color:var(--text-secondary);"> · {{ h.ticketLabel }}</span>
            </p>
            <p class="text-[11px] mt-0.5 truncate" style="color:var(--text-secondary);">
              <span v-if="h.holderName" class="font-semibold">{{ h.holderName }} · </span><span v-if="h.buyer">Acheteur {{ h.buyer }} · </span>{{ h.matchedVia === 'serial' ? 'code de secours' : h.matchedVia === 'qr' ? 'QR code' : h.matchedVia === 'coupon' ? 'remise de lot' : '' }}
            </p>
            <p class="text-[10px]" style="color:var(--text-tertiary);">{{ formatDate(h.timestamp) }}</p>
          </div>
          <span class="text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-full shrink-0" :class="historyBadgeClass(h.result)">
            {{ historyResultLabel(h.result) }}
          </span>
        </div>
      </div>
      <button type="button" class="btn-ghost w-full text-xs px-4 py-2 mt-4" @click="historyMode = false">
        Revenir au scan
      </button>
    </div>

    <div v-else class="flex-1 flex flex-col items-center justify-center px-5 py-6">
      <template v-if="!manualMode">
        <div class="scan-frame w-full max-w-sm aspect-square relative">
          <div v-if="cameraActive" id="qr-reader" class="w-full h-full"></div>
          <div v-else class="w-full h-full flex flex-col items-center justify-center gap-3 px-6 text-center" style="color:var(--text-tertiary);">
            <svg class="w-9 h-9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <path stroke-linecap="round" stroke-linejoin="round" d="M3 7a2 2 0 012-2h2l1.5-2h7L17 5h2a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V7z"/>
              <circle cx="12" cy="13" r="3.5"/>
            </svg>
            <p class="text-xs">Scanner fermé</p>
          </div>
          <div v-if="cameraActive" class="scan-line"></div>
        </div>
        <p v-if="cameraActive" class="text-xs mt-5 text-center max-w-xs" style="color:var(--text-secondary);">
          Cadrez le QR code du ticket ou du lot à remettre.
        </p>
        <button type="button" class="btn-accent text-sm px-6 py-2.5 mt-5" @click="toggleCamera">
          {{ cameraActive ? 'Fermer le scanner' : 'Ouvrir le scanner' }}
        </button>
        <button type="button" class="btn-ghost text-xs px-4 py-2 mt-3" @click="manualMode = true">
          Pas de QR ? Saisir le code
        </button>
      </template>

      <template v-else>
        <div class="w-full max-w-sm text-center">
          <p class="text-sm mb-4" style="color:var(--text-secondary);">
            Entrez le code de secours à 8 chiffres remis au client (achat sans QR, ex. par USSD), ou le code de retrait d'un lot du jeu concours (ex. BBR-AB12CD).
          </p>
          <form class="space-y-3" @submit.prevent="submitManual">
            <input
              v-model="manualCode"
              type="text"
              inputmode="text"
              autocapitalize="characters"
              autocomplete="off"
              maxlength="16"
              class="input-glass w-full text-center font-future tracking-[0.25em] text-lg uppercase"
              placeholder="0000 0000"
              autofocus
              @input="onManualInput"
            />
            <button type="submit" class="btn-accent w-full" :disabled="!manualKind || manualSubmitting">
              {{ manualSubmitting ? 'Verification…' : manualKind === 'coupon' ? 'Vérifier le lot' : 'Valider le ticket' }}
            </button>
          </form>
          <p v-if="manualCode.trim() && !manualKind" class="text-xs mt-3" style="color:var(--text-tertiary);">
            Code non reconnu : 8 chiffres, ou un code de retrait du type BBR-AB12CD.
          </p>
          <button type="button" class="btn-ghost text-xs px-4 py-2 mt-4" @click="manualMode = false">
            Revenir au scan camera
          </button>
        </div>
      </template>

      <div class="flex items-center gap-4 mt-6 text-center">
        <div>
          <p class="font-future text-lg font-bold text-emerald-400">{{ counts.valid }}</p>
          <p class="text-[10px] uppercase tracking-wide" style="color:var(--text-tertiary);">Valides</p>
        </div>
        <div class="w-px h-8" style="background:var(--border);"></div>
        <div>
          <p class="font-future text-lg font-bold text-amber-400">{{ counts.already_used }}</p>
          <p class="text-[10px] uppercase tracking-wide" style="color:var(--text-tertiary);">Deja utilises</p>
        </div>
        <div class="w-px h-8" style="background:var(--border);"></div>
        <div>
          <p class="font-future text-lg font-bold text-red-400">{{ counts.rejected }}</p>
          <p class="text-[10px] uppercase tracking-wide" style="color:var(--text-tertiary);">Rejetes</p>
        </div>
      </div>
    </div>

    <ConfirmModal :ticket="isCoupon(pendingConfirm?.ticket) ? null : pendingConfirm?.ticket" :confirming="confirming" @confirm="confirmPending" @cancel="cancelPending" />
    <ResultOverlay :result="isCoupon(lastResult?.ticket) ? '' : lastResult?.result" :ticket="lastResult?.ticket" @dismiss="dismissResult(true)" />
    <!-- Prize handover has its own screens -->
    <PrizeConfirm :ticket="isCoupon(pendingConfirm?.ticket) ? pendingConfirm.ticket : null" :confirming="confirming" @confirm="confirmPending" @cancel="cancelPending" />
    <PrizeResult :result="isCoupon(lastResult?.ticket) ? lastResult.result : ''" :ticket="lastResult?.ticket" :consumed-at="lastResult?.consumedAt || ''" @dismiss="dismissResult(true)" />
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { Html5Qrcode } from 'html5-qrcode'
import ResultOverlay from './ResultOverlay.vue'
import ConfirmModal from './ConfirmModal.vue'
import PrizeConfirm from './PrizeConfirm.vue'
import PrizeResult from './PrizeResult.vue'
import { validateScan, validateSerial, validateCoupon, cancelScan, getAccessCodeInfo, getScanHistory } from '../services/scan'
import { useTheme } from '../composables/useTheme'

const { isLight, toggleTheme } = useTheme()
const props = defineProps({ code: { type: String, required: true } })
defineEmits(['logout'])

const eventTitle = ref('')
const isCoupon = (ticket) => ticket?.kind === 'coupon'
const historyMode = ref(false)
const historyLoading = ref(false)
const history = ref([])
const historyQuery = ref('')
let historyTimer = null

const HISTORY_LABELS = {
  valid: 'Valide', already_used: 'Deja utilise', invalid: 'Invalide',
  invalid_code: 'Code invalide', wrong_event: 'Mauvais evenement', void: 'Annule', cancelled: 'Annule par le controleur', expired: 'Evenement termine', error: 'Erreur',
}
function historyResultLabel(result) { return HISTORY_LABELS[result] || result || '?' }
function historyBadgeClass(result) {
  if (result === 'valid') return 'bg-emerald-500/15 text-emerald-400'
  if (result === 'already_used') return 'bg-amber-500/15 text-amber-400'
  return 'bg-red-500/15 text-red-400'
}
function formatDate(ts) {
  return new Date(ts).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

function onHistorySearch() {
  clearTimeout(historyTimer)
  historyTimer = setTimeout(openHistory, 350)
}

async function openHistory() {
  historyMode.value = true
  historyLoading.value = true
  try {
    const data = await getScanHistory(props.code, 1, 50, historyQuery.value.trim())
    history.value = data.ok ? data.items : []
  } catch {
    history.value = []
  } finally {
    historyLoading.value = false
  }
}

let scanner = null
let paused = false
// La camera decode en continu (fps:10) : un meme QR reste immobile dans le
// cadre pendant tout l'affichage du resultat (2.2s), donc onDecoded est
// rappele plusieurs fois pour le MEME code avant que le controleur n'ait
// bouge le telephone. On revalide bien a chaque fois (le ticket peut avoir
// change d'etat entre deux scans, ex. valide -> deja_utilise si quelqu'un
// d'autre l'a scanne entre-temps), mais on ne recompte dans les compteurs
// (Valides/Deja utilises/Rejetes) que lorsque le RESULTAT differe du dernier
// scan de ce meme code : un ticket deja_utilise reste deja_utilise a chaque
// nouvelle image, ca ne doit pas incrementer le compteur a chaque frame.
let lastCode = null
let lastResultForCode = null

const lastResult = ref(null)
const scannedCount = ref(0)
const counts = reactive({ valid: 0, already_used: 0, rejected: 0 })

// Demande explicite : ne jamais valider un ticket directement au scan, pour
// eviter qu'une simple erreur de manipulation (mauvais ticket, scan
// accidentel) ne consomme une entree sans verification humaine. Le premier
// appel (confirm=false, implicite) identifie le ticket SANS le consommer ; si
// le resultat est 'pending_confirm', on affiche la modale et on attend la
// decision explicite du controleur avant de rappeler avec confirm:true.
const pendingConfirm = ref(null) // { matchedVia: 'qr'|'serial', payload, ticket }
const confirming = ref(false)

// La camera ne s'ouvre plus automatiquement a l'arrivee sur l'ecran de scan
// (demande explicite) : `cameraActive` porte l'intention du controleur
// (ouvert/ferme), independamment des arrets techniques temporaires (saisie
// manuelle, historique) qui coupent le flux video sans jamais changer cette
// intention - au retour sur l'ecran de scan, la camera ne redemarre que si
// elle etait actives avant l'interruption.
const cameraActive = ref(false)

async function toggleCamera() {
  if (cameraActive.value) {
    cameraActive.value = false
    await scanner?.stop().catch(() => {})
    scanner = null
  } else {
    cameraActive.value = true
    await nextTick()
    await startCamera()
  }
}

const manualMode = ref(false)
const manualCode = ref('')
const manualSubmitting = ref(false)

// Code de secours : 8 chiffres. Code de retrait d'un lot : PREFIXE-6 caracteres (alphabet sans 0, 1, I, O).
const COUPON_RE = /^[A-Z0-9]{2,8}-[A-HJ-NP-Z2-9]{6}$/
const manualKind = computed(() => {
  const raw = manualCode.value.trim().toUpperCase()
  if (raw.replace(/\D/g, '').length === 8 && /^[\d\s]+$/.test(raw)) return 'serial'
  return COUPON_RE.test(raw) ? 'coupon' : ''
})

function onManualInput() {
  const upper = manualCode.value.toUpperCase()
  if (/[A-Z-]/.test(upper)) {
    manualCode.value = upper.replace(/[^A-Z0-9-]/g, '').slice(0, 16)
    return
  }
  // Espace tous les 4 chiffres pour la lisibilite, meme convention que
  // l'affichage web du code (voir moov-events/src/components/QrTicket.vue).
  const digits = manualCode.value.replace(/\D/g, '').slice(0, 8)
  manualCode.value = digits.replace(/(\d{4})(?=\d)/, '$1 ')
}

function recordResult(data, { count = true } = {}) {
  lastResult.value = data
  if (count) {
    if (data.result === 'valid') counts.valid++
    else if (data.result === 'already_used') counts.already_used++
    else counts.rejected++
  }
  // Le résultat reste affiché jusqu'à ce que le contrôleur le ferme (bouton « Fermer »).
}

async function submitManual() {
  const kind = manualKind.value
  if (!kind || manualSubmitting.value) return
  const payload = kind === 'coupon' ? manualCode.value.trim().toUpperCase() : manualCode.value.replace(/\D/g, '')
  manualSubmitting.value = true
  scannedCount.value++
  try {
    const data = kind === 'coupon' ? await validateCoupon(props.code, payload) : await validateSerial(props.code, payload)
    if (kind === 'coupon') data.ticket = data.ticket || { kind: 'coupon' }
    if (data.result === 'pending_confirm') {
      pendingConfirm.value = { matchedVia: kind === 'coupon' ? 'coupon' : 'serial', payload, ticket: data.ticket }
    } else {
      recordResult(data)
    }
  } catch {
    recordResult({ result: 'error' })
  } finally {
    manualSubmitting.value = false
    manualCode.value = ''
  }
}

async function onDecoded(decodedText) {
  if (paused) return
  paused = true
  scannedCount.value++

  // Un QR de lot contient directement le code de retrait (ex. BBR-AB12CD).
  const couponCode = decodedText.trim().toUpperCase()
  const isPrize = COUPON_RE.test(couponCode)

  try {
    const data = isPrize ? await validateCoupon(props.code, couponCode) : await validateScan(props.code, decodedText)
    if (isPrize) data.ticket = data.ticket || { kind: 'coupon' }
    if (data.result === 'pending_confirm') {
      // Reste `paused` : la camera continue de tourner mais on ignore les
      // frames suivantes tant que le controleur n'a pas tranche (confirmer
      // ou annuler), voir confirmPending()/cancelPending() ci-dessous.
      pendingConfirm.value = { matchedVia: isPrize ? 'coupon' : 'qr', payload: isPrize ? couponCode : decodedText, ticket: data.ticket }
      return
    }
    const isRepeat = decodedText === lastCode && data.result === lastResultForCode
    lastCode = decodedText
    lastResultForCode = data.result
    recordResult(data, { count: !isRepeat })
  } catch {
    recordResult({ result: 'error' }, { count: decodedText !== lastCode || lastResultForCode !== 'error' })
    lastCode = decodedText
    lastResultForCode = 'error'
  }
}

// Le controleur a verifie les details dans la modale et valide : on rappelle
// le meme identifiant (QR ou code serie) avec confirm:true, qui revalide tout
// depuis zero cote serveur (le ticket a pu changer d'etat entre-temps, ex.
// consomme par un autre controleur) avant de reellement le consommer.
async function confirmPending() {
  if (!pendingConfirm.value || confirming.value) return
  const { matchedVia, payload } = pendingConfirm.value
  confirming.value = true
  try {
    const data = matchedVia === 'serial'
      ? await validateSerial(props.code, payload, true)
      : matchedVia === 'coupon'
        ? await validateCoupon(props.code, payload, true)
        : await validateScan(props.code, payload, true)
    if (matchedVia === 'coupon') data.ticket = data.ticket || { kind: 'coupon' }
    lastCode = payload
    lastResultForCode = data.result
    recordResult(data)
  } catch {
    recordResult({ result: 'error' })
  } finally {
    confirming.value = false
    pendingConfirm.value = null
  }
}

// Annulation explicite (mauvais ticket, erreur de manipulation...) : rien n'a
// jamais ete consomme, on trace juste l'evenement pour l'audit puis on
// reprend le scan immediatement, sans afficher de resultat.
function cancelPending() {
  if (pendingConfirm.value) {
    cancelScan(props.code, pendingConfirm.value.ticket)
  }
  pendingConfirm.value = null
  paused = false
}

function dismissResult() {
  lastResult.value = null
  paused = false
}

// Bug reel constate : un qrbox fixe {width:240,height:240} n'est carre que si
// le flux video l'est aussi. html5-qrcode le redimensionne pour tenir dans le
// viewfinder reel (souvent large/paysage, quelle que soit sa presentation CSS
// via aspect-square), produisant un rectangle plutot qu'un carre alors que le
// QR lui-meme est toujours carre. Une fonction qrbox (recalculee a partir des
// dimensions REELLES du viewfinder au demarrage) garantit un carre quel que
// soit le telephone/l'orientation.
function squareQrbox(viewfinderWidth, viewfinderHeight) {
  const minEdge = Math.min(viewfinderWidth, viewfinderHeight)
  const size = Math.floor(minEdge * 0.7)
  return { width: size, height: size }
}

async function startCamera() {
  scanner = new Html5Qrcode('qr-reader')
  try {
    await scanner.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: squareQrbox },
      onDecoded,
      () => {}, // echec de decodage par frame, normal en continu, ignore
    )
    applyZoomIfAvailable()
  } catch (err) {
    console.error('[scanner] impossible de demarrer la camera', err)
  }
}

// Bug reel constate : sur les telephones a plusieurs objectifs arriere,
// facingMode:'environment' seul choisit parfois l'ultra grand-angle (image
// trop dezoomee, QR minuscule dans le cadre). Le zoom optique n'est pas
// pilotable depuis le web, mais un zoom numerique via la contrainte MediaTrack
// standard "zoom" (supportee par la plupart des Android/Chrome, absente sur
// iOS Safari, d'ou le garde-fou capabilities.zoom) recadre l'image de facon
// equivalente pour la lecture du QR. Best-effort, jamais bloquant si absent.
function applyZoomIfAvailable() {
  try {
    const capabilities = scanner?.getRunningTrackCapabilities?.()
    if (!capabilities?.zoom) return
    const desired = Math.min(2, capabilities.zoom.max ?? 1)
    if (desired > (capabilities.zoom.min ?? 1)) {
      scanner.applyVideoConstraints({ advanced: [{ zoom: desired }] })
    }
  } catch (err) {
    console.error('[scanner] zoom non applique', err)
  }
}

// La camera est coupee pendant la saisie manuelle ou l'affichage de
// l'historique (le <div id="qr-reader"> disparait du DOM via v-if,
// html5-qrcode ne peut pas continuer a filmer un element demonte) et
// redemarree au retour a l'ecran de scan.
watch(manualMode, async (isManual) => {
  if (isManual) {
    await scanner?.stop().catch(() => {})
    scanner = null
  } else if (!historyMode.value && cameraActive.value) {
    await nextTick()
    await startCamera()
  }
})

watch(historyMode, async (isHistory) => {
  if (isHistory) {
    await scanner?.stop().catch(() => {})
    scanner = null
  } else if (!manualMode.value && cameraActive.value) {
    await nextTick()
    await startCamera()
  }
})

onMounted(async () => {
  try {
    const info = await getAccessCodeInfo(props.code)
    if (info.ok) eventTitle.value = info.eventTitle || ''
  } catch { /* best-effort, garde le code brut en fallback */ }
})

onBeforeUnmount(() => {
  scanner?.stop().catch(() => {})
})
</script>
