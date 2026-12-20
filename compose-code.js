// Compile arithmetic expressions to small, named functions. User text is never executed.
(() => {
  'use strict';
  const languages={
    Python:['py','python','python3'],JavaScript:['js','javascript','node.js','nodejs'],
    'C++':['cpp','c++'],Java:['java'],Apex:['apex']
  };
  function languageOf(q){
    const tokens=q.toLowerCase().match(/c\+\+|node\.js|[a-z0-9]+/g)||[];
    return Object.keys(languages).find(lang=>languages[lang].some(x=>tokens.includes(x)));
  }
  const reserved=new Set(('false true if else and or as def new class public static enum package import print for private void while try this final protected native struct case const float double int number return instanceof goto namespace typeof var function let null none object string decimal integer super arguments eval break continue with from yield lambda async await assert pass raise in is del not do switch default finally throw catch long auto char typedef register operator bool abstract implements extends interface synchronized unsigned delete static_cast extern sizeof restrict signed virtual template volatile union inline using friend boolean throws transient strictfp instanceof final debugger default global nonlocal except switch match module require console math').split(' '));
  const safe=s=>/^[a-zA-Z][a-zA-Z0-9_]{0,36}$/.test(s)&&!s.includes('__')&&!reserved.has(s.toLowerCase());
  function compile(expr,args){
    const source=expr.trim().replace(/[×]/g,'*').replace(/[÷]/g,'/').replace(/[−]/g,'-');
    const pieces=source.match(/[a-zA-Z]\w*|(?:0|[1-9]\d*)(?:\.\d+)?|[-+*/()]/g);
    if(!pieces||pieces.length>68||pieces.join('')!==source.replace(/\s+/g,''))throw Error('Unsupported expression');
    let pos=0;const vars=[],divisors=[];
    function atom(){
      const t=pieces[pos++];
      if(t==='('){
        const value=sum();
        if(pieces[pos++]!==')')throw Error('Unclosed group');
        return value;
      }
      if(t==='-')return {op:'neg',a:atom()};
      if(t&&/^\d/.test(t)&&Number(t)<=1e12)return {n:Number(t)};
      if(t&&safe(t)&&(!args||args.includes(t))){
        if(!vars.includes(t))vars.push(t);
        return {id:t};
      }
      throw Error('Unknown variable');
    }
    function product(){
      let a=atom();
      while(['*','/'].includes(pieces[pos])){
        const op=pieces[pos++],b=atom();
        if(op==='/'&&b.n===0)throw Error('Division by zero');
        if(op==='/'&&!('n' in b))divisors.push(b);
        a={op,a,b};
      }
      return a;
    }
    function sum(){
      let a=product();
      while(['+','-'].includes(pieces[pos]))a={op:pieces[pos++],a,b:product()};
      return a;
    }
    const tree=sum();
    if(pos!==pieces.length||vars.length>8||!vars.length||args&&args.length!==vars.length||new Set(vars.map(v=>v.toLowerCase())).size!==vars.length)throw Error('Check the variables');
    return {tree,args:args||vars,divisors};
  }
  function emit(node,lang){
    if(node.id)return node.id;
    if('n' in node)return String(node.n)+(Number.isInteger(node.n)&&['Java','C++','Apex'].includes(lang)?'.0':'');
    const x=emit(node.a,lang);
    return node.op==='neg'?'(-'+x+')':'('+x+' '+node.op+' '+emit(node.b,lang)+')';
  }
  function evaluate(node,vars){
    if(node.id)return vars[node.id];
    if('n' in node)return node.n;
    const a=evaluate(node.a,vars);
    if(node.op==='neg')return -a;
    const b=evaluate(node.b,vars);
    return node.op==='+'?a+b:node.op==='-'?a-b:node.op==='*'?a*b:a/b;
  }
  function generate(name,expr,params,lang){
    const {tree,args,divisors}=compile(expr,params);
    if(!safe(name)||args.includes(name))throw Error('Choose another function name');
    const sep=args.join(', '),body=emit(tree,lang),typed=t=>args.map(k=>t+' '+k).join(', ');
    const guard=divisors.map(x=>emit(x,lang)+' == 0');
    const filetype={Python:'py',JavaScript:'js','C++':'cpp',Java:'java',Apex:'cls'};
    const className='FormulaService';
    let code;
    if(lang==='Python'){
      code='def '+name+'('+sep+'):\n'+(guard.length?'    if '+guard.join(' or ')+':\n        raise ValueError("Division by zero")\n':'')+'    return '+body;
    }else if(lang==='JavaScript'){
      code='function '+name+'('+sep+') {\n'+(guard.length?'  if ('+guard.join(' || ').replaceAll(' == ',' === ')+') throw new RangeError("Division by zero");\n':'')+'  return '+body+';\n}';
    }else if(lang==='C++'){
      code=(guard.length?'#include <stdexcept>\n\n':'')+'double '+name+'('+typed('double')+') {\n'+(guard.length?'    if ('+guard.join(' || ')+') throw std::domain_error("Division by zero");\n':'')+'    return '+body+';\n}';
    }else{
      const apex=lang==='Apex',type=apex?'Decimal':'double';
      code='public '+(apex?'with sharing ':'')+'class '+className+' {\n    public static '+type+' '+name+'('+typed(type)+') {\n'+(guard.length?'        if ('+guard.join(' || ')+') throw new IllegalArgumentException("Division by zero");\n':'')+'        return '+body+';\n    }\n}';
    }
    const checks=[];
    for(const base of [2,5,10,0,-4]){
      const inputs=args.map((_,i)=>base+i);
      const out=evaluate(tree,Object.fromEntries(args.map((k,i)=>[k,inputs[i]])));
      if(!Number.isFinite(out))continue;
      const call=(['Java','Apex'].includes(lang)?className+'.':'')+name+'('+inputs.join(', ')+')';
      checks.push(call+' → '+Number(out.toPrecision(11)));
      if(checks.length===2)break;
    }
    if(!checks.length)throw Error('Unable to check this calculation');
    const filename=(['Java','Apex'].includes(lang)?className:name)+'.'+filetype[lang];
    return {mode:'Local code · '+lang,text:'I built '+name+' for '+args.length+' numeric input'+(args.length===1?'':'s')+'. It computes '+expr+'.',
      parts:[{title:filename,body:'The argument order is '+sep+'.'+(guard.length?' A zero denominator raises an exception.':''),language:lang,code,name:filename},
        {title:'Example checks',body:checks.join('\n')+'\nExpected values were calculated here from the expression. Run the generated function in your project to confirm them.'}],
      context:{domain:'formula',name,expr,args,lang}};
  }
  const simple={
    Python:{
      calculator:`def calculate(a, operator, b):
    if operator == "+":
        return a + b
    if operator == "-":
        return a - b
    if operator == "*":
        return a * b
    if operator == "/":
        if b == 0:
            raise ValueError("Division by zero")
        return a / b
    raise ValueError("Unknown operator")


if __name__ == "__main__":
    try:
        a = float(input("First number: "))
        op = input("Operator (+ - * /): ").strip()
        b = float(input("Second number: "))
        print(calculate(a, op, b))
    except ValueError as error:
        print(error)`,
      fibonacci:`def fibonacci(n):
    if type(n) is not int or n < 0:
        raise ValueError("Expected a non-negative integer")
    values = []
    a, b = 0, 1
    for _ in range(n):
        values.append(a)
        a, b = b, a + b
    return values


print(fibonacci(7))`
    },
    JavaScript:{
      calculator:`function calculate(a, operator, b) {
  if (!Number.isFinite(a) || !Number.isFinite(b)) throw new TypeError("Expected numbers");
  switch (operator) {
    case "+": return a + b;
    case "-": return a - b;
    case "*": return a * b;
    case "/":
      if (b === 0) throw new RangeError("Division by zero");
      return a / b;
    default: throw new RangeError("Unknown operator");
  }
}
console.log(calculate(18, "/", 3));`,
      fibonacci:`function fibonacci(n) {
  if (!Number.isSafeInteger(n) || n < 0 || n > 79) throw new RangeError("Use 0 to 79 terms");
  const values = [];
  let a = 0, b = 1;
  for (let i = 0; i < n; i++) {
    values.push(a);
    [a, b] = [b, a + b];
  }
  return values;
}
console.log(fibonacci(7));`
    }
  };
  function reply(raw,previous){
    const q=raw.trim().replace(/[.?!]+$/,'');
    const lang=languageOf(q);
    if(/\b(?:ruby|php|scala|swift|haskell|go|golang|rust|typescript|kotlin|bash|perl|powershell|matlab|r programming)\b|\bc(?:#(?!\w)|\s+(?:language|program|function))/i.test(q))return null;
    const follow=lang&&previous?.domain==='formula'&&/^(?:(?:now|same|do it|again|and|what about|convert it to|show it|in) )*(?:py|python|js|javascript|java|cpp|c\+\+|apex)(?: instead)?$/i.test(q);
    if(follow)return generate(previous.name,previous.expr,previous.args,lang);
    if(!lang&&!/\b(program|code|function|implement)\b/i.test(q)||/\b(?:how do i install|use recursion|with recursion|recursive|debug|compare|fix|explain why|website|ui|gui|react|html|css|scientific|complex|compound|game|database|animation|web app|without|don't)\b/i.test(q))return null;
    const sig=q.match(/\b([a-zA-Z]\w{0,36})\(\s*([a-zA-Z][\w, ]*)\s*\)\s*(?:(?:that |which |to )?(?:computes?|calculates?|returns?|for|using)|=|:)\s*(.+)$/i);
    const formula=q.match(/\b(?:formula|expression)\s*(?:is |[:=] )?(?:([a-zA-Z]\w*)\s*=\s*)?([a-zA-Z0-9(][\w ,+*/.()×÷-]*)$/i);
    if(sig||formula){
      const name=sig?.[1]||formula?.[1]||'calculate';
      const params=sig?sig[2].split(',').map(k=>k.trim()):null;
      const expr=(sig?.[3]||formula[2]).replace(/ (?:in (?:python|javascript|cpp|c\+\+|java|js|apex)|with (?:tests|examples))$/i,'').trim();
      if(!/[+*/×÷-]/.test(expr))return null;
      try{return generate(name,expr,params,lang||'Python');}
      catch{return {mode:'Code · check input',text:'I couldn’t validate this formula. Use distinct parameter names, numbers, parentheses and +, −, * or /. Example: Write a Python function total(price, qty, tax) that returns price * qty * (1 + tax / 100).'};}
    }
    const kind=/\b(?:basic|simple|arithmetic|console|cli|line|a|an|python|javascript|js|create|build|write|make) calculator\b/i.test(q)?'calculator':/\bfibonacci (?:sequence|series|list|numbers)\b/i.test(q)&&!/\b(?:nth|up to|sum|only even)\b/i.test(q)?'fibonacci':null;
    const language=lang||'Python';
    if(!kind||!simple[language]||/\b(?:bmi|tip|cost|loan|age|gst|interest|mortgage|percentage|discount|financial|income|currency|emi|factorial|area|grade)\b/i.test(q))return null;
    const path=kind+(language==='Python'?'.py':'.js');
    return {mode:'Local code · '+language,text:kind==='calculator'?'This calculator handles addition, subtraction, multiplication and division. It rejects division by zero.':'This generates the first n Fibonacci terms starting at zero. The loop builds the list in linear time.',
      parts:[{title:path,name:path,code:simple[language][kind],language},{title:'Run and check',body:'Save the file and run '+(language==='Python'?'python ':'node ')+path+'. '+(kind==='calculator'?'Check 18 / 3 → 6, then try 18 / 0 to exercise the error.':'For seven terms expect 0, 1, 1, 2, 3, 5, 8.')}]};
  }
  window.CoreCompose=Object.freeze({reply,generate});
})();
