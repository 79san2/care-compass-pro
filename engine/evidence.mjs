// These expressions describe observations, not their cause or a diagnosis.
const fieldTerms = [
  [/(?:옷(?:소매|자락|깃|감)?|의복|티셔츠|셔츠|바지|소매)(?:을|를|이|가|도|만|은|는)?\s*(?:(?:자꾸|계속|반복해서|손으로|잡아)\s*){0,2}(?:찢|뜯)/u, ['기능평가', '옷찢기']],
  [/침(?:을)?\s*(?:(?:자꾸|계속|반복해서)\s*)?뱉/u, ['기능평가', '침뱉기']],
  [/(?:물건|기물|교구|가구)(?:을|를)?\s*(?:(?:자꾸|계속)\s*)?(?:부수|부숴|깨뜨|던지|던져|파손)|소리(?:를)?\s*(?:지르|질러)|반복\s*발화|같은\s*말(?:을)?\s*반복/u, ['기능평가']],
  [/(?:머리|머리를|이마를)\s*(?:벽에\s*)?(?:찧|박)|자해|자상행동/u, ['기능평가', '자해']],
  [/때리|때려|타해|공격행동/u, ['기능평가', '공격']],
  [/참여(?:를)?\s*(?:거부|안\s*해)|안\s*하겠|하기\s*싫|쉬고\s*싶|쉬려고/u, ['거부']],
  [/번아웃|번아우트|소진|지쳐|지쳤|지치|업무\s*부담/u, ['소진']],
  [/팀\s*(?:내|회의|협력|갈등|소통|분위기)|팀원\s*(?:간|끼리)/u, ['팀']],
  [/보호자|가정\s*연계/u, ['가족']],
  [/대체\s*의사소통|그림\s*카드|도움(?:을)?\s*요청/u, ['의사소통']],
];

function searchText(value) {
  const text = value.normalize('NFKC').toLowerCase();
  const terms = new Set(fieldTerms.filter(([pattern]) => pattern.test(text)).flatMap(([, words]) => words));
  // 활동실 is a place, not evidence that participation or an activity is the issue.
  const compact = text.replace(/활동\s*(?:실|지원사)/gu, ' ').replace(/\s+/gu, '');
  if (/(?:통합돌봄|발달장애인법)/u.test(compact)) {
    if (/법령|법적근거|근거법|법률|조문/u.test(compact)) terms.add('통합돌봄법령');
    if (/대상|자격|선정기준|신청기준/u.test(compact)) terms.add('통합돌봄대상');
  }
  if (/이동|보행/u.test(text) && (terms.has('공격') || text.includes('공격'))) terms.add('이동중공격');
  return { compact, terms };
}

function relevance(record, query) {
  let score = 0;
  for (const word of record.keywords || []) {
    const key = word.toLowerCase().replace(/\s+/gu, '');
    // An observation suggests a general assessment guideline, not every study
    // that happened to use functional assessment. Explicit requests still match.
    if (key === '기능평가' && !query.compact.includes(key) && record.sourceType !== 'guideline') continue;
    if (key === '소진' && !query.compact.includes(key) && record.sourceType !== 'guideline'
        && !record.title?.includes(key)) continue;
    // Avoid substring matches on 팀원/팀장 and 아침/침대. Spitting has its own term.
    if (key === '침' || (key === '팀' && !query.terms.has(key))) continue;
    // A single clothing observation can match several spellings of the same term.
    if (query.terms.has('옷찢기') && key !== '옷찢기' && /^옷(?:을)?찢/u.test(key)) continue;
    if (query.terms.has(key) || (key && query.compact.includes(key))) score++;
  }
  return score;
}

export function selectEvidence(records, question, earlierTopics) {
  const current = searchText(question);
  const prior = earlierTopics.map(searchText);
  const ranked = records.filter(r => r.verification === 'verified' && ['A', 'B'].includes(r.verificationGrade)
    && r.summary && typeof r.url === 'string' && r.url.startsWith('https://')).map(record => ({
      record,
      current: relevance(record, current),
      prior: Math.max(0, ...prior.map(query => relevance(record, query))),
    }));
  const currentHasMatch = ranked.some(item => item.current > 0);
  return ranked.filter(item => item.current || (item.prior && (!currentHasMatch || item.record.sourceType !== 'normative')))
    .sort((a, b) => b.current - a.current || b.prior - a.prior
      || Number(b.record.sourceType === 'guideline') - Number(a.record.sourceType === 'guideline')
      || Number(b.record.verificationGrade === 'A') - Number(a.record.verificationGrade === 'A'))
    .slice(0, 8).map(item => item.record);
}
