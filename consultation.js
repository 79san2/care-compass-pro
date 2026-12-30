'use strict';

const workerOrigin = 'https://care-compass-pro.sjsan.workers.dev';
const direct = id => document.getElementById(id);
const accessSlot = 'care-compass-access';
let accessKey = '';
let persistentKey = false;
let pendingQuestion = false;
let activeRequest = null;
const directHistory = [];
let studyMode = 'learn';
function chooseMode(mode) {
  if(activeRequest){direct('directStatus').textContent='답변이 끝난 후 전환해 주세요.';return;}
  studyMode = mode;
  const work = mode === 'work';
  direct('learnTab').setAttribute('aria-pressed', String(!work));
  direct('workTab').setAttribute('aria-pressed', String(work));
  direct('studyCard').hidden = work;
  direct('purposeHint').textContent = work ? '현장 상황이나 공개 지침의 문구를 적고 적용 방법을 확인하세요. 최신 지침은 자동 조회되지 않습니다.' : '질문을 쓰거나 아래 예시를 골라 시작하세요.';
  direct('exampleOne').textContent = work ? '지원 방법' : '개념 배우기';
  direct('exampleTwo').textContent = work ? '사업안내 확인' : '사례로 연습하기';
  setConversationMode(directHistory.length>0);
  if(directHistory.length) direct('directStatus').textContent='이전 대화를 이어갑니다. 다른 주제라면 새 대화를 눌러 주세요.';
}
if(direct('learnTab')?.addEventListener && direct('workTab')?.addEventListener){
  direct('learnTab').addEventListener('click',()=>chooseMode('learn'));
  direct('workTab').addEventListener('click',()=>chooseMode('work'));
  ['exampleOne','exampleTwo'].forEach((id,i)=>direct(id).addEventListener('click',()=>{
    const input=direct('directQuestion');
    const example=(studyMode==='work'?['활동을 거절할 때 선택을 존중하면서 참여 기회를 어떻게 제안할까요?', '아래 사업안내에서 대상, 기한, 필요한 서류와 추가 확인할 점을 구분해 주세요.\n연도와 발췌문을 입력하세요.']:['긍정행동지원에서 행동의 기능을 예시로 설명해 주세요.', '관찰과 해석을 구분하는 문제 한 개를 내고 제 답을 기다려 주세요.'])[i];
    if(!input.value.trim()||confirm('입력한 내용을 예시로 바꿀까요?')) input.value=example;
    input.focus();
  }));
}
try {
  accessKey = localStorage.getItem(accessSlot) || '';
  persistentKey = Boolean(accessKey);
} catch {}

function refreshKeyState() {
  direct('keyState').textContent = !accessKey ? '개인용 키를 한 번 입력하면 다음 자문에도 사용합니다.'
    : persistentKey ? '이 브라우저에 인증키가 저장되어 있습니다.' : '저장 공간을 사용할 수 없어 현재 창에서만 키를 유지합니다.';
  direct('removeKey').hidden = !accessKey;
  direct('accessForm').querySelector('[type="submit"]').textContent = pendingQuestion ? '저장하고 자문 받기' : '인증키 저장';
}
function showKeyForm(forQuestion) {
  pendingQuestion = forQuestion;
  refreshKeyState();
  direct('connectionSettings').open = true;
  direct('personalKey').focus();
}
function removeKey() {
  accessKey = '';
  persistentKey = false;
  try { localStorage.removeItem(accessSlot); } catch {}
  direct('personalKey').value = '';
  refreshKeyState();
}
function cancelRequest() {
  activeRequest?.abort();
  activeRequest = null;
  direct('askButton').disabled = false;
}
function clearDirect() {
  cancelRequest();
  if(direct("myTry")) direct("myTry").value="";
  window.consultationVoice?.stop();
  if (direct('voiceStatus')) direct('voiceStatus').textContent = '';
  setConversationMode(false);
  pendingQuestion = false;
  refreshKeyState();
  if (direct('caseLibrary')) direct('caseLibrary').open = false;
  directHistory.length = 0;
  direct('directChat').replaceChildren();
  direct('directQuestion').value = '';
  direct('directStatus').textContent = '새 대화를 시작하세요.';
  direct('alternate').hidden = true;
}

