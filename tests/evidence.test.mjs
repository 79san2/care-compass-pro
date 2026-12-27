import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { consult } from '../engine/consult.mjs';
import { selectEvidence } from '../engine/evidence.mjs';

const evidence = JSON.parse(readFileSync(new URL('../knowledge/evidence.json', import.meta.url)));
const ids = (question, history = []) => selectEvidence(evidence.records, question, history).map(row => row.id);

const clothingSources = ['nice-ng11', 'kr-pbs-clothing-2018', 'jp-casereview-2019', 'jp-clothing-gunma', 'clothing-clinical-2021'];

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
    const result = ids(question);
    assert.ok(result.includes('nice-ng11'), question);
    assert.ok(result.includes(question.includes('소리') ? 'jp-loud-2012' : 'jp-casereview-2019'));
    assert.ok(!result.includes('kr-pbs-clothing-2018'));

  }
  for (const question of ['침을 뱉어요', '침을 자꾸 뱉어요']) {
    assert.deepEqual(ids(question), ['nice-ng11', 'jp-spitting-2020', 'spitting-failed-2007', 'jp-spit-home-2012'], question);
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

test('everyday observations lead to direct studies, including failures and transfer outcomes', () => {
  const prompts = [
    ['유리창을 깨요','jp-glass-community'],
    ['밖으로 뛰쳐나가요','elopement-review-2017'],
    ['같은 질문을 계속 해요','speech-turntaking-2013'],
    ['이동을 거부해요','transition-meta-2026'],
    ['방을 옮길 때 머리를 벽에 박아요','transitions-sib-2001'],
    ['종이를 입에 넣어요','pica-series-2025'],
    ['교구를 씹어 먹어요','pica-participation-2022'],
    ['자기 손을 깨물어요','kr-pbs-selfinjury-2024'],
    ['기다리면서 직원을 꼬집어요','jp-casereview-2019'],
    ['직원을 때려요','multi-function-1994'],
    ['팀원이 다쳤어요','kr-staff-emotions-2025'],
  ];
  for (const [q, id] of prompts) {
    assert.ok(ids(q).includes(id), q + ' → ' + id);
    assert.ok(!ids(q).includes('kr-pbs-clothing-2018'));
  }
  assert.ok(ids('그때는요?', ['교구를 삼켜요']).includes('pica-series-2025'));
  assert.ok(!ids('다른 이용인은 침을 뱉어요', ['옷을 찢어요']).includes('kr-pbs-clothing-2018'));
});

test('the right finding follows each case, with no contamination from another participant', () => {
  for (const [q, label] of [['옷을 찢어요', 'D'],['교구를 던져요','C'],['직원 지명을 반복해요','B']]) {
    const source = selectEvidence(evidence.records, q).find(r => r.id === 'jp-casereview-2019');
    assert.ok(source.sections.includes('사례 '+label));
    assert.equal(source.summary.match(/사례 [BCD]/gu)?.length, 1);
    assert.equal(source.passages, undefined);
  }
  assert.ok(!ids('이동을 거부해요').includes('jp-spitting-2020'));
  assert.ok(!ids('의복을 벗어요').includes('kr-pbs-clothing-2018'));
  assert.ok(!ids('아침에 밥을 먹어요').includes('pica-series-2025'));
  assert.ok(!ids('본인 머리를 때려요').includes('kr-pbs-aggression-2021'));
  assert.ok(!ids('기기가 파손되었습니다').includes('jp-casereview-2019'));
});

test('reviewed pages, study limits and citation links agree across both passes and the UI response', async () => {
  for (const [question,id,page,excerpt] of [
    ['PBS 교육의 실행 충실도','pbs-adults-2020',10,'3분의 1'],
    ['PBS 교육 효과','pbs-adults-2020',6,'통계적'],
    ['낮활동 참여 기회','risk-indices-2017',21,'방향'],
    ['불안인지 통증인지','anxiety-clasp-id-2024',10,'일치도'],
    ['무기력과 위축','anxiety-clasp-id-2024',8,'활력'],
    ['팀원이 다쳤어요','kr-staff-emotions-2025',16,'상해'],
  ]) {
    let passes=0;
    const result=await consult({question, evidence, policy:{}, generate:async ([,payload])=>{
      const input=JSON.parse(payload.content);
      const row=input.evidence.find(r=>r.id===id);
      assert.ok(row?.summary.includes(excerpt),question);
      assert.ok(row.sections.includes('PDF '+page+'쪽'));
      assert.ok(row.limitations);
      assert.ok(!input.evidence.some(r=>r.passages || r.id==='pbs-protocol-2014'));
      passes++;
      return '검토 [근거:'+id+']';
    }});
    assert.equal(passes,2);
    assert.ok(result.evidence.find(r=>r.id===id).url.endsWith('#page='+page));
    assert.deepEqual(result.citedEvidenceIds,[id]);
  }
});

test('the source browser uses the same selector and is included in offline and deployment assets', () => {
  for(const file of ['index.html','scripts/prepare-assets.mjs','sw.js']){
    const source=readFileSync(new URL('../'+file, import.meta.url),'utf8');
    assert.ok(source.includes('engine/evidence.mjs'), file);
    assert.ok(source.includes('knowledge/evidence.json'), file);
  }
});


test('device use alone does not imply refusal, while explicit refusal retrieves adult studies', () => {
  const plain=ids('핸드폰만 봐요');
  assert.ok(plain.includes('mobile-inclusion-2023') && plain.includes('kr-internet-2021'));
  assert.ok(!plain.includes('kr-pbs-refusal-2022'));
  assert.ok(!plain.includes('interruption-notice-2017'));
  assert.deepEqual(ids('휴대폰 충전기 구입'),[]);
  const both=ids('활동을 거부하고 핸드폰만 봐요');
  for(const id of ['adult-choice-order-2003','adult-task-preference-1994','mobile-inclusion-2023','kr-pbs-refusal-2022']) assert.ok(both.includes(id));
  assert.ok(ids('둘 다 싫다고 합니다.').includes('adult-task-preference-1994'));
  assert.ok(ids('피곤해서 쉬고 싶다고 해요').includes('kr-day-experience-2021'));
});

test('distinguish activity interruption from provider transitions and preserve competing hypotheses', () => {
  const stop=ids('끄면 소리를 질러요',['이용인이 유튜브를 봐요']);
  for(const id of ['transition-visual-2009','interruption-notice-2017','jp-loud-2012','mobile-inclusion-2023']) assert.ok(stop.includes(id));
  assert.ok(!stop.includes('older-care-transitions-2023'));
  const move=ids('새 기관으로 옮길 때 가족과 어떻게 준비할까요?');
  for(const id of ['older-care-transitions-2023','jp-facility-change-2024','nice-ng93','family-move-2025']) assert.ok(move.includes(id));
  assert.ok(!move.includes('transition-visual-2009'));
  assert.ok(!ids('다른 주제입니다. 새 기관으로 옮깁니다',['스마트폰을 써요']).includes('mobile-inclusion-2023'));
  assert.ok(ids('주간활동서비스와 가족의 돌봄 부담').includes('kr-day-family-2023'));
});

test('mobile access, everyday transitions and provider changes stay separate in draft and review', async()=>{
  let calls=0;
  const result=await consult({question:'다른 시설로 옮길 예정인데 휴대폰만 봐요.',evidence,policy:{},generate:async([sys,payload])=>{
    const rows=JSON.parse(payload.content).evidence;
    assert.ok(rows.some(x=>x.id==='mobile-inclusion-2023'));
    assert.ok(rows.some(x=>x.id==='older-care-transitions-2023'));
    assert.match(sys.content,/기관·서비스 전이지원/);
    assert.match(sys.content,/중독이나 거부로 단정하지/);
    calls++;
    return '기기 사용 목적을 확인하세요. [근거:mobile-inclusion-2023]';
  }});
  assert.equal(calls,2);
  assert.deepEqual(result.citedEvidenceIds,['mobile-inclusion-2023']);
});

