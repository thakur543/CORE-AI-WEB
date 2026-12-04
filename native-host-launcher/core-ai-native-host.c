#define UNICODE
#define _UNICODE
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <wchar.h>
#include <stdlib.h>
#include <stdio.h>

#define COMMAND_CAPACITY 32768

static void log_message(const wchar_t *message) {
    wchar_t localAppData[MAX_PATH * 4];
    DWORD n = GetEnvironmentVariableW(L"LOCALAPPDATA", localAppData, _countof(localAppData));
    if (!n || n >= _countof(localAppData)) return;
    if (wcslen(localAppData) + 40 >= _countof(localAppData)) return;
    wcscat_s(localAppData, _countof(localAppData), L"\\CORE-AI\\native-host-launcher-debug.log");

    HANDLE file = CreateFileW(localAppData, FILE_APPEND_DATA, FILE_SHARE_READ | FILE_SHARE_WRITE,
                              NULL, OPEN_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
    if (file == INVALID_HANDLE_VALUE) return;

    SYSTEMTIME st;
    GetLocalTime(&st);
    wchar_t line[4096];
    _snwprintf_s(line, _countof(line), _TRUNCATE,
        L"%04u-%02u-%02u %02u:%02u:%02u pid=%lu %ls\r\n",
        st.wYear, st.wMonth, st.wDay, st.wHour, st.wMinute, st.wSecond,
        GetCurrentProcessId(), message ? message : L"");
    DWORD bytes = (DWORD)(wcslen(line) * sizeof(wchar_t));
    DWORD written = 0;
    WriteFile(file, line, bytes, &written, NULL);
    CloseHandle(file);
}

static void log_code(const wchar_t *label, DWORD code) {
    wchar_t message[512];
    _snwprintf_s(message, _countof(message), _TRUNCATE, L"%ls error=%lu (0x%08lX)", label, code, code);
    log_message(message);
}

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
    if (!n || n >= MAX_PATH) { log_code(L"GetModuleFileName", GetLastError()); return FALSE; }
    wchar_t *slash = wcsrchr(modulePath, L'\\');
    if (!slash) { log_message(L"Cannot find launcher directory separator"); return FALSE; }
    *(slash + 1) = L'\0';
    if (wcslen(modulePath) + 18 >= MAX_PATH) { log_message(L"Launcher directory path is too long"); return FALSE; }
    wcscat_s(modulePath, MAX_PATH, L"host-config.txt");
    log_message(L"Reading host-config.txt");

    HANDLE file = CreateFileW(modulePath, GENERIC_READ, FILE_SHARE_READ, NULL, OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, NULL);
    if (file == INVALID_HANDLE_VALUE) { log_code(L"Open host-config.txt", GetLastError()); return FALSE; }
    LARGE_INTEGER fileSize;
    if (!GetFileSizeEx(file, &fileSize) || fileSize.QuadPart <= 0 || fileSize.QuadPart > 65536) {
        log_code(L"Invalid host-config.txt size", GetLastError());
        CloseHandle(file);
        return FALSE;
    }
    DWORD byteCount = (DWORD)fileSize.QuadPart;
    char *utf8 = (char *)calloc((size_t)byteCount + 1, 1);
    if (!utf8) { log_message(L"Out of memory reading host-config.txt"); CloseHandle(file); return FALSE; }
    DWORD readCount = 0;
    BOOL readOk = ReadFile(file, utf8, byteCount, &readCount, NULL);
    CloseHandle(file);
    if (!readOk || readCount != byteCount) { log_code(L"Read host-config.txt", GetLastError()); free(utf8); return FALSE; }

    int wideCount = MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, utf8, (int)byteCount, NULL, 0);
    if (wideCount <= 0 || wideCount > 32768) { log_code(L"Decode host-config.txt", GetLastError()); free(utf8); return FALSE; }
    wchar_t *wide = (wchar_t *)calloc((size_t)wideCount + 2, sizeof(wchar_t));
    if (!wide) { log_message(L"Out of memory decoding host-config.txt"); free(utf8); return FALSE; }
    MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, utf8, (int)byteCount, wide, wideCount);
    free(utf8);
    wide[wideCount] = L'\0';

    wchar_t *separator = wcschr(wide, L'\n');
    if (!separator) { log_message(L"host-config.txt must contain Python path and host script path on separate lines"); free(wide); return FALSE; }
    *separator = L'\0';
    wchar_t *scriptValue = separator + 1;
    trim_line_end(wide);
    trim_line_end(scriptValue);

    BOOL ok = (wcslen(wide) < pythonCap && wcslen(scriptValue) < scriptCap);
    if (ok) {
        wcscpy_s(python, pythonCap, wide);
        wcscpy_s(script, scriptCap, scriptValue);
        log_message(L"host-config.txt parsed successfully");
    } else {
        log_message(L"host-config.txt contains a path that is too long");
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
    log_message(L"Launcher started");
    wchar_t pythonPath[MAX_PATH * 4];
    wchar_t scriptPath[MAX_PATH * 4];
    if (!load_config(pythonPath, _countof(pythonPath), scriptPath, _countof(scriptPath))) {
        log_message(L"Launcher stopping: config load failed");
        return 20;
    }
    if (GetFileAttributesW(pythonPath) == INVALID_FILE_ATTRIBUTES) { log_code(L"Python path missing", GetLastError()); return 21; }
    if (GetFileAttributesW(scriptPath) == INVALID_FILE_ATTRIBUTES) { log_code(L"native_host.py missing", GetLastError()); return 21; }

    wchar_t *commandLine = (wchar_t *)calloc(COMMAND_CAPACITY, sizeof(wchar_t));
    if (!commandLine) { log_message(L"Out of memory creating Python command line"); return 22; }
    size_t used = 0;
    BOOL built = append_quoted(commandLine, COMMAND_CAPACITY, &used, pythonPath) &&
                 append_char(commandLine, COMMAND_CAPACITY, &used, L' ') &&
                 append_quoted(commandLine, COMMAND_CAPACITY, &used, scriptPath);
    for (int i = 1; built && i < argc; ++i) {
        built = append_char(commandLine, COMMAND_CAPACITY, &used, L' ') &&
                append_quoted(commandLine, COMMAND_CAPACITY, &used, argv[i]);
    }
    if (!built) { log_message(L"Failed to build quoted Python command line"); free(commandLine); return 23; }

    HANDLE childIn = duplicate_stdio(STD_INPUT_HANDLE);
    HANDLE childOut = duplicate_stdio(STD_OUTPUT_HANDLE);
    HANDLE childErr = duplicate_stdio(STD_ERROR_HANDLE);
    if (!childIn || !childOut) {
        log_code(L"Duplicate stdin/stdout handles failed", GetLastError());
        if (childIn) CloseHandle(childIn);
        if (childOut) CloseHandle(childOut);
        if (childErr) CloseHandle(childErr);
        free(commandLine);
        return 24;
    }

    /* Chrome's Native Messaging contract requires stdin/stdout. stderr is optional.
       If Chrome did not provide stderr, safely redirect child stderr to NUL. */
    if (!childErr) {
        SECURITY_ATTRIBUTES sa;
        sa.nLength = sizeof(sa);
        sa.lpSecurityDescriptor = NULL;
        sa.bInheritHandle = TRUE;
        childErr = CreateFileW(L"NUL", GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE,
                               &sa, OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, NULL);
        if (childErr == INVALID_HANDLE_VALUE) childErr = NULL;
    }
    if (!childErr) {
        log_code(L"Could not create fallback stderr handle", GetLastError());
        CloseHandle(childIn); CloseHandle(childOut); free(commandLine); return 24;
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
    log_message(L"Starting Python child process");
    BOOL created = CreateProcessW(pythonPath, commandLine, NULL, NULL, TRUE,
                                  CREATE_NO_WINDOW, NULL, NULL, &startup, &process);
    DWORD createError = created ? ERROR_SUCCESS : GetLastError();

    CloseHandle(childIn);
    CloseHandle(childOut);
    CloseHandle(childErr);
    free(commandLine);
    if (!created) { log_code(L"CreateProcess Python failed", createError); return 25; }

    wchar_t started[256];
    _snwprintf_s(started, _countof(started), _TRUNCATE, L"Python child launched pid=%lu", process.dwProcessId);
    log_message(started);
    CloseHandle(process.hThread);
    WaitForSingleObject(process.hProcess, INFINITE);
    DWORD exitCode = 1;
    GetExitCodeProcess(process.hProcess, &exitCode);
    CloseHandle(process.hProcess);
    log_code(L"Python child exited", exitCode);
    return (int)exitCode;
}