direct('accessForm').addEventListener('submit', event => {
  event.preventDefault();
  const value = direct('personalKey').value.trim();
  if (!value) { direct('keyState').textContent = '저장할 인증키를 입력해 주세요.'; return; }
  cancelRequest();
  accessKey = value;
  try { localStorage.setItem(accessSlot, value); persistentKey = true; } catch { persistentKey = false; }
  direct('personalKey').value = '';
  const shouldSend = pendingQuestion;
  pendingQuestion = false;
  refreshKeyState();
  direct('connectionSettings').open = false;
  direct('directStatus').textContent = direct('keyState').textContent;
  if (shouldSend) askDirect();
});
direct('removeKey').addEventListener('click', () => {
  cancelRequest();
  pendingQuestion = false;
  removeKey();
  direct('directStatus').textContent = '인증키를 삭제했습니다.';
});
refreshKeyState();
direct('directStatus').textContent = accessKey ? direct('keyState').textContent : 'AI 답변은 처음 한 번 개인용 인증키를 연결해 주세요.';

function offerDirectSite() {
  direct('alternate').hidden = location.origin === workerOrigin;
}

function authorization(key) {
  if (/^[\x20-\x7e]+$/.test(key)) return 'Bearer ' + key;
  const bytes = new TextEncoder().encode(key);
  return 'Compass-UTF8 ' + btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''));
}

async function checkServer(signal) {
  const response = await fetch(workerOrigin + '/api/status', { signal, cache: 'no-store', credentials: 'omit' });
  const data = await response.json().catch(() => null);
  return { connected: data?.service === 'care-compass', ready: response.ok && data?.ready, status: response.status };
}

direct('checkConnection').addEventListener('click', async () => {
  const button = direct('checkConnection');
  const state = direct('connectionState');
  button.disabled = true;
  state.textContent = '서버와 연결하는 중…';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const check = await checkServer(controller.signal);
    if (check.connected) {
      state.textContent = check.ready ? '서버 연결 및 자문 설정 확인. 실제 답변은 자문 요청 후 확인할 수 있습니다.'
        : '서버에 연결되었습니다. 운영 설정을 확인해야 합니다.';
    } else {
      state.textContent = '연결 확인용 응답을 받지 못했습니다 (HTTP ' + check.status + ').';
    }
  } catch {
    state.textContent = controller.signal.aborted ? '연결 확인 시간이 초과되었습니다.' : '이 주소에서 서버에 연결할 수 없습니다.';
    offerDirectSite();
  } finally {
    clearTimeout(timer);
    button.disabled = false;
  }
});

async function readConsultation(response, onStage) {
  if (!response.headers.get('Content-Type')?.includes('application/x-ndjson')) {
    const body = await response.text();
    let data = null;
    try { data = JSON.parse(body); } catch {}
    return { status: response.status, data };
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const lines = buffer.split('\n');
      buffer = lines.pop();
      if (done && buffer) lines.push(buffer);
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        if (Number.isInteger(event?.status) && event.data) return event;
        if (event?.stage === 'draft' || event?.stage === 'review') onStage(event.stage);
      }
      if (done) throw Error('Incomplete consultation response');
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

function selectLocalReferences(question) {
  try {
    const rows = JSON.parse(localStorage.getItem('care-compass-research-v1') || '[]');
    const stopWords = new Set(['어떻게','있어요','있습니다','합니다','하는','대한','관련']);
    const words = [...new Set(question.toLowerCase().match(/[가-힣a-z0-9]{2,}/g) || [])]
      .filter(word => !stopWords.has(word)).slice(0, 40);
    return rows.filter(row => typeof row?.summary === 'string' && typeof row.title === 'string')
      .flatMap(row => (row.summary.match(/[\s\S]{1,1200}/g) || []).map(excerpt => ({
        title: row.title.slice(0, 200), excerpt,
        score: words.filter(word => (row.title + ' ' + excerpt).toLowerCase().includes(word)).length,
      }))).filter(row => row.score >= 2).sort((a, b) => b.score - a.score).slice(0, 2)
      .map(({ title, excerpt }) => ({ title, excerpt }));
  } catch { return []; }
}

function node(tag, text) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  return element;
}

