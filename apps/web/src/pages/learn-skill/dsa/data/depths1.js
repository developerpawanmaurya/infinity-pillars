// Depths 1–6. Each room: a foe, a short lesson, two hints, and stages
// (see engine/mechanics.js for what each stage kind means).
const code = (s) => s.replace(/^\n/, '').replace(/\s+$/, '');

export const DEPTHS_A = [
  {
    id: 'gate', n: 1, name: 'The Gate Halls', topic: 'Arrays and Big-O', color: '#F2A541',
    relic: { id: 'blade', name: 'Array Blade', icon: '🗡️', blurb: 'Strikes any index in a single step.' },
    intro: 'Rows of numbered doors, and a ledger that counts every step you take. Down here, how fast a thing grows matters more than how fast it starts.',
    rooms: [
      {
        id: '1-1', title: 'The Numbered Doors', foe: { name: 'Doorwarden Slime', body: 'slime', hue: 140 },
        story: 'A slime oozes over a row of seven doors, all marked from zero.',
        lesson: { title: 'Arrays start at zero', text: 'An array keeps items side by side in memory, so the computer can jump to any slot by its index in one step. The first slot is index 0, so the last slot of an array of n items is n − 1.', code: code(`
doors = ['key', 'candle', 'skull', 'coin', 'potion', 'scroll', 'sword']
doors[0]   # 'key'
doors[2]   # 'skull'
doors[6]   # 'sword', the last one: len(doors) - 1`) },
        hints: ['Count from 0, not 1: the first door is arr[0].', 'Seven doors means indices 0 to 6.'],
        stages: [
          { kind: 'order', layout: 'row', rule: 'exact', items: ['key', 'candle', 'skull', 'coin', 'potion', 'scroll', 'sword'], sequence: [2, 0, 6], prompt: 'Open arr[2], then arr[0], then the last door, arr[6].', wrong: 'Count the index from zero.', note: 'Door 6 opened as fast as door 0. An array never walks: it computes the address, start + index × slot size.' },
          { kind: 'order', layout: 'row', rule: 'exact', items: ['bone', 'dagger', 'bell', 'charm', 'toadstool', 'quill', 'urn', 'ring', 'web'], sequence: [8, 4, 0], prompt: 'A longer hall: nine doors. Open the last one, arr[len − 1], then the middle, arr[4], then the first.', wrong: 'Nine doors run from index 0 to index 8.', note: 'Nine items, last index 8. Off-by-one is the most common bug in all of programming.' },
        ],
      },
      {
        id: '1-2', title: 'The Counting Ghoul', foe: { name: 'Tallyghoul', body: 'ghost', hue: 200 },
        story: 'The ghoul strikes once for every pass of its loops. How many blows are coming?',
        lesson: { title: 'Counting steps', text: 'Big-O describes how the work grows as the input n grows. A loop inside a loop runs n × n times, so it is O(n²). Two loops one after the other run n + n times, which is still O(n): constants are dropped.', code: code(`
for i in range(n):        # n times
    for j in range(n):    #   n times each
        strike()          # n * n strikes -> O(n^2)

for i in range(n): strike()
for j in range(n): strike()   # n + n = 2n -> O(n)`) },
        hints: ['Row i is one pass of the outer loop; each cell in it is one pass of the inner loop.', 'range(i) stops BEFORE i: row 0 gets nothing, row 1 gets one cell.'],
        stages: [
          { kind: 'paint', shape: 'nested', n: 5, prompt: 'The ghoul strikes once at every (i, j) the loops visit. Ink each cell it strikes: tap, or drag across.', code: code(`
n = 5
for i in range(n):        # row
    for j in range(n):    # column
        strike(i, j)`), note: '25 strikes for n = 5. Double n and the square holds four times as many: O(n²).' },
          { kind: 'paint', shape: 'twoLoops', n: 5, prompt: 'Now two loops, one AFTER the other. Ink the strikes.', code: code(`
for i in range(n): strike()   # row 1
for j in range(n): strike()   # row 2`), note: '5 + 5 = 10. Double n and this only doubles. 2n grows like n, so Big-O drops the 2: O(n).' },
          { kind: 'paint', shape: 'tri', n: 6, prompt: 'The inner loop now stops at i. Ink only what it strikes.', code: code(`
n = 6
for i in range(n):
    for j in range(i):     # 0 .. i-1
        strike(i, j)`), note: '15 strikes = 6 × 5 / 2. Half a square still grows like a square: O(n²).' },
        ],
      },
      {
        id: '1-3', title: 'The Halving Wraith', foe: { name: 'Halving Wraith', body: 'ghost', hue: 275 },
        story: 'Every time you strike, the wraith splits in half. How long until only one is left?',
        lesson: { title: 'Logarithms: halving', text: 'If each step throws away half of what is left, you need only log₂(n) steps to get down to one. Doubling n adds just one step. That is O(log n), and it is why binary search and balanced trees are so fast.', code: code(`
steps = 0
while n > 1:
    n = n // 2
    steps += 1
# n = 8 -> 4 -> 2 -> 1 : 3 steps (log2 8 = 3)`) },
        hints: ['Cut at the middle notch of what is left.', 'Count the pieces left and halve it.'],
        stages: [
          { kind: 'cleave', n: 16, core: 11, prompt: 'Cut the wraith exactly in half. The half without its glowing heart dissolves. Keep cutting until one piece is left.', note: '16 → 8 → 4 → 2 → 1. Four cuts, and 2⁴ = 16. That count is log₂ n.' },
          { kind: 'cleave', n: 64, core: 37, prompt: 'It reforms, four times bigger. Cut it down again.', note: 'Four times the wraith cost only two more cuts. 1,024 pieces would take 10 cuts, a million about 20. That is O(log n).' },
        ],
      },
      {
        id: '1-4', title: 'The Growth Gallery', foe: { name: 'Gallery Golem', body: 'golem', hue: 30 },
        story: 'Six statues, each labelled with a growth rate. The golem wakes if you line them up wrong.',
        lesson: { title: 'The Big-O ladder', text: 'From fastest to slowest for large n: O(1) constant, O(log n) logarithmic, O(n) linear, O(n log n) the speed of good sorting, O(n²) quadratic, and O(2ⁿ) exponential, which doubles with every extra item.', code: code(`
n = 1,000,000
O(1)        1 step
O(log n)    ~20 steps
O(n)        1,000,000 steps
O(n log n)  ~20,000,000 steps
O(n^2)      1,000,000,000,000 steps
O(2^n)      more steps than atoms in the universe`) },
        hints: ['Plug in n = 1,000,000 and compare.', 'n log n sits between n and n².'],
        stages: [
          { kind: 'order', layout: 'chips', rule: 'exact', prompt: 'Tap them from fastest to slowest (for large n).', items: [{ id: 'n2', label: 'O(n²)' }, { id: 'c', label: 'O(1)' }, { id: 'nlogn', label: 'O(n log n)' }, { id: 'exp', label: 'O(2ⁿ)' }, { id: 'logn', label: 'O(log n)' }, { id: 'n', label: 'O(n)' }], sequence: ['c', 'logn', 'n', 'nlogn', 'n2', 'exp'], wrong: 'Imagine n is a million. Which of the rest is smallest?' },
        ],
      },
      {
        id: '1-5', title: 'The Twin-Headed Ogre', boss: true, foe: { name: 'Twin-Headed Ogre', body: 'golem', hue: 0, horns: true },
        story: 'Two heads, one demand: find two numbers in its sorted hoard that add up to the number it bellows.',
        lesson: { title: 'Two pointers', text: 'In a sorted array, put one pointer at each end. If the pair sums too small, move the left pointer right (to a bigger value). Too big? Move the right pointer left. Each step rules out a whole row of pairs, so the search is O(n) instead of checking all O(n²) pairs.', code: code(`
l, r = 0, len(a) - 1
while l < r:
    s = a[l] + a[r]
    if s == target: return l, r
    if s < target: l += 1   # need bigger
    else:          r -= 1   # need smaller`) },
        hints: ['The array is sorted: left side small, right side big.', 'Too small → move L right. Too big → move R left.'],
        stages: [
          { kind: 'twoptr', prompt: 'The ogre bellows 16. Walk the pointers until the pair sums to 16.', values: [2, 3, 5, 8, 11, 13, 17, 21], target: 16, note: 'When 2 + 21 was too big, 21 was too big with EVERY other value, so it could go for good. Each move rules out a whole row of pairs.' },
          { kind: 'twoptr', prompt: 'The second head roars 25. Again.', values: [1, 4, 6, 9, 12, 15, 19, 23, 28], target: 25, note: 'At most n − 1 moves, never the n² pair checks the ogre expected.' },
        ],
      },
    ],
  },
  {
    id: 'stack', n: 2, name: 'The Stack Catacombs', topic: 'Stacks and queues', color: '#7FD1B9',
    relic: { id: 'shield', name: 'Stack Shield', icon: '🛡️', blurb: 'Last blow in, first blow out.' },
    intro: 'Bones stacked to the ceiling and spirits waiting in line. Some things here leave in the order they came; others leave in reverse.',
    rooms: [
      {
        id: '2-1', title: 'The Plate Golem', foe: { name: 'Plate Golem', body: 'golem', hue: 190 },
        story: 'A golem built from stacked stone plates. Only the top plate ever moves.',
        lesson: { title: 'Stacks: last in, first out', text: 'A stack only touches its top. push puts an item on top, pop takes the top one off, both in O(1). The last thing pushed is the first thing popped (LIFO). Undo history, the browser back button and function calls all work this way.', code: code(`
stack = []
stack.append(1)   # push
stack.append(2)
stack.pop()       # -> 2, the most recent
stack[-1]         # peek at the top -> 1`) },
        hints: ['A pop always takes the most recent plate that is still there.', 'Watch the top of the pile.'],
        stages: [
          { kind: 'ops', struct: 'stack', prompt: 'Plates land on the golem by themselves. Each time it calls pop, take off the plate that comes away.', script: [['push', '1'], ['push', '2'], ['pop'], ['push', '3'], ['push', '4'], ['pop'], ['pop'], ['pop']], note: 'Popped 2, 4, 3, 1: always the newest plate still there. Push and pop only touch the top: O(1).' },
          { kind: 'ops', struct: 'stack', prompt: 'Its memory is a stack too. You drew, inked and painted. Press undo three times, with a fill in between.', script: [['push', 'draw'], ['push', 'ink'], ['push', 'paint'], ['pop'], ['push', 'fill'], ['pop'], ['pop']], note: 'Undo always reverses the newest action first. That is exactly a stack.' },
        ],
      },
      {
        id: '2-2', title: 'The Bracket Bat', foe: { name: 'Bracket Bat', body: 'bat', hue: 300 },
        story: 'The bat screeches a chain of brackets. Prove every one of them closes.',
        lesson: { title: 'Matching brackets with a stack', text: 'Read left to right. Push every opener. When a closer arrives, it must match the opener on top of the stack, so pop it. At the end the stack must be empty. Any mismatch, a closer with nothing to match, or leftovers means unbalanced.', code: code(`
pairs = {')': '(', ']': '[', '}': '{'}
for ch in text:
    if ch in '([{': stack.append(ch)
    elif not stack or stack.pop() != pairs[ch]:
        return False
return not stack`) },
        hints: ['Openers: Push. Closers: Pop if they match the top.', 'When every token is read, an empty stack means balanced.'],
        stages: [
          { kind: 'stack', mode: 'brackets', prompt: 'Process the bat\'s chain one token at a time.', tokens: ['{', '[', '(', ')', ']', '(', ')', '}'] },
        ],
      },
      {
        id: '2-3', title: 'The Mismatched Mimic', foe: { name: 'Mimic', body: 'slime', hue: 48, horns: true },
        story: 'It looks like a balanced chain. It is not. Catch the lie.',
        lesson: { title: 'Two ways to be unbalanced', text: 'A closer that does not match the top of the stack (like ")" on top of "[") is wrong right away. And if the input ends with openers still on the stack, they were never closed.', code: code(`
"( [ ) ]"   -> ')' meets '[' on top: unbalanced
"( ( [ ] )" -> ends with '(' left: unbalanced`) },
        hints: ['Check the top of the stack every time a closer arrives.', 'At the end, look at what is still on the stack.'],
        stages: [
          { kind: 'stack', mode: 'brackets', prompt: 'First chain. Call it out the moment it breaks.', tokens: ['(', '[', ')', ']'] },
          { kind: 'stack', mode: 'brackets', prompt: 'Second chain.', tokens: ['(', '(', '[', ']', ')'] },
        ],
      },
      {
        id: '2-4', title: 'The Queue Wraiths', foe: { name: 'Ferry Wraith', body: 'ghost', hue: 170 },
        story: 'Lost souls wait for the ferry across the underground river. Cut the line and the wraiths wake.',
        lesson: { title: 'Queues: first in, first out', text: 'A queue adds at the back (enqueue) and removes from the front (dequeue). The first to arrive is the first to leave (FIFO). Use a deque or ring buffer so both ends are O(1); removing from the front of a plain list shifts every item, which is O(n).', code: code(`
from collections import deque
q = deque()
q.append('Ada')    # enqueue at the back
q.append('Bo')
q.popleft()        # dequeue from the front -> 'Ada'`) },
        hints: ['Whoever has waited longest boards next.', 'The front of the line is on the left.'],
        stages: [
          { kind: 'ops', struct: 'queue', prompt: 'Souls join the back of the line on their own. Each time the ferry calls, put the right soul aboard.', script: [['push', 'Ada'], ['push', 'Bo'], ['pop'], ['push', 'Cy'], ['pop'], ['push', 'Di'], ['pop'], ['pop']], note: 'They boarded in arrival order: first in, first out.' },
          { kind: 'ops', struct: 'queue', prompt: 'A rush at the dock.', script: [['push', 'Eli'], ['push', 'Fen'], ['push', 'Gus'], ['pop'], ['push', 'Hob'], ['pop'], ['pop'], ['push', 'Ivo'], ['pop'], ['pop']], note: 'A deque removes from the front in O(1). list.pop(0) would slide every waiting soul down one slot: O(n) per boarding.' },
        ],
      },
      {
        id: '2-5', title: 'The Postfix Lich', boss: true, foe: { name: 'Postfix Lich', body: 'skull', hue: 262, horns: true },
        story: 'The lich casts its curses in reverse Polish notation. Evaluate them before they land.',
        lesson: { title: 'Evaluating postfix with a stack', text: 'In postfix (RPN), operators come after their operands: "3 4 +" means 3 + 4. Read left to right. Push numbers. On an operator, pop two values, apply it (second popped first), and push the result. The last value standing is the answer. No brackets needed.', code: code(`
for tok in "3 4 + 2 *".split():
    if tok in '+-*/':
        b, a = stack.pop(), stack.pop()
        stack.append(apply(tok, a, b))
    else:
        stack.append(int(tok))
# stack == [14]`) },
        hints: ['Numbers: Push. Operators: Apply.', 'When the tokens run out, the one value on the stack is the answer.'],
        stages: [
          { kind: 'stack', mode: 'rpn', prompt: 'First curse: 3 4 + 2 *', tokens: ['3', '4', '+', '2', '*'] },
          { kind: 'stack', mode: 'rpn', prompt: 'Second curse: 6 2 3 + * 4 -', tokens: ['6', '2', '3', '+', '*', '4', '-'] },
        ],
      },
    ],
  },
  {
    id: 'hash', n: 3, name: 'The Hash Vaults', topic: 'Hash tables and sets', color: '#C792EA',
    relic: { id: 'amulet', name: 'Hash Amulet', icon: '🔮', blurb: 'Finds anything in one glance.' },
    intro: 'Walls of numbered vaults. Every treasure has a vault it belongs in, worked out from its own name.',
    rooms: [
      {
        id: '3-1', title: 'The Sorting Imp', foe: { name: 'Vault Imp', body: 'eye', hue: 95 },
        story: 'The imp tosses gems at the vaults. File each one where its hash says.',
        lesson: { title: 'Hashing into buckets', text: 'A hash table turns a key into a bucket index with a hash function, here key % size. To find a key later you compute the same hash and look in one bucket, not the whole table. That is O(1) on average. Keys that land in the same bucket are chained together in a small list.', code: code(`
size = 5
bucket = key % size      # 12 % 5 = 2
table[bucket].append(key)`) },
        hints: ['Bucket = key % 5, the remainder after dividing by 5.', '25 % 5 = 0. 18 % 5 = 3.'],
        stages: [
          { kind: 'bucket', prompt: 'Drop each key in bucket key % 5. Collisions chain in the same bucket.', keys: [12, 7, 25, 3, 18], size: 5, hash: 'mod', collide: 'chain' },
        ],
      },
      {
        id: '3-2', title: 'The Collision Crawler', foe: { name: 'Collision Crawler', body: 'wyrm', hue: 120 },
        story: 'Here each vault holds only one treasure. When two collide, the crawler waits to see what you do.',
        lesson: { title: 'Open addressing: linear probing', text: 'Some tables store one key per slot. On a collision, linear probing steps to the next slot (wrapping around) until it finds an empty one. Lookups follow the same path. As the table fills, these runs grow, so tables resize before they get too full.', code: code(`
i = key % size
while table[i] is not None:
    i = (i + 1) % size     # probe the next slot
table[i] = key`) },
        hints: ['Compute key % 7 first, then step right while the slot is taken.', '31 % 7 = 3, but 3 is taken by 10.'],
        stages: [
          { kind: 'bucket', prompt: 'One key per slot, size 7. Collide? Step right to the next empty slot.', keys: [10, 22, 31, 4, 15, 28], size: 7, hash: 'mod', collide: 'linear' },
        ],
      },
      {
        id: '3-3', title: 'The Lookup Leech', foe: { name: 'Guestlist Leech', body: 'slime', hue: 330 },
        story: 'The leech drinks one second for every name you check by hand. A million guests are on the list.',
        lesson: { title: 'Sets for membership', text: 'If you only need "is it in there?", use a hash set. Checking a list is O(n) because it may scan every item; a set hashes the key and checks one bucket, O(1) on average. It slows down only when many keys pile into the same bucket.', code: code(`
guests = set(names)      # build once: O(n)
'Ada' in guests          # O(1) average
'Ada' in names           # list: O(n)`) },
        hints: ['Hash the key: key % 5. Only that vault can hold it.', '22 % 5 = 2.'],
        stages: [
          { kind: 'bucket', size: 5, hash: 'mod', collide: 'chain', prefill: [12, 7, 25, 3, 18, 40, 9, 31], lookups: [18, 40, 22, 9], prompt: 'The leech names four keys. For each one, open only the vault its hash points to, and see if it is there.', note: 'Four questions, four vaults opened. Scanning the list would cost up to 8 checks each; on a million names, a million.' },
          { kind: 'bucket', size: 5, hash: 'mod', collide: 'chain', prefill: [5, 10, 15, 20, 25, 30, 35], lookups: [35, 12], prompt: 'Someone built this table with only multiples of 5. Look up 35, then 12.', note: 'Every key piled into vault 0, so looking up 35 meant walking a chain of seven. A hash table is only fast when keys spread out.' },
        ],
      },
      {
        id: '3-4', title: 'The Duplicate Doppelganger', foe: { name: 'Doppelganger', body: 'ghost', hue: 10 },
        story: 'One rune in the row is an impostor wearing a face you have already seen.',
        lesson: { title: 'Seen-set pattern', text: 'To find the first repeated value, scan once and keep a set of what you have seen. If the current value is already in the set, that is your duplicate. One pass with O(1) checks gives O(n), instead of comparing every pair in O(n²).', code: code(`
seen = set()
for i, x in enumerate(a):
    if x in seen: return i
    seen.add(x)`) },
        hints: ['Walk from the left and remember each value.', 'The first value that you have seen before is the answer, not its first appearance.'],
        stages: [
          { kind: 'order', layout: 'row', rule: 'exact', prompt: 'Scan left to right, adding each rune to a set. Tap the first rune that is ALREADY in the set when you reach it.', items: [5, 1, 8, 3, 1, 8], sequence: [4], wrong: 'Not yet seen at that point. Keep scanning.' },
        ],
      },
      {
        id: '3-5', title: 'The Two-Sum Basilisk', boss: true, foe: { name: 'Two-Sum Basilisk', body: 'wyrm', hue: 155, horns: true },
        story: 'Its gaze turns to stone anyone who checks pairs one by one. Use the map.',
        lesson: { title: 'Two-sum with a hash map', text: 'Unsorted input, find two values that sum to a target. Scan once. For each value x, check whether target − x is already in a map of value → index. If so, you have the pair; if not, store x. One pass, O(n).', code: code(`
where = {}
for i, x in enumerate(a):
    if target - x in where:
        return where[target - x], i
    where[x] = i`) },
        hints: ['For each value, ask: have I already stored its partner (target − value)?', 'For the words, a=1, b=2, … then take % 4.'],
        stages: [
          { kind: 'bucket', prompt: 'Hash each word by its first letter (a=1, b=2, …) % 4. Chain collisions.', keys: ['ash', 'bat', 'cobra', 'ant', 'dune', 'eel'], size: 4, hash: 'first', collide: 'chain' },
          { kind: 'order', layout: 'row', rule: 'exact', prompt: 'Target 16. Scan left to right, storing each value. Tap the value whose partner (16 − value) is already stored.', items: [7, 2, 11, 15, 5], sequence: [4], wrong: 'Its partner has not been stored yet.' },
        ],
      },
    ],
  },
  {
    id: 'forge', n: 4, name: 'The Sorting Forge', topic: 'Sorting', color: '#FF7A59',
    relic: { id: 'hammer', name: 'Sorting Hammer', icon: '🔨', blurb: 'Puts every bar in its place.' },
    intro: 'Molten bars of every height. The forge will not open until they stand in order.',
    rooms: [
      {
        id: '4-1', title: 'The Bubble Slime', foe: { name: 'Bubble Slime', body: 'slime', hue: 200 },
        story: 'The slime only lets you swap neighbours. Sort the bars anyway.',
        lesson: { title: 'Bubble sort and inversions', text: 'Bubble sort swaps neighbours that are out of order. Each such swap fixes exactly one inversion (a pair in the wrong order), so the number of swaps equals the number of inversions: up to n(n−1)/2, which is O(n²).', code: code(`
for end in range(len(a) - 1, 0, -1):
    for i in range(end):
        if a[i] > a[i + 1]:
            a[i], a[i + 1] = a[i + 1], a[i]`) },
        hints: ['Tap two neighbouring bars where the left one is taller.', 'The biggest bar bubbles to the right end first.'],
        stages: [
          { kind: 'swap', mode: 'adjacent', prompt: 'Tap two neighbours to swap them. Sort small to large.', values: [5, 2, 4, 1, 3] },
        ],
      },
      {
        id: '4-2', title: 'The Selection Specter', foe: { name: 'Selection Specter', body: 'ghost', hue: 230 },
        story: 'The specter allows any swap, but it counts. Waste none.',
        lesson: { title: 'Selection sort', text: 'Selection sort finds the smallest remaining item and swaps it into the next slot. Every swap puts at least one item in its final place, so it never needs more than n − 1 swaps, even though it still makes O(n²) comparisons.', code: code(`
for i in range(len(a)):
    m = min(range(i, len(a)), key=lambda k: a[k])
    a[i], a[m] = a[m], a[i]`) },
        hints: ['Every swap must land at least one bar in its sorted spot.', 'Look at slot 0: which bar belongs there?'],
        stages: [
          { kind: 'swap', mode: 'any', prompt: 'Tap any two bars to swap. Every swap must put a bar in its final place.', values: [4, 1, 5, 2, 3] },
        ],
      },
      {
        id: '4-3', title: 'The Insertion Imp', foe: { name: 'Insertion Imp', body: 'bat', hue: 25 },
        story: 'The bars are almost sorted. The imp bets you will waste time anyway.',
        lesson: { title: 'Insertion sort loves nearly sorted data', text: 'Insertion sort takes each item and slides it left until it fits. On random data that is O(n²), but on nearly sorted data each item slides only a little, so it runs close to O(n). Real sorts like Timsort use it on small or nearly sorted runs.', code: code(`
for i in range(1, len(a)):
    j = i
    while j > 0 and a[j - 1] > a[j]:
        a[j - 1], a[j] = a[j], a[j - 1]
        j -= 1`) },
        hints: ['Only two pairs are out of order.', 'Find each place where a bar is taller than its right neighbour.'],
        stages: [
          { kind: 'swap', mode: 'adjacent', prompt: 'Fix it with neighbour swaps.', values: [1, 2, 4, 3, 5, 7, 6, 8] },
        ],
      },
      {
        id: '4-4', title: 'The Partition Hydra', foe: { name: 'Partition Hydra', body: 'wyrm', hue: 340 },
        story: 'Cut the hydra\'s heads into two piles: small on the left, big on the right.',
        lesson: { title: 'Quicksort\'s partition', text: 'Quicksort picks a pivot and partitions: everything smaller goes left, everything else goes right. Then it sorts each side the same way. With good pivots that is O(n log n) on average. With bad pivots (like always the smallest), it falls to O(n²).', code: code(`
pivot = 5
# before: 7 2 9 4 1 8 3
# after : 2 4 1 3 | 7 9 8   (any order inside each side)`) },
        hints: ['Count how many values are < 5: that is where the split line goes.', 'Swap a big value on the left of the line with a small value on the right.'],
        stages: [
          { kind: 'swap', mode: 'partition', pivot: 5, prompt: 'Partition around 5: values < 5 on the left of the line, the rest on the right.', values: [7, 2, 9, 4, 1, 8, 3] },
        ],
      },
      {
        id: '4-5', title: 'The Merge Minotaur', boss: true, foe: { name: 'Merge Minotaur', body: 'golem', hue: 15, horns: true },
        story: 'Two sorted columns of bronze bulls. Merge them into one line before the Minotaur charges.',
        lesson: { title: 'Merge sort', text: 'Merge sort splits the list in half, sorts each half, then merges. Merging two sorted lists is easy: repeatedly take the smaller of the two front items. There are log n levels of splitting and each level does O(n) merging work, so it is O(n log n) every time. The cost is O(n) extra memory.', code: code(`
def merge(a, b):
    out, i, j = [], 0, 0
    while i < len(a) and j < len(b):
        if a[i] <= b[j]: out.append(a[i]); i += 1
        else:            out.append(b[j]); j += 1
    return out + a[i:] + b[j:]`) },
        hints: ['Compare only the front of each run.', 'Left run 2 5 9, right run 1 6 7: 1 is smallest.'],
        stages: [
          { kind: 'merge', left: [2, 5, 9], right: [1, 6, 7], prompt: 'Two sorted columns of bulls. Take the smaller of the two front bulls each time to build one sorted line.', note: 'Only the front cards are ever compared. When one column runs out, the rest of the other follows as it is.' },
          { kind: 'merge', left: [3, 8, 12, 20, 31], right: [1, 4, 9, 15, 22, 27], prompt: 'The Minotaur charges with bigger herds.', note: 'Each bull was handled once: O(n) per merge. log n levels of halving make merge sort O(n log n) on ANY input, paid for with an O(n) output row.' },
        ],
      },
    ],
  },
  {
    id: 'mines', n: 5, name: 'The Binary Mines', topic: 'Binary search', color: '#F7D154',
    relic: { id: 'compass', name: 'Binary Compass', icon: '🧭', blurb: 'Always points to the middle.' },
    intro: 'Mine shafts lined with sorted ore. A lantern only lasts a few probes, so every probe must cut the dark in half.',
    rooms: [
      {
        id: '5-1', title: 'The Guessing Golem', foe: { name: 'Guessing Golem', body: 'golem', hue: 50 },
        story: '"I am thinking of a number from 1 to 100," it rumbles. "Higher or lower, that is all I will say."',
        lesson: { title: 'Halving the search space', text: 'Guess the middle. Each answer of higher or lower throws away half the remaining numbers. 100 → 50 → 25 → 13 → 7 → 4 → 2 → 1: seven guesses always suffice. This only works because the numbers are in order.', code: code(`
lo, hi = 1, 100
while lo <= hi:
    mid = (lo + hi) // 2
    ...  # higher -> lo = mid + 1, lower -> hi = mid - 1`) },
        hints: ['Guess the middle of what is still possible.', 'Higher? Everything at or below your guess is gone.'],
        stages: [
          { kind: 'probe', reveal: true, prompt: '"A number from 1 to 31," it rumbles. Guess. It answers only higher or lower.', values: Array.from({ length: 31 }, (_, i) => i + 1), target: 23, note: '31 numbers, at most 5 guesses: every answer threw away half of what was left.' },
          { kind: 'probe', reveal: true, prompt: '"Now 1 to 63."', values: Array.from({ length: 63 }, (_, i) => i + 1), target: 42, note: 'Twice the numbers cost one more guess. 1 to 100 needs 7, 1 to a million needs 20. And it only works because the numbers are in order.' },
        ],
      },
      {
        id: '5-2', title: 'The Mine Cart Mole', foe: { name: 'Ore Mole', body: 'slime', hue: 30 },
        story: 'The mole hid ore 11 somewhere in the sorted tunnel.',
        lesson: { title: 'Binary search', text: 'Keep two markers, lo and hi. Probe the middle. If it is the target, done. If it is smaller, the target must be to the right: lo = mid + 1. If bigger, hi = mid − 1. Each probe halves the range: O(log n).', code: code(`
lo, hi = 0, len(a) - 1
while lo <= hi:
    mid = (lo + hi) // 2
    if a[mid] == t: return mid
    if a[mid] < t: lo = mid + 1
    else:          hi = mid - 1
return -1`) },
        hints: ['Probe the tile halfway between the two markers.', 'Value too small? Everything left of it is too small too.'],
        stages: [
          { kind: 'probe', prompt: 'Find 11. Probe the middle of the range each time.', values: [3, 8, 11, 15, 19, 24, 27, 31, 36, 40, 44, 52, 57, 63, 70], target: 11 },
        ],
      },
      {
        id: '5-3', title: 'Phantom Ore', foe: { name: 'Phantom', body: 'ghost', hue: 60 },
        story: 'Someone swears there is ore 30 down here. They may be lying.',
        lesson: { title: 'When the target is not there', text: 'If lo passes hi, the range is empty and the target is not in the array. Binary search proves absence in O(log n) too. Returning where lo ended up tells you where the value WOULD go, which is how bisect_left works.', code: code(`
import bisect
bisect.bisect_left([2, 5, 9, 14], 10)   # 3: where 10 would be inserted`) },
        hints: ['Keep probing middles until the markers cross.', 'When there is nothing left between the markers, declare it absent.'],
        stages: [
          { kind: 'probe', prompt: 'Find 30, or prove it is not here.', values: [2, 5, 9, 14, 20, 23, 29, 33, 38, 41], target: 30 },
        ],
      },
      {
        id: '5-4', title: 'The Bisect Bridge', foe: { name: 'Bridge Troll', body: 'golem', hue: 90 },
        story: 'The troll guards a bridge of a million sorted planks. You get one lantern\'s worth of probes.',
        lesson: { title: 'Why log n is tiny', text: 'log₂(1,000,000) is about 20. Even a billion items need only about 30 probes. But binary search needs random access: on a linked list, reaching the middle means walking there, which ruins the speed.', code: code(`
2**10 = 1,024
2**20 = 1,048,576     # about a million
2**30 = 1,073,741,824 # about a billion`) },
        hints: ['Rotten? The first rotten plank is this one or to its left.', 'Sound? The first rotten one is to its right.'],
        stages: [
          { kind: 'probe', mode: 'first', prompt: 'From some plank onward, every plank is rotten. Test planks to find the FIRST rotten one.', values: [...Array(21).fill(0), ...Array(11).fill(1)], note: '32 planks, 5 tests. A million planks would need 20. Note it needs jumping to any plank at once: on a linked list, reaching the middle means walking there.' },
        ],
      },
      {
        id: '5-5', title: 'The Deep Vein Wyrm', boss: true, foe: { name: 'Deep Vein Wyrm', body: 'wyrm', hue: 45, horns: true },
        story: 'The wyrm is coiled around thirty-one sorted veins of ore. Find vein 88 before it wakes.',
        lesson: { title: 'Binary search on answers', text: 'Binary search works on anything monotonic, not just arrays. "Which of 1000 builds first broke the code?" Builds before the bad one pass, the rest fail, so you can halve the range each time and need only about 10 tests.', code: code(`
lo, hi = 1, 1000
while lo < hi:
    mid = (lo + hi) // 2
    if is_bad(mid): hi = mid
    else:           lo = mid + 1
# lo is the first bad build`) },
        hints: ['Middle of 0..30 is 15.', '2¹⁰ = 1024.'],
        stages: [
          { kind: 'probe', prompt: 'Find vein 88 among 31 sorted veins.', values: Array.from({ length: 31 }, (_, i) => i * 3 + 1), target: 88 },
          { kind: 'probe', mode: 'first', prompt: 'The wyrm cursed one of 64 builds; every build after it is broken too. Find the first broken build.', values: [...Array(45).fill(0), ...Array(19).fill(1)], note: 'Six tests for 64 builds. That is git bisect, and binary search on any yes/no question that flips once.' },
        ],
      },
    ],
  },
  {
    id: 'chain', n: 6, name: 'The Linked Labyrinth', topic: 'Linked lists', color: '#5FB3F9',
    relic: { id: 'whip', name: 'Chain Whip', icon: '⛓️', blurb: 'Every link knows only the next.' },
    intro: 'Rooms scattered at random, each with a single door that leads to the next. No map, only pointers.',
    rooms: [
      {
        id: '6-1', title: 'Scattered Bones', foe: { name: 'Bone Collector', body: 'skull', hue: 210 },
        story: 'The bones of a list lie scattered across memory. Follow the pointers from the head.',
        lesson: { title: 'Linked lists', text: 'A linked list stores nodes anywhere in memory. Each node holds a value and the address of the next node. To reach the 5th item you must follow four pointers from the head: O(n) access. In exchange, inserting or removing next to a node you hold is O(1).', code: code(`
class Node:
    def __init__(self, val, next=None):
        self.val, self.next = val, next

node = head
while node:
    print(node.val)
    node = node.next`) },
        hints: ['Start at the node the head points to.', 'Each card names the address of the next card.'],
        stages: [
          {
            kind: 'order', layout: 'chain', rule: 'chain', prompt: 'head → @7F. Tap the nodes in list order.', list: {
              head: '@7F',
              nodes: { '@3C': { label: '12', next: '@A4' }, '@7F': { label: '4', next: '@1B' }, '@A4': { label: '20', next: null }, '@1B': { label: '9', next: '@E2' }, '@E2': { label: '15', next: '@3C' }, '@58': { label: '99', next: '@1B' } },
            }, wrong: 'Follow the "next" address on the last card you took.',
          },
        ],
      },
      {
        id: '6-2', title: 'The Insert Ghoul', foe: { name: 'Insert Ghoul', body: 'ghost', hue: 150 },
        story: 'Slip a new node into the chain without dropping the rest of it into the abyss.',
        lesson: { title: 'Inserting without losing the tail', text: 'To insert X after B: first point X.next at B.next, THEN point B.next at X. Do it the other way round and you overwrite the only pointer to the rest of the list. Inserting at the head of a list is O(1); at the front of an array it shifts everything, O(n).', code: code(`
x.next = b.next   # 1. hold on to the rest
b.next = x        # 2. link x in`) },
        hints: ['Which pointer would you lose if you changed B first?', 'Arrays must shift every item to make room at the front.'],
        stages: [
          { kind: 'order', layout: 'chips', rule: 'exact', prompt: 'Insert X between B and C. Tap the two steps in a safe order.', items: [{ id: 'b', label: 'B.next = X' }, { id: 'x', label: 'X.next = B.next' }], sequence: ['x', 'b'], wrong: 'Change B first and nothing points to C any more.' },
        ],
      },
      {
        id: '6-3', title: 'The Reverse Revenant', foe: { name: 'Reverse Revenant', body: 'skull', hue: 0 },
        story: 'It walks backwards and wants the list to do the same.',
        lesson: { title: 'Reversing a list in place', text: 'Walk the list with three pointers: prev, cur and nxt. Save cur.next, flip cur.next to prev, then step prev and cur forward. Each node\'s pointer is flipped once, so it is O(n) time and O(1) extra space.', code: code(`
prev, cur = None, head
while cur:
    nxt = cur.next     # save the way forward
    cur.next = prev    # flip
    prev = cur         # step
    cur = nxt
head = prev`) },
        hints: ['You must save the way forward before you flip the pointer.', 'Every node gets its next pointer changed once.'],
        stages: [
          { kind: 'order', layout: 'chips', rule: 'exact', prompt: 'Put one pass of the loop body in order.', items: [{ id: 'flip', label: 'cur.next = prev' }, { id: 'step', label: 'cur = nxt' }, { id: 'save', label: 'nxt = cur.next' }, { id: 'prev', label: 'prev = cur' }], sequence: ['save', 'flip', 'prev', 'step'], wrong: 'Save first, flip second, then step prev before cur.' },
        ],
      },
      {
        id: '6-4', title: 'The Cycle Wisp', foe: { name: 'Cycle Wisp', body: 'eye', hue: 185 },
        story: 'The wisp leads you in circles. Prove the list loops without leaving breadcrumbs.',
        lesson: { title: 'Floyd\'s tortoise and hare', text: 'Send a slow pointer one step at a time and a fast one two steps. If the list ends, there is no cycle. If there is a cycle, the fast pointer laps the slow one and they meet. It uses O(1) memory instead of a set of visited nodes.', code: code(`
slow = fast = head
while fast and fast.next:
    slow, fast = slow.next, fast.next.next
    if slow is fast: return True
return False`) },
        hints: ['The hare moves two arrows per step.', 'After the last node, the arrow leads back into the loop.'],
        stages: [
          { kind: 'floyd', labels: ['1', '2', '3', '4', '5', '6'], next: [1, 2, 3, 4, 5, 2], prompt: 'The tortoise steps one node, the hare two. Tap the node where the hare lands; the tortoise follows by itself. Stop when they meet.', note: 'They met at 5. If there were no loop, the hare would simply have run off the end.' },
          { kind: 'floyd', labels: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'], next: [1, 2, 3, 4, 5, 6, 7, 8, 3], prompt: 'A longer chain, a longer loop.', note: 'Two pointers and no notebook of visited nodes: O(1) memory, O(n) steps.' },
        ],
      },
      {
        id: '6-5', title: 'The Doubly Wraith', boss: true, foe: { name: 'Doubly Wraith', body: 'ghost', hue: 220, horns: true },
        story: 'Two faces, one looking forward and one back. It remembers what you used most recently.',
        lesson: { title: 'Doubly linked lists and LRU caches', text: 'A doubly linked list gives each node prev and next pointers, so you can unlink a node you hold in O(1). An LRU cache pairs it with a hash map: the map finds a node in O(1), the list keeps nodes in order of use, and the least recently used one sits at the tail, ready to evict.', code: code(`
# get(key): node = map[key]; move node to the front
# put(key): add node at the front; if too full,
#           remove the tail node and del map[tail.key]`) },
        hints: ['One structure finds keys fast, the other keeps order.', 'Unlinking needs the node before it.'],
        stages: [
          {
            kind: 'order', layout: 'chain', rule: 'chain', prompt: 'The cache list, most recent first. Follow it from head → @21 to find the order of use.', list: {
              head: '@21',
              nodes: { '@90': { label: 'map', next: null }, '@21': { label: 'sword', next: '@4D' }, '@4D': { label: 'torch', next: '@C7' }, '@C7': { label: 'rope', next: '@90' } },
            },
          },
          { kind: 'ops', struct: 'lru', cap: 3, script: ['sword', 'torch', 'rope', 'sword', 'map', 'torch', 'lamp'], prompt: 'The wraith hands you items to use, three shelf slots. A used item jumps to the front. When the shelf is full, YOU evict.', note: 'You always evicted from the tail. The hash map finds a node, the doubly linked list moves or drops it: every step O(1).' },
        ],
      },
    ],
  },
];
