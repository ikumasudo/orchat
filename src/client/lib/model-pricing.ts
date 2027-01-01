import type { ORModel } from '../../shared/types.js'
import { DEFAULT_SETTINGS } from './settings.js'

const usd = new Intl.NumberFormat('ja-JP', { maximumSignificantDigits: 10 })

// /models は 1 トークン当たりの米ドル。未掲載と 0 ドルは区別する。
function perMillion(raw: unknown): string {
  if (typeof raw !== 'string' || !/^\d+(?:\.\d+)?$/.test(raw)) return '不明'
  const value = Number(raw) * 1_000_000
  if (!Number.isFinite(value) || (value === 0 && /[1-9]/.test(raw))) return '不明'
  return '$' + usd.format(value)
}

export function modelRates(id: string, pricing?: ORModel['pricing']): string[] {
  if (id === DEFAULT_SETTINGS.model) return ['選択されたモデルの単価を適用']
  const lines = [`入力 ${perMillion(pricing?.prompt)} / 出力 ${perMillion(pricing?.completion)}`]
  if (!pricing?.overrides?.length) return lines

  // 入力長だけで決まらない料金を一律の段階料金として見せない。
  const tiers = new Map<number, string>()
  for (const rule of pricing.overrides) {
    const min = rule?.min_prompt_tokens
    if (typeof min !== 'number' || !Number.isSafeInteger(min) || min < 0 || tiers.has(min)
      || Object.keys(rule).some((key) => key.startsWith('utc_') || key === 'min_unit_index')) {
      return [...lines, '条件により単価が変わります']
    }
    const input = perMillion('prompt' in rule ? rule.prompt : pricing.prompt)
    const output = perMillion('completion' in rule ? rule.completion : pricing.completion)
    tiers.set(min, `入力 ${min.toLocaleString('ja-JP')} 超：${input} / ${output}`)
  }
  return [...lines, ...[...tiers].sort(([a], [b]) => a - b).map(([, line]) => line)]
}
