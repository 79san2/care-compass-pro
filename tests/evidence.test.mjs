import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { consult } from '../engine/consult.mjs';
import { selectEvidence } from '../engine/evidence.mjs';

const evidence = JSON.parse(readFileSync(new URL('../knowledge/evidence.json', import.meta.url)));
const ids = (question, history = []) => selectEvidence(evidence.records, question, history).map(row => row.id);

const clothingSources = ['nice-ng11', 'kr-pbs-clothing-2018'];

test('everyday descriptions of tearing clothing retrieve the functional assessment guideline', () => {
  for (const question of [
    '옷을 찢어요', '옷찢기 지원 어려움', '셔츠 소매를 자꾸 뜯어요',
    '산책 후 활동실에 들어올 때 옷을 찢어요', '옷을 찢는다고 산책을 줄여야 할까요?',
  ]) {
    assert.deepEqual(ids(question), clothingSources, question);
  }
});

test('other observable actions retrieve a guideline, and supplies and ambiguous distress do not', () => {
  for (const question of ['교구를 부숴요', '물건을 던져요', '소리를 질러요']) {
    assert.deepEqual(ids(question), ['nice-ng11'], question);
  }
  for (const question of ['침을 뱉어요', '침을 자꾸 뱉어요']) {
    assert.deepEqual(ids(question), ['nice-ng11', 'jp-spitting-2020', 'spitting-failed-2007'], question);
  }
  for (const question of ['아침에 침대를 정리해요', '팀장이 활동실 물품 구입을 지원해 주세요', '프린터 고장', '너무 힘들어요']) {
    assert.deepEqual(ids(question), [], question);
  }
});

test('explicit service eligibility and workforce questions still retrieve their own sources', () => {
  const eligibility = '통합돌봄 지원 대상과 법적 근거는?';
  assert.deepEqual(ids(eligibility), ['kr-law-29-3', 'kr-rule-19-3']);
  assert.deepEqual(ids('팀원이 지쳤어요'), ['nice-staff-supervision', 'burnout-review-2025']);
  assert.deepEqual(ids('옷을 찢어요', [eligibility]), clothingSources);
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
    assert.deepEqual(input.evidence.map(item => item.id), clothingSources);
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

test('follow-ups keep sleep, gastrointestinal discomfort and clothing observations distinct', () => {
  const sleep = ids('그때는 어떻게 지원하죠?', ['이용인이 잠을 설친 날 과제 요구 중 때려요.']);
  assert.ok(sleep.includes('sleep-aggression-case-1995'));
  assert.ok(sleep.includes('sleep-challenging-review-2025'));
  const followUp = ids('식후에 배가 빵빵하고 밤에 자주 깨요.', ['이용인이 옷을 찢어요.']);
  for (const id of ['health-setting-events-2010', 'sleep-challenging-review-2025', ...clothingSources]) {
    assert.ok(followUp.includes(id), id);
  }
  assert.ok(!followUp.includes('nice-staff-supervision'));
  assert.ok(!followUp.includes('pbs-protocol-2014'));
});

test('direct assessment, workforce and training requests still match topical research', () => {
  assert.ok(ids('기능평가 방법이 궁금합니다.').includes('nice-ng11'));
  assert.ok(ids('팀 내 소통에 어려움이 있어요.').includes('meaningful-interaction-2021'));
  assert.ok(ids('직원의 소진과 매뉴얼 교육').includes('kr-staff-needs-review-2024'));
  assert.ok(ids('불안인지 통증인지 어떻게 볼까요?').includes('anxiety-clasp-id-2024'));
  assert.ok(ids('PBS 교육을 받았는데 효과가 없어요.').includes('pbs-adults-2020'));
  assert.ok(ids('매뉴얼을 실습교육에 사용하고 싶어요.').includes('ggwf-2017'));
});
