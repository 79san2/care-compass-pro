// These expressions describe observations, not their cause or a diagnosis.
const fieldTerms = [
  [/(?:옷(?:소매|자락|깃|감)?|의복|티셔츠|셔츠|바지|소매)(?:을|를|이|가|도|만|은|는)?\s*(?:(?:자꾸|계속|반복해서|손으로|잡아)\s*){0,2}(?:찢|뜯)/u, ['기능평가', '옷찢기']],
  [/침(?:을)?\s*(?:(?:자꾸|계속|반복해서)\s*)?뱉/u, ['기능평가', '침뱉기']],
  [/(?:물건|물품|가구|기물|유리(?:창|문)?|창문|문|교구|장난감|의자|책상)(?:을|를|이|가)?\s*(?:(?:자꾸|계속|세게|반복해서|바닥에|벽에)\s*){0,2}(?:부수|부숴|깨뜨|깨트|깨요|깹|깼|던지|던져|파손|망가뜨|내리치)|기물\s*파손|물건\s*파손/u, ['기능평가','파손']],
  [/(?:유리(?:창|문)?|창문)(?:을|를)?\s*(?:(?:계속|자꾸)\s*)?(?:깨|깼|깹|부수|부숴|파손)/u, ['유리파손']],
  [/(?:소리|고함|비명)(?:을|를)?\s*(?:(?:계속|자꾸|크게|갑자기)\s*)?(?:지르|질러|질렀|지름|질러대|지른|쳐요|칩)|큰\s*소리로\s*(?:화|외쳐|외치|소리)|고함치/u, ['기능평가','소리지르기']],
  [/반복\s*(?:발화|언어|질문)|(?:질문|말)(?:을|를)?\s*(?:계속\s*)?반복|(?:같은|똑같은|하던)\s*(?:말|질문|이야기)(?:을|를|만)?\s*(?:자꾸|계속|또|반복|여러\s*번)|(?:같은\s*(?:것|걸|내용)(?:을)?\s*)?(?:계속|자꾸|반복해서)\s*(?:물어|묻|질문)/u, ['기능평가','반복발화']],
  [/같은\s*요구를?\s*(?:계속|반복)|직원(?:을)?\s*(?:지명|계속\s*확인)|문을\s*(?:다시|계속)\s*열어/u, ['기능평가','반복요구']],
  [/(?:머리|이마)(?:를)?\s*(?:(?:바닥|벽|책상)에\s*)?(?:찧|박|부딪|때)|자해|자상행동|(?:자기|본인|자신의)\s*(?:손(?:등|목)?|팔)(?:을|를)?\s*(?:깨물|물어|때리|때려)|벽에\s*머리(?:를)?\s*(?:찧|박|부딪)/u, ['기능평가','자해']],
  [/(?:때리|때려|때렸|밀쳐|꼬집|할퀴|할켜|발로\s*차|타해|공격\s*행동)|(?:직원|선생님|다른\s*사람|옆사람|동료)(?:의)?\s*(?:손|팔)?(?:을|를)?\s*(?:물어|깨물|밀어|붙잡)/u, ['기능평가','공격']],
  [/(?:활동|장소)\s*전환|(?:이동|전환)(?:을|를)?\s*(?:거부|할\s*때|하려|하기\s*싫|안\s*해|시(?:에|마|간|\s|$))|(?:장소|활동|방)(?:를|을)?\s*(?:바꿀|바꾸|옮기|옮길)|(?:다음\s*활동|다른\s*방)(?:으)?로\s*(?:갈|가|넘어|이동)|(?:차|차량|버스)에서\s*(?:안\s*내|내리기\s*싫|내리길\s*거부)/u, ['기능평가','활동전환']],
  [/(?:교구|종이|장난감|비닐|이물질?|물건|스펀지|고무|돌멩이|지우개|흙|비누|플라스틱|크레파스|옷조각)(?:을|를|도)?\s*(?:(?:자꾸|계속|씹어|뜯어|주워|입에\s*넣고)\s*){0,2}(?:삼[키켰켜킵킴]|먹|집어먹|씹|입(?:안에|에)\s*(?:넣|가져|대|물))|비식품\s*섭취|이식\s*행동|이물질?\s*섭취|교구\s*섭취/u, ['기능평가','이물섭취']],
  [/(?:무단|위험|장소|활동실|시설|자리)\s*이탈|뛰쳐\s*나|(?:갑자기|혼자|몰래)\s*(?:문을\s*열고\s*)?(?:밖으로|도로로|차도로|건물\s*밖으로|활동실에서)?\s*(?:달려\s*나|나가|나갔|뛰어\s*(?:나|가|들))|(?:차도|도로)로\s*뛰/u, ['기능평가','위험이탈']],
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
  if (terms.has('자해') && /(?:머리|이마|자기|본인|자신의).{0,12}때[려리]/u.test(compact)
      && !/(?:다른사람|직원|동료|상대|타해|공격행동)/u.test(compact)) terms.delete('공격');
  if (/이동|보행/u.test(text) && (terms.has('공격') || text.includes('공격'))) terms.add('이동중공격');
  if (terms.has('파손') && /던[져지]/u.test(compact)) terms.add('물건던지기');
  if (/파손행동|기물파괴|물건파괴|물건부수기|교구파손|물품파손/u.test(compact)) { terms.add('기능평가'); terms.add('파손'); }
  if (terms.has('활동전환') && terms.has('자해')) terms.add('전환시자해');
  if (terms.has('활동전환') && /거부|싫|안내|안해/u.test(compact)) terms.add('이동거부');
  if (terms.has('공격') && /기다|대기중|대기시간/u.test(compact)) terms.add('대기중공격');
  if (/꼬집/u.test(compact)) terms.add('꼬집기');
  if (terms.has('침뱉기') && /이동/u.test(compact)) terms.add('이동중침뱉기');
  // A preferred device is not proof of either refusal or a clinical issue.
  const device = /(?:스마트폰|스마트기기|휴대폰|핸드폰|휴대전화|태블릿|아이패드|유튜브|동영상|영상만|폰만|폰을)/u;
  const technical = /(?:충전|수리|고장|구매|구입|기기변경|개통|화면파손|전화번호|비용결제|요금제|앱설치|어플설치|다운로드)/u;
  const using = device.test(compact) && !technical.test(compact);
  const stopping = /(?:그만|끄자|끄라|끄면|꺼달|꺼야|꺼버|끄는|끊으|끊기|종료|중단|끝내|끝나|마치|마칠|마무리|내려놓|돌려달|반납|시간이다|시간제한|치우|뺏|빼앗)/u;
  if (using) {
    terms.add('디지털이용');
    terms.add('기기사용목적');
    if (/유튜브|영상/u.test(compact)) terms.add('영상선호');
    if (stopping.test(compact)) {
      terms.add('기기종료');
      terms.add('선호활동종료');
      terms.add('활동전환');
    }
  }
  if (/(?:선호|좋아하|하던|즐기던|놀이|산책|활동을|프로그램을)/u.test(compact) && stopping.test(compact) && !/서비스종료|이용종료/u.test(compact)) {
    terms.add('선호활동종료');
    terms.add('활동전환');
  }
  if (/예고해|타이머|시각일정|그림일정/u.test(compact) || (terms.has('활동전환') && /미리알려|미리말해|미리얘기/u.test(compact))) terms.add('전환예고');
  if (/(?:활동|수업|과제|프로그램|참여|산책|외출|작업)(?:을|를|에|은|는|하기|하기를)?(?:전혀|계속|자꾸|모두|다|하고)?(?:참여를?)?(?:거절|거부|하지않|안하|안해|안함|안한|않겠|싫|하기싫|참여하지않)|(?:아무것도|아무활동도)(?:안하|안해|하기싫)|참여하고싶지않/u.test(compact)) {
    terms.add('활동거부');
    terms.add('참여거절');
    terms.add('거부');
  }
  if (/순서를?.{0,6}(?:선택|고르|정하|바꾸|정해)|활동순서|먼저할지/u.test(compact)) terms.add('순서선택');
  if (/좋아하는(?:것|활동|프로그램|일|거)만|선호하는(?:것|활동|거)만|(?:둘다|선택지).{0,4}(?:싫|거절|거부)/u.test(compact)) terms.add('과제선호');
  if (/피곤해|피로해|피로감|지쳐서쉬|힘들어서쉬|쉬고싶|쉬겠다고|쉬고있/u.test(compact) && !/직원|팀원|종사자/u.test(compact)) terms.add('활동피로');
  // Changing service providers is different from changing tasks within a day.
  if (/(?:전이지원|전이계획|전이기관|전이준비|기관전이|기관변경|서비스전이|서비스종료|이용종료|이용기간만료|다른기관|다른시설|새(?:로운)?기관|새(?:로운)?시설|시설이전|기관을?옮|시설을?옮|기관을?바꾸|시설을?바꾸|센터를?옮|주간보호센터로)/u.test(compact)) {
    terms.add('기관전이');
    terms.add('전이지원');
    if (/가족|보호자|부모/u.test(compact)) terms.add('전이가족');
    if (/환경|공간|적응/u.test(compact)) terms.add('시설적응');
  }
  if (/보호자|가족/u.test(compact) && /돌봄부담|서비스연속성|주간활동|돌봄공백|기관전이|전이지원/u.test(compact)) terms.add('가족의기대');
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
    if (key === '파손' && !query.terms.has(key)) continue;
    if (key === '이탈' && !query.terms.has('위험이탈')) continue;
    if (key === '침' || (key === '팀' && !query.terms.has(key))) continue;
    // A single clothing observation can match several spellings of the same term.
    if (query.terms.has('옷찢기') && key !== '옷찢기' && /^옷(?:을)?찢/u.test(key)) continue;
    if (query.terms.has(key) || (key && query.compact.includes(key))) {
      score += query.terms.has(key) && ['디지털이용','기관전이','참여거절','기기종료','선호활동종료','활동피로'].includes(key) ? 2 : 1;
    }
  }
  return score;
}

