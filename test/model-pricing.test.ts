import test from 'node:test'
import assert from 'node:assert/strict'
import { modelRates } from '../src/client/lib/model-pricing.ts'

test('入力と出力を別々に 100 万トークン当たりの USD に直す', () => {
  assert.deepEqual(modelRates('a', { prompt: '0.00000003', completion: '0.0000012' }), ['入力 $0.03 / 出力 $1.2'])
  assert.deepEqual(modelRates('a', { prompt: '0', completion: '0.0000000001' }), ['入力 $0 / 出力 $0.0001'])
})

test('欠損、不正値、ルーターの番兵値を無料として表示しない', () => {
  assert.deepEqual(modelRates('openrouter/auto', { prompt: '-1', completion: '-1' }), ['選択されたモデルの単価を適用'])
  assert.deepEqual(modelRates('a'), ['入力 不明 / 出力 不明'])
  for (const prompt of ['', '  ', '-1', 'NaN', '0.1USD', 'Infinity', '0x1']) {
    assert.deepEqual(modelRates('a', { prompt, completion: '0' }), ['入力 不明 / 出力 $0'])
  }
})

test('長文の単価はしきい値の昇順、未指定項目は基本単価を継承する', () => {
  const pricing = {
    prompt: '0.00000003', completion: '0.00000013',
    overrides: [
      { min_prompt_tokens: 256000, completion: '0.0000008' },
      { min_prompt_tokens: 32000, prompt: '0.0000001', completion: '0.0000004' },
    ],
  }
  assert.deepEqual(modelRates('a', pricing), [
    '入力 $0.03 / 出力 $0.13',
    '入力 32,000 超：$0.1 / $0.4',
    '入力 256,000 超：$0.03 / $0.8',
  ])
  assert.equal(pricing.overrides[0].min_prompt_tokens, 256000)
})

test('時間帯や従量の条件を長文の単価と混同しない', () => {
  const pricing = { prompt: '0.000001', completion: '0.000002' }
  for (const rule of [{ utc_start: '10:00' }, { min_unit_index: 500 }, { min_prompt_tokens: 5, utc_end: '08:00' }]) {
    assert.deepEqual(modelRates('a', { ...pricing, overrides: [rule] }), [
      '入力 $1 / 出力 $2', '条件により単価が変わります',
    ])
  }
})
