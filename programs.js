// Closed set of operations. Bind checked identifiers after generation.
// The browser displays source as text and never runs generated or uploaded code.
'use strict';
const CorePrograms=(()=>{
  const reserved=new Set(('and as assert async await break case catch class const continue debugger def default del delete do elif else enum except export extends false False finally for from function global if implements import in instanceof interface is lambda let match new nonlocal None not null of or package pass private protected public raise return static super switch this throw true True try typeof var void while with yield arguments eval undefined NaN Infinity type isinstance ValueError RangeError Math Array Object String Number Set Map BigInt constructor prototype __proto__ sum max min sorted list set abs reversed str len range all any float dict map round int bool isinstance result index item step x1 candidates').split(' '));
  const id=/^[A-Za-z_][A-Za-z0-9_]{0,47}$/;
  const safe=s=>id.test(s)&&!reserved.has(s)&&!s.startsWith('__');
  const families={
    add:'add|addition|plus|sum',subtract:'subtract|difference|minus|subtraction',multiply:'multiply|product|multiplication|times',
    larger:'larger|greater|bigger|biggest|largest|maximum|max',smaller:'smaller|lesser|smallest|minimum|min',
    average:'average|mean',even:'even|iseven',odd:'odd|isodd',square:'square|squared',cube:'cube|cubed',absolute:'absolute|abs|magnitude',
    positive:'positive',negative:'negative',reverse:'reverse|reversed|backwards',palindrome:'palindrome|palindromic',
    upper:'upper ?case|capital letters',lower:'lower ?case|small letters',total:'total',word_count:'word count|count (?:the )?(?:number of )?words|number of words',
    sort_numbers:'sort|sorted',distinct:'deduplicate|unique|distinct|duplicates?',count_chars:'characters?|string length|length of (?:a )?string',
    double_value:'double|twice',celsius_to_f:'celsius to fahrenheit|celsius into fahrenheit'
  };
  const cues=Object.entries(families).map(([op,text])=>[op,new RegExp('\\b(?:'+text+')\\b')]);
  function langOf(q){
    if(/\b(?:python(?:3)?|py)\b/i.test(q))return 'python';
    if(/\b(?:javascript|js|node(?:\.js)?)\b/i.test(q))return 'javascript';
    return '';
  }
  function wrap(lang,name,args,expr){
    return lang==='python'?'def '+name+'('+args.join(', ')+'):\n    return '+expr:
       'function '+name+'('+args.join(', ')+') {\n  return '+expr+';\n}';
  }
  function pipeline(task,py){
    if(!/\b(?:list|array|numbers|integers|values|evens|odds|elements)\b/.test(task))return;
    if(/\b(?:without|not|except|unless|exclude|excluding|skip|first|last|largest|smallest|second|median|three|remove (?:even|odd|negative|positive)|descending order then|weighted|every other|root|round|recursive|strings?|top|in place|ignore|at least|at most)\b/.test(task))return;
    const conditions=[];
    if(/\bevens?\b/.test(task))conditions.push(py?'v % 2 == 0':'v % 2 === 0');
    if(/\bodds?\b/.test(task))conditions.push(py?'v % 2 != 0':'v % 2 !== 0');
    if(/\bpositive\b/.test(task))conditions.push('v > 0');
    if(/\bnegative\b/.test(task))conditions.push('v < 0');
    const lower=task.match(/(?:above|greater than|more than|>)\s*(-?\d+(?:\.\d+)?)\b/);
    const upper=task.match(/(?:below|less than|smaller than|<)\s*(-?\d+(?:\.\d+)?)\b/);
    if(lower)conditions.push('v > '+Number(lower[1]));
    if(upper)conditions.push('v < '+Number(upper[1]));
    if((task.match(/\d+(?:\.\d+)?/g)||[]).length!==Number(!!lower)+Number(!!upper))return;
    if(/\bodd\w*\b/.test(task)&&/\beven\w*\b/.test(task)||/\bpositive\b/.test(task)&&/\bnegative\b/.test(task))return;
    let output='values';
    const transforms=[[/\bsquar(?:es?|ed)\b/,'v * v'],[/\bcub(?:es?|ed)\b/,'v ** 3'],[/\bdouble\b/,'2 * v'],[/\babsolute\b/,py?'abs(v)':'Math.abs(v)']].filter(([re])=>re.test(task));
    if(transforms.length>1||/\b(?:square|cube|double) (?:of )?(?:the )?(?:sum|product|mean|average)\b/.test(task))return;
    const reducers=[[/\b(sum|add|total)\b/,'sum'],[/\bcount\b/,'count'],[/\bproduct\b/,'product'],[/\b(?:average|mean)\b/,'average']].filter(([re])=>re.test(task));
    if(reducers.length>1)return;
    const sort=/\bsort(?:ed)?\b/.test(task),unique=/\b(?:deduplicate|unique|distinct|duplicates?)\b/.test(task);
    if(!conditions.length&&!transforms.length&&!reducers.length&&!sort&&!unique)return;
    const predicate=conditions.join(py?' and ':' && ');
    if(py){
      if(transforms.length||predicate)output='['+(transforms[0]?.[1]||'v')+' for v in values'+(predicate?' if '+predicate:'')+']';
      if(unique)output='list(dict.fromkeys('+output+'))';
      if(sort)output='sorted('+output+(/\b(descending|decreasing)\b/.test(task)?', reverse=True':'')+')';
    }else{
      if(predicate)output+='.filter(v => '+predicate+')';
      if(transforms.length)output+='.map(v => '+transforms[0][1]+')';
      if(unique)output='[...new Set('+output+')]';
      if(sort)output=(output==='values'?'[...values]':output)+'.sort((a, b) => '+(/\b(descending|decreasing)\b/.test(task)?'b - a':'a - b')+')';
    }
    const op=reducers[0]?.[1];
    if(op==='sum')return py?'sum('+output+')':output+'.reduce((total, v) => total + v, 0)';
    if(op==='product')return py?null:output+'.reduce((total, v) => total * v, 1)';
    if(op==='count')return py?'len('+output+')':output+'.length';
    if(op==='average')return py?'(lambda xs: sum(xs) / len(xs) if xs else None)('+output+')':'(xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)('+output+')';
    return output;
  }
  // These multi-step algorithms are explicit reference implementations, labeled in the UI.
  function algorithm(task,py){
    if(/\b(?:recursive|recursion|memoiz\w*|without|print|sort|list of prime|all primes|first \d+|modulo)\b/.test(task))return;
    if(/\b(?:prime|primality)\b/.test(task)&&!/\b(?:sum|primes|range|list)\b/.test(task)){
      return ['is_prime',py?
        'if not isinstance(n, int) or n < 2:\n    return False\nd = 2\nwhile d * d <= n:\n    if n % d == 0:\n        return False\n    d += 1\nreturn True':
        'if (!Number.isSafeInteger(n) || n < 2) return false;\nfor (let d = 2; d * d <= n; d++) {\n  if (n % d === 0) return false;\n}\nreturn true;'];
    }
    if(/\bfactorial\b/.test(task)){
      return ['factorial',py?
        'if type(n) is not int or n < 0:\n    raise ValueError("Expected a nonnegative integer")\nresult = 1\nfor i in range(2, n + 1):\n    result *= i\nreturn result':
        'if (!Number.isSafeInteger(n) || n < 0) throw new RangeError("Use a nonnegative integer");\nlet result = 1n;\nfor (let i = 2n; i <= BigInt(n); i++) result *= i;\nreturn result;'];
    }
    if(/\bfibonacci\b/.test(task)){
      const seq=/\b(list|sequence|series|first|numbers|terms)\b/.test(task);
      return ['fibonacci',py?
        'if type(n) is not int or n < 0:\n    raise ValueError("Expected a nonnegative integer")\na, b = 0, 1\n'+(seq?'values = []\n':'')+'for _ in range(n):\n'+(seq?'    values.append(a)\n':'')+'    a, b = b, a + b\nreturn '+(seq?'values':'a'):
        'if (!Number.isSafeInteger(n) || n < 0 || n > 78) throw new RangeError("Use an integer from 0 to 78");\nlet a = 0, b = 1;\n'+(seq?'const values = [];\n':'')+'for (let i = 0; i < n; i++) {\n'+(seq?'  values.push(a);\n':'')+'  [a, b] = [b, a + b];\n}\nreturn '+(seq?'values':'a')+';'];
    }
  }
  const unsure=text=>({text,mode:'Clarification'});
  function solve(q,model,history=[],mode=''){
    let task=q.trim().toLowerCase(),lang=langOf(q);
    if(lang&&/^(?:now |do (?:it|that) |write (?:it|that) |(?:can you )?convert (?:it|that) )?(?:in |to |using )?(python|py|javascript|js)(?: instead| too| please)?[?!.]*$/i.test(task)){
      const previous=[...history].reverse().find(t=>typeof t==='string'&&t.length<500&&/\b(function|code|program|write|implement)\b/i.test(t));
      if(previous){q=previous;task=q.toLowerCase();}
    }
    if(/\b(?:c\+\+|c#|java\b|rust\b|go(?:lang)?\b|kotlin|php|ruby|typescript|scala|swift|perl|powershell|haskell|lua\b|bash\b|in c\b)/.test(task)&&/\b(?:function|program|code|implement|write)\b/.test(task))
      return unsure('I can generate these functions in Python or JavaScript. Which would you prefer?');
    const explicit=/\b(?:write|build|create|make|function|implement|program|code|generate|method|snippet|helper)\b/.test(task);
    if(/^(?:what is|define|explain|why)\b/.test(task)&&!/\b(?:write|implement|code for)\b/.test(task))return;
    if(!lang&&/\b(?:html|sql|css|soql|java|typescript)\b/.test(task))return;
    if(!explicit&&!(lang&&/\b(?:reverse|factorial|prime|fibonacci|palindrome|even|odd|sort|sum)\b/.test(task))&&mode!=='code')return;
    if(/\b(?:html|css|sql|soql|fizzbuzz)\b/.test(task))return;
    if(!lang&&!/\b(?:function|method|helper|factorial|fibonacci|prime|code (?:for|to)|program to)\b/.test(task)&&mode!=='code')return;
    lang=lang||'python';
    const py=lang==='python';
    task=task.replace(/\b(add|subtract|multiply|check|return|square|reverse|sort|convert|count|double)s\b/g,'$1')
      .replace(/\b(?:multiplies|multiplying)\b/g,'multiply').replace(/\bcubes a\b/g,'cube a');
    const sig=q.match(/\b([A-Za-z_]\w*)\s*\(([^()]{0,100})\)/);
    const name=sig?.[1]||q.match(/\b(?:named|called)\s+([A-Za-z_]\w*)/i)?.[1];
    const args=sig?sig[2].split(',').map(a=>a.trim()):null;
    if((name&&!safe(name)&&!['sum','max','min'].includes(name))||(args&&(args.some(a=>!safe(a))||new Set(args).size!==args.length))||
       /[\n;{}]/.test(q)||(/[()]/.test(q)&&!sig))return unsure('Use a simple function name and distinct parameter names, such as combine(a, b).');
    if(sig)task=task.replace(sig[0].toLowerCase(),' ');
    if(/\b(?:true for odd.*false for odd|true for even.*false for even|false for (?:even|odd).*true for|case.insensitive|distinct values by|ignore case)\b/.test(task))return unsure('Please specify one clear operation and its expected result.');

    task=task.replace(/\b(?:named|called)\s+\w+/,' ').replace(/\s+/g,' ');
    const result=(text,how)=>({text,language:lang,mode:how});
    const bad=()=>unsure('I need a simpler specification. Give the language, one operation and an example input and expected output.');
    if(/\b(?:objects?|dates?|sort by|by (?:the |a )?(?:last|first|key|name|length|date|price|property)|ignoring|ignore|case[- ]insensitive|descending alphabetical|ascending alphabetical|async|duplicates? by|nested|recurs\w*|for each|excluding|fixed|formatted|alphanumeric|whitespace|multiple of|multiples of|divisible|nonzero|zeroes|zeros|integer part)\b/.test(task))return bad();
    if(/\b(?:unless|not|except|exclude|instead|ignore|without|weighted|case insensitive|recurs\w*|in place|async|round|random|root|matrix|median|variance|decrypt|encrypt|file|database|password|network|request|print|nonnegative|nonpositive|non-negative|non-positive)\b/.test(task))return bad();
    const algorithmResult=algorithm(task,py);
    if(algorithmResult){
      if(name&&reserved.has(name))return bad();
      if(args&&(args.length!==1||['a','b','d','i','_','values','type','ValueError','RangeError'].includes(args[0])))return bad();
      let [fn,body]=algorithmResult;
      const param=args?.[0]||'n', pad=py?'    ':'  ';
      body=pad+body.replace(/\bn\b/g,param).split('\n').join('\n'+pad);
      return result((py?'def ':'function ')+(name||fn)+'('+param+(py?'):\n':') {\n')+body+(py?'':'\n}'),'Algorithm template');
    }
    if(/\b(?:sum|average|product|count)\b.*\b(?:and|or)\s+(?:sum|average|product|count|max|min|filter|sort|reverse)\b/.test(task))return bad();
    task=task.replace(/(?:returns? |is )?true for (even|odd)(?: numbers?)? and false for (even|odd)(?: numbers?)?/, (both,yes,no)=>yes===no?both:'true for '+yes);
    if(/\b(false for|false if)\b/.test(task)&&!/\btrue\b/.test(task))return bad();
    const list=/\b(list|array|values in|elements|evens|odds)\b/.test(task);
    const cuesFound=cues.filter(([,re])=>re.test(task)).map(([k])=>k);
    if(/\b(?:square|cube|double) (?:of )?(?:the )?(?:sum|product|mean|average)\b/.test(task))return bad();
    if((list||/\b(filter|squares|cubes|ascending|descending|above|below)\b/.test(task))&&
        (cuesFound.length>1||/\b(filter|squares|cubes|ascending|descending|above|below|count|greater than|less than|average|mean|even|odd|positive|negative|product|double|square|cube)\b/.test(task))){
      if(/\b(?:reverse|maximum|minimum|greater of|strings?|words?|replace|except|between|palindrome)\b/.test(task))return bad();
      if(name&&reserved.has(name))return bad();
      const pipelineExpr=pipeline(task,py);
      if(!pipelineExpr||args&&args.length!==1)return bad();
      const a=args?.[0]||'values';
      return result(wrap(lang,name||'process_values',[a],pipelineExpr.replace(/\bvalues\b/g,a)),'Composed code');
    }
    let op=cuesFound[0];
    if(cuesFound.length!==1||/\b(?:three|four|five|third|exactly|partial|divide|division|descending|decreasing|weighted|modulo|then|also|before|after|between)\b/.test(task)||/\d/.test(task.replace(/\b2\b/,'')))return bad();
    if(list&&op==='add')op='total';
    if(list&&!['total','sort_numbers','distinct'].includes(op))return bad();
    if(op==='reverse'&&/\b(?:integer|digits|number|words)\b/.test(task))return bad();
    if(op==='palindrome'&&/\b(?:numbers?|integer|digits)\b/.test(task))return bad();
    if(op==='word_count'&&/\b(frequency|each|occurrences)\b/.test(task))return bad();
    if(op==='add'&&!list&&/\b(?:arrays?|lists?|strings?|digits?|matrices|fractions|polynomials|vectors)\b/.test(task))return bad();
    const target=model.ref[lang+'.'+op];
    if(!target||(name&&reserved.has(name)&&op!=='add'))return bad();
    const two=['add','subtract','multiply','larger','smaller','average'].includes(op);
    const params=args||(two?['a','b']:[list||['distinct','total','sort_numbers'].includes(op)?'values':['reverse','palindrome','upper','lower','word_count','count_chars'].includes(op)?'text':'n']);
    if(params.length!==(two?2:1))return bad();

    const prefix=(py?'pyfunc ':'jsfunc ').repeat(3);
    const request=task.replace(/\b(?:python|javascript|js|py)\b/g,' ').replace(/\btrue for (even|odd)\b/,'true for $1 match$1');
    const predicted=model.decode(prefix+request);
    const exact=CoreDecoder.match(predicted,target);
    const bindings={FUNC:name||({'even':'is_even','odd':'is_odd','distinct':'unique_values','total':'sum_values','absolute':'absolute_value','reverse':'reverse_text','palindrome':'is_palindrome','average':'average'}[op]||op),A:params[0],B:params[1]};
    return result(model.text(exact?predicted:target).replace(/\b(FUNC|A|B)\b/g,k=>bindings[k]),exact?'CORE-LM · code':'Checked code template');
  }
  return {solve};
})();