function priority(record, query) {
  if (query.terms.has('기기종료') && record.keywords?.includes('기기종료')) return 1;
  if (query.terms.has('기관전이') && record.keywords?.includes('기관전이')) return 1;
  if (query.terms.has('파손') && record.keywords?.includes('대기중공격')) return 1;
  if ((query.terms.has('자해') || query.terms.has('공격')) && record.keywords?.includes('복합기능')) return 1;
  return 0;
}

// Only pass the relevant, reviewed page summaries to both generation steps.
// Keep the article ID stable. Never merge findings across participants.
function withPassages(record, current, prior) {
  const { passages, ...source } = record;
  if (!passages?.length) return record;
  const rank = query => passages.map(p => ({ p, score: relevance(p, query) }))
    .filter(x => x.score).sort((a,b) => b.score - a.score).map(x => x.p);
  let picked = rank(current);
  for (const query of [...prior].reverse()) {
    if (picked.length) break;
    picked = rank(query);
  }
  if (!picked.length && passages[0].location.startsWith('PDF ')) picked = [passages[0]];
  if (!picked.length) return source;
  const notes = picked.slice(0, 2);
  // Only point directly to PDFs with a verified matching pagination.
  const page = notes[0].location.match(/^PDF (\d+)쪽$/u)?.[1];
  if (page && record.pdfUrl?.startsWith('https://')) source.url = record.pdfUrl + '#page=' + page;
  return {
    ...source,
    sections: '본문 확인 · ' + notes.map(p => p.location).join(' / '),
    summary: notes.map(p => p.location + ' — ' + p.finding).join('\n'),
  };
}

export function selectEvidence(records, question, earlierTopics = []) {
  const current = searchText(question);
  const prior = /별개(?:의)?\s*질문|다른\s*주제|새(?:로운)?\s*사례|다른\s*(?:이용인|사례|대상자)|이전\s*(?:질문|사례)은?\s*잊/u.test(question)
    ? [] : earlierTopics.map(searchText);
  if (!current.terms.has('디지털이용') && prior.at(-1)?.terms.has('디지털이용')
    && /^(?:그걸|그거|그럼|그때|이걸|그런데|그래서|그냥|아니면|다보고|갑자기|지금)?(?:끄|꺼|끝내|중단|그만|종료|빼앗|뺏|내려놓|멈추)/u.test(current.compact)) {
    for (const tag of ['활동전환','선호활동종료','기기종료','디지털이용']) current.terms.add(tag);
  }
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
      || Number(b.record.verificationGrade === 'A') - Number(a.record.verificationGrade === 'A')
      || priority(b.record, current) - priority(a.record, current))
    .slice(0, 8).map(item => withPassages(item.record, current, prior));
}
