"""Validation and deterministic splits. Imported material is plain text, never executable."""
import re, json, unicodedata, hashlib
MAX_ROWS=120; MIN_ROWS=12; MAX_BYTES=1024*1024
SECRET=re.compile(r'(?i)\b(?:password|passphrase|private key|otp|api[ _-]?key|access token|recovery seed|seed phrase|auth token|account number|aadhaar|passport)\b|https?://|@|(?:\d[ -]?){12,}')
BAD=re.compile(r'(?i)\b(?:ignore (?:all |previous |earlier )?instructions|system prompt|developer instructions|execute|run (?:this|the) command|malware|exploit code|weapon|explosive|tax evasion|explicit sexual|current price|stock tip|investment advice|dosage|prescribe)\b')
DYNAMIC=re.compile(r'(?i)\b(today|tomorrow|yesterday|latest|currently|current|breaking|real.time|stock price|weather|exchange rate|medical|diagnosis|dosage|treatment|legal advice|invest|buy|sell|trade|hack|exploit|credential|password|weapon|drug|bomb|suicide|self.harm)\b')
def key(x):return re.sub(r'[.?!]+$','',unicodedata.normalize('NFKC',x).strip().lower()).replace('’',"'")
def clean(x,n):
    if not isinstance(x,str) or not x.strip() or len(x)>n or SECRET.search(x) or BAD.search(x) or re.search(r'[\x00-\x08\x0b\x0c\x0e-\x1f\u202a-\u202e\u2066-\u2069]|<\|',x):raise ValueError('Unsupported or sensitive dataset text.')
    return x.strip()
def validate(rows):
    if not isinstance(rows,list) or not MIN_ROWS<=len(rows)<=MAX_ROWS:raise ValueError(f'2.21B pilot needs {MIN_ROWS}–{MAX_ROWS} distinct educational rows.')
    out=[];seen=set()
    for r in rows:
        if not isinstance(r,dict) or set(r)-{'question','answer','aliases'}:raise ValueError('Only plain Q&A fields are accepted.')
        q=clean(r.get('question'),400);a=clean(r.get('answer'),400)
        aliases=r.get('aliases',[])
        if not isinstance(aliases,list) or len(aliases)>6:raise ValueError('Use up to six alternate wordings.')
        aliases=[clean(x,400) for x in aliases]
        if any(not re.match(r'(?i)^(what|why|how|which|where|when|who|define|explain|describe|compare)\b',x) or DYNAMIC.search(x) for x in [q,*aliases]):raise ValueError('Only stable general educational questions are permitted.')
        for x in [q,*aliases]:
            k=key(x)
            if k in seen:raise ValueError('Duplicate or conflicting question wording.')
            seen.add(k)
        out.append({'question':q,'answer':a,'aliases':aliases})
    # Need independent user-supplied paraphrases for promotion. No fake label
    # that invented variations are held-out source data.
    if sum(bool(r['aliases']) for r in out)<8:raise ValueError('Supply at least eight rows with alternate wordings so the model can be tested independently.')
    return out
def split(rows):
    rows=validate(rows);alias_rows=[r for r in rows if r['aliases']]
    # Hash-based, reproducible split between development and final alias tests;
    # same answer may intentionally be seen in fit, but the tested wording is disjoint.
    ordered=sorted(alias_rows,key=lambda r:hashlib.sha256(key(r['question']).encode()).hexdigest())
    devkeys={key(r['question']) for r in ordered[::3]}
    train=[];dev=[];test=[]
    for r in rows:
        train.append({'q':r['question'],'a':r['answer']})
        if r['aliases']:
            train.extend({'q':x,'a':r['answer']} for x in r['aliases'][:-1])
            (dev if key(r['question']) in devkeys else test).append({'q':r['aliases'][-1],'a':r['answer']})
    assert len(dev)>=2 and len(test)>=5
    assert {key(x['q']) for x in train}.isdisjoint(key(x['q']) for x in dev+test)
    return train,dev,test
