import { performance } from 'node:perf_hooks'
import { cpus, platform } from 'node:os'
import process from 'node:process'
import { createNumberFormatter, formatNumber } from '@zby/intl'

const iterations = 10000
const warmupIterations = 1000
const rounds = 5
const options = { maximumFractionDigits: 6 }
const configurations = ['zh-CN', 'en-US', 'vi-VN', 'my-MM'].flatMap((locale) =>
  ['CNY', 'USD', 'VND', 'MMK'].map((currency) => ({
    locale,
    options: { style: 'currency', currency },
  })),
)
const native = new Intl.NumberFormat('zh-CN', options)
let checksum = 0

const workloads = [
  ['native construction only', (count) => {
    let formatter
    for (let index = 0; index < count; index++) {
      formatter = new Intl.NumberFormat('zh-CN', options)
    }
    return formatter.resolvedOptions().locale.length
  }],
  ['native format only (prebuilt)', (count) => {
    let length = 0
    for (let index = 0; index < count; index++) {
      length += native.format(index + 0.123456).length
    }
    return length
  }],
  ['convenience: one configuration', (count) => {
    let length = 0
    for (let index = 0; index < count; index++) {
      length += formatNumber('zh-CN', index + 0.123456, options).length
    }
    return length
  }],
  ['explicit: one configuration', (count) => {
    const format = createNumberFormatter('zh-CN', options)
    let length = 0
    for (let index = 0; index < count; index++) {
      length += format(index + 0.123456).length
    }
    return length
  }],
  ['convenience: mixed locales/currencies', (count) => {
    let length = 0
    for (let index = 0; index < count; index++) {
      const config = configurations[index % configurations.length]
      length += formatNumber(config.locale, index + 0.123456, config.options).length
    }
    return length
  }],
  ['explicit: mixed locales/currencies', (count) => {
    const formatters = configurations.map((config) => createNumberFormatter(config.locale, config.options))
    let length = 0
    for (let index = 0; index < count; index++) {
      length += formatters[index % formatters.length](index + 0.123456).length
    }
    return length
  }],
]

// Warm every workload before measurement, then rotate order across rounds.
for (const [, run] of workloads) {
  checksum += run(warmupIterations)
}

const samples = workloads.map(() => [])
for (let round = 0; round < rounds; round++) {
  for (let offset = 0; offset < workloads.length; offset++) {
    const index = (round + offset) % workloads.length
    const start = performance.now()
    checksum += workloads[index][1](iterations)
    samples[index].push(performance.now() - start)
  }
}

console.log({
  node: process.version,
  v8: process.versions.v8,
  icu: process.versions.icu,
  platform: platform(),
  cpu: cpus()[0]?.model,
  iterations,
  warmupIterations,
  rounds,
  mixedConfigurations: configurations.length,
})
console.table(workloads.map(([name], index) => {
  const sorted = [...samples[index]].sort((left, right) => left - right)
  return {
    workload: name,
    'median ms': sorted[Math.floor(rounds / 2)].toFixed(2),
    'min ms': sorted[0].toFixed(2),
    'max ms': sorted.at(-1).toFixed(2),
  }
}))
console.log('Explicit workloads include initial construction (1 or 16 formatters) on every run.')
console.log('Construction-only timing includes one final resolvedOptions call to consume the last instance.')
console.log('These are formatting-layer measurements, not full-page speedups. Checksum:', checksum)
