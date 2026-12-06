// Every command the ship's shell knows, by name.
import { core } from './cmd-core.js';
import { text } from './cmd-text.js';
import { system } from './cmd-system.js';
import { awk } from './awk.js';

export const COMMANDS = {
  ...core,
  ...text,
  ...system,
  awk,
  less: core.cat,
  more: core.cat,
  vim: system.vi,
  vi: system.vi,
  emacs: system.vi,
  egrep: (ctx) => text.grep({ ...ctx, args: ['-E', ...ctx.args] }),
  clear: core.clear,
};

// Commands that are shell builtins (no file in /bin).
export const SHELL_ONLY = new Set(['cd', 'export', 'unset', 'alias', 'unalias', 'history', 'exit', 'logout', 'source', '.', 'type', 'read', 'shift', 'set', 'help', ':', '[[', 'submit']);

// Programs that live in /bin or /usr/bin on the ship.
export const BINARIES = Object.keys(COMMANDS).filter((c) => !SHELL_ONLY.has(c));
