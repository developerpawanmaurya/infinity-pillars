// Reagents: a rough measure of how much spell it took. Every name, number,
// string and operator counts as one reagent; comments and blank space are
// free. Matching the Archmage's count (or beating it) gilds the trial.
const TOKEN = /[rbfu]{0,2}("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|#[^\n]*|[A-Za-z_]\w*|\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?|\*\*=?|\/\/=?|->|:=|[=!<>+\-*/%&|^@]=|[^\s\w]/gi;

export function countReagents(src) {
  const m = String(src || '').match(TOKEN);
  return m ? m.filter((t) => t[0] !== '#').length : 0;
}
