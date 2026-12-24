#!/usr/bin/env bash
# Builds a packaged native CPU executable only from verified upstream source + fixed adapter patch.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
src="$(realpath "$1")"
abi="$2"
test "$(git -C "$src" rev-parse HEAD)" = '76559a2ae2a098a09386e04b0a36d6bce6d0f2d7'
case "$abi" in arm64-v8a|x86_64) ;; *) exit 2 ;; esac
# stdout/stderr logs are never interpreted. Capture generated token pieces in one bounded private result file.
python3 - "$src/tools/mtmd/mtmd-cli.cpp" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1]); text=p.read_text()
if "// CORE_ACTION_RESULT private adapter" not in text:
    a="    llama_tokens generated_tokens;\n    for (int i = 0; i < n_predict; i++) {"
    b='        LOG("%s", common_token_to_piece(ctx.lctx, token_id).c_str());'
    c="    std::string generated_text = common_detokenize(ctx.lctx, generated_tokens);"
    assert all(text.count(x)==1 for x in (a,b,c)), "upstream generated-token adapter mismatch"
    text=text.replace(a,"    // CORE_ACTION_RESULT private adapter\n    std::string core_action;\n"+a)
    text=text.replace(b, "        core_action += common_token_to_piece(ctx.lctx, token_id);\n"+b)
    text=text.replace(c,'''    if (const char *path = std::getenv("CORE_ACTION_RESULT")) {
        if (g_is_interrupted || core_action.size() > 128) return 1;
        FILE *f = std::fopen(path, "wb");
        if (!f) return 1;
        size_t written = std::fwrite(core_action.data(), 1, core_action.size(), f);
        int closed = std::fclose(f);
        if (written != core_action.size() || closed != 0) return 1;
    }
'''+c)
    main="int main(int argc, char ** argv) {"
    assert text.count(main)==1
    text=text.replace(main,main+"\n    pid_t parent = getppid();\n    if (parent <= 1 || prctl(PR_SET_PDEATHSIG, SIGKILL) != 0 || getppid() != parent) return 1;")
    text="#include <cstdio>\n#include <cstdlib>\n#include <sys/prctl.h>\n#include <unistd.h>\n#include <signal.h>\n"+text
    p.write_text(text)
PY
cmake -S "$src" -B "$src/build-core-$abi" -G Ninja \
  -DCMAKE_TOOLCHAIN_FILE="$ANDROID_NDK/build/cmake/android.toolchain.cmake" \
  -DANDROID_ABI="$abi" -DANDROID_PLATFORM=android-34 -DANDROID_STL=c++_static -DANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES=ON \
  -DGGML_NATIVE=OFF -DGGML_OPENMP=OFF -DGGML_LLAMAFILE=OFF -DGGML_CPU_KLEIDIAI=OFF -DGGML_BACKEND_DL=OFF \
  -DLLAMA_OPENSSL=OFF -DBUILD_SHARED_LIBS=OFF -DLLAMA_BUILD_TESTS=OFF -DLLAMA_BUILD_EXAMPLES=OFF \
  -DLLAMA_BUILD_TOOLS=ON -DLLAMA_BUILD_SERVER=OFF -DLLAMA_BUILD_APP=OFF -DLLAMA_BUILD_UI=OFF -DMTMD_VIDEO=OFF -DCMAKE_BUILD_TYPE=Release
cmake --build "$src/build-core-$abi" --target llama-mtmd-cli --parallel 4
# Standard APK lib/ABI placement for packaged native code, extracted only by Android Package Manager.
dest="$here/runtime-jni/$abi"; mkdir -p "$dest"
cp "$src/build-core-$abi/bin/llama-mtmd-cli" "$dest/libcore_qwen_exec.so"
file "$dest/libcore_qwen_exec.so"
