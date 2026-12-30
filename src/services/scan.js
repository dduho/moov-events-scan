// Meme correctif que moov-events/src/services/auth.js : deduit le bon
// backend (test vs prod) du chemin de deploiement reel plutot que de
// dependre d'un VITE_SCAN_URL absent en pratique (aucun .env.test/.env.prod
// pour ce frontend), qui faisait sinon toujours retomber sur le backend PROD
// meme depuis la page test.
const _appBase = import.meta.env.BASE_URL || '/'
const _defaultApiPath = _appBase.startsWith('/moov-events-scan-test') ? '/api/moov-events-scan-test' : '/api/moov-events-scan'
const _rawBaseUrl = import.meta.env.VITE_SCAN_URL || _defaultApiPath
const BASE_URL = _rawBaseUrl.startsWith('/') ? window.location.origin + _rawBaseUrl : _rawBaseUrl

// Bug reel constate : ce backend ne transmettait jamais quel moov-events
// (test ou prod) interroger, moovEventsClient.js#baseUrlFor y defaut
// systematiquement sur PROD (voir sa doc). Un code d'acces/ticket cree sur
// l'instance test de moov-events etait donc introuvable ("code d'acces
// invalide") des que la validation passait par le backend PROD de
// moov-events, meme scanne depuis moov-events-scan-test. ENV derive du meme
// chemin de deploiement que BASE_URL ci-dessus (meme principe que
// moov-events/src/services/auth.js).
const ENV = _appBase.startsWith('/moov-events-scan-test') ? 'test' : 'prod'

// Identifies this phone: an access code can only be used by one phone at a time.
const DEVICE_KEY = 'moov-events-scan_device'
const DEVICE_ID = (() => {
  const fresh = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
  try {
    const known = localStorage.getItem(DEVICE_KEY)
    if (known) return known
    localStorage.setItem(DEVICE_KEY, fresh)
  } catch { /* storage unavailable: valid for this page only */ }
  return fresh
})()

export const SESSION_ERRORS = {
  busy: 'Ce code est déjà utilisé sur un autre téléphone. Déconnectez-le d\'abord, ou prenez un autre code.',
  invalid: 'Code d\'accès inconnu ou révoqué.',
}

const CODE_KEY = 'moov-events-scan_code'

// The phone stays logged in until the controller logs out, even once the browser is closed.
export function getStoredCode() {
  try { return localStorage.getItem(CODE_KEY) || '' } catch { return '' }
}
export function storeCode(code) {
  try { localStorage.setItem(CODE_KEY, code) } catch { /* storage unavailable */ }
}
export function clearStoredCode() {
  try { localStorage.removeItem(CODE_KEY) } catch { /* storage unavailable */ }
}

/**
 * Sans `confirm` (par defaut), identifie le ticket SANS le consommer : la
 * reponse peut etre 'pending_confirm' (ticket par ailleurs valide, en attente
 * de validation explicite du controleur dans la modale de confirmation, voir
 * ScannerView.vue). Il faut alors rappeler avec confirm:true pour consommer
 * reellement, une fois le controleur satisfait des details affiches.
 * Demande explicite : eviter qu'une simple erreur de manipulation (mauvais
 * ticket, scan accidentel) ne consomme un ticket sans confirmation humaine.
 * @returns {Promise<{ result: string, ticket?: object, consumedAt?: string }>}
 */
export async function validateScan(code, payload, confirm = false) {
  const res = await fetch(`${BASE_URL}/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, payload, confirm, deviceId: DEVICE_ID, env: ENV }),
  })
  const data = await res.json().catch(() => ({}))
  if (res.status >= 500) throw new Error('Service de validation indisponible.')
  return data
}

/**
 * Alternative au scan QR : validation par le code serie a 8 chiffres saisi a
 * la main (achat USSD, ou QR illisible/perdu). Meme flux de confirmation en
 * deux temps que validateScan ci-dessus.
 * @returns {Promise<{ result: string, ticket?: object, consumedAt?: string }>}
 */
export async function validateSerial(code, serialCode, confirm = false) {
  const res = await fetch(`${BASE_URL}/validate-serial`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, serialCode, confirm, deviceId: DEVICE_ID, env: ENV }),
  })
  const data = await res.json().catch(() => ({}))
  if (res.status >= 500) throw new Error('Service de validation indisponible.')
  return data
}

/**
 * Remise d'un lot du jeu concours par son code de retrait (ex. BBR-AB12CD).
 * Meme flux de confirmation en deux temps que validateScan.
 * @returns {Promise<{ result: string, ticket?: object }>}
 */
export async function validateCoupon(code, couponCode, confirm = false) {
  const res = await fetch(`${BASE_URL}/validate-coupon`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, couponCode, confirm, deviceId: DEVICE_ID, env: ENV }),
  })
  const data = await res.json().catch(() => ({}))
  if (res.status >= 500) throw new Error('Service de validation indisponible.')
  return data
}

/**
 * Le controleur a annule la confirmation (mauvais ticket, erreur de
 * manipulation...) : rien n'a jamais ete consomme, simple trace d'audit.
 * Best-effort : une erreur reseau ici ne doit jamais bloquer le controleur.
 */
export async function cancelScan(code, ticket) {
  try {
    await fetch(`${BASE_URL}/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, ticket, env: ENV }),
    })
  } catch { /* audit uniquement, jamais bloquant */ }
}

const sessionBody = (code, action) => JSON.stringify({ code, action, deviceId: DEVICE_ID, env: ENV })

/**
 * Takes the code for this phone, or confirms it still holds it.
 * Throws when the service cannot be reached (nothing is known about the code then).
 * @returns {Promise<{ ok: boolean, reason?: 'invalid'|'busy', eventTitle?: string, counts?: object }>}
 */
export async function openSession(code) {
  const res = await fetch(`${BASE_URL}/session`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: sessionBody(code, 'open'),
  })
  const data = await res.json()
  if (!res.ok || typeof data.ok !== 'boolean') throw new Error('Service indisponible.')
  return data
}

/** Frees the code for another phone. */
export function closeSession(code) {
  fetch(`${BASE_URL}/session`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: sessionBody(code, 'close'), keepalive: true,
  }).catch(() => {})
}

/**
 * Historique persistant des scans effectues avec ce code d'acces (survit a
 * un rechargement de page, contrairement aux compteurs de session).
 * @returns {Promise<{ ok: boolean, items?: object[], total?: number, page?: number, pageSize?: number }>}
 */
export async function getScanHistory(code, page = 1, pageSize = 20, q = '') {
  const url = new URL(`${BASE_URL}/history`)
  url.searchParams.set('code', code)
  url.searchParams.set('page', page)
  url.searchParams.set('pageSize', pageSize)
  if (q) url.searchParams.set('q', q)
  url.searchParams.set('env', ENV)
  const res = await fetch(url)
  return res.json().catch(() => ({ ok: false }))
}
