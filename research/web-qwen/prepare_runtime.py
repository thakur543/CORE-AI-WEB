"""Build only reviewed pinned runtime files into research/web-qwen/vendor.
Does not download model weights. Run on a test checkout, not during page load.
"""
from pathlib import Path
import base64,hashlib,io,tarfile,urllib.request

ROOT=Path(__file__).resolve().parent
VENDOR=ROOT/"vendor"
PACKAGES={
 "transformers":("https://registry.npmjs.org/@huggingface/transformers/-/transformers-4.2.0.tgz","8BRCoBMH0XsWaEIamuR0LrJGAfftgHAfb2Vrffy0VKlSAE/MnUJ5/h/zTfEP3fDIft+nk7TqB8xXEyABGitBjQ=="),
 "ort":("https://registry.npmjs.org/onnxruntime-web/-/onnxruntime-web-1.26.0-dev.20260416-b7804b056c.tgz","MD6Ss4GSpQBo6zqoJzyT9LRbKYs7x/JVN23FT24EcEvlqF4VuzPOeH6X38orZPKHQDbprn7K+SBpu0/mj2CQiw=="),
 "common":("https://registry.npmjs.org/onnxruntime-common/-/onnxruntime-common-1.24.0-dev.20251116-b39e144322.tgz","BOoomdHYmNRL5r4iQ4bMvsl2t0/hzVQ3OM3PHD0gxeXu1PmggqBv3puZicEUVOA3AtHHYmqZtjMj9FOfGrATTw=="),
 "noble":("https://registry.npmjs.org/@noble/hashes/-/hashes-2.0.1.tgz","XlOlEbQcE9fmuXxrVTXCTlG2nlRXa9Rj3rr5Ue/+tX+nmkgbX720YHh0VR3hBF9xDvwnb8D2shVGOwNx+ulArw==")
}
def package(key):
    url,expected=PACKAGES[key]
    with urllib.request.urlopen(url,timeout=60) as r:
        payload=r.read(200_000_001)
    if len(payload)>200_000_000 or base64.b64encode(hashlib.sha512(payload).digest()).decode()!=expected:
        raise ValueError("Package integrity mismatch: "+key)
    print("SHA-512 verified",key,len(payload),flush=True)
    return tarfile.open(fileobj=io.BytesIO(payload),mode="r:gz")
def copy(t,name,dest):
    item=t.getmember(name)
    if not item.isfile():
        raise ValueError("Runtime path not regular file: "+name)
    dest.parent.mkdir(parents=True,exist_ok=True)
    dest.write_bytes(t.extractfile(item).read())
def tree(t,prefix,dest):
    for item in t.getmembers():
        if item.isfile() and item.name.startswith(prefix):
            rel=Path(item.name[len(prefix):])
            if rel.is_absolute() or ".." in rel.parts:
                raise ValueError("Bad package path")
            if rel.suffix in (".js",".mjs",".wasm"):
                copy(t,item.name,dest/rel)
def license(t,key):
    for name in ("package/LICENSE","package/LICENSE.md","package/LICENSE.txt"):
        if name in t.getnames():
            copy(t,name,VENDOR/("LICENSE-"+key+".txt"))
            return
def main():
    VENDOR.mkdir(parents=True,exist_ok=True)
    with package("transformers") as t:
        copy(t,"package/dist/transformers.web.js",VENDOR/"transformers.web.js")
        license(t,"transformers")
    with package("ort") as t:
        for name in ("ort.webgpu.bundle.min.mjs","ort-wasm-simd-threaded.jsep.mjs","ort-wasm-simd-threaded.jsep.wasm"):
            copy(t,"package/dist/"+name,VENDOR/name)
        license(t,"ort")
    with package("common") as t:
        tree(t,"package/dist/esm/",VENDOR/"common")
        license(t,"common")
    with package("noble") as t:
        for item in t.getmembers():
            if item.isfile() and item.name.startswith("package/") and item.name.count("/")==1 and item.name.endswith(".js"):
                copy(t,item.name,VENDOR/"noble"/Path(item.name).name)
        license(t,"noble")
    # Reviewed exact import names from the official prebuilt web module.
    path=VENDOR/"transformers.web.js"
    src=path.read_text("utf8")
    src=src.replace('"onnxruntime-web/webgpu"','"./ort.webgpu.bundle.min.mjs"').replace('"onnxruntime-common"','"./common/index.js"')
    path.write_text(src,"utf8")
    print("Pinned runtime ready; no model or screen data downloaded.",flush=True)
if __name__=="__main__":
    main()
