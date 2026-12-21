import assert from 'node:assert/strict';
import test from 'node:test';
import { buildReport } from '../service/breakdown.ts';

function report(overrides = {}, hostLimit) {
  const usage = {
    source: 'opencode',
    model: 'openai/gpt-6.3-astra',
    catalogLimit: null,
    compaction: { tokens: 32_000 },
    turns: [{ context: 162_290, output: 800, cacheRead: 120_000 }],
    firstUserMessageChars: 0,
    toolCalls: [],
    messageChars: { user: 0, text: 0, notices: 0, reasoning: 0, toolCalls: 0 },
    lastTurnAt: null,
    cacheTtlMs: null,
    ...overrides,
  };
  return buildReport(usage, [], [], usage.model, hostLimit);
}

test('Astra uses its full scale and its smaller input budget without a local catalog', () => {
  for (const model of ['openai/gpt-6.3-astra', 'openai/gpt-6.3-astra-fast']) {
    const result = report({ model });
    assert.equal(result.limit, 400_000);
    assert.equal(result.compaction.threshold, 240_000);
    assert.equal(result.compaction.buffer, 32_000);
    assert.equal(result.compaction.threshold / result.limit, 0.6);
  }
});

test('the session window supersedes a larger public catalog for Astra', () => {
  const result = report({ catalogLimit: 1_050_000, catalogInput: 922_000 }, 400_000);
  assert.equal(result.limit, 400_000);
  assert.equal(result.compaction.threshold, 240_000);
});

test('percentage reserves apply to the input window', () => {
  assert.equal(report({ compaction: { share: 0.4, min: 0 } }).compaction.threshold, 163_200);
});

test('catalog limits take precedence over fallbacks and input is capped at context', () => {
  assert.equal(report({ catalogLimit: 500_000, catalogInput: 360_000 }).compaction.threshold, 328_000);
  assert.equal(report({ catalogLimit: 250_000, catalogInput: 300_000 }).compaction.threshold, 218_000);
});

test('other providers and Claude Code keep their own windows', () => {
  assert.equal(report({ model: 'other/gpt-6.3-astra' }).limit, 200_000);
  assert.equal(report({ model: 'other/model' }, 500_000).compaction.threshold, 468_000);
  assert.equal(report({ source: 'claude-code', model: 'claude-sonnet-5-5', compaction: { tokens: 33_000 } }, 400_000).compaction.threshold, 967_000);
});
