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

# ── the apparatus: a picture of the spell's variables ──
_SKIP = {'__builtins__', '__name__', '__doc__', '__loader__', '__spec__', '__package__', '__annotations__', '__file__', '__cached__', '__alc_src__'}

def _viz(v, depth=0):
    try:
        if v is None:
            return {'t': 'none'}
        if isinstance(v, bool):
            return {'t': 'bool', 'v': v}
        if isinstance(v, (int, float, complex)):
            return {'t': 'num', 'v': _short(v, 24), 'f': isinstance(v, float)}
        if isinstance(v, str):
            return {'t': 'str', 'v': v[:60], 'n': len(v)}
        if depth >= 3:
            return {'t': 'more', 'r': _short(v, 24)}
        if isinstance(v, (list, tuple, set, frozenset, range)):
            kind = 'tuple' if isinstance(v, tuple) else 'set' if isinstance(v, (set, frozenset)) else 'range' if isinstance(v, range) else 'list'
            if kind == 'range':
                return {'t': 'range', 'r': repr(v), 'n': len(v)}
            items = list(v)
            if kind == 'set':
                try:
                    items = sorted(items, key=repr)
                except Exception:
                    pass
            return {'t': kind, 'items': [_viz(x, depth + 1) for x in items[:10]], 'n': len(items), 'id': id(v)}
        if isinstance(v, dict):
            return {'t': 'dict', 'items': [[_short(k, 24), _viz(x, depth + 1)] for k, x in list(v.items())[:8]], 'n': len(v), 'id': id(v)}
        if inspect.isgenerator(v) or inspect.isasyncgen(v):
            st = inspect.getgeneratorstate(v) if inspect.isgenerator(v) else ''
            return {'t': 'gen', 'name': getattr(v, '__name__', 'generator'), 'state': str(st).replace('GEN_', '').lower()}
        if inspect.iscoroutine(v):
            return {'t': 'gen', 'name': getattr(v, '__name__', 'coroutine'), 'state': 'coroutine'}
        if inspect.isclass(v):
            ms = [k for k, x in vars(v).items() if callable(x) and (not k.startswith('__') or k in ('__init__', '__repr__', '__eq__', '__lt__', '__len__', '__iter__', '__next__', '__enter__', '__exit__', '__call__', '__str__'))]
            bases = [b.__name__ for b in v.__bases__ if b is not object]
            return {'t': 'class', 'name': v.__name__, 'methods': ms[:8], 'bases': bases}
        if inspect.isfunction(v) or inspect.ismethod(v) or inspect.isbuiltin(v):
            try:
                sig = str(inspect.signature(v))
            except Exception:
                sig = '(...)'
            return {'t': 'fn', 'name': getattr(v, '__name__', '?'), 'sig': sig[:40], 'async': inspect.iscoroutinefunction(v)}
        if inspect.ismodule(v):
            return None
        if callable(v) and not hasattr(v, '__dict__'):
            return {'t': 'fn', 'name': type(v).__name__, 'sig': '(...)', 'async': False}
        d = getattr(v, '__dict__', None)
        if isinstance(d, dict):
            attrs = [[k, _viz(x, depth + 1)] for k, x in list(d.items())[:6] if not k.startswith('__')]
            return {'t': 'obj', 'cls': type(v).__name__, 'attrs': attrs, 'r': _short(v, 40), 'id': id(v)}
        return {'t': 'other', 'cls': type(v).__name__, 'r': _short(v, 40)}
    except Exception:
        return {'t': 'other', 'cls': '?', 'r': '?'}

def _scope(ns, given_names=()):
    out = []
    for k, v in list(ns.items()):
        if k in _SKIP or (k.startswith('__') and k.endswith('__')) or k in _CHECK_HELPERS:
            continue
        z = _viz(v)
        if z is None:
            continue
        if k in given_names:
            z['given'] = True
        out.append([k, z])
        if len(out) >= 16:
            break
    return out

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

def _frames(frame):
    out = []
    f = frame
    while f is not None and len(out) < 4:
        if f.f_code.co_filename == '<spell>':
            out.append(f)
        f = f.f_back
    return out

async def _run_program(src, given, trace=None):
    ns = {'__name__': '__main__'}
    for k, v in (given or {}).items():
        exec(f"{k} = {v}", ns)
    tee = _Tee()
    err = None
    t0 = time.perf_counter()
    old = sys.stdout
    sys.stdout = tee
    given_names = set((given or {}).keys())
    tracer = None
    if trace is not None:
        limit = 360
        def tracer(frame, event, arg):
            if frame.f_code.co_filename != '<spell>' or len(trace) >= limit:
                return None
            if event in ('line', 'return', 'exception'):
                stack = []
                for f in _frames(frame):
                    if f.f_code.co_name == '<module>':
                        stack.append({'name': '<module>', 'vars': _scope(f.f_globals, given_names)})
                    else:
                        stack.append({'name': f.f_code.co_name, 'vars': _scope(dict(f.f_locals))})
                step = {'line': frame.f_lineno, 'ev': event, 'o': tee.size, 'stack': stack}
                if event == 'return' and frame.f_code.co_name != '<module>':
                    step['ret'] = _viz(arg)
                trace.append(step)
            return tracer
    try:
        if tracer:
            sys.settrace(tracer)
        await _exec(src, ns, '<spell>')
    except BaseException as e:
        if isinstance(e, KeyboardInterrupt):
            raise
        err = _format_error(e)
    finally:
        if tracer:
            sys.settrace(None)
        sys.stdout = old
    return ns, tee.text(), err, time.perf_counter() - t0

async def alc_run(src, payload_json):
    p = json.loads(payload_json)
    builtins.__alc_src__ = src
    mode = p.get('mode', 'run')
    given = p.get('given') or {}
    trace = [] if p.get('trace') else None
    ns, out, err, secs = await _run_program(src, given, trace)
    result = {'out': out, 'error': err, 'ms': round(secs * 1000), 'checks': [], 'vars': _scope(ns, set(given.keys()))}
    if trace is not None:
        result['trace'] = trace
        result['traceCut'] = len(trace) >= 360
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
    async run(src, { mode = 'run', given = {}, checks = [], trace = false } = {}) {
      const json = await fn(adaptSource(src), JSON.stringify({ mode, given, checks, trace }));
      return JSON.parse(json);
    },
  };
}
