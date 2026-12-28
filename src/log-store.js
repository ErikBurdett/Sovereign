import { readEvent, validArchive } from './records.js'
import { snapshot } from './review-data.js'
import { observe, record } from './activity.js'
import { name } from './modern.js'

function request(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
const database = 'sovereign-campaign-log'
async function connect() {
  const req = indexedDB.open(database, 1)
  req.onupgradeneeded = () => {
    const db = req.result
    db.createObjectStore('campaigns', { keyPath: 'id' })
    db.createObjectStore('events', { autoIncrement: true }).createIndex('campaign', 'campaign')
  }
  return request(req)
}

// Each game owns a chronological archive. Loading a checkpoint appends a rewind
// event to that archive so subsequent orders cannot erase the abandoned branch.
export async function openArchive(onError, onAppend) {
  const campaigns = new Map()
  const cache = new Map()
  let db, active, stop
  function failed() {
    db?.close()
    db = undefined
    onError()
  }
  try {
    db = await connect()
    db.onversionchange = failed
    for (const item of await request(db.transaction('campaigns').objectStore('campaigns').getAll()))
      if (validArchive(item)) campaigns.set(item.id, item)
  } catch {
    failed()
  }
  async function rows(id) {
    if (!cache.has(id)) {
      let data = []
      if (db)
        try {
          const index = db.transaction('events').objectStore('events').index('campaign')
          data = (await request(index.getAll(id))).map(readEvent)
        } catch {
          failed()
        }
      // Retain the live game and one other opened archive. A temporary
      // session has no backing store, so its histories must stay in RAM.
      if (db) for (const key of cache.keys()) if (key !== active && key !== id) cache.delete(key)
      cache.set(id, data)
    }
    return cache.get(id)
  }
  let pending = []
  function flush() {
    const batch = pending
    pending = []
    if (onAppend) requestAnimationFrame(onAppend)
    if (!db) return
    try {
      const tx = db.transaction(['events', 'campaigns'], 'readwrite')
      tx.onabort = failed
      const events = tx.objectStore('events')
      for (const row of batch) events.add(row)
      for (const id of new Set(batch.map((r) => r.campaign)))
        tx.objectStore('campaigns').put(campaigns.get(id))
      // Submit the whole batch before navigation can discard the page and
      // its pending success callbacks.
      tx.commit?.()
    } catch {
      failed()
    }
  }
  function push(event) {
    const row = { ...event, campaign: active, time: new Date().toISOString() }
    cache.get(active).push(row)
    campaigns.get(active).latest = row.time
    if (!pending.length) queueMicrotask(flush)
    pending.push(row)
  }
  async function attach(s, label, checkpoint = false) {
    stop?.()
    if (!s.archiveId)
      s.archiveId =
        crypto.randomUUID?.() ??
        Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) =>
          n.toString(16).padStart(8, '0'),
        ).join('')
    active = s.archiveId
    const data = await rows(active)
    // Retain abandoned orders for audit, but skip them on the playable map.
    const rewindTo = checkpoint
      ? Number.isSafeInteger(s.mapThrough) && s.mapThrough >= 0 && s.mapThrough <= data.length
        ? s.mapThrough
        : 0
      : undefined
    delete s.mapThrough
    if (!campaigns.has(active))
      campaigns.set(active, {
        id: active,
        player: s.player,
        level: s.level,
        started: new Date().toISOString(),
      })
    const meta = campaigns.get(active)
    stop = observe(s, (event) => {
      if (event.kind === 'system') meta.turnLimit = s.turnLimit
      // Attach national totals to existing records so frames and orders commit
      // together, and a checkpoint always refers to the same event indices.
      if (
        event.phase ||
        event.closedTurn ||
        (event.kind === 'order' && !event.failed) ||
        event.kind === 'admin'
      ) {
        event.frame = snapshot(s, !!(event.closedTurn || event.phase))
        const row = event.frame.board.find((r) => r.p === s.player)
        meta.score = {
          ...row,
          turn: s.turn,
          winner: s.outcome?.winner,
          rank: event.frame.board.indexOf(row) + 1,
          sandbox: s.sandbox,
        }
      }
      push(event)
    })
    if (!data.length) {
      const imported = s.turn > 1 || s.feed.length > 1
      for (const e of [...s.feed].reverse()) push({ kind: 'report', ...e, imported })
      if (imported)
        record(
          s,
          'system',
          'Imported the surviving situation reports. Earlier interactions are unavailable.',
        )
    }
    record(s, 'system', label + ' · ' + name(s.player) + ' · ' + s.level, {
      actor: s.player,
      rewindTo,
      phase: checkpoint ? 'restore' : label === 'New campaign' ? 'opening' : 'resume',
    })
  }
  async function erase(prefix, onBlocked) {
    // The origin can host other projects. Remove only this game's keys.
    const storage = localStorage
    stop?.()
    db?.close()
    db = undefined
    const deletion = indexedDB.deleteDatabase(database)
    deletion.onblocked = onBlocked
    await request(deletion)
    try {
      sessionStorage.removeItem(prefix + 'upgrade')
    } catch {}
    for (const key of ['manual', 'filters', 'recovery', 'auto']) storage.removeItem(prefix + key)
  }
  return {
    erase,
    attach,
    rows,
    campaigns,
    get active() {
      return active
    },
    get persistent() {
      return !!db
    },
    current: () => cache.get(active),
  }
}
