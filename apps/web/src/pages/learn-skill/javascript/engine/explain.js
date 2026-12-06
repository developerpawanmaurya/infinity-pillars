// Plain-English notes for the errors beginners hit most.
export function explainError(err) {
  if (!err) return null;
  const m = err.message || '';
  if (err.loop || /loop kept going/.test(m)) return 'A loop never reached its stop condition. Check that whatever the loop tests actually changes inside the loop (i++, n--, and so on).';
  if (err.type === 'SyntaxError') {
    if (/Unexpected token/.test(m)) return 'JavaScript found a symbol where it didn\'t expect one. Look for a missing or extra bracket, quote, comma or semicolon on or just before this line.';
    if (/Unterminated string/.test(m)) return 'A string was opened but never closed. Strings need a matching quote at both ends.';
    if (/Unterminated template/.test(m)) return 'A template literal was opened with a backtick ` but never closed with another.';
    if (/already been declared/.test(m)) return 'You declared the same name twice with let or const. Declare it once, then just assign: name = newValue.';
    if (/Unexpected character/.test(m)) return 'There is a character JavaScript doesn\'t understand. Smart quotes copied from a document (“ ” ‘ ’) are a common cause: use plain " or \'.';
    return 'The code can\'t be read as JavaScript, so nothing ran. The line number shows where it got confused; the real mistake is often just before it.';
  }
  if (err.type === 'ReferenceError') {
    if (/before initialization/.test(m)) return 'You used a let or const before the line that creates it. Move the declaration above where you use it.';
    return 'You used a name that doesn\'t exist. Check the spelling and capitals (JavaScript is case-sensitive), and that it was declared.';
  }
  if (err.type === 'TypeError') {
    if (/reading '.*'|of null|of undefined/.test(m)) return 'You tried to use a property of something that is null or undefined. If it came from querySelector, check the selector matches an element (# for ids, . for classes).';
    if (/is not a function/.test(m)) return 'You tried to call something that isn\'t a function. Check the spelling of the method, and that you aren\'t calling a value.';
    if (/Assignment to constant/.test(m)) return 'A const can\'t be given a new value. Use let if it needs to change.';
    if (/is not a constructor|without 'new'/.test(m)) return 'Classes are created with new: new Account("name").';
  }
  if (err.type === 'RangeError' && /call stack/.test(m)) return 'A function kept calling itself forever (or two functions kept calling each other). Every recursion needs a case that stops.';
  return null;
}
