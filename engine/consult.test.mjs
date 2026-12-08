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
