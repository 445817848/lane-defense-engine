// Judges a pack off the page's main thread, so the page keeps drawing while days are played.
import { loadPack } from './engine.js'
import { judge } from './judge.js'

onmessage = (e) => {
  const { n, raw, days } = e.data
  const r = loadPack(raw)
  postMessage({ n, verdict: r.ok ? judge(r.pack, days) : { verdict: 'broken', reason: 'the pack did not load', wins: 0, days } })
}
