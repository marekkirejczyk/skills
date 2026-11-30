// Summarise every run in runs/ into results.json and a markdown table.
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const BENCH = dirname(fileURLToPath(import.meta.url))
const RUNS = join(BENCH, 'runs')

function parseRun(name) {
  const dir = join(RUNS, name)
  const events = readFileSync(join(dir, 'transcript.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
  const result = events.find((e) => e.type === 'result') || {}
  const tools = {}
  const filesRead = new Set()
  let linesRead = 0 // every line of tool output the agent took in (Read, cat, grep...)
  let firstEditTurn = null
  let turn = 0
  for (const e of events) {
    if (e.type !== 'assistant') continue
    turn++
    for (const c of e.message?.content || []) {
      if (c.type !== 'tool_use') continue
      tools[c.name] = (tools[c.name] || 0) + 1
      if (c.name === 'Read') filesRead.add(c.input.file_path)
      if ((c.name === 'Edit' || c.name === 'Write' || c.name === 'MultiEdit') && firstEditTurn === null) firstEditTurn = turn
    }
  }
  for (const e of events) {
    if (e.type !== 'user') continue
    for (const c of e.message?.content || []) {
      if (c.type !== 'tool_result') continue
      const text = typeof c.content === 'string' ? c.content : (c.content || []).map((x) => x.text || '').join('\n')
      linesRead += text.split('\n').length
    }
  }
  const acceptance = readFileSync(join(dir, 'acceptance.txt'), 'utf8')
  const own = readFileSync(join(dir, 'own-tests.txt'), 'utf8')
  const num = (re, s) => Number((s.match(re) || [])[1] || 0)
  const usage = result.usage || {}
  // Lines added or removed under src/: how much production code the feature had to touch.
  let srcFile = false
  const srcFiles = new Set()
  let srcLinesChanged = 0
  for (const line of readFileSync(join(dir, 'diff.patch'), 'utf8').split('\n')) {
    const header = line.match(/^diff --git a\/(\S+)/)
    if (header) { srcFile = header[1].startsWith('src/'); if (srcFile) srcFiles.add(header[1]); continue }
    if (srcFile && /^[+-]/.test(line) && !/^(\+\+\+|---) /.test(line)) srcLinesChanged++
  }
  return {
    run: name,
    arm: name.split('-')[0],
    acceptancePass: num(/# pass (\d+)/, acceptance),
    acceptanceFail: num(/# fail (\d+)/, acceptance),
    ownPass: num(/# pass (\d+)/, own),
    ownFail: num(/# fail (\d+)/, own),
    ownSuiteSeconds: Number((own.match(/real\s+(\d+)m([\d.]+)s/) || []).slice(1).reduce((m, s, i) => i === 0 ? Number(s) * 60 : m + Number(s), 0)),
    turns: result.num_turns,
    costUsd: result.total_cost_usd,
    durationSeconds: Math.round((result.duration_ms || 0) / 1000),
    inputTokens: (usage.input_tokens || 0) + (usage.cache_read_input_tokens || 0) + (usage.cache_creation_input_tokens || 0),
    outputTokens: usage.output_tokens || 0,
    toolCalls: Object.values(tools).reduce((a, b) => a + b, 0),
    tools,
    filesRead: filesRead.size,
    linesRead,
    firstEditTurn,
    srcFilesChanged: srcFiles.size,
    srcLinesChanged,
    filesChanged: readFileSync(join(dir, 'diff-stat.txt'), 'utf8').trim().split('\n').length - 1,
  }
}

const runs = readdirSync(RUNS).filter((n) => existsSync(join(RUNS, n, 'transcript.jsonl'))).sort().map(parseRun)
writeFileSync(join(BENCH, 'results.json'), JSON.stringify(runs, null, 2) + '\n')

const cols = ['run', 'acceptancePass', 'ownPass', 'ownFail', 'turns', 'toolCalls', 'linesRead', 'inputTokens', 'outputTokens', 'costUsd', 'durationSeconds', 'srcFilesChanged', 'srcLinesChanged', 'filesChanged', 'ownSuiteSeconds']
const table = ['| ' + cols.join(' | ') + ' |', '|' + cols.map(() => '---').join('|') + '|']
for (const r of runs) table.push('| ' + cols.map((c) => typeof r[c] === 'number' && !Number.isInteger(r[c]) ? r[c].toFixed(2) : r[c]).join(' | ') + ' |')

const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
const arms = [...new Set(runs.map((r) => r.arm))]
const summaryCols = ['acceptancePass', 'srcFilesChanged', 'srcLinesChanged', 'turns', 'toolCalls', 'linesRead', 'inputTokens', 'outputTokens', 'costUsd', 'durationSeconds']
table.push('', '| arm (median) | ' + summaryCols.join(' | ') + ' |', '|---|' + summaryCols.map(() => '---').join('|') + '|')
for (const a of arms) {
  const rs = runs.filter((r) => r.arm === a)
  table.push(`| ${a} (n=${rs.length}) | ` + summaryCols.map((c) => { const v = median(rs.map((r) => r[c] || 0)); return Number.isInteger(v) ? v : v.toFixed(2) }).join(' | ') + ' |')
}
writeFileSync(join(BENCH, 'results.md'), table.join('\n') + '\n')
console.log(table.join('\n'))
