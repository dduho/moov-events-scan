<template>
  <transition name="res">
    <div v-if="result" class="rs-back" :class="tone" role="alertdialog" aria-modal="true" :aria-label="title" @click="$emit('dismiss')">
      <i v-for="n in (tone === 'ok' ? 22 : 0)" :key="n" class="conf" :style="{ '--a': (n * 360) / 22 + 'deg', '--d': (n % 4) * 60 + 'ms', '--k': n % 3 }" aria-hidden="true"></i>

      <div class="rs-card" @click.stop>
        <div class="rs-icon" aria-hidden="true">
          <span class="halo"></span>
          <svg viewBox="0 0 52 52" fill="none">
            <circle class="arc" cx="26" cy="26" r="23" />
            <path v-if="tone === 'ok'" class="mark" d="m15 27 8 8 15-17" />
            <path v-else-if="tone === 'warn'" class="mark" d="M26 14v13l8 5" />
            <path v-else class="mark" d="M18 18l16 16M34 18 18 34" />
          </svg>
        </div>

        <h2 class="rs-title">{{ title }}</h2>
        <p class="rs-sub">{{ subtitle }}</p>

        <div v-if="ticket?.label" class="rs-prize">
          <p class="cap">{{ ticket.source === 'draw' ? 'Lot gagné au tirage' : 'Cadeau garanti' }}</p>
          <p class="nm">{{ ticket.label }}</p>
          <p v-if="ticket.ref" class="rf font-future">{{ ticket.ref }}</p>
        </div>
        <p v-if="when" class="rs-when">{{ tone === 'ok' ? 'Remise enregistrée à' : 'Remis le' }} {{ when }}</p>

        <button type="button" class="rs-close" @click="$emit('dismiss')">Fermer</button>
      </div>
    </div>
  </transition>
</template>

<script setup>
import { computed, watch } from 'vue'

const props = defineProps({
  result: { type: String, default: '' },
  ticket: { type: Object, default: null },
  consumedAt: { type: String, default: '' },
})
defineEmits(['dismiss'])

const TEXTS = {
  valid: ['ok', 'Lot remis !', 'Le lot est marqué comme remis. Ce code ne peut plus servir.'],
  already_used: ['warn', 'Lot déjà remis', 'Ce code a déjà été utilisé : le lot ne peut pas être remis une seconde fois.'],
  invalid: ['bad', 'Code invalide', 'Ce code ne correspond à aucun lot.'],
  void: ['bad', 'Code annulé', 'Ce code n’est plus valable.'],
  wrong_event: ['bad', 'Autre événement', 'Ce lot appartient à un autre événement.'],
  error: ['bad', 'Erreur', 'Réessayez dans un instant.'],
}
const info = computed(() => TEXTS[props.result] || TEXTS.error)
const tone = computed(() => info.value[0])
const title = computed(() => info.value[1])
const subtitle = computed(() => info.value[2])
const when = computed(() => {
  const iso = props.result === 'valid' ? new Date().toISOString() : props.consumedAt
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lome' }).replace(':', ' h ')
})

// Haptic feedback on the controller's phone.
watch(() => props.result, (r) => {
  if (!r) return
  try { navigator.vibrate?.(r === 'valid' ? [40, 40, 90] : [200]) } catch { /* not supported */ }
})
</script>

