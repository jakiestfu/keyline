// Native file and stream I/O. The only evaluated script is the embedded renderer.
// JSON goes into the JS function as a string, never as part of the source.
#include <errno.h>
#include <stdio.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#ifdef _WIN32
#include <fcntl.h>
#include <io.h>
#include <wchar.h>
typedef wchar_t path_char;
#define PATH_TEXT(s) L##s
#define path_open _wfopen
#define path_compare wcscmp
#define path_error _wperror
#define entry wmain
#else
#include <unistd.h>
typedef char path_char;
#define PATH_TEXT(s) s
#define path_open fopen
#define path_compare strcmp
#define path_error perror
#define entry main
#endif
#define matches(arg, literal) (path_compare(arg, PATH_TEXT(literal)) == 0)
#ifdef USE_QUICKJS
#include <puff.h>
#else
#include <zlib.h>
#endif
#include "bundle.h"

static _Noreturn void fail(const char *message) {
    fprintf(stderr, "%s: %s\n", COMMAND, message);
    exit(1);
}

static void io_error(const path_char *path) {
    path_error(path);
    exit(1);
}

static void *allocate(size_t size) {
    void *ptr = malloc(size);
    if (!ptr) fail("Out of memory");
    return ptr;
}

static char *read_input(const path_char *path) {
    FILE *file = path ? path_open(path, PATH_TEXT("rb")) : stdin;
    if (!file) io_error(path);
    size_t cap = 8192, len = 0;
    char *buf = allocate(cap);
    for (;;) {
        size_t n = fread(buf + len, 1, cap - len - 1, file);
        if (!n) break;
        if (memchr(buf + len, 0, n)) fail("Unexpected NUL in input");
        len += n;
        if (len == cap - 1) {
            if (cap > SIZE_MAX / 2) fail("Input too large");
            cap *= 2;
            buf = realloc(buf, cap);
            if (!buf) fail("Out of memory");
        }
    }
    if (ferror(file)) io_error(path ? path : PATH_TEXT("stdin"));
    if (path) fclose(file);
    buf[len] = 0;
    return buf;
}

#ifdef USE_QUICKJS
#include <quickjs.h>
static char *render(const char *script, const char *input, int mode) {
    JSRuntime *rt = JS_NewRuntime();
    if (!rt) fail("Cannot start QuickJS");
    // Only install built-ins the synchronous renderer needs. LTO can drop
    // the remaining modules, including date handling and normalization.
    JSContext *ctx = JS_NewContextRaw(rt);
    if (!ctx || JS_AddIntrinsicBaseObjects(ctx) || JS_AddIntrinsicEval(ctx) ||
        JS_AddIntrinsicRegExp(ctx) || JS_AddIntrinsicJSON(ctx) ||
        JS_AddIntrinsicMapSet(ctx) || JS_AddIntrinsicTypedArrays(ctx))
        fail("Cannot create context");
    JSValue fn = JS_Eval(ctx, script, SCRIPT_SIZE, "render.js", JS_EVAL_TYPE_GLOBAL);
    JSValue arg = JS_NewString(ctx, input);
    if (JS_IsException(fn) || JS_IsException(arg)) goto error;
    JSValue args[] = {arg, JS_NewInt32(ctx, mode)};
    JSValue result = JS_Call(ctx, fn, JS_UNDEFINED, 2, args);
    if (JS_IsException(result)) goto error;
    const char *svg = JS_ToCString(ctx, result);
    if (!svg) goto error;
    char *copy = strdup(svg);
    if (!copy) fail("Out of memory");
    JS_FreeCString(ctx, svg);
    JS_FreeValue(ctx, result);
    JS_FreeValue(ctx, arg);
    JS_FreeValue(ctx, fn);
    JS_FreeContext(ctx);
    JS_FreeRuntime(rt);
    return copy;
error: {
    JSValue exception = JS_GetException(ctx);
    const char *message = JS_ToCString(ctx, exception);
    fail(message ? message : "Rendering failed");
    return NULL;
}
}
#else
#include <JavaScriptCore/JavaScript.h>
static char *render(const char *script, const char *input, int mode) {
    JSGlobalContextRef ctx = JSGlobalContextCreate(NULL);
    JSStringRef source = JSStringCreateWithUTF8CString(script);
    JSValueRef error = NULL;
    JSValueRef fn = JSEvaluateScript(ctx, source, NULL, NULL, 1, &error);
    JSStringRelease(source);
    JSValueRef result = NULL;
    if (!error) {
        JSStringRef json = JSStringCreateWithUTF8CString(input);
        if (!json) fail("Expected UTF-8 JSON");
        JSValueRef args[] = {JSValueMakeString(ctx, json), JSValueMakeNumber(ctx, mode)};
        JSStringRelease(json);
        result = JSObjectCallAsFunction(ctx, JSValueToObject(ctx, fn, NULL), NULL, 2, args, &error);
    }
    JSStringRef str = JSValueToStringCopy(ctx, error ? error : result, NULL);
    if (!str) fail("Rendering failed");
    size_t size = JSStringGetMaximumUTF8CStringSize(str);
    char *out = allocate(size);
    if (!JSStringGetUTF8CString(str, out, size)) fail("Invalid UTF-8 output");
    JSStringRelease(str);
    JSGlobalContextRelease(ctx);
    if (error) fail(out);
    return out;
}
#endif

