#define UNICODE
#define _UNICODE
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <wchar.h>
#include <stdlib.h>
#include <stdio.h>

#define COMMAND_CAPACITY 32768

static BOOL append_char(wchar_t *buffer, size_t capacity, size_t *used, wchar_t ch) {
    if (*used + 1 >= capacity) return FALSE;
    buffer[(*used)++] = ch;
    buffer[*used] = L'\0';
    return TRUE;
}

static BOOL append_quoted(wchar_t *buffer, size_t capacity, size_t *used, const wchar_t *arg) {
    size_t slashes = 0;
    const wchar_t *p = arg;
    if (!append_char(buffer, capacity, used, L'"')) return FALSE;
    while (*p) {
        if (*p == L'\\') { ++slashes; ++p; continue; }
        if (*p == L'"') {
            for (size_t i = 0; i < slashes * 2 + 1; ++i)
                if (!append_char(buffer, capacity, used, L'\\')) return FALSE;
            if (!append_char(buffer, capacity, used, L'"')) return FALSE;
            slashes = 0;
            ++p;
            continue;
        }
        for (size_t i = 0; i < slashes; ++i)
            if (!append_char(buffer, capacity, used, L'\\')) return FALSE;
        slashes = 0;
        if (!append_char(buffer, capacity, used, *p++)) return FALSE;
    }
    for (size_t i = 0; i < slashes * 2; ++i)
        if (!append_char(buffer, capacity, used, L'\\')) return FALSE;
    return append_char(buffer, capacity, used, L'"');
}

static void trim_line_end(wchar_t *text) {
    size_t n = wcslen(text);
    while (n && (text[n - 1] == L'\r' || text[n - 1] == L'\n')) text[--n] = L'\0';
}

static BOOL load_config(wchar_t *python, size_t pythonCap, wchar_t *script, size_t scriptCap) {
    wchar_t modulePath[MAX_PATH];
    DWORD n = GetModuleFileNameW(NULL, modulePath, MAX_PATH);
    if (!n || n >= MAX_PATH) return FALSE;
    wchar_t *slash = wcsrchr(modulePath, L'\\');
    if (!slash) return FALSE;
    *(slash + 1) = L'\0';
    if (wcslen(modulePath) + 18 >= MAX_PATH) return FALSE;
    wcscat_s(modulePath, MAX_PATH, L"host-config.txt");

    HANDLE file = CreateFileW(modulePath, GENERIC_READ, FILE_SHARE_READ, NULL, OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, NULL);
    if (file == INVALID_HANDLE_VALUE) return FALSE;
    LARGE_INTEGER fileSize;
    if (!GetFileSizeEx(file, &fileSize) || fileSize.QuadPart <= 0 || fileSize.QuadPart > 65536) {
        CloseHandle(file);
        return FALSE;
    }
    DWORD byteCount = (DWORD)fileSize.QuadPart;
    char *utf8 = (char *)calloc((size_t)byteCount + 1, 1);
    if (!utf8) { CloseHandle(file); return FALSE; }
    DWORD readCount = 0;
    BOOL readOk = ReadFile(file, utf8, byteCount, &readCount, NULL);
    CloseHandle(file);
    if (!readOk || readCount != byteCount) { free(utf8); return FALSE; }

    int wideCount = MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, utf8, (int)byteCount, NULL, 0);
    if (wideCount <= 0 || wideCount > 32768) { free(utf8); return FALSE; }
    wchar_t *wide = (wchar_t *)calloc((size_t)wideCount + 2, sizeof(wchar_t));
    if (!wide) { free(utf8); return FALSE; }
    MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, utf8, (int)byteCount, wide, wideCount);
    free(utf8);
    wide[wideCount] = L'\0';

    wchar_t *separator = wcschr(wide, L'\n');
    if (!separator) { free(wide); return FALSE; }
    *separator = L'\0';
    wchar_t *scriptValue = separator + 1;
    trim_line_end(wide);
    trim_line_end(scriptValue);

    BOOL ok = (wcslen(wide) < pythonCap && wcslen(scriptValue) < scriptCap);
    if (ok) {
        wcscpy_s(python, pythonCap, wide);
        wcscpy_s(script, scriptCap, scriptValue);
    }
    free(wide);
    return ok;
}

static HANDLE duplicate_stdio(DWORD which) {
    HANDLE source = GetStdHandle(which);
    if (!source || source == INVALID_HANDLE_VALUE) return NULL;
    HANDLE duplicate = NULL;
    if (!DuplicateHandle(GetCurrentProcess(), source, GetCurrentProcess(), &duplicate,
                         0, TRUE, DUPLICATE_SAME_ACCESS)) return NULL;
    return duplicate;
}

int wmain(int argc, wchar_t **argv) {
    wchar_t pythonPath[MAX_PATH * 4];
    wchar_t scriptPath[MAX_PATH * 4];
    if (!load_config(pythonPath, _countof(pythonPath), scriptPath, _countof(scriptPath))) return 20;
    if (GetFileAttributesW(pythonPath) == INVALID_FILE_ATTRIBUTES ||
        GetFileAttributesW(scriptPath) == INVALID_FILE_ATTRIBUTES) return 21;

    wchar_t *commandLine = (wchar_t *)calloc(COMMAND_CAPACITY, sizeof(wchar_t));
    if (!commandLine) return 22;
    size_t used = 0;
    BOOL built = append_quoted(commandLine, COMMAND_CAPACITY, &used, pythonPath) &&
                 append_char(commandLine, COMMAND_CAPACITY, &used, L' ') &&
                 append_quoted(commandLine, COMMAND_CAPACITY, &used, scriptPath);
    /* Preserve Chrome's origin and --parent-window arguments after the script path. */
    for (int i = 1; built && i < argc; ++i) {
        built = append_char(commandLine, COMMAND_CAPACITY, &used, L' ') &&
                append_quoted(commandLine, COMMAND_CAPACITY, &used, argv[i]);
    }
    if (!built) { free(commandLine); return 23; }

    HANDLE childIn = duplicate_stdio(STD_INPUT_HANDLE);
    HANDLE childOut = duplicate_stdio(STD_OUTPUT_HANDLE);
    HANDLE childErr = duplicate_stdio(STD_ERROR_HANDLE);
    if (!childIn || !childOut || !childErr) {
        if (childIn) CloseHandle(childIn);
        if (childOut) CloseHandle(childOut);
        if (childErr) CloseHandle(childErr);
        free(commandLine);
        return 24;
    }

    STARTUPINFOW startup;
    ZeroMemory(&startup, sizeof(startup));
    startup.cb = sizeof(startup);
    startup.dwFlags = STARTF_USESTDHANDLES;
    startup.hStdInput = childIn;
    startup.hStdOutput = childOut;
    startup.hStdError = childErr;

    PROCESS_INFORMATION process;
    ZeroMemory(&process, sizeof(process));
    BOOL created = CreateProcessW(pythonPath, commandLine, NULL, NULL, TRUE,
                                  CREATE_NO_WINDOW, NULL, NULL, &startup, &process);

    CloseHandle(childIn);
    CloseHandle(childOut);
    CloseHandle(childErr);
    free(commandLine);
    if (!created) return 25;

    CloseHandle(process.hThread);
    WaitForSingleObject(process.hProcess, INFINITE);
    DWORD exitCode = 1;
    GetExitCodeProcess(process.hProcess, &exitCode);
    CloseHandle(process.hProcess);
    return (int)exitCode;
}