function citedSources(data) {
  const candidates = Array.isArray(data.evidence) ? data.evidence : [];
  const ids = Array.isArray(data.citedEvidenceIds) ? data.citedEvidenceIds
    : candidates.filter(ref => data.answer.includes('[근거:' + ref.id + ']')).map(ref => ref.id);
  const sources = new Map();
  for (const id of new Set(ids)) {
    const ref = candidates.find(item => item.id === id);
    if (!ref) continue;
    try {
      const url = new URL(ref.url);
      if (url.protocol === 'https:') sources.set(id, {
        title: ref.title || url.hostname, href: url.href, number: sources.size + 1,
        design: ref.design, sections: ref.sections, summary: ref.summary, limitations: ref.limitations,
      });
    } catch {}
  }
  return sources;
}

function sourceLink(ref, label) {
  const link = node('a', label);
  link.href = ref.href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.setAttribute('aria-label', '근거 ' + ref.number + '. ' + ref.title + ' (새 창)');
  return link;
}

function writeInline(parent, text, sources) {
  const tokens = text.split(/(\*\*[^*\n]+\*\*|\[\s*근거\s*[:：][^\]\n]+\])/gu);
  for (const token of tokens) {
    if (token.startsWith('**') && token.endsWith('**')) {
      const strong = node('strong');
      writeInline(strong, token.slice(2, -2), sources);
      parent.append(strong);
      continue;
    }
    const citation = token.match(/^\[\s*근거\s*[:：]([^\]]+)\]$/u);
    const refs = citation?.[1].split(/[,，]/u).map(id => sources.get(id.trim()));
    if (refs?.length && refs.every(Boolean)) {
      for (const ref of refs) parent.append(sourceLink(ref, '[' + ref.number + ']'));
    } else {
      parent.append(document.createTextNode(token));
    }
  }
}

function renderAnswer(answer, sources) {
  const body = node('div');
  body.className = 'answer-body';
  let group = body;
  let list = null;
  for (const raw of answer.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) { list = null; continue; }
    const plain = line.replace(/\*\*/g, '').replace(/[:：]\s*$/, '');
    const heading = plain.match(/^#{1,6}\s+(.+)/)?.[1]
      || plain.match(/^(?:\d+[.)]\s*)?(핵심 자문|오늘 해볼 지원|이어서 확인할 점|자세히 보기|근거와 적용 한계|팀원에게 전달할 자문|다음 슈퍼비전에서 확인할 점)$/)?.[1];
    if (heading) {
      list = null;
      if (/^(자세히 보기|근거와 적용 한계)$/.test(heading)) {
        group = node('details');
        group.append(node('summary', heading));
      } else {
        group = node('div');
        if (heading === '이어서 확인할 점') group.className = 'next-question';
        group.append(node('h3', heading));
      }
      body.append(group);
      continue;
    }
    const bullet = line.match(/^([-*•]|\d+[.)])\s+(.+)$/u);
    if (bullet) {
      const ordered = /^\d/.test(bullet[1]);
      const tag = ordered ? 'ol' : 'ul';
      if (!list || list.localName !== tag) {
        list = node(tag);
        if (ordered) list.start = parseInt(bullet[1], 10);
        group.append(list);
      }
      const item = node('li');
      writeInline(item, bullet[2], sources);
      list.append(item);
    } else {
      list = null;
      const p = node('p');
      writeInline(p, line, sources);
      group.append(p);
    }
  }
  return body;
}

