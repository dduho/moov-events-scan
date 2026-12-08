<template>
  <transition name="prize">
    <!-- Fixed dark panel (same reason as the ticket overlays): literal colors on purpose. -->
    <div v-if="ticket" class="pz-back" role="dialog" aria-modal="true" aria-label="Remise d'un lot">
      <div class="pz-card" :class="{ draw: isDraw }">
        <span class="pz-glow" aria-hidden="true"></span>
        <i v-for="n in 6" :key="n" class="pz-spark" :style="{ '--n': n }" aria-hidden="true"></i>

        <div class="pz-gift" aria-hidden="true">
          <svg viewBox="0 0 64 64" fill="none">
            <g class="lid"><rect x="8" y="20" width="48" height="12" rx="3" /><path d="M32 20v12" /><path d="M32 20c-4-9-14-9-14-3.5 0 3.5 6 3.5 14 3.5Zm0 0c4-9 14-9 14-3.5 0 3.5-6 3.5-14 3.5Z" /></g>
            <g class="box"><path d="M12 32h40v22a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3V32Z" /><path d="M32 32v25" /></g>
          </svg>
        </div>

        <p class="pz-badge"><i></i>{{ isDraw ? 'Lot gagné au tirage' : 'Cadeau garanti' }}</p>
        <h2 class="pz-name">{{ ticket.label }}</h2>
        <p v-if="ticket.category || ticket.description" class="pz-cat">{{ ticket.description || ticket.category }}</p>

        <div class="pz-info">
          <div v-if="ticket.ref" class="pz-ref">
            <p class="cap">Identifiant du joueur</p>
            <p class="tiles font-future"><b v-for="(c, i) in ticket.ref" :key="i" :style="{ '--i': i }">{{ c }}</b></p>
          </div>
          <div class="pz-line">
            <span class="cap">Code</span><b class="font-future">{{ ticket.code }}</b>
          </div>
          <div class="pz-line">
            <span class="cap">Événement</span><b class="ev">{{ ticket.eventTitle }}</b>
          </div>
        </div>

        <p class="pz-tip">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path stroke-linecap="round" d="M12 8h.01M11 12h1v5h1" /></svg>
          Demandez au joueur de montrer son ticket : l’identifiant doit être le même.
        </p>

        <div ref="track" class="slide" :class="{ busy: confirming, dragging }" role="button" tabindex="0" :aria-disabled="confirming"
          aria-label="Glisser pour confirmer la remise du lot" @keydown.enter.prevent="finish" @keydown.space.prevent="finish">
          <span class="fill" :style="{ transform: `scaleX(${progress})` }"></span>
          <span class="label" :style="{ opacity: 1 - progress * 1.4 }">{{ confirming ? 'Enregistrement…' : 'Glissez pour remettre le lot' }}</span>
          <span class="knob" :style="{ transform: `translateX(${x}px)` }" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up">
            <svg v-if="!confirming" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="m9 6 6 6-6 6" /></svg>
            <i v-else class="spin" aria-hidden="true"></i>
          </span>
        </div>
        <button type="button" class="pz-cancel" :disabled="confirming" @click="$emit('cancel')">Annuler</button>
      </div>
    </div>
  </transition>
</template>

<script setup>
import { ref, computed, watch } from 'vue'

const props = defineProps({
  ticket: { type: Object, default: null },
  confirming: { type: Boolean, default: false },
})
const emit = defineEmits(['confirm', 'cancel'])

const isDraw = computed(() => props.ticket?.source === 'draw')

const track = ref(null)
const x = ref(0)
const dragging = ref(false)
let startX = 0
let max = 1
const KNOB = 56
const progress = computed(() => (max > 1 ? Math.min(1, x.value / max) : 0))

function measure() { max = Math.max(1, (track.value?.clientWidth || 280) - KNOB - 8) }

function down(e) {
  if (props.confirming) return
  measure()
  dragging.value = true
  startX = e.clientX - x.value
  e.currentTarget.setPointerCapture?.(e.pointerId)
}
function move(e) {
  if (!dragging.value) return
  x.value = Math.min(max, Math.max(0, e.clientX - startX))
}
function up() {
  if (!dragging.value) return
  dragging.value = false
  if (x.value >= max * 0.88) finish()
  else x.value = 0
}
function finish() {
  if (props.confirming) return
  measure()
  x.value = max
  try { navigator.vibrate?.(30) } catch { /* not supported */ }
  emit('confirm')
}

