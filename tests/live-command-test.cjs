const assert=require('node:assert/strict'),{parse}=require('../live-control.js');
for(const [a,b] of [['Open Calculator','calculator'],['open  notepad!','notepad'],['which app is active?','observe'],['inspect foreground app','observe']])assert.equal(parse(a),b);
for(const a of ['open calculator and type 2+2','notepad.exe','run powershell','delete files','click allow','open calc; cmd','open notepad https://example.com'])assert.equal(parse(a),null);
console.log('11 command parser checks passed');