// Paths can alias through relative components, symlinks, hard links and case folding.
#ifdef _WIN32
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
static int same_file(const path_char *a, const path_char *b) {
    if (!path_compare(a,b)) return 1;
    const path_char *paths[] = {a,b};
    BY_HANDLE_FILE_INFORMATION info[2];
    for (int i = 0; i < 2; i++) {
        HANDLE file = CreateFileW(paths[i], 0, FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE,
                                  NULL, OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, NULL);
        if (file == INVALID_HANDLE_VALUE) {
            if (GetLastError() == ERROR_FILE_NOT_FOUND || GetLastError() == ERROR_PATH_NOT_FOUND) return 0;
            fail("Cannot check output path");
        }
        if (!GetFileInformationByHandle(file, &info[i])) fail("Cannot identify output file");
        CloseHandle(file);
    }
    return info[0].dwVolumeSerialNumber == info[1].dwVolumeSerialNumber &&
           info[0].nFileIndexHigh == info[1].nFileIndexHigh && info[0].nFileIndexLow == info[1].nFileIndexLow;
}
#else
#include <sys/stat.h>
static int same_file(const path_char *a, const path_char *b) {
    struct stat first, second;
    if (!path_compare(a,b)) return 1;
    if (stat(a,&first) || stat(b,&second)) {
        if (errno != ENOENT) fail("Cannot check output path");
        return 0;
    }
    return first.st_dev == second.st_dev && first.st_ino == second.st_ino;
}
#endif

static path_char *companion_path(const path_char *output, const path_char *suffix) {
    size_t len = 0, n = 0;
    while (output[len]) len++;
    while (suffix[n]) n++;
    if (len >= 4 && matches(output + len - 4, ".svg")) len -= 4;
    path_char *path = allocate((len + n + 1) * sizeof(path_char));
    memcpy(path, output, len * sizeof(path_char));
    memcpy(path + len, suffix, (n + 1) * sizeof(path_char));
    return path;
}

static void write_file(const path_char *path, const char *text) {
    FILE *dest = path && !matches(path, "-") ? path_open(path, PATH_TEXT("wb")) : stdout;
    if (!dest) io_error(path);
    if (fputs(text, dest) == EOF || fclose(dest)) io_error(dest == stdout ? PATH_TEXT("stdout") : path);
}

