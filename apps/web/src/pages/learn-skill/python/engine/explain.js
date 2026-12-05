// Plain-language notes on Python errors, shown under the traceback line.
const NOTES = {
  SyntaxError: 'Python could not read this line. Look for a missing colon at the end of if/for/def lines, an unclosed bracket or quote, or = where you meant ==.',
  IndentationError: 'The spaces at the start of a line are off. Blocks under if, for, def and class are indented 4 spaces, and lines in the same block line up exactly.',
  TabError: 'Tabs and spaces are mixed in the indentation. Use 4 spaces everywhere.',
  NameError: "Python doesn't know that name. Check the spelling (capitals count), and make sure it is defined before this line runs.",
  TypeError: 'A value of the wrong type was used, like adding a number to a string, or calling a function with the wrong number of arguments. str() and int() convert between types.',
  ValueError: 'The type is right but the value is not, like int("abc").',
  ZeroDivisionError: 'Something was divided by zero.',
  IndexError: 'That position is past the end of the list. Positions start at 0, so the last item of a 3-item list is [2], or [-1].',
  KeyError: 'That key is not in the dictionary. d.get(key, default) returns a default instead of failing.',
  AttributeError: "That object has no attribute or method with this name. Check the spelling, and that the object is the type you think it is.",
  RecursionError: 'A function called itself too many times. Every recursive function needs a base case where it stops calling itself.',
  UnboundLocalError: 'You assigned to this variable inside a function, so Python treats it as local, but read it before setting it. Use nonlocal or global, or pass it in.',
  StopIteration: 'next() was called on an iterator that had nothing left.',
  TimeoutError: 'Something took longer than its time limit.',
  TowerInputError: 'There is no keyboard input in the tower. The values you need are already given.',
  ModuleNotFoundError: 'That module is not available here. The tower has the Python standard library, but no extra packages.',
  AssertionError: 'An assert statement failed.',
};

export function explainError(err) {
  if (!err) return null;
  return NOTES[err.type] || null;
}

// Fill in the source line Python could not report itself.
export function withSourceLine(err, src) {
  if (!err || !err.line) return err;
  if (err.text) return err;
  const line = String(src).split('\n')[err.line - 1];
  return { ...err, text: line ?? '' };
}