function setConversationMode(ongoing, followUp = null) {
  const heading = direct('conversationHeading');
  const input = direct('directQuestion');
  if (heading) {
    heading.textContent = studyMode==='work' ? (ongoing?'실무지원 대화':'무엇을 확인하고 싶으세요?') : (ongoing?'학습 대화':'무엇을 배우고 싶으세요?');
    direct('conversationIntro').hidden = ongoing;
    const prompts = direct('followPrompts');
    prompts.hidden = !ongoing;
    prompts.open = ongoing && !followUp;
    direct('questionLabel').textContent = ongoing ? '이어서 이야기하기' : '나의 질문';
  }
  input.removeAttribute('aria-describedby');
  if (followUp) {
    input.setAttribute('aria-describedby', followUp.id);
    if (heading) direct('questionLabel').textContent = '내 답변';
    input.placeholder = '관찰한 내용을 짧게 답해 주세요. 아직 모르셔도 괜찮습니다.';
    direct('askButton').textContent = '답변 보내기';
    return;
  }
  input.placeholder = ongoing ? '더 궁금한 점이나 새로 알게 된 내용을 적어 주세요.' : studyMode==='work'?'현장 상황이나 확인할 지침의 문구를 적어 주세요.':'배우고 싶은 내용을 적어 주세요.';
  direct('askButton').textContent = ongoing ? '후속 질문 보내기' : studyMode==='work'?'실무 질문하기':'학습 시작하기';
}

direct('followPrompts')?.addEventListener('click', event => {
  const button = event.target.closest('button[data-prompt]');
  if (!button) return;
  const input = direct('directQuestion');
  const text = input.value.trimEnd();
  if (!text.endsWith(button.dataset.prompt)) {
    const joined = text ? text + '\n' + button.dataset.prompt : button.dataset.prompt;
    if (joined.length <= input.maxLength) input.value = joined;
  }
  input.focus();
});

function appendAnswer(question, data) {
  const turn = node('article');
  turn.className = 'consult-turn';
  const user = node('p', question);
  user.className = 'chatmsg user';
  const sources = citedSources(data);
  const answerBody = renderAnswer(data.answer, sources);
  turn.append(user, answerBody);
  const refs = [...sources.values()];
  if (refs.length) {
    const details = node('details');
    details.className = 'turn-sources';
    details.append(node('summary', '인용한 자료 ' + refs.length + '건'));
    for (const ref of refs) {
      const entry = node('div');
      entry.className = 'cited-source';
      entry.append(sourceLink(ref, '[' + ref.number + '] ' + ref.title));
      const scope = [ref.design, ref.sections].filter(Boolean).join(' · ');
      if (scope) entry.append(node('small', scope));
      if (ref.summary) entry.append(node('p', ref.summary));
      if (ref.limitations) entry.append(node('p', '적용 한계 · ' + ref.limitations));
      details.append(entry);
    }
    turn.append(details);
  }
  const links = [...sources].map(([id, ref]) => '[' + id + '] ' + ref.title + ' — ' + ref.href);
  const text = [data.answer, ...links].join('\n\n');
  const actions = node('div');
  actions.className = 'turn-actions';
  const read = window.consultationVoice?.readButton(data.answer);
  if (read) actions.append(read);
  for (const label of ['답변 복사', '답변 공유']) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.onclick = async () => {
      if (!confirm('공유할 내용에 개인정보나 민감한 내용이 없는지 확인하셨나요?')) return;
      try {
        if (label === '답변 공유' && navigator.share) await navigator.share({ title: '돌봄나침반 PRO', text });
        else { await navigator.clipboard.writeText(text); direct('directStatus').textContent = '답변 복사 완료'; }
      } catch (error) {
        if (error.name !== 'AbortError') direct('directStatus').textContent = '답변을 직접 선택해 복사해 주세요.';
      }
    };
    actions.append(button);
  }
  if(direct('memo')){
    const take=node('button','노트에 담기');
    take.onclick=()=>{
      const field=direct('memoText');
      if(field.value.trim()&&!confirm('작성 중인 노트 초안을 답변으로 바꿀까요?'))return;
      field.value=text;
      direct('memo').open=true;
      direct('memoStatus').textContent='필요한 부분만 남기고 노트 저장을 눌러 주세요.';
      field.focus();
    };
    actions.append(take);
  }
  turn.append(actions);
  const nextQuestion = answerBody.querySelector('.next-question');
  const asked = nextQuestion
    ? [...nextQuestion.querySelectorAll('p, li')].map(item => item.textContent).join(' ').trim()
    : '';
  if (asked) {
    nextQuestion.id = 'consult-question-' + directHistory.length;
    turn.append(nextQuestion);
  }
  direct('directChat').append(turn);
  setConversationMode(true, asked ? nextQuestion : null);
  if (location.hash !== '#register' && direct('directQuestion').value.trim() === question) {
    turn.scrollIntoView({ block: 'start' });
  }
  return asked;
}

