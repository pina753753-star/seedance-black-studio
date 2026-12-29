'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const history=fs.readFileSync(path.join(root,'flowvid-history.js'),'utf8');
const page=fs.readFileSync(path.join(root,'generate-prod.html'),'utf8');
const code=history.slice(history.indexOf('  const standardAspectLabels='),history.indexOf('  // Display only: never rewrite'));
const ctx={window:{}};vm.runInNewContext(code,ctx);
const label=ctx.window.flowvidHistoryAspectLabel;
test('nonstandard ratios are display-only orientation descriptions',()=>{
 for(const [ratio,expected] of [['256:555','縦長'],['512:1110','縦長'],['555:256','横長'],['101:103','縦長'],['103:101','横長']])assert.equal(label(ratio),expected);
});
test('standard ratios and equivalent dimensions retain exact canonical format',()=>{
 for(const ratio of ['9:16','16:9','1:1','4:3','3:4','21:9','4:5','5:4','3:2','2:3'])assert.equal(label(ratio),ratio);
 for(const [ratio,expected] of [['1920:1080','16:9'],['720:1280','9:16'],['1024/1024','1:1'],[' 12 : 16 ','3:4'],['42:18','21:9']])assert.equal(label(ratio),expected);
});
test('unknown and invalid ratio values do not fabricate a ratio',()=>{
 assert.equal(label('auto'),'自動');assert.equal(label('Auto'),'自動');
 for(const bad of [null,undefined,{},'0:16','3:0','Infinity:9','<b>9:16</b>','9.5:16','unknown','1234567890:2',''])assert.equal(label(bad),'');
});
test('completed and pending chips use the label, while request and saved ratio keep the raw value',()=>{
 assert.match(history,/modelLabel\(it\.model,it\.provider,it\),window\.flowvidHistoryAspectLabel\(it\.aspect\)/);
 assert.match(history,/aspect:row\?\.aspect_ratio\|\|row\?\.aspectRatio\|\|'9:16'/);
 assert.match(history,/aspect_ratio:\$\('aspect'\)\?\.value\|\|'9:16'/);
 assert.match(page,/esc\(window\.flowvidHistoryAspectLabel\(task\.aspect_ratio\)\)/);
 assert.match(page,/data-ptask-aspect="\x27\+esc\(task\.aspect_ratio\|\|'\x27\)/);
 assert.match(page,/arCss=String\(task\.aspect_ratio\|\|'9:16'\)\.replace\(':','\/'\)/);
 assert.match(page,/flowvid-history\.js\?v=118/);
});
