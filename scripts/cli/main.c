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
static char *render(const char *script, const char *input) {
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
    JSValue result = JS_Call(ctx, fn, JS_UNDEFINED, 1, &arg);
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
static char *render(const char *script, const char *input) {
    JSGlobalContextRef ctx = JSGlobalContextCreate(NULL);
    JSStringRef source = JSStringCreateWithUTF8CString(script);
    JSValueRef error = NULL;
    JSValueRef fn = JSEvaluateScript(ctx, source, NULL, NULL, 1, &error);
    JSStringRelease(source);
    JSValueRef result = NULL;
    if (!error) {
        JSStringRef json = JSStringCreateWithUTF8CString(input);
        if (!json) fail("Expected UTF-8 JSON");
        JSValueRef arg = JSValueMakeString(ctx, json);
        JSStringRelease(json);
        result = JSObjectCallAsFunction(ctx, JSValueToObject(ctx, fn, NULL), NULL, 1, &arg, &error);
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

static int usage(FILE *stream) {
    fprintf(stream, "Usage: %s [input.json | -] [-o output.svg]\n"
        "Read a JSON binding array or {\"controls\":[...],\"options\":{...}}.\n"
        "Omit either path or use - for standard input or output.\n"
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
    int flags = 1;
    for (int i = 1; i < argc; i++) {
        const path_char *arg = argv[i];
        if (flags && matches(arg, "--")) flags = 0;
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
    if (!input && isatty(fileno(stdin))) return usage(stdout);
    char *data = read_input(input && !matches(input, "-") ? input : NULL);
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
    char *svg = render(script, data);
    free(data);
    free(script);
    // Do not open or truncate the output until parsing and rendering succeed.
    FILE *dest = output && !matches(output, "-") ? path_open(output, PATH_TEXT("wb")) : stdout;
    if (!dest) io_error(output);
    const path_char *label = dest == stdout ? PATH_TEXT("stdout") : output;
    if (fputs(svg, dest) == EOF || fclose(dest)) io_error(label);
    free(svg);
    return 0;
}
