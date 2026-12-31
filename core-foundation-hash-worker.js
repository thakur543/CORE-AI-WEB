// Hash large verified model files without blocking the chat/UI renderer or allocating their full size.
self.onmessage=async ({data})=>{
  let handle,url;
  try{
    const moduleFile=data.hashModule;
    const expected='694548e2f0a9399fdbe4990165439a8931e6d3559aeb5a712b259b06e67461c4';
    const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await moduleFile.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('');
    if(actual!==expected)throw Error('Hash module integrity mismatch.');
    url=URL.createObjectURL(new Blob([moduleFile],{type:'text/javascript'}));
    const {createSHA256}=await import(url);
    const hasher=await createSHA256();hasher.init();
    try{handle=await data.fileHandle.createSyncAccessHandle({mode:'read-only'});}catch{}
    if(!handle){
      const file=await data.fileHandle.getFile();if(file.size!==data.size)throw Error('Model size changed.');
      const reader=file.stream().getReader();let offset=0,last=0;
      try{for(;;){const {done,value}=await reader.read();if(done)break;hasher.update(value);offset+=value.length;if(offset-last>=64*1024*1024){last=offset;self.postMessage({progress:offset});}}}
      finally{reader.releaseLock();}
      self.postMessage({digest:hasher.digest('hex')});return;
    }
    const size=handle.getSize();
    if(size!==data.size)throw Error('Model size changed.');
    const buf=new Uint8Array(4*1024*1024);
    let offset=0,last=0;
    while(offset<size){
      const count=handle.read(buf.subarray(0,Math.min(buf.length,size-offset)),{at:offset});
      if(!count)throw Error('Unexpected model file EOF.');
      hasher.update(buf.subarray(0,count));offset+=count;
      if(offset-last>=64*1024*1024){last=offset;self.postMessage({progress:offset});}
    }
    self.postMessage({digest:hasher.digest('hex')});
  }catch(error){self.postMessage({error:String(error.message||error)});}
  finally{try{handle?.close();}catch{}if(url)URL.revokeObjectURL(url);}
};
