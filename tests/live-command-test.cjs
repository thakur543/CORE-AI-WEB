const assert=require('node:assert/strict'),{parse}=require('../live-control.js');
for(const [a,b] of [['Open Calculator','calculator'],['open  notepad!','notepad'],['which app is active?','observe'],['inspect foreground app','observe']])assert.equal(parse(a),b);
for(const a of ['open calculator and type 2+2','notepad.exe','run powershell','delete files','click allow','open calc; cmd','open notepad https://example.com'])assert.equal(parse(a),null);
console.log('11 command parser checks passed');

const {safeProposal}=require('../live-control.js');
assert.equal(safeProposal({action:'guide',summary:'Click',x:12,y:23}).action,'guide');
for(const p of [{action:'shell',summary:'cmd',x:null,y:null},{action:'guide',summary:'Click',x:1001,y:0},{action:'notepad',summary:'Open it',x:1,y:2}])assert.equal(safeProposal(p),null);
console.log('4 Qwen proposal UI-schema checks passed');
