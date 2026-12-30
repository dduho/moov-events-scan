'use strict'
// Proxy interne vers moov-events : ce backend ne touche jamais la base de
// donnees des tickets directement, il delegue toute la logique de validation
// (signature QR, lookup, consommation atomique) a moov-events, qui reste la
// seule source de verite. Le prod et le test de moov-events ecoutent sur des
// ports differents (voir .env.example), tous deux joignables en local.

function baseUrlFor(env) {
  return env === 'test'
    ? (process.env.MOOV_EVENTS_INTERNAL_URL_TEST || 'http://localhost:3310')
    : (process.env.MOOV_EVENTS_INTERNAL_URL || 'http://localhost:3210')
}

/**
 * @param {{ code: string, payload: string, confirm?: boolean, env?: 'prod'|'test' }} params
 * @returns {Promise<object>} la reponse telle que renvoyee par
 *   moov-events (voir backend/src/routes/internal.js:/scan/validate). Sans
 *   `confirm`, la reponse peut etre 'pending_confirm' (rien consomme, voir
 *   doc de resolveAndConsume cote moov-events) : le controleur doit rappeler
 *   avec confirm:true apres validation dans la modale (ScannerView.vue).
 */
async function validateScan({ code, payload, confirm, deviceId, env }) {
  const secret = process.env.SCAN_SERVICE_SECRET
  if (!secret) throw new Error('SCAN_SERVICE_SECRET non configure')

  const res = await fetch(`${baseUrlFor(env)}/internal/scan/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-scan-secret': secret },
    body: JSON.stringify({ code, payload, confirm: !!confirm, deviceId }),
  })
  const data = await res.json().catch(() => ({}))
  if (res.status >= 500) {
    throw new Error(data.result === 'error' ? 'moov-events indisponible' : `HTTP ${res.status}`)
  }
  return data
}

/**
 * Alternative au scan QR : validation par le code serie a 8 chiffres saisi a
 * la main par le controleur (voir CodeEntry manuel dans ScannerView.vue).
 * @param {{ code: string, serialCode: string, confirm?: boolean, env?: 'prod'|'test' }} params
 * @returns {Promise<object>} la reponse telle que renvoyee par
 *   moov-events (voir backend/src/routes/internal.js:/scan/validate-serial)
 */
async function validateSerial({ code, serialCode, confirm, deviceId, env }) {
  const secret = process.env.SCAN_SERVICE_SECRET
  if (!secret) throw new Error('SCAN_SERVICE_SECRET non configure')

  const res = await fetch(`${baseUrlFor(env)}/internal/scan/validate-serial`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-scan-secret': secret },
    body: JSON.stringify({ code, serialCode, confirm: !!confirm, deviceId }),
  })
  const data = await res.json().catch(() => ({}))
  if (res.status >= 500) {
    throw new Error(data.result === 'error' ? 'moov-events indisponible' : `HTTP ${res.status}`)
  }
  return data
}

/**
 * Remise d'un lot du jeu concours par son code de retrait (meme flux en deux
 * temps que les tickets : apercu, puis confirm:true).
 * @param {{ code: string, couponCode: string, confirm?: boolean, env?: 'prod'|'test' }} params
 */
async function validateCoupon({ code, couponCode, confirm, deviceId, env }) {
  const secret = process.env.SCAN_SERVICE_SECRET
  if (!secret) throw new Error('SCAN_SERVICE_SECRET non configure')

  const res = await fetch(`${baseUrlFor(env)}/internal/scan/validate-coupon`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-scan-secret': secret },
    body: JSON.stringify({ code, couponCode, confirm: !!confirm, deviceId }),
  })
  const data = await res.json().catch(() => ({}))
  if (res.status >= 500) {
    throw new Error(data.result === 'error' ? 'moov-events indisponible' : `HTTP ${res.status}`)
  }
  return data
}

/**
 * Le controleur a annule la confirmation (ticket propose par erreur, mauvaise
 * manipulation...) : rien n'a jamais ete consomme, simple trace d'audit.
 * @param {{ code: string, ticket?: object, env?: 'prod'|'test' }} params
 */
async function cancelScan({ code, ticket, env }) {
  const secret = process.env.SCAN_SERVICE_SECRET
  if (!secret) throw new Error('SCAN_SERVICE_SECRET non configure')

  const res = await fetch(`${baseUrlFor(env)}/internal/scan/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-scan-secret': secret },
    body: JSON.stringify({ code, ticket }),
  })
  const data = await res.json().catch(() => ({}))
  if (res.status >= 500) throw new Error('moov-events indisponible')
  return data
}

/**
 * Infos de l'evenement associe a un code d'acces (nom affiche dans l'en-tete
 * du scanner, voir ScannerView.vue), et historique persistant des scans
 * effectues avec ce code (survit a un rechargement de page).
 * @param {{ code: string, env?: 'prod'|'test' }} params
 */
async function getAccessCodeInfo({ code, env }) {
  const secret = process.env.SCAN_SERVICE_SECRET
  if (!secret) throw new Error('SCAN_SERVICE_SECRET non configure')

  const url = new URL(`${baseUrlFor(env)}/internal/scan/access-code-info`)
  url.searchParams.set('code', code)
  const res = await fetch(url, { headers: { 'x-scan-secret': secret } })
  const data = await res.json().catch(() => ({}))
  if (res.status >= 500) throw new Error('moov-events indisponible')
  return data
}

/**
 * @param {{ code: string, page?: number, pageSize?: number, env?: 'prod'|'test' }} params
 */
async function getScanHistory({ code, page, pageSize, q, env }) {
  const secret = process.env.SCAN_SERVICE_SECRET
  if (!secret) throw new Error('SCAN_SERVICE_SECRET non configure')

  const url = new URL(`${baseUrlFor(env)}/internal/scan/history`)
  url.searchParams.set('code', code)
  if (page) url.searchParams.set('page', page)
  if (pageSize) url.searchParams.set('pageSize', pageSize)
  if (q) url.searchParams.set('q', String(q).slice(0, 40))
  const res = await fetch(url, { headers: { 'x-scan-secret': secret } })
  const data = await res.json().catch(() => ({}))
  if (res.status >= 500) throw new Error('moov-events indisponible')
  return data
}

/** Takes, keeps ('open') or frees ('close') an access code for one phone. */
async function scanSession({ code, deviceId, action, env }) {
  const secret = process.env.SCAN_SERVICE_SECRET
  if (!secret) throw new Error('SCAN_SERVICE_SECRET non configure')

  const res = await fetch(`${baseUrlFor(env)}/internal/scan/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-scan-secret': secret },
    body: JSON.stringify({ code, deviceId, action }),
  })
  if (res.status >= 500) throw new Error('moov-events indisponible')
  return res.json()
}

module.exports = { scanSession, validateScan, validateSerial, validateCoupon, cancelScan, getAccessCodeInfo, getScanHistory }
