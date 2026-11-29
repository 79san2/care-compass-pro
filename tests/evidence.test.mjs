import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { consult } from '../engine/consult.mjs';
import { selectEvidence } from '../engine/evidence.mjs';

const evidence = JSON.parse(readFileSync(new URL('../knowledge/evidence.json', import.meta.url)));
const ids = (question, history = []) => selectEvidence(evidence.records, question, history).map(row => row.id);

test('everyday descriptions of tearing clothing retrieve the functional assessment guideline', () => {
  for (const question of [
    '옷을 찢어요', '옷찢기 지원 어려움', '셔츠 소매를 자꾸 뜯어요',
    '산책 후 활동실에 들어올 때 옷을 찢어요', '옷을 찢는다고 산책을 줄여야 할까요?',
  ]) {
    assert.deepEqual(ids(question), ['nice-ng11'], question);
  }
});

test('other observable actions retrieve a guideline, and supplies and ambiguous distress do not', () => {
  for (const question of ['교구를 부숴요', '물건을 던져요', '침을 뱉어요', '소리를 질러요']) {
    assert.deepEqual(ids(question), ['nice-ng11'], question);
  }
  for (const question of ['팀장이 활동실 물품 구입을 지원해 주세요', '프린터 고장', '너무 힘들어요']) {
    assert.deepEqual(ids(question), [], question);
  }
});

test('explicit service eligibility and workforce questions still retrieve their own sources', () => {
  const eligibility = '통합돌봄 지원 대상과 법적 근거는?';
  assert.deepEqual(ids(eligibility), ['kr-law-29-3', 'kr-rule-19-3']);
  assert.deepEqual(ids('팀원이 지쳤어요'), ['nice-staff-supervision', 'burnout-review-2025']);
  assert.deepEqual(ids('옷을 찢어요', [eligibility]), ['nice-ng11']);
});

test('draft and review retain the relevant case material when preparing a team handoff', async () => {
  const history = [
    { role: 'user', content: '옷을 찢어요' },
    { role: 'assistant', content: '최근 한 번은 어떤 장면이었나요?' },
    { role: 'user', content: '산책하고 돌아온 직후였어요.' },
    { role: 'assistant', content: '다음에 돌아올 때의 모습도 살펴보세요.' },
  ];
  // Exercise exactly the shortcut that the mobile form will submit.
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const [, question] = html.match(/data-prompt="([^"]+)">팀원에게 전달할 자문</u);
  let passes = 0;
  const result = await consult({ question, history, evidence, policy: {}, generate: async ([system, payload]) => {
    const input = JSON.parse(payload.content);
    assert.deepEqual(input.history, history);
    assert.deepEqual(input.evidence.map(item => item.id), ['nice-ng11']);
    assert.match(system.content, /## 팀원에게 전달할 자문/);
    assert.match(system.content, /## 다음 슈퍼비전에서 확인할 점/);
    passes++;
    return '관찰 조건을 비교해 보세요. [근거:nice-ng11]';
  }});
  assert.equal(passes, 2);
  assert.deepEqual(result.citedEvidenceIds, ['nice-ng11']);
  const [source] = result.evidence;
  assert.match(source.url, /#page=19$/);
  assert.equal(source.design, '공식 전문지침');
  for (const field of ['sections', 'summary', 'limitations']) assert.ok(source[field]);
});