function shorten(text, limit) {
  if (text.length <= limit) return text;
  const end = Math.floor(limit / 4);
  return text.slice(0, limit - end - 3) + '\n…\n' + text.slice(-end);
}

function consultationBody(question, localReferences) {
  // Retain the first exchange and the most recent ones as complete pairs.
  const turns = directHistory.length <= 24 ? directHistory : [...directHistory.slice(0, 2), ...directHistory.slice(-22)];
  const history = turns.map((item, index) => {
    const recent = index >= turns.length - 4;
    const limit = recent ? 2000 : item.role === 'user' ? 500 : 350;
    let content = shorten(item.content, limit);
    if (item.asked && !content.includes(item.asked)) {
      // A short reply such as “오후예요” needs the question that prompted it.
      const asked = shorten(item.asked, Math.min(400, Math.floor(limit / 2)));
      content = shorten(item.content, limit - asked.length - 1) + '\n' + asked;
    }
    return { role: item.role, content };
  });
  const payload = { question, history, localReferences, mode:studyMode };
  let body = JSON.stringify(payload);
  while (body.length > 24000 && history.length) {
    history.splice(history.length > 4 ? 2 : 0, 2);
    body = JSON.stringify(payload);
  }
  return body;
}

async function askDirect() {
  if (window.consultationVoice?.finishDictation()) {
    direct('directStatus').textContent = '음성 입력을 마친 뒤 옮겨진 내용을 확인하고 보내 주세요.';
    return;
  }
  window.consultationVoice?.stop();
  const input = direct('directQuestion');
  const question = input.value.trim();
  const status = direct('directStatus');
  if (activeRequest) return;
  if (!question || question.length > 4000) {
    status.textContent = '고민을 1~4,000자로 입력해 주세요.';
    input.focus();
    return;
  }
  if (!accessKey) {
    status.textContent = '개인용 인증키를 입력하면 작성한 질문으로 학습과 실무 질문을 시작합니다.';
    showKeyForm(true);
    return;
  }
  const candidates = selectLocalReferences(question);
  const localReferences = candidates.length && confirm('관련 등록 자료 일부를 자문 서버로 전송할까요? 공개자료이며 개인정보가 없는 경우에만 동의하세요. 취소해도 일반 자문은 진행됩니다.') ? candidates : [];
  const controller = new AbortController();
  activeRequest = controller;
  if (direct('voiceStatus')) direct('voiceStatus').textContent = '';
  direct('askButton').disabled = true;
  direct('alternate').hidden = true;
  status.textContent = '자문 서버에 질문을 보내고 있습니다…';
  let timer;
  let stage = '';
  const stageLabels = { draft: '답변 초안 작성', review: '근거와 답변 검토' };
  function startTimer() {
    clearTimeout(timer);
    timer = setTimeout(() => controller.abort(), 180000);
  }
  startTimer();
  let receivedHeaders = false;
  try {
    const response = await fetch(workerOrigin + '/api/consult', {
      method: 'POST', credentials: 'omit', signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson', Authorization: authorization(accessKey) },
      body: consultationBody(question, localReferences),
    });
    if (activeRequest !== controller) return;
    receivedHeaders = true;
    if (response.status === 401) {
      pendingQuestion = true;
      status.textContent = '서버가 현재 인증키를 거절했습니다 (HTTP 401). 질문은 그대로 있습니다. 인증키를 확인해 주세요.';
      showKeyForm(true);
      return;
    }
    const result = await readConsultation(response, nextStage => {
      if (activeRequest !== controller || stage === nextStage) return;
      stage = nextStage;
      status.textContent = '질문이 접수되었습니다. ' + stageLabels[stage] + ' 중…';
      startTimer();
    });
    const { data } = result;
    if (activeRequest !== controller) return;
    if (result.status !== 200) {
      const hints = { 400:'질문 형식을 확인해 주세요.', 403:'서버가 이 주소의 접근을 허용하지 않았습니다.',
        413:'질문 길이를 줄여 주세요.', 429:'사용량 한도에 도달했습니다. 잠시 후 이용해 주세요.',
        503:'서버의 자문 설정을 확인해야 합니다.' };
      const codes = ['MODEL_OUTPUT','EVIDENCE_CHECK','SERVER_GENERATION','SERVER_AUTH','USAGE_LIMIT'];
      const code = codes.includes(data?.code) ? ' · ' + data.code : '';
      status.textContent = (hints[result.status] || '서버에서 자문을 완료하지 못했습니다.') + ' (' + (stage ? stageLabels[stage] + ' · ' : '') + result.status + code + ')';
      if (result.status === 403) offerDirectSite();
      return;
    }
    if (!data || typeof data.answer !== 'string' || !data.answer.trim()) {
      status.textContent = '서버에 연결됐지만 읽을 수 있는 답변이 없습니다 (응답 형식). 질문을 유지했습니다.';
      return;
    }
    const asked = appendAnswer(question, data);
    directHistory.push({ role:'user', content:question }, { role:'assistant', content:data.answer, asked });
    if (input.value.trim() === question) input.value = '';
    status.textContent = '답변 완료';
  } catch {
    if (activeRequest !== controller) return;
    const point = stageLabels[stage] || (receivedHeaders ? '답변 수신' : '접수 확인');
    if (controller.signal.aborted) {
      status.textContent = point + ' 대기 시간이 초과되었습니다. 질문과 인증키는 그대로 있습니다.';
    } else if (receivedHeaders) {
      status.textContent = point + ' 중 응답이 끊겼습니다. 질문과 인증키는 그대로 있습니다.';
    } else {
      status.textContent = '질문 접수 여부를 확인할 수 없어 서버 연결을 점검하고 있습니다…';
      clearTimeout(timer);
      timer = setTimeout(() => controller.abort(), 8000);
      const check = await checkServer(controller.signal).catch(() => null);
      if (activeRequest !== controller) return;
      const detail = check?.connected ? '서버 연결은 확인됐지만 질문 접수 응답을 받지 못했습니다.'
        : '이 기기에서 서버 상태와 질문 접수 여부를 확인할 수 없습니다.';
      status.textContent = detail + ' 질문과 인증키는 그대로 있습니다.';
    }
    offerDirectSite();
  } finally {
    clearTimeout(timer);
    if (activeRequest === controller) {
      activeRequest = null;
      direct('askButton').disabled = false;
    }
  }
}

