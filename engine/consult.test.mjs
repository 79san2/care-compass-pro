import test from "node:test";import assert from "node:assert/strict";import {consult} from "./consult.mjs";
test("only verified matching evidence enters model context",async()=>{const result=await consult({question:"자해",evidence:{records:[{id:"a",title:"자해",summary:"test",url:"https://example.org/a",verification:"verified",verificationGrade:"B",keywords:["자해"]},{id:"b",title:"자해",summary:"test",url:"https://example.org/b",verification:"pending"}]},policy:{},generate:async messages=>{const data=JSON.parse(messages[1].content);assert.equal(data.evidence.length,1);assert.equal(data.evidence[0].id,"a");return "mock";}});assert.equal(result.evidenceCount,1);assert.equal(result.answer,"mock");});
test("no verified evidence is not invented",async()=>{const r=await consult({question:"활동",evidence:{records:[]},policy:{},generate:async messages=>{assert.deepEqual(JSON.parse(messages[1].content).evidence,[]);return "mock";}});assert.equal(r.evidenceCount,0);});
test("empty question rejected",async()=>{await assert.rejects(()=>consult({question:"",generate:async()=>"mock"}));});

test("local references remain separate from verified evidence",async()=>{const localReferences=[{title:"등록자료",excerpt:"미검증 내용"}];const r=await consult({question:"자해",localReferences,evidence:{records:[]},policy:{},generate:async messages=>{const d=JSON.parse(messages[1].content);assert.deepEqual(d.localReferences,localReferences);assert.deepEqual(d.evidence,[]);return "mock";}});assert.equal(r.evidenceCount,0);});

const retryFixture = {question:"자해",evidence:{records:[{id:"a",title:"자해",summary:"test",url:"https://example.org/a",verification:"verified",verificationGrade:"B",keywords:["자해"]}]},policy:{}};
test("unknown reviewed citation triggers one corrective review",async()=>{
 let calls=0;
 const r=await consult({...retryFixture,generate:async messages=>{
   calls++;
   if(calls===1)return "초안";
   if(calls===2)return "잘못된 인용 [근거:unknown]";
   assert.match(messages[0].content,/인용 오류 복구/);
   assert.match(messages[0].content,/"a"/);
   return "검토 완료 [근거:a]";
 }});
 assert.equal(calls,3);
 assert.equal(r.answer,"검토 완료 [근거:a]");
 assert.deepEqual(r.citedEvidenceIds,["a"]);
});
test("unknown citation after corrective review is rejected",async()=>{
 let calls=0;
 await assert.rejects(()=>consult({...retryFixture,generate:async()=>{calls++;return "잘못된 인용 [근거:unknown]";}}),/Unknown evidence citation/);
 assert.equal(calls,3);
});
test("valid reviewed citation does not trigger extra model call",async()=>{
 let calls=0;
 const r=await consult({...retryFixture,generate:async()=>{calls++;return "검토 완료 [근거:a]";}});
 assert.equal(calls,2);
 assert.deepEqual(r.citedEvidenceIds,["a"]);
});

test("follow-up preserves user and prior question about the service user",async()=>{
 const history=[{role:"user",content:"이용인이 활동 참여를 거부합니다."},{role:"assistant",content:"## 이어서 확인할 점\n이용자가 활동을 거부했을 때 무엇을 했나요?"}];
 let calls=0;
 await consult({question:"힘들어서 쉰다고 하면서 핸드폰만 봐요",history,evidence:{records:[]},policy:{},generate:async messages=>{
   calls++;
   const data=JSON.parse(messages[1].content);
   assert.deepEqual(data.contextForSubject.userContext,[history[0].content]);
   assert.equal(data.contextForSubject.priorQuestion,history[1].content);
   assert.match(messages[0].content,/직전 확인 질문의 대상/);
   assert.match(messages[0].content,/팀장이 질문한다고 해서 팀원이 자문 대상이라고 가정하지 않는다/);
   if(calls===2)assert.match(messages[0].content,/초안이 대상자를 바꾸었다면/);
   return "이용인의 휴식 선택을 존중하고 활동 지원을 조정합니다.";
 }});
 assert.equal(calls,2);
});
test("subject context also preserves staff supervision and allows explicit topic change",async()=>{
 const history=[{role:"user",content:"팀원이 업무 소진을 호소합니다."},{role:"assistant",content:"팀원이 휴식시간에 어떤 행동을 하나요?"}];
 await consult({question:"이번에는 이용인의 활동 거부를 이야기하고 싶어요.",history,evidence:{records:[]},policy:{},generate:async messages=>{
   const data=JSON.parse(messages[1].content);
   assert.equal(data.contextForSubject.userContext[0],history[0].content);
   assert.match(data.question,/이용인/);
   assert.match(messages[0].content,/명시적으로 새로운 대상이나 주제로 전환하면/);
   return "새로운 이용인 자문";
 }});
});
