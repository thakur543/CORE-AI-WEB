"""Verify actual public GitHub exact commit tree and codeload ZIP (no execution)."""
import os,sys,tempfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
from native_live_updater import ReleaseClient,verify_archive,Updater,sha_ok
sha=os.environ["CORE_RELEASE_TEST_SHA"];assert sha_ok(sha)
with tempfile.TemporaryDirectory() as d:
    root=Path(d);stage=root/"stage";stage.mkdir();archive=root/"actual.zip"
    c=ReleaseClient();tree,blobs=c.tree(sha);c.archive(sha,archive);verify_archive(archive,sha,tree,blobs,stage)
    print("PASS actual fixed public GitHub API exact commit/tree + codeload ZIP validated",sha,len(blobs),"tracked blobs; only verified native source extracted",flush=True)