if(direct('fontToggle')?.tagName==='BUTTON'){
 const font=direct('fontToggle'), slot='compass-memos-v1';
 function scale(big){
   document.documentElement.classList.toggle('big',big);
   font.textContent=big?'기본 글씨':'큰 글씨';
   font.setAttribute('aria-pressed',String(big));
 }
 try{scale(localStorage.getItem('compass-big')==='1')}catch{}
 font.onclick=()=>{const big=font.getAttribute('aria-pressed')!=='true';scale(big);try{localStorage.setItem('compass-big',big?'1':'0')}catch{}};
 const status=direct('memoStatus'),field=direct('memoText');
 function list(){return JSON.parse(localStorage.getItem(slot)||'[]')}
 function updateNotes(change){
   try{
    const rows=change?change(list()):list();
    if(change)localStorage.setItem(slot,JSON.stringify(rows));
    const panel=direct('noteList'); panel.replaceChildren();
    for(const row of rows){
      const item=node('article'),erase=node('button','삭제');
      erase.onclick=()=>{if(confirm('이 노트를 삭제할까요?')&&updateNotes(all=>all.filter(x=>x.id!==row.id)))status.textContent='삭제했습니다.'};
      item.append(node('strong',row.date),node('p',row.body),erase);panel.append(item);
    }
    return true;
   }catch{status.textContent='저장 공간이나 브라우저 설정을 확인하세요.';return false}
 }
 direct('saveMemo').onclick=()=>{
   if(!field.value.trim()||field.value.length>12000){status.textContent='1~12,000자 이내로 작성하세요.';return}
   if(updateNotes(all=>[{date:new Date().toLocaleDateString('ko-KR'),body:field.value.trim(),id:crypto.randomUUID()},...all])){
    field.value='';status.textContent='이 기기에 저장했습니다.';
   }
 };
 updateNotes();
}
