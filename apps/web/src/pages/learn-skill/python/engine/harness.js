// The Python side of the tower's judge. Loaded once into Pyodide; every run
// gets a fresh namespace so one spell can never leak into the next.
export const HARNESS = String.raw`
import ast, builtins, inspect, io, json, sys, time, traceback, contextlib

class TowerInputError(RuntimeError):
    pass

def _no_input(prompt=''):
    raise TowerInputError("input() can't be used in the tower. The values you need are given to you as variables.")

builtins.input = _no_input

class _Tee(io.TextIOBase):
    def __init__(self, limit=20000):
        self.parts = []
        self.size = 0
        self.limit = limit
    def write(self, s):
        if self.size < self.limit:
            self.parts.append(s[: self.limit - self.size])
        self.size += len(s)
        return len(s)
    def text(self):
        t = ''.join(self.parts)
        if self.size > self.limit:
            t += '\n... (output cut off)'
        return t

def _norm(text):
    lines = [l.rstrip() for l in str(text).replace('\r\n', '\n').split('\n')]
    while lines and not lines[-1]:
        lines.pop()
    return '\n'.join(lines)

def _short(v, n=160):
    r = repr(v)
    return r if len(r) <= n else r[: n - 3] + '...'

# ── helpers available to the checks ──
def expect(actual, expected, what=None):
    if actual != expected:
        label = what or 'Got'
        raise AssertionError(f"{label} {_short(actual)}, but the tower expected {_short(expected)}")

def expect_true(cond, msg):
    if not cond:
        raise AssertionError(msg)

def printed(fn, *args, **kwargs):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        fn(*args, **kwargs)
    return _norm(buf.getvalue())

def uses(*kinds):
    tree = ast.parse(builtins.__alc_src__)
    found = {type(n).__name__ for n in ast.walk(tree)}
    return all(k in found for k in kinds)

def calls(name):
    tree = ast.parse(builtins.__alc_src__)
    for n in ast.walk(tree):
        if isinstance(n, ast.Call):
            f = n.func
            if (isinstance(f, ast.Name) and f.id == name) or (isinstance(f, ast.Attribute) and f.attr == name):
                return True
    return False

def decorated(fn_name):
    tree = ast.parse(builtins.__alc_src__)
    for n in ast.walk(tree):
        if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)) and n.name == fn_name and n.decorator_list:
            return True
    return False

def need(cond, msg):
    if not cond:
        raise AssertionError(msg)

_CHECK_HELPERS = dict(expect=expect, expect_true=expect_true, printed=printed, uses=uses, calls=calls, decorated=decorated, need=need)

def _format_error(e, filename='<spell>'):
    if isinstance(e, SyntaxError) and e.filename == filename:
        line = e.lineno or 0
        text = (e.text or '').rstrip('\n')
        return {'type': type(e).__name__, 'message': e.msg, 'line': line, 'text': text}
    tb = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == filename]
    line = tb[-1].lineno if tb else None
    return {'type': type(e).__name__, 'message': str(e), 'line': line, 'text': tb[-1].line if tb else ''}

async def _exec(src, ns, filename):
    code = compile(src, filename, 'exec', flags=ast.PyCF_ALLOW_TOP_LEVEL_AWAIT)
    r = eval(code, ns)
    if inspect.iscoroutine(r):
        await r

async def _run_program(src, given):
    ns = {'__name__': '__main__'}
    for k, v in (given or {}).items():
        exec(f"{k} = {v}", ns)
    tee = _Tee()
    err = None
    t0 = time.perf_counter()
    old = sys.stdout
    sys.stdout = tee
    try:
        await _exec(src, ns, '<spell>')
    except BaseException as e:
        if isinstance(e, KeyboardInterrupt):
            raise
        err = _format_error(e)
    finally:
        sys.stdout = old
    return ns, tee.text(), err, time.perf_counter() - t0

async def alc_run(src, payload_json):
    p = json.loads(payload_json)
    builtins.__alc_src__ = src
    mode = p.get('mode', 'run')
    given = p.get('given') or {}
    ns, out, err, secs = await _run_program(src, given)
    result = {'out': out, 'error': err, 'ms': round(secs * 1000), 'checks': []}
    if mode != 'test' or err:
        return json.dumps(result)
    for chk in p.get('checks', []):
        item = {'label': chk.get('label', ''), 'ok': False, 'msg': ''}
        try:
            if 'out' in chk:
                cns, cout, cerr, _ = await _run_program(src, {**given, **(chk.get('given') or {})})
                if cerr:
                    item['msg'] = f"Your spell broke: {cerr['type']}: {cerr['message']}"
                else:
                    want = _norm(chk['out'])
                    got = _norm(cout)
                    if got == want:
                        item['ok'] = True
                    else:
                        item['msg'] = 'Printed something different.'
                        item['got'] = got
                        item['want'] = want
            elif 'code' in chk:
                cns = dict(ns)
                cns.update(_CHECK_HELPERS)
                if chk.get('given'):
                    cns, cout, cerr, _ = await _run_program(src, {**given, **chk['given']})
                    cns.update(_CHECK_HELPERS)
                    if cerr:
                        raise RuntimeError(f"{cerr['type']}: {cerr['message']}")
                buf = io.StringIO()
                old = sys.stdout
                sys.stdout = buf
                try:
                    await _exec(chk['code'], cns, '<check>')
                finally:
                    sys.stdout = old
                item['ok'] = True
        except AssertionError as e:
            item['msg'] = str(e) or 'That check did not hold.'
        except BaseException as e:
            if isinstance(e, KeyboardInterrupt):
                raise
            item['msg'] = f"{type(e).__name__}: {e}"
        result['checks'].append(item)
    return json.dumps(result)
`;

// asyncio.run() needs WebAssembly stack switching, which not every browser
// has. asyncio.run(x) becomes (await x), which Pyodide runs natively at the
// top level. Brackets and line numbers stay the same.
export function adaptSource(src) {
  return String(src).replace(/\basyncio\.run\(/g, '(await ');
}
// Shared by the worker and the node test script.
export async function createCore(pyodide) {
  await pyodide.runPythonAsync(HARNESS);
  const fn = pyodide.globals.get('alc_run');
  return {
    async run(src, { mode = 'run', given = {}, checks = [] } = {}) {
      const json = await fn(adaptSource(src), JSON.stringify({ mode, given, checks }));
      return JSON.parse(json);
    },
  };
}
