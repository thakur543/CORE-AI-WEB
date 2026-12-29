"""Export the exact int8 rows reachable by the native dialogue tokenizer."""
import base64,hashlib,json,re
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
def render():
    raw=(ROOT/'core-lm.json').read_bytes()
    sha=hashlib.sha256(raw).hexdigest()
    assert sha==json.loads((ROOT/'evidence/active-model.json').read_bytes())['candidate_sha256']
    pack=json.loads(raw)
    scale,encoded=pack['weights']['prompt']
    data=base64.b64decode(encoded,validate=True)
    assert len(data)==64*len(pack['features'])
    index={word:i for i,(word,_) in enumerate(pack['features']) if re.fullmatch('[a-z0-9]+',word)}
    rows=b''.join(data[i*64:i*64+64] for i in index.values())
    out=dict(source=sha,labels=pack['dialogue']['labels'],words=list(index),
             prompt=[scale,base64.b64encode(rows).decode()],dialogue=pack['weights']['dialogue'])
    # Only arrays, strings, positive scales and dictionaries. Native installer accepts .py sources only.
    return 'PACK = '+json.dumps(out,separators=(',',':'))+'\n'

if __name__=='__main__':
    (ROOT/'tools/native_live_dialogue_data.py').write_bytes(render().encode())