static int usage(FILE *stream) {
    fprintf(stream, "Usage: %s [input.json | -] [-o output.svg]\n"
        "Read a JSON binding array or {\"controls\":[...],\"options\":{...}}.\n"
        "Omit either path or use - for standard input or output.\n"
        "      --alt             Output plain-text instructions\n"
        "      --describe        Output structured accessibility JSON\n"
        "      --accessibility   With -o file.svg, also write file.alt.txt and file.accessibility.json\n"
        "  -h, --help       Show usage\n"
        "  -v, --version    Print the version and engine\n"
        "      --licenses   Print third-party notices\n", COMMAND);
    return stream == stdout ? 0 : 2;
}

int entry(int argc, path_char **argv) {
#ifdef _WIN32
    // Preserve UTF-8, LF and embedded Ctrl+Z in pipes just as in files.
    _setmode(_fileno(stdin), _O_BINARY);
    _setmode(_fileno(stdout), _O_BINARY);
#endif
    const path_char *input = NULL, *output = NULL;
    int flags = 1, mode = 0;
    for (int i = 1; i < argc; i++) {
        const path_char *arg = argv[i];
        if (flags && matches(arg, "--")) flags = 0;
        else if (flags && (matches(arg, "--alt") || matches(arg, "--describe") || matches(arg, "--accessibility"))) {
            if (mode) return usage(stderr);
            mode = matches(arg, "--alt") ? 1 : matches(arg, "--describe") ? 2 : 3;
        }
        else if (flags && (matches(arg, "-h") || matches(arg, "--help"))) return usage(stdout);
        else if (flags && (matches(arg, "-v") || matches(arg, "--version"))) {
            puts(VERSION_TEXT);
            return 0;
        } else if (flags && matches(arg, "--licenses")) {
            puts(NOTICES);
            return 0;
        } else if (flags && (matches(arg, "-o") || matches(arg, "--output"))) {
            if (output || ++i == argc) return usage(stderr);
            output = argv[i];
        } else if (input || (flags && arg[0] == '-' && arg[1])) return usage(stderr);
        else input = arg;
    }
    if (mode == 3 && (!output || matches(output, "-"))) return usage(stderr);
    if (!input && isatty(fileno(stdin))) return usage(stdout);
    if (input && matches(input, "-")) input = NULL;
    if (input && output && !matches(output, "-") && same_file(input, output))
        fail("Choose an output distinct from the input");
    char *data = read_input(input);
    char *script = allocate(SCRIPT_SIZE + 1);
#ifdef USE_QUICKJS
    unsigned long size = SCRIPT_SIZE, compressed_size = sizeof(bundle);
    if (puff((unsigned char *)script, &size, bundle, &compressed_size) != 0 || size != SCRIPT_SIZE)
#else
    uLongf size = SCRIPT_SIZE;
    if (uncompress((Bytef *)script, &size, bundle, sizeof(bundle)) != Z_OK || size != SCRIPT_SIZE)
#endif
        fail("Cannot decompress renderer");
    script[size] = 0;
    char *result = render(script, data, mode);
    free(data);
    free(script);
    // Do not open or truncate the output until parsing and rendering succeed.
    if (mode == 3) {
        char *alt = strchr(result, '\x1e');
        if (!alt) fail("Invalid description");
        *alt++ = 0;
        char *svg = strchr(alt, '\x1e');
        if (!svg) fail("Invalid description");
        *svg++ = 0;
        path_char *txt = companion_path(output, PATH_TEXT(".alt.txt"));
        path_char *json = companion_path(output, PATH_TEXT(".accessibility.json"));
        if ((input && (same_file(input, txt) || same_file(input, json))) ||
            same_file(output, txt) || same_file(output, json) || same_file(txt, json))
            fail("Choose output paths distinct from the input");
        write_file(output, svg);
        write_file(txt, alt);
        write_file(json, result);
        free(txt);
        free(json);
    } else write_file(output, result);
    free(result);
    return 0;
}