<style scoped>
.rs-back { --ease: cubic-bezier(0.23, 1, 0.32, 1); --spring: cubic-bezier(0.34, 1.56, 0.64, 1); position: fixed; inset: 0; z-index: 50; display: grid; place-items: center; padding: 1.2rem; overflow: hidden; background: rgba(6, 4, 14, 0.88); backdrop-filter: blur(8px); }
.rs-back.ok { --c: #22c55e; background: radial-gradient(80% 60% at 50% 35%, rgba(34, 197, 94, 0.3), rgba(6, 4, 14, 0.92) 70%); }
.rs-back.warn { --c: #f59e0b; background: radial-gradient(80% 60% at 50% 35%, rgba(245, 158, 11, 0.26), rgba(6, 4, 14, 0.92) 70%); }
.rs-back.bad { --c: #ef4444; background: radial-gradient(80% 60% at 50% 35%, rgba(239, 68, 68, 0.26), rgba(6, 4, 14, 0.92) 70%); }

.rs-card { position: relative; z-index: 1; width: 100%; max-width: 22rem; padding: 1.8rem 1.3rem 1.3rem; border-radius: 2rem; text-align: center; color: #f6f1ff; background: rgba(26, 18, 36, 0.92); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 55%, transparent), 0 30px 80px -20px color-mix(in srgb, var(--c) 70%, transparent); animation: card 0.6s var(--spring) both; }
.bad .rs-card { animation: card 0.5s var(--spring) both, shake 0.5s 0.25s ease-in-out; }
@keyframes card { from { opacity: 0; transform: translateY(30px) scale(0.9); } to { opacity: 1; transform: none; } }
@keyframes shake { 0%, 100% { translate: 0 0; } 20% { translate: -8px 0; } 40% { translate: 7px 0; } 60% { translate: -5px 0; } 80% { translate: 3px 0; } }

.rs-icon { position: relative; width: 5.4rem; height: 5.4rem; margin: 0 auto; color: var(--c); }
.rs-icon svg { position: relative; width: 100%; height: 100%; stroke: currentColor; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; filter: drop-shadow(0 6px 16px color-mix(in srgb, var(--c) 60%, transparent)); }
.halo { position: absolute; inset: -0.6rem; border-radius: 9999px; background: color-mix(in srgb, var(--c) 28%, transparent); animation: halo 2s ease-out infinite; }
@keyframes halo { 0% { transform: scale(0.7); opacity: 0.9; } 100% { transform: scale(1.5); opacity: 0; } }
.arc { stroke-dasharray: 150; stroke-dashoffset: 150; animation: draw 0.7s var(--ease) 0.15s forwards; }
.mark { stroke-width: 4; stroke-dasharray: 50; stroke-dashoffset: 50; animation: draw 0.45s var(--ease) 0.5s forwards; }
@keyframes draw { to { stroke-dashoffset: 0; } }

.rs-title { margin-top: 1rem; font-family: 'Sora', system-ui, sans-serif; font-weight: 800; font-size: 1.7rem; line-height: 1.1; animation: rise 0.5s var(--ease) 0.25s both; }
.rs-sub { margin-top: 0.4rem; font-size: 0.82rem; line-height: 1.45; color: rgba(246, 241, 255, 0.72); animation: rise 0.5s var(--ease) 0.32s both; }
@keyframes rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
.rs-prize { margin-top: 1.1rem; padding: 0.8rem 1rem; border-radius: 1.1rem; background: rgba(255, 255, 255, 0.06); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.1); animation: rise 0.5s var(--ease) 0.4s both; }
.cap { font-size: 0.58rem; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; color: rgba(246, 241, 255, 0.55); }
.nm { margin-top: 0.25rem; font-family: 'Sora', system-ui, sans-serif; font-weight: 700; font-size: 1.1rem; overflow-wrap: anywhere; }
.rf { margin-top: 0.25rem; font-size: 0.72rem; letter-spacing: 0.12em; color: #ffd24a; }
.rs-when { margin-top: 0.8rem; font-size: 0.72rem; color: rgba(246, 241, 255, 0.6); }
.rs-close { margin-top: 1.1rem; width: 100%; padding: 0.95rem; border-radius: 9999px; font-weight: 800; font-size: 0.95rem; color: #0b0b12; background: var(--c); box-shadow: 0 12px 30px -10px var(--c); transition: transform 0.15s var(--ease); }
.rs-close:active { transform: scale(0.97); }

.conf { position: absolute; left: 50%; top: 32%; width: 0.5rem; height: 0.9rem; margin: -0.45rem 0 0 -0.25rem; border-radius: 0.15rem; background: #ffd24a; opacity: 0; animation: burst 1.3s var(--ease) both; animation-delay: calc(0.35s + var(--d)); pointer-events: none; }
.conf[style*='--k: 1'] { background: #22c55e; }
.conf[style*='--k: 2'] { background: #ff7a1a; }
@keyframes burst { 0% { opacity: 1; transform: rotate(var(--a)) translateY(0); } 100% { opacity: 0; transform: rotate(var(--a)) translateY(-16rem) rotate(200deg); } }

.res-enter-active { transition: opacity 0.25s ease; }
.res-leave-active { transition: opacity 0.2s ease; }
.res-enter-from, .res-leave-to { opacity: 0; }

@media (prefers-reduced-motion: reduce) {
  .rs-card, .bad .rs-card, .rs-title, .rs-sub, .rs-prize { animation: none; }
  .halo, .conf { display: none; }
  .arc, .mark { animation: none; stroke-dashoffset: 0; }
}
</style>
