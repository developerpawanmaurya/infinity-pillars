// Serves the Pyodide runtime (Python compiled to WebAssembly) from our own
// domain, for the Python skill game. Files come from node_modules/pyodide:
// in dev they are served straight from there, and in a build they are copied
// into the output under /pyodide/v<version>/ so a new version gets a new URL.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const FILES = ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'];
const TYPES = { '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.zip': 'application/zip', '.json': 'application/json' };

export default function pyodidePlugin() {
	const require = createRequire(import.meta.url);
	const dir = path.dirname(require.resolve('pyodide/package.json'));
	const { version } = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf-8'));
	const base = `/pyodide/v${version}/`;

	return {
		name: 'infinity-pillars:pyodide',
		config() {
			return { define: { 'import.meta.env.VITE_PYODIDE_BASE': JSON.stringify(base) } };
		},
		configureServer(server) {
			server.middlewares.use((req, res, next) => {
				const url = (req.url || '').split('?')[0];
				if (!url.startsWith(base)) return next();
				const name = url.slice(base.length);
				if (!FILES.includes(name)) return next();
				res.setHeader('Content-Type', TYPES[path.extname(name)] || 'application/octet-stream');
				fs.createReadStream(path.join(dir, name)).pipe(res);
				return undefined;
			});
		},
		generateBundle() {
			for (const name of FILES) {
				this.emitFile({ type: 'asset', fileName: `${base.slice(1)}${name}`, source: fs.readFileSync(path.join(dir, name)) });
			}
		},
	};
}
