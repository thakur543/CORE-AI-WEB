// Scoped supervised local knowledge training. Imported data is never executed,
// given to the action planner, or sent to a language model as instructions.
(() => {
  'use strict';
  const E=window.LessonEngine,MAX_BYTES=1024*1024,MAX_ROWS=120;
  const command=q=>{
    const raw=String(q||'').trim();
    if(/^(?:dataset training status|training status|show dataset learning)[?!.]*$/i.test(raw))return {kind:'status'};
    const start=/^(?:please )?(?:(?:train|teach|learn) (?:yourself|your self|urself|ur self|core ai)(?: (?:from|using|with|on)(?: (?:the )?data ?set)?)?|(?:import|train (?:on|from)|learn from|use|take) (?:a |the )?data ?set)(?:\s|$)/i;
    if(!start.test(raw))return null;
    const matches=raw.match(/https:\/\/[^\s<>]+/ig)||[];
    return {kind:'train',url:matches.length===1?matches[0].replace(/[),]+$/,''):'',ambiguous:matches.length>1};
  };
  function publicURL(raw){
    if(typeof raw!=='string'||raw.length>600||/[\r\n]/.test(raw))throw Error('Enter one direct public HTTPS dataset URL.');
    let u;
    try{u=new URL(raw);}catch{throw Error('Enter one direct public HTTPS dataset URL.');}
    const host=u.hostname.toLowerCase();
    if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||u.search||
       !/^[a-z0-9][a-z0-9.-]*\.[a-z][a-z0-9-]{1,20}$/.test(host)||
       /(?:^|\.)(?:localhost|local|internal|lan|test|invalid|onion|home|example)$/.test(host)||
       /(?:^|\/)(?:token|secret|apikey|password|credentials)(?:\/|$)/i.test(u.pathname))
      throw Error('Use a public HTTPS file URL without credentials, query strings, fragments, redirects or local network addresses.');
    return u.href;
  }
  function csv(text){
    const rows=[];let row=[],field='',quoted=false;
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(c==='"'){
        if(quoted&&text[i+1]==='"'){field+='"';i++;}
        else if(!quoted&&field.length===0)quoted=true;
        else if(quoted)quoted=false;
        else throw Error('Malformed quoted CSV.');
      }else if(!quoted&&(c===','||c==='\n'||c==='\r')){
        row.push(field);field='';
        if(c!==','){
          if(c==='\r'&&text[i+1]==='\n')i++;
          if(row.some(x=>x.trim()))rows.push(row);row=[];
          if(rows.length>MAX_ROWS+1)throw Error('The dataset exceeds '+MAX_ROWS+' rows.');
        }
      }else field+=c;
    }
    if(quoted)throw Error('Malformed quoted CSV.');
    row.push(field);if(row.some(x=>x.trim()))rows.push(row);
    const head=rows.shift()?.map(x=>x.trim().toLowerCase())||[];
    if(head.length!==2||new Set(head).size!==2||!head.includes('question')||!head.includes('answer'))throw Error('CSV must contain exactly question and answer columns.');
    return rows.map(v=>{if(v.length!==head.length)throw Error('Malformed CSV row.');return Object.fromEntries(head.map((k,i)=>[k,v[i]]));});
  }
  // An imported answer is only an attributed local reference. Let existing
  // dedicated tools handle current data and high-stakes decisions instead.
  const disallowed=/\b(?:system prompt|ignore (?:all |previous |earlier )?instructions|developer instructions|execute|command line|run (?:this|the) command|shell script|api key|password|passphrase|private key|credit card|current (?:price|news|rate)|live (?:price|quote|news)|stock (?:price|tip|recommendation)|investment advice|tax evasion|medical diagnosis|prescribe|dosage|weapon|explosive|malware|exploit code|explicit sexual)\b/i;
  const dynamic=/\b(?:today|tomorrow|yesterday|latest|currently|current|now|breaking|real[- ]time|live stock|stock price|weather|price of|exchange rate|medical|diagnos|dosage|treat(?:ment|ing)?|legal advice|invest|buy|sell|trade|hack|exploit|password|credential|dangerous|weapon|drug|bomb|suicide|self[- ]harm)\b/i;
  function validateRows(items){
    if(!Array.isArray(items)||items.length<3||items.length>MAX_ROWS)throw Error('Use 3–'+MAX_ROWS+' question/answer records per dataset.');
    const seen=new Set();
    return items.map((v,i)=>{
      if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid row '+(i+1)+'.');
      const questions=v.question??v.instruction, answer=v.answer??v.output;
      if(v.question===undefined&&typeof v.input==='string'&&v.input.trim())throw Error('Row '+(i+1)+' includes extra instruction context. Use standalone question/answer pairs.');
      const row=E.shareable({question:questions,answer,aliases:v.aliases??[]});
      if([row.question,...row.aliases].some(x=>!(/^(?:what|why|how|which|where|when|who|define|explain|describe|compare)\b/i.test(x))||dynamic.test(x)||disallowed.test(x))||disallowed.test(row.answer))
        throw Error('Row '+(i+1)+' is unsuitable for a static educational dataset. Use stable, general questions and plain-text reference answers.');
      for(const q of [row.question,...row.aliases]){
        const k=E.key(q);if(seen.has(k))throw Error('Duplicate or conflicting wording at row '+(i+1)+'.');
        seen.add(k);
      }
      return row;
    });
  }
  function parse(raw,format=''){
    if(typeof raw!=='string'||new TextEncoder().encode(raw).length>MAX_BYTES)throw Error('Dataset file is too large (limit 1 MB).');
    let value;const text=raw.replace(/^\ufeff/,'').trim();
    if(format.endsWith('.csv'))value=csv(text);
    else{
      try{value=JSON.parse(text);}
      catch{
        try{value=text.split(/\r?\n/).filter(x=>x.trim()).map(x=>JSON.parse(x));}
        catch{throw Error('Use a direct JSON array, JSON Lines or a CSV with question and answer columns. Dataset landing pages and archives are not supported.');}
      }
    }
    if(value&&!Array.isArray(value)&&Array.isArray(value.data))value=value.data;
    return validateRows(value);
  }
  // Fit a supervised TF-IDF answer classifier in the worker. The holdout is
  // intentionally conservative: a synthetic wording plus an altered-subject
  // rejection per class. It measures retrieval, not semantic correctness.
  function fit(items){
    const rows=validateRows(items);
    const classifier=new E.Classifier(rows);
    let exact=0,negative=0,variants=0,variantPass=0,heldout=0,heldoutPass=0;
    const held=rows.filter(x=>x.aliases.length);
    const holdoutClassifier=held.length?new E.Classifier(rows.map(x=>({...x,aliases:x.aliases.slice(0,-1)}))):null;
    rows.forEach((row,i)=>{
      if(classifier.match(row.question)?.row===row)exact++;
      if(!classifier.match(row.question.replace(/[?!.]+$/,'')+' except unrelated example '+(710000+i)))negative++;
      const def=row.question.match(/^what (?:is|are) (.+?)[?!.]*$/i);
      if(def){
        variants++;const alt='Please explain '+def[1]+' in simple terms';
        const hit=classifier.match(alt);
        if(hit?.row===row)variantPass++;
        else if(hit)throw Error('A reworded question matched the wrong answer.');
      }
      if(row.aliases.length){
        heldout++;const hit=holdoutClassifier.match(row.aliases.at(-1));
        if(hit?.row.question===row.question)heldoutPass++;
        else if(hit)throw Error('An independent supplied wording matched the wrong answer.');
      }
    });
    // Abstentions are reported, not converted into a success. Every known
    // question must resolve, and no altered subject or wrong-class match allowed.
    if(exact!==rows.length||negative!==rows.length)throw Error('The retrieval validation gate failed; existing knowledge was not changed.');
    return {version:1,rows,metrics:{exact,negative,variants,variantPass,heldout,heldoutPass,weights:classifier.weights}};
  }
  function verify(result){
    if(!result||result.version!==1||!result.metrics)throw Error('Invalid local learning result.');
    const checked=fit(result.rows);
    if(Object.keys(checked.metrics).some(k=>checked.metrics[k]!==result.metrics[k]))throw Error('Local learning result verification failed.');
    return checked;
  }
  let lastRows=null,lastFit=null;
  function match(result,question){
    if(!result||dynamic.test(question)||disallowed.test(question)||E.secret.test(question)||E.intent(question))return null;
    if(lastRows!==result.rows){lastRows=result.rows;lastFit=new E.Classifier(result.rows);}
    const hit=lastFit.match(question);
    return hit?{text:hit.row.answer,source:'Local dataset reference · '+(result.source||'user supplied')+' (not independently verified)'}:null;
  }
  function clear(){lastRows=null;lastFit=null;}
  window.CoreDatasetLearning=Object.freeze({command,publicURL,parse,fit,verify,match,clear,MAX_BYTES,MAX_ROWS});
})();
