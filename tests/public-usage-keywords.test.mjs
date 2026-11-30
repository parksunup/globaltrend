import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const ts=require('typescript');

function load(file,modules={}){
  const source=readFileSync(new URL(file,import.meta.url),'utf8');
  const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const result={exports:{}};
  new Function('require','module','exports',code)(name=>modules[name]??require(name),result,result.exports);
  return result.exports;
}
const topics=load('../lib/public-topics.ts');
const {publicUsageKeywords}=load('../lib/public-usage-keywords.ts',{'./public-topics':topics});

test('usage keywords keep only known public subjects, laws and countries',()=>{
  assert.deepEqual(publicUsageKeywords('일본 GDPR 아동 개인정보'),['topic:children','law:gdpr','country:jp']);
  assert.deepEqual(publicUsageKeywords('김철수 GDPR 010-1234-5678'),['law:gdpr']);
  assert.deepEqual(publicUsageKeywords('psunup@example.com'),[]);
  assert.deepEqual(publicUsageKeywords('privacy'),[]); // "ai" inside an English word is not a search term
  assert.deepEqual(publicUsageKeywords('x'.repeat(201)),[]);
});