// A new prize or a cancelled confirmation starts with the knob back on the left.
watch(() => props.ticket, () => { x.value = 0 })
watch(() => props.confirming, (c) => { if (!c) x.value = 0 })
</script>

<style scoped>
.pz-back { position: fixed; inset: 0; z-index: 40; display: flex; align-items: flex-end; justify-content: center; padding: 1rem; background: rgba(6, 4, 14, 0.82); backdrop-filter: blur(8px); }
@media (min-height: 760px) { .pz-back { align-items: center; } }
.pz-card { --ease: cubic-bezier(0.23, 1, 0.32, 1); --spring: cubic-bezier(0.34, 1.56, 0.64, 1); position: relative; width: 100%; max-width: 24rem; overflow: hidden; padding: 1.6rem 1.3rem 1.2rem; border-radius: 2rem; text-align: center; color: #f6f1ff; background: radial-gradient(110% 80% at 50% 0%, #3a1f12 0%, #1a1224 55%, #120c1c 100%); box-shadow: inset 0 0 0 1px rgba(255, 154, 61, 0.35), 0 30px 80px -20px rgba(255, 122, 26, 0.55); }
.pz-card.draw { background: radial-gradient(110% 80% at 50% 0%, #4a3300 0%, #1d1608 55%, #120c06 100%); box-shadow: inset 0 0 0 1px rgba(255, 210, 74, 0.5), 0 30px 80px -20px rgba(255, 210, 74, 0.5); }
.pz-glow { position: absolute; left: 50%; top: -3rem; width: 15rem; height: 15rem; translate: -50% 0; border-radius: 9999px; background: #ff7a1a; filter: blur(60px); opacity: 0.4; pointer-events: none; }
.draw .pz-glow { background: #ffd24a; opacity: 0.45; }
.pz-spark { position: absolute; left: 50%; top: 4.2rem; width: 0.45rem; height: 0.45rem; border-radius: 0.12rem; background: #ffd24a; opacity: 0; animation: spark 2.6s ease-out infinite; animation-delay: calc(var(--n) * 0.35s); --dx: calc((var(--n) - 3.5) * 1.5rem); }
@keyframes spark { 0% { opacity: 0; transform: translate(0, 0) rotate(0); } 20% { opacity: 1; } 100% { opacity: 0; transform: translate(var(--dx), -4.2rem) rotate(240deg); } }

.pz-gift { position: relative; display: grid; place-items: center; width: 5.2rem; height: 5.2rem; margin: 0 auto 0.9rem; border-radius: 9999px; color: #ffb35c; background: rgba(255, 122, 26, 0.16); box-shadow: inset 0 0 0 1.5px rgba(255, 154, 61, 0.45); animation: pop 0.6s var(--spring) both; }
.draw .pz-gift { color: #ffd24a; background: rgba(255, 210, 74, 0.16); box-shadow: inset 0 0 0 1.5px rgba(255, 210, 74, 0.5); }
.pz-gift svg { width: 3.2rem; height: 3.2rem; stroke: currentColor; stroke-width: 2.4; stroke-linejoin: round; stroke-linecap: round; }
.lid { transform-origin: 32px 32px; animation: lid 2.6s var(--ease) infinite; }
@keyframes lid { 0%, 60%, 100% { transform: translateY(0) rotate(0); } 70% { transform: translateY(-5px) rotate(-7deg); } 80% { transform: translateY(0) rotate(0); } }
@keyframes pop { from { opacity: 0; transform: scale(0.5); } to { opacity: 1; transform: none; } }

.pz-badge { display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.28rem 0.8rem; border-radius: 9999px; font-size: 0.64rem; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #ffb35c; background: rgba(255, 122, 26, 0.14); box-shadow: inset 0 0 0 1px rgba(255, 154, 61, 0.4); }
.draw .pz-badge { color: #ffd24a; background: rgba(255, 210, 74, 0.14); box-shadow: inset 0 0 0 1px rgba(255, 210, 74, 0.45); }
.pz-badge i { width: 0.4rem; height: 0.4rem; border-radius: 9999px; background: currentColor; animation: blink 1.6s ease-in-out infinite; }
@keyframes blink { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
.pz-name { margin-top: 0.7rem; font-family: 'Sora', system-ui, sans-serif; font-weight: 800; font-size: 1.75rem; line-height: 1.05; letter-spacing: -0.02em; text-wrap: balance; overflow-wrap: anywhere; animation: rise 0.5s var(--ease) 0.1s both; }
.pz-cat { margin-top: 0.35rem; font-size: 0.8rem; color: rgba(246, 241, 255, 0.7); }
@keyframes rise { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }

.pz-info { display: grid; gap: 0.55rem; margin-top: 1.1rem; padding: 0.9rem; border-radius: 1.2rem; text-align: left; background: rgba(255, 255, 255, 0.06); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.1); animation: rise 0.5s var(--ease) 0.2s both; }
.cap { font-size: 0.58rem; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; color: rgba(246, 241, 255, 0.55); }
.pz-ref { text-align: center; padding-bottom: 0.2rem; }
.tiles { display: flex; justify-content: center; gap: 0.28rem; margin-top: 0.4rem; }
.tiles b { display: grid; place-items: center; width: 1.7rem; height: 2.3rem; border-radius: 0.5rem; font-size: 1.05rem; color: #1b1030; background: linear-gradient(180deg, #ffe27a 0%, #ffd24a 49%, #ffb02a 51%, #ff9a1a 100%); animation: pop 0.45s var(--spring) both; animation-delay: calc(0.3s + var(--i) * 50ms); }
.pz-line { display: flex; align-items: baseline; justify-content: space-between; gap: 0.8rem; padding-top: 0.5rem; border-top: 1px solid rgba(255, 255, 255, 0.08); }
.pz-line b { font-size: 0.85rem; text-align: right; }
.pz-line .ev { font-family: 'Figtree', system-ui, sans-serif; font-weight: 600; overflow-wrap: anywhere; }

.pz-tip { display: flex; align-items: flex-start; gap: 0.5rem; margin-top: 0.8rem; font-size: 0.74rem; line-height: 1.4; text-align: left; color: #ffd9b3; }
.pz-tip svg { width: 1.1rem; height: 1.1rem; flex-shrink: 0; margin-top: 0.05rem; }

/* Slide to confirm */
.slide { position: relative; display: flex; align-items: center; justify-content: center; height: 3.6rem; margin-top: 1.1rem; border-radius: 9999px; overflow: hidden; touch-action: none; user-select: none; -webkit-user-select: none; background: rgba(255, 255, 255, 0.08); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.14); outline: none; }
.slide:focus-visible { box-shadow: 0 0 0 3px rgba(255, 210, 74, 0.9); }
.fill { position: absolute; inset: 0; transform-origin: left; background: linear-gradient(90deg, #ff9a3d, #ffd24a); transform: scaleX(0); }
.slide:not(.dragging) .fill { transition: transform 0.3s var(--ease); }
.label { position: relative; padding-left: 3rem; font-size: 0.88rem; font-weight: 700; color: rgba(246, 241, 255, 0.85); animation: nudge 2.4s ease-in-out infinite; }
@keyframes nudge { 0%, 100% { translate: 0 0; } 50% { translate: 6px 0; } }
.knob { position: absolute; left: 4px; top: 4px; display: grid; place-items: center; width: 3.6rem; height: calc(3.6rem - 8px); width: 56px; border-radius: 9999px; color: #1b1030; background: #fff; box-shadow: 0 6px 18px -6px rgba(0, 0, 0, 0.7); cursor: grab; touch-action: none; }
.slide:not(.dragging) .knob { transition: transform 0.3s var(--spring); }
.dragging .knob { cursor: grabbing; }
.knob svg { width: 1.4rem; height: 1.4rem; }
.spin { width: 1.3rem; height: 1.3rem; border-radius: 9999px; border: 3px solid rgba(27, 16, 48, 0.25); border-top-color: #1b1030; animation: turn 0.7s linear infinite; }
@keyframes turn { to { transform: rotate(360deg); } }
.busy .label { animation: none; }
.pz-cancel { margin-top: 0.7rem; padding: 0.6rem 1.2rem; font-size: 0.8rem; font-weight: 700; color: rgba(246, 241, 255, 0.7); }
.pz-cancel:disabled { opacity: 0.4; }

.prize-enter-active { transition: opacity 0.25s ease; }
.prize-enter-active .pz-card { transition: transform 0.5s var(--spring, cubic-bezier(0.34, 1.56, 0.64, 1)), opacity 0.3s ease; }
.prize-leave-active { transition: opacity 0.2s ease; }
.prize-enter-from { opacity: 0; }
.prize-enter-from .pz-card { opacity: 0; transform: translateY(40px) scale(0.94); }

@media (prefers-reduced-motion: reduce) {
  .pz-spark, .lid, .pz-badge i, .label, .pz-gift, .pz-name, .pz-info, .tiles b { animation: none; }
  .prize-enter-from .pz-card { transform: none; }
}
</style>
