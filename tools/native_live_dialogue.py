"""Read-only CORE-LM dialogue inference. No files, screen, actions, profile or network at inference."""
from array import array
from base64 import b64decode
import math,re,unicodedata
from native_live_dialogue_data import PACK

LABELS=PACK['labels']
INDEX={w:i for i,w in enumerate(PACK['words'])}
def tensor(key,count):
    factor,data=PACK[key]
    values=array('b',b64decode(data,validate=True))
    if len(values)!=count or factor<=0:raise ValueError('Invalid dialogue tensor')
    return factor,values
S,PROMPT=tensor('prompt',len(INDEX)*64)
T,HEAD=tensor('dialogue',8257*len(LABELS))

def words(s):
    return re.findall('[a-z0-9]+',unicodedata.normalize('NFKC',s).lower().replace('’','').replace("'",""))

def classify(q,previous=''):
    a=words(q)[:48];b=words(previous[-300:])[-12:];f={}
    if not a:return 'other',0
    def add(key,x):
        h=2166136261
        for c in key:h=((h^ord(c))*16777619)&0xffffffff
        f[h&8191]=x
    for i,w in enumerate(a):
        add('='+w,2)
        if i:add(':'+a[i-1]+' '+w,1.25)
        padded='^'+w+'$'
        for j in range(len(padded)-2):add('~'+padded[j:j+3],.7)
    line=' '.join(a)
    add('first:'+a[0],.7);add('last:'+a[-1],.7);add('n:'+str(min(len(a),9)),.65)
    if len(a)<8:add('line:'+line,.65)
    if b and len(a)<=8:
        ack=len(a)<=5 and a[0] in 'yes yeah ok okay sure yep yup please definitely absolutely bet sounds go do'.split()
        for w in dict.fromkeys(b):
            add('p:'+w,.27)
            if ack:add('ack:'+w,2.5)
            if len(a)<4:add('with:'+line+'/'+w,.91)
    norm=max(1,math.sqrt(sum(x*x for x in f.values())))
    terms=[(k,x/norm) for k,x in f.items()]
    rows=[INDEX[w]*64 for w in dict.fromkeys(a) if w in INDEX]
    if rows:
        for j in range(64):
            h=sum(PROMPT[i+j] for i in rows)*S
            terms.append((8192+j,.14*math.tanh(h/math.sqrt(len(rows)))))
    terms.append((8256,.32))
    n=len(LABELS)
    scores=[T*sum(HEAD[k*n+j]*x for k,x in terms) for j in range(n)]
    top=max(scores)
    return LABELS[scores.index(top)],1/sum(math.exp(x-top) for x in scores)

TERMS={'fr':('for real','You finished already? Fr?'),'ngl':('not gonna lie','Ngl, that took longer than I expected.'),
       'idk':('I don’t know','Idk yet, let me check.'),'sus':('suspicious','That link looks sus.'),
       'tbh':('to be honest','Tbh, I liked the first one.'),'rn':('right now','I’m busy rn.'),
       'brb':('be right back','Brb, I need some water.'),'frfr':('for real, for real','I need a break frfr.')}
REPLIES={
 'hello':'Hey! How’s your day going?', 'checkin':'I’m here and ready to chat. How’s your day going?',
 'casual':'I’m listening. What’s on your mind?', 'thanks':'You’re welcome! Glad that helped.',
 'bye':'Take care! See you next time.', 'happy':'Glad to hear it! What’s been going well?',
 'low':'I’m sorry it’s been rough. Would you like to talk about what happened?',
 'stress':'That sounds like a lot of pressure. What’s the hardest part right now?',
 'frustrated':'That sounds frustrating. What did you try, and what happened?',
 'bored':'Try this riddle. I have keys, space and Enter, but no locks. What am I?',
 'joke':'Why did the calendar take a break? Its days were numbered.',
 'motivate':'Pick one tiny step you can finish in five minutes. What will you start with?',
 'uncertain':'What are you trying to do? We can take it one step at a time.',
 'skeptic':'What seems suspicious? Leave out any private details.',
 'react':'Which part should we double-check?', 'agree':'Okay. What would you like to do next?'}
BLOCK=re.compile(r"[@/={}\\]|\d{4}|\b(?:password|passcode|secret|otp|pin|token|card|bank|key|account|address|screen|file|cursor|visible|window|menu|button|click|tap|open|launch|press|type|write|paste|send|delete|buy|run|search|save|stop|install|emergency|suicide|harm|die|kill)\b")
def clean(s):
    s=' '.join(s.lower().replace('’',"'").split()).strip('?.! ')
    return re.sub(r'\b(?:f r|i d k|n g l|s u s)\b',lambda m:m[0].replace(' ',''),s)
def glossary(s):
    tokens=words(s)
    if not set(tokens)<=set(TERMS)|set('can you tell me what are is whats the meaning in of stand for do does means mean texting chat slang and or about how explain define please'.split()):return []
    return list(dict.fromkeys(t for t in tokens if t in TERMS))
def reply(text,previous=None):
    q=clean(text)
    if not q or len(q)>250 or BLOCK.search(q):return
    prev=clean(previous[0]) if previous else ''
    if BLOCK.search(prev):prev=''
    terms=glossary(q)
    if terms and (q not in ('idk','sus','fr') or not prev or glossary(prev)):
        return ' '.join(t.upper()+' means '+TERMS[t][0]+'.' for t in terms)
    if q in ('use it in a sentence','use that in a sentence','give me an example','example','one example') and glossary(prev):
        return TERMS[glossary(prev)[-1]][1]
    if q in ('shorter','make it shorter','in one sentence','in short') and prev:
        return re.split(r'(?<=[.!?])\s+',previous[1],1)[0]
    if q in ('what did i ask','what was my last question') and prev:return 'You asked “'+previous[0][:150]+'”.'
    if q in ('another','another one','one more') and 'joke' in prev:return 'What kind of music do balloons hate? Pop.'
    if q in ('keyboard','a keyboard','idk','i give up') and 'bored' in prev:return 'A keyboard! The clues are the space bar and Enter.'
    goal=re.search(r'\b(?:studying|learning|revising) ([a-z]{3,28})\b|\b([a-z]{3,28}) (?:exam|test|quiz)\b',q)
    if goal and re.match(r"^(?:i |i'm |im |my )",q) and not re.search(r'stress|worried|nervous|anxious|failed|passed',q):
        return 'You’re working on '+(goal[1] or goal[2])+'. Would you like a short study plan?'
    if prev and previous[1].startswith('You’re working on ') and re.fullmatch(r'(?:yes|sure|ok|go ahead|make (?:me )?a plan)(?: please)?',q):
        return 'For '+previous[1].split(' on ',1)[1].split('.')[0]+', take 5 minutes to recall key ideas, 15 for practice and 5 to check mistakes.'
    if re.match(r"^(?:what|how|where|which|when|who|why|explain|calculate|describe|define|is|can|give|tell)\b",q) and not re.search(r"^(?:how (?:are|r) (?:u|you)|what.?s up|can we (?:talk|chat))\b|\b(?:joke|laugh|motivate me)\b",q):return
    if not re.search(r"^(?:h[ieo]|yo|sup|w[hb]|ngl|idk|tbh|fr|sus|ty|th|bye|good|i\b|im\b|my |can we|tell|give|please|that |this |feeling|how|motivate|bro|ok|yeah|nah|sure|lol|no cap|same|gotta)",q):return
    label,score=classify(q,prev)
    if score>=.68:return REPLIES.get(label)
