// Depths 7–11: trees, heaps, graphs, weighted paths and dynamic programming.
import { heapPath } from '../engine/algos.js';

const code = (s) => s.replace(/^\n/, '').replace(/\s+$/, '');

const WILDS = {
  nodes: { A: [12, 50], B: [36, 20], C: [36, 80], D: [62, 12], E: [62, 50], F: [62, 88], G: [88, 36] },
  edges: [['A', 'B'], ['A', 'C'], ['B', 'D'], ['B', 'E'], ['C', 'E'], ['C', 'F'], ['E', 'G'], ['D', 'G']],
};
const MAZE = {
  nodes: { S: [8, 50], a: [28, 22], b: [28, 78], c: [50, 10], d: [50, 50], e: [50, 90], f: [72, 26], g: [72, 74], T: [92, 50] },
  edges: [['S', 'a'], ['S', 'b'], ['a', 'c'], ['a', 'd'], ['b', 'd'], ['b', 'e'], ['c', 'f'], ['d', 'g'], ['e', 'g'], ['f', 'T'], ['g', 'T']],
};
const SPELLS = {
  directed: true,
  nodes: { Ink: [10, 50], Rune: [34, 22], Seal: [34, 80], Ward: [58, 50], Gate: [80, 78], Star: [88, 22] },
  edges: [['Ink', 'Rune'], ['Ink', 'Seal'], ['Rune', 'Ward'], ['Seal', 'Ward'], ['Ward', 'Gate'], ['Rune', 'Star'], ['Gate', 'Star']],
};
const ABYSS = {
  nodes: { A: [10, 50], B: [38, 16], C: [34, 82], D: [62, 40], E: [70, 86], F: [92, 56] },
  edges: [['A', 'B', 4], ['A', 'C', 1], ['C', 'B', 2], ['B', 'D', 1], ['C', 'D', 5], ['D', 'E', 3], ['C', 'E', 8], ['E', 'F', 2], ['D', 'F', 6]],
};
const ISLES = {
  nodes: { A: [10, 30], B: [40, 10], C: [30, 70], D: [60, 45], E: [62, 88], F: [90, 30] },
  edges: [['A', 'B', 3], ['A', 'C', 1], ['B', 'C', 7], ['B', 'D', 5], ['C', 'D', 2], ['C', 'E', 6], ['D', 'E', 4], ['D', 'F', 8], ['B', 'F', 9], ['E', 'F', 7]],
};
const WARDEN = {
  nodes: { S: [6, 50], P: [26, 16], Q: [26, 84], R: [48, 50], U: [64, 14], V: [66, 86], W: [86, 34], X: [94, 72] },
  edges: [['S', 'P', 2], ['S', 'Q', 8], ['P', 'R', 3], ['Q', 'R', 1], ['P', 'U', 7], ['R', 'U', 2], ['R', 'V', 4], ['Q', 'V', 9], ['U', 'W', 3], ['V', 'X', 2], ['W', 'X', 1], ['R', 'W', 8]],
};
const TOLL = {
  nodes: { A: [10, 50], B: [36, 14], C: [64, 14], D: [90, 50], E: [50, 88] },
  edges: [['A', 'D', 10], ['A', 'B', 1], ['B', 'C', 2], ['C', 'D', 1], ['A', 'E', 6], ['E', 'D', 7]],
};
const EMBERS = [1, 3, 2, 7, 4, 5, 9, 8, 10, 6];
// the call tree of naive fib(n), as tree paths
function fibCalls(n, p = '', out = {}) {
  out[p] = `f(${n})`;
  if (n >= 2) { fibCalls(n - 1, `${p}L`, out); fibCalls(n - 2, `${p}R`, out); }
  return out;
}
const FIB_CALLS = fibCalls(4);

export const DEPTHS_B = [
  {
    id: 'roots', n: 7, name: 'The Root Caverns', topic: 'Trees and BSTs', color: '#8BD450',
    relic: { id: 'staff', name: 'Root Staff', icon: '🌳', blurb: 'Smaller to the left, larger to the right.' },
    intro: 'Roots split and split again as you descend. Every fork is a choice between left and right.',
    rooms: [
      {
        id: '7-1', title: 'The Sapling Sprite', foe: { name: 'Sapling Sprite', body: 'eye', hue: 110 },
        story: 'The sprite will only let you pass if you can walk its tree the way it asks.',
        lesson: { title: 'Tree traversals', text: 'A binary tree node has up to two children. Depth-first walks differ only in when you visit the node itself: preorder visits it before its children (node, left, right), inorder between them (left, node, right), postorder after them (left, right, node).', code: code(`
def preorder(n):
    if not n: return
    visit(n)
    preorder(n.left)
    preorder(n.right)`) },
        hints: ['Preorder: node first, then the whole left subtree, then the right.', 'Inorder: everything on the left before the node.'],
        stages: [
          { kind: 'order', layout: 'tree', rule: 'preorder', prompt: 'Preorder: node, left, right. Tap the nodes in that order.', tree: { paths: { '': 'A', L: 'B', R: 'C', LL: 'D', LR: 'E', RR: 'F' } } },
          { kind: 'order', layout: 'tree', rule: 'inorder', prompt: 'Now inorder: left, node, right.', tree: { paths: { '': 'A', L: 'B', R: 'C', LL: 'D', LR: 'E', RR: 'F' } } },
        ],
      },
      {
        id: '7-2', title: 'The BST Gardener', foe: { name: 'Root Gardener', body: 'golem', hue: 100 },
        story: 'Plant each seed where it belongs, and the cavern grows a path.',
        lesson: { title: 'Binary search trees', text: 'In a BST every node is larger than everything in its left subtree and smaller than everything in its right. To insert, start at the root and go left if smaller, right if larger, until you find an empty spot. An inorder walk of a BST gives the values in sorted order.', code: code(`
def insert(node, v):
    if not node: return Node(v)
    if v < node.val: node.left = insert(node.left, v)
    else:            node.right = insert(node.right, v)
    return node`) },
        hints: ['Compare with the root first: 30 < 50, so go left.', 'Inorder on a BST is sorted order.'],
        stages: [
          { kind: 'bst', prompt: 'Insert each seed: tap the empty spot where it lands.', inserts: [50, 30, 70, 20, 40, 60, 80] },
          { kind: 'order', layout: 'tree', rule: 'inorder', prompt: 'Walk it inorder. Notice anything?', tree: { inserts: [50, 30, 70, 20, 40, 60, 80] } },
        ],
      },
      {
        id: '7-3', title: 'The Seeker Shade', foe: { name: 'Seeker Shade', body: 'ghost', hue: 125 },
        story: 'Value 37 is hidden in the roots. The shade watches every node you touch.',
        lesson: { title: 'Searching a BST', text: 'Searching follows a single path: compare, go left or right, repeat. In a balanced tree that path is about log₂(n) long, so search, insert and delete are O(log n).', code: code(`
node = root
while node and node.val != t:
    node = node.left if t < node.val else node.right`) },
        hints: ['37 < 45: go left.', 'Only tap nodes on the path you would actually compare.'],
        stages: [
          { kind: 'order', layout: 'tree', rule: 'search', target: 37, prompt: 'Search for 37. Tap each node you compare against, root first.', tree: { inserts: [45, 25, 70, 10, 35, 60, 90, 30, 40, 37] }, wrong: 'That node is not on the search path.' },
        ],
      },
      {
        id: '7-4', title: 'The Level Lurker', foe: { name: 'Level Lurker', body: 'bat', hue: 140 },
        story: 'It strikes floor by floor, top to bottom, left to right.',
        lesson: { title: 'Level order uses a queue', text: 'Level-order (breadth-first) traversal visits the root, then all nodes one level down, and so on. Put the root in a queue; repeatedly take the front node, visit it, and enqueue its children.', code: code(`
q = deque([root])
while q:
    n = q.popleft()
    visit(n)
    if n.left: q.append(n.left)
    if n.right: q.append(n.right)`) },
        hints: ['Finish a whole level before going deeper.', 'Within a level, left to right.'],
        stages: [
          { kind: 'order', layout: 'tree', rule: 'levelorder', prompt: 'Level order: top to bottom, left to right.', tree: { inserts: [8, 4, 12, 2, 6, 10, 14, 1] } },
        ],
      },
      {
        id: '7-5', title: 'The Lopsided Treant', boss: true, foe: { name: 'Lopsided Treant', body: 'golem', hue: 85, horns: true },
        story: 'Someone fed this tree sorted seeds. Now it leans so far it is basically a list.',
        lesson: { title: 'Balance matters', text: 'Insert sorted values into a plain BST and every node goes right: the tree becomes a chain and search drops to O(n). Self-balancing trees (AVL, red-black) rotate nodes after inserts to keep height O(log n). To delete a whole tree safely, use postorder: children before their parent.', code: code(`
insert 10, 20, 30, 40, 50 ->
10
  \\
   20
     \\
      30 ...   # height n, not log n`) },
        hints: ['Each new value is bigger than everything so far.', 'Postorder: left, right, then the node.'],
        stages: [
          { kind: 'bst', prompt: 'Insert the sorted seeds.', inserts: [10, 20, 30, 40, 50] },
          { kind: 'order', layout: 'tree', rule: 'postorder', prompt: 'Fell the treant safely: tap nodes in postorder (children before parent).', tree: { inserts: [40, 20, 60, 10, 30, 50] } },
        ],
      },
    ],
  },
  {
    id: 'furnace', n: 8, name: 'The Heap Furnace', topic: 'Heaps and priority queues', color: '#FF5E5B',
    relic: { id: 'crown', name: 'Heap Crown', icon: '👑', blurb: 'The smallest always rises to the top.' },
    intro: 'A furnace that always burns the hottest coal first. Its fuel is stacked in a tree that lives inside an array.',
    rooms: [
      {
        id: '8-1', title: 'The Ember Imp', foe: { name: 'Ember Imp', body: 'bat', hue: 15 },
        story: 'The imp juggles a hundred tasks and must always grab the most urgent one.',
        lesson: { title: 'Heaps', text: 'A min-heap is a complete binary tree where every parent is ≤ its children, so the smallest item is always at the root. It lives in an array: the children of index i are at 2i + 1 and 2i + 2, and its parent is at (i − 1) // 2. Peek is O(1); push and pop are O(log n).', code: code(`
import heapq
h = []
heapq.heappush(h, 5)
heapq.heappush(h, 2)
heapq.heappop(h)   # 2, the smallest`) },
        hints: ['Children of i: 2i + 1 and 2i + 2.', 'Parent of i: (i − 1) // 2, rounded down.'],
        stages: [
          { kind: 'order', layout: 'tree', rule: 'set', tree: { heap: EMBERS }, targets: [heapPath(3), heapPath(4)], prompt: 'The heap lives in an array; each node shows its index. Tap both children of index 1. (Children of i sit at 2i + 1 and 2i + 2.)', wrong: '2 × 1 + 1 = 3 and 2 × 1 + 2 = 4.', note: 'No pointers needed: the shape is always complete, so arithmetic finds every child.' },
          { kind: 'order', layout: 'tree', rule: 'set', tree: { heap: EMBERS }, targets: [heapPath(5), heapPath(6)], prompt: 'Now both children of index 2.', wrong: '2 × 2 + 1 = 5 and 2 × 2 + 2 = 6.' },
          { kind: 'order', layout: 'tree', rule: 'exact', tree: { heap: EMBERS }, sequence: [heapPath(4)], prompt: 'Tap the parent of index 9. (Parent of i: (i − 1) // 2.)', wrong: '(9 − 1) // 2 = 4.', note: 'Every parent is ≤ its children, so the smallest ember is always at index 0, ready in O(1).' },
        ],
      },
      {
        id: '8-2', title: 'The Sift-Up Salamander', foe: { name: 'Salamander', body: 'wyrm', hue: 20 },
        story: 'Feed the furnace new coals. Each one must rise to its proper place.',
        lesson: { title: 'Push: sift up', text: 'To push, add the item at the end of the array (the next free spot in the tree), then sift it up: while it is smaller than its parent, swap them. It climbs at most the height of the tree, O(log n).', code: code(`
h.append(x)
i = len(h) - 1
while i > 0 and h[i] < h[(i - 1) // 2]:
    p = (i - 1) // 2
    h[i], h[p] = h[p], h[i]
    i = p`) },
        hints: ['Compare the glowing node with its parent only.', 'When it is not smaller than its parent (or it is the root), press Settled.'],
        stages: [
          { kind: 'heap', prompt: 'Push 1, then push 6. Tap the node to swap with, or Settled.', init: [3, 8, 5, 12, 10], ops: [['push', 1], ['push', 6]] },
        ],
      },
      {
        id: '8-3', title: 'The Sift-Down Smelter', foe: { name: 'Smelter', body: 'golem', hue: 5 },
        story: 'The smelter pulls the smallest coal off the top. The heap must heal itself.',
        lesson: { title: 'Pop: sift down', text: 'To pop, take the root, move the last item to the root, then sift it down: swap it with its SMALLER child while that child is smaller than it. Swapping with the smaller child keeps the parent ≤ both children. O(log n).', code: code(`
top, h[0] = h[0], h[-1]
h.pop()
# sift h[0] down: swap with the smaller child
# while that child is smaller`) },
        hints: ['Look at both children and pick the smaller one.', 'Stop when both children are bigger (or there are none).'],
        stages: [
          { kind: 'heap', prompt: 'Pop twice. Tap the child to swap with, or Settled.', init: [1, 4, 2, 9, 5, 7, 3], ops: [['pop'], ['pop']] },
        ],
      },
      {
        id: '8-4', title: 'The Top-K Kiln', foe: { name: 'Kiln Spirit', body: 'eye', hue: 30 },
        story: 'A million embers stream past. The kiln wants only the ten hottest.',
        lesson: { title: 'Top-k and heap sort', text: 'To keep the k largest items of a stream, hold a MIN-heap of size k: when a new item beats the smallest of your k, pop and push. That is O(n log k). Popping a heap until it is empty returns items in sorted order, which is heap sort, O(n log n).', code: code(`
top = []
for x in stream:
    heapq.heappush(top, x)
    if len(top) > k: heapq.heappop(top)  # drop the smallest`) },
        hints: ['The min-heap root is the weakest of your current top k.', 'A min-heap pops smallest first.'],
        stages: [
          { kind: 'order', layout: 'chips', rule: 'sorted', prompt: 'These sit in a min-heap. Pop until empty: tap them in the order they come out.', items: [{ id: 'a', label: '9' }, { id: 'b', label: '2' }, { id: 'c', label: '7' }, { id: 'd', label: '4' }, { id: 'e', label: '1' }] },
        ],
      },
      {
        id: '8-5', title: 'The Furnace Queen', boss: true, foe: { name: 'Furnace Queen', body: 'skull', hue: 10, horns: true },
        story: 'The queen of the furnace demands the full ritual: push and pop, up and down.',
        lesson: { title: 'Priority queues in the wild', text: 'Heaps power schedulers, Dijkstra\'s shortest paths, merging k sorted lists and event simulations: anything that repeatedly asks "what is the smallest right now?" while items keep arriving.', code: code(`
push 4, pop, push 0, pop
# each push sifts up, each pop sifts down`) },
        hints: ['Push: compare with the parent. Pop: compare with the smaller child.', 'The popped values come out smallest first.'],
        stages: [
          { kind: 'heap', prompt: 'push 4, pop, push 0, pop.', init: [2, 5, 3, 9, 7], ops: [['push', 4], ['pop'], ['push', 0], ['pop']] },
        ],
      },
    ],
  },
  {
    id: 'wilds', n: 9, name: 'The Graph Wilds', topic: 'Graphs, BFS, DFS, topological sort', color: '#2EC4B6',
    relic: { id: 'map', name: 'Graph Map', icon: '🗺️', blurb: 'Every tunnel and where it leads.' },
    intro: 'The tunnels stop being tidy. Caves connect to caves in every direction, and some passages only go one way.',
    rooms: [
      {
        id: '9-1', title: 'The Web Weaver', foe: { name: 'Web Weaver', body: 'eye', hue: 175 },
        story: 'A spider whose web connects every cave. It wants to know how you would remember it.',
        lesson: { title: 'Graphs', text: 'A graph is nodes connected by edges, which may be directed or weighted. Store it as an adjacency list (each node lists its neighbours, O(V + E) memory) or an adjacency matrix (V × V grid, fast edge checks, O(V²) memory). Most real graphs are sparse, so lists win.', code: code(`
graph = {
  'A': ['B', 'C'],
  'B': ['A', 'D'],
  ...
}`) },
        hints: ['Follow each tunnel out of the glowing cave.', 'Arrows only count in the direction they point.'],
        stages: [
          { kind: 'order', layout: 'graph', rule: 'set', graph: WILDS, focus: 'E', targets: ['B', 'C', 'G'], prompt: 'Write E\'s line of the adjacency list: tap every cave joined to E by a tunnel.', wrong: 'No tunnel joins that cave to E.' },
          { kind: 'order', layout: 'graph', rule: 'set', graph: WILDS, focus: 'A', targets: ['B', 'C'], prompt: 'Now A\'s line.', wrong: 'No tunnel joins that cave to A.' },
          { kind: 'order', layout: 'graph', rule: 'set', graph: SPELLS, focus: 'Rune', targets: ['Ward', 'Star'], prompt: 'These passages are one-way. Tap every place you can go FROM Rune.', wrong: 'Follow the arrows out of Rune, not into it.', note: 'Each node lists only its own neighbours: O(V + E) memory. A V × V matrix for a million caves would be a trillion cells, almost all empty.' },
        ],
      },
      {
        id: '9-2', title: 'The Ripple Wraith', foe: { name: 'Ripple Wraith', body: 'ghost', hue: 180 },
        story: 'Its scream spreads like a ripple: everything one tunnel away, then two, then three.',
        lesson: { title: 'Breadth-first search', text: 'BFS explores in rings: the start, then all its neighbours, then their neighbours. A queue holds the frontier. Because it reaches nodes in order of distance, BFS finds shortest paths in unweighted graphs. O(V + E).', code: code(`
seen, q = {s}, deque([s])
while q:
    n = q.popleft()
    for m in graph[n]:       # alphabetical here
        if m not in seen:
            seen.add(m); q.append(m)`) },
        hints: ['The next node is always the FRONT of the queue shown below the graph.', 'Neighbours join the queue in alphabetical order.'],
        stages: [
          { kind: 'order', layout: 'graph', rule: 'bfs', start: 'A', frontier: true, graph: WILDS, prompt: 'BFS from A (neighbours in alphabetical order). Tap nodes in the order they are visited.' },
        ],
      },
      {
        id: '9-3', title: 'The Tunnel Crawler', foe: { name: 'Tunnel Crawler', body: 'wyrm', hue: 190 },
        story: 'It dives down one tunnel as far as it goes before it ever turns back.',
        lesson: { title: 'Depth-first search', text: 'DFS follows one path as deep as it can, then backtracks to the most recent fork with an unexplored branch. Recursion (or an explicit stack) remembers the way back. Use it for exploring everything, detecting cycles, and topological sorting. O(V + E).', code: code(`
def dfs(n):
    seen.add(n)
    visit(n)
    for m in graph[n]:
        if m not in seen:
            dfs(m)`) },
        hints: ['From A go to B (alphabetical), then keep going deeper.', 'Only backtrack when every neighbour is visited.'],
        stages: [
          { kind: 'order', layout: 'graph', rule: 'dfs', start: 'A', graph: WILDS, prompt: 'Same caves. DFS from A, neighbours alphabetical.' },
        ],
      },
      {
        id: '9-4', title: 'The Spellbook Sphinx', foe: { name: 'Spellbook Sphinx', body: 'skull', hue: 45 },
        story: '"Learn every spell," says the sphinx, "but never one before what it depends on."',
        lesson: { title: 'Topological sort', text: 'In a directed acyclic graph (DAG), a topological order lists every node after all the nodes that point to it. Kahn\'s algorithm: repeatedly take any node with no remaining incoming edges. Build systems, course plans and spreadsheets all do this. A cycle makes it impossible.', code: code(`
ready = [n for n in g if indeg[n] == 0]
while ready:
    n = ready.pop()
    order.append(n)
    for m in g[n]:
        indeg[m] -= 1
        if indeg[m] == 0: ready.append(m)`) },
        hints: ['Ink has no arrows pointing into it.', 'A spell is ready once every arrow into it comes from a spell you have learned.'],
        stages: [
          { kind: 'order', layout: 'graph', rule: 'topo', graph: SPELLS, prompt: 'Arrows point from a prerequisite to what needs it. Learn every spell in a valid order.' },
        ],
      },
      {
        id: '9-5', title: 'The Maze Hydra', boss: true, foe: { name: 'Maze Hydra', body: 'wyrm', hue: 200, horns: true },
        story: 'The hydra coils through a maze from S to T. Reach T in the fewest tunnels.',
        lesson: { title: 'Shortest paths with BFS', text: 'In an unweighted graph, the first time BFS reaches a node is along a shortest path. Store each node\'s distance as you discover it: dist[m] = dist[n] + 1. That is how maze solvers and "degrees of separation" work.', code: code(`
dist = {s: 0}
...
if m not in dist:
    dist[m] = dist[n] + 1
    q.append(m)`) },
        hints: ['Uppercase letters sort before lowercase: S, T, then a, b, …', 'Count the rings: S is 0, a and b are 1, …'],
        stages: [
          { kind: 'order', layout: 'graph', rule: 'bfs', start: 'S', graph: MAZE, prompt: 'BFS from S, neighbours alphabetical. Tap nodes in visit order.' },
        ],
      },
    ],
  },
  {
    id: 'abyss', n: 10, name: 'The Abyssal Paths', topic: 'Weighted graphs: Dijkstra and MSTs', color: '#6C8CFF',
    relic: { id: 'lantern', name: 'Path Lantern', icon: '🏮', blurb: 'Shows the cheapest way through the dark.' },
    intro: 'Now every tunnel has a cost: in torchlight, in rope, in blood. The shortest path and the cheapest one are not the same.',
    rooms: [
      {
        id: '10-1', title: 'The Toll Spirit', foe: { name: 'Toll Spirit', body: 'ghost', hue: 240 },
        story: 'Every tunnel charges a different toll. The spirit asks how you plan to pay the least.',
        lesson: { title: 'When BFS is not enough', text: 'BFS counts edges, so it finds the path with the fewest tunnels, not the lowest total cost. With non-negative weights, use Dijkstra\'s algorithm. With negative weights, Dijkstra can be wrong: use Bellman-Ford.', code: code(`
A --10--> C           BFS says A->C (1 edge, cost 10)
A --1--> B --1--> C   cheapest is A->B->C (cost 2)`) },
        hints: ['Count tunnels first, then add tolls.', 'Three cheap tunnels can beat one expensive one.'],
        stages: [
          { kind: 'order', layout: 'graph', rule: 'exact', graph: TOLL, sequence: ['A', 'D'], prompt: 'BFS thinks in tunnels. Tap the route from A to D with the FEWEST tunnels, starting at A.', wrong: 'Fewer tunnels than that exist.', note: 'One tunnel. But look at the toll: 10.' },
          { kind: 'order', layout: 'graph', rule: 'exact', graph: TOLL, sequence: ['A', 'B', 'C', 'D'], prompt: 'Now tap the route from A to D with the lowest total TOLL.', wrong: 'Add up the tolls. There is a cheaper way.', note: 'Three tunnels, toll 4. Fewest edges is not lowest cost: that is why weighted graphs need Dijkstra.' },
        ],
      },
      {
        id: '10-2', title: 'The Abyss Walker', foe: { name: 'Abyss Walker', body: 'eye', hue: 250 },
        story: 'It always steps to the closest unexplored place it knows about. Follow it.',
        lesson: { title: 'Dijkstra\'s algorithm', text: 'Keep a tentative distance for each node (start = 0, others ∞). Repeatedly finalize the unvisited node with the smallest tentative distance, then relax its edges: if dist[n] + w < dist[m], lower dist[m]. With a heap it is O((V + E) log V).', code: code(`
dist = {s: 0}; pq = [(0, s)]
while pq:
    d, n = heapq.heappop(pq)
    if d > dist[n]: continue
    for m, w in graph[n]:
        if d + w < dist.get(m, inf):
            dist[m] = d + w
            heapq.heappush(pq, (d + w, m))`) },
        hints: ['The tentative distances are shown on each node.', 'A→C costs 1, so C is finalized before B.'],
        stages: [
          { kind: 'order', layout: 'graph', rule: 'dijkstra', start: 'A', graph: ABYSS, prompt: 'Dijkstra from A. Tap nodes in the order they are finalized.' },
        ],
      },
      {
        id: '10-3', title: 'The Bridge Builder', foe: { name: 'Bridge Builder', body: 'golem', hue: 210 },
        story: 'Connect every island of the abyss with rope bridges, using as little rope as possible.',
        lesson: { title: 'Minimum spanning trees (Kruskal)', text: 'A spanning tree connects all V nodes with V − 1 edges and no cycles. Kruskal\'s algorithm builds the cheapest one: sort edges by weight and take each edge unless it joins two nodes that are already connected. A union-find structure answers "already connected?" fast.', code: code(`
for w, a, b in sorted(edges):
    if find(a) != find(b):   # different islands
        union(a, b)
        mst.append((a, b, w))`) },
        hints: ['Always take the cheapest remaining edge…', '…unless both ends are already connected through bridges you built.'],
        stages: [
          { kind: 'order', layout: 'graph', rule: 'kruskal', graph: ISLES, prompt: 'Build bridges Kruskal-style: tap edges (on their cost labels) cheapest first, skipping any that would close a loop.' },
        ],
      },
      {
        id: '10-4', title: 'The Greedy Ghast', foe: { name: 'Greedy Ghast', body: 'ghost', hue: 265 },
        story: 'The ghast always grabs the best-looking choice right now. Sometimes that works.',
        lesson: { title: 'Greedy algorithms', text: 'A greedy algorithm makes the locally best choice at each step and never looks back. Dijkstra and Kruskal are greedy and provably correct. But greedy is not always right: making change for 8 with coins 1, 4 and 5 greedily takes 5 + 1 + 1 + 1 (four coins) when 4 + 4 needs two.', code: code(`
coins 1, 4, 5 — make 8
greedy:  5, 1, 1, 1   -> 4 coins
optimal: 4, 4         -> 2 coins`) },
        hints: ['Greedy: the biggest coin that is not more than what is owed.', 'For the best answer, try 4 + 4.'],
        stages: [
          { kind: 'change', mode: 'greedy', coins: [1, 5, 10, 25], amount: 41, prompt: 'The ghast pays 41 the greedy way: always the biggest coin that still fits. Pay like it does.', note: 'With these coins, greedy happens to be optimal: 4 coins.' },
          { kind: 'change', mode: 'greedy', coins: [1, 4, 5], amount: 8, prompt: 'A cursed purse: coins of 1, 4 and 5. Pay 8 greedily again.', note: 'Greedy grabbed the 5 and was stuck paying 1, 1, 1. Four coins.' },
          { kind: 'change', mode: 'best', coins: [1, 4, 5], amount: 8, prompt: 'Now beat it. Pay 8 with as few coins as possible.', note: 'Two coins. Greedy never looks back, so it can lock itself out of the best answer. Dijkstra and Kruskal are greedy too, but proven safe.' },
        ],
      },
      {
        id: '10-5', title: 'The Abyss Warden', boss: true, foe: { name: 'Abyss Warden', body: 'eye', hue: 230, horns: true },
        story: 'The warden of the deepest paths. Cross its domain from S to X for the lowest toll.',
        lesson: { title: 'Dijkstra, the full trip', text: 'Notice how a node\'s tentative distance can drop several times before it is finalized: Q starts at 8 straight from S, then falls to 6 once R is reached via P. Once finalized, it never changes, because all weights are non-negative.', code: code(`
dist[Q] = 8          # S->Q directly
dist[Q] = 2 + 3 + 1  # S->P->R->Q is cheaper: 6`) },
        hints: ['Always finalize the smallest tentative distance.', 'Ties: either one is fine.'],
        stages: [
          { kind: 'order', layout: 'graph', rule: 'dijkstra', start: 'S', graph: WARDEN, prompt: 'Dijkstra from S. Finalize nodes in order.' },
        ],
      },
    ],
  },
  {
    id: 'throne', n: 11, name: 'The Memory Throne', topic: 'Recursion and dynamic programming', color: '#E9C46A',
    relic: { id: 'tome', name: 'Memo Tome', icon: '📖', blurb: 'Never solve the same problem twice.' },
    intro: 'At the bottom of everything sits The Brute, who solves every problem by trying every possibility. Beat it with memory.',
    rooms: [
      {
        id: '11-1', title: 'The Echoing Fib', foe: { name: 'Echo', body: 'ghost', hue: 45 },
        story: 'Every question the echo asks, it asks again. And again.',
        lesson: { title: 'Recursion and repeated work', text: 'Naive recursive fib(n) calls fib(n−1) and fib(n−2), which call the same smaller problems over and over: the call tree grows like O(2ⁿ). Memoization stores each answer the first time, so every fib(k) is computed once: O(n).', code: code(`
from functools import cache

@cache
def fib(n):
    return n if n < 2 else fib(n - 1) + fib(n - 2)`) },
        hints: ['A call starts before its children, left child first: preorder.', 'With a memo, the first f(k) on the far left computes it; every later f(k) is free.'],
        stages: [
          { kind: 'order', layout: 'tree', rule: 'preorder', prompt: 'fib(4) calls fib(3) then fib(2). Tap the calls in the order they START.', tree: { paths: FIB_CALLS }, note: 'Nine calls for fib(4). f(2) ran twice, f(1) three times. Naive fib grows like O(2ⁿ).' },
          { kind: 'order', layout: 'tree', rule: 'memo', prompt: 'Same idea with a memo, on fib(5). A call whose answer is already written down returns at once. Tap only the calls that really run.', tree: { paths: fibCalls(5) }, note: 'Six of fifteen calls did any work. With memoization every f(k) is computed once: O(n).' },
        ],
      },
      {
        id: '11-2', title: 'The Stair Spirit', foe: { name: 'Stair Spirit', body: 'eye', hue: 55 },
        story: 'A staircase down to the throne. You may take one step or two at a time. In how many ways can you descend?',
        lesson: { title: 'Bottom-up DP', text: 'To reach step n, your last move was from step n−1 or n−2, so ways(n) = ways(n−1) + ways(n−2). Fill a table from the smallest cases up and each answer is one addition: O(n) instead of exponential.', code: code(`
ways = [0, 1, 2]
for n in range(3, N + 1):
    ways.append(ways[n - 1] + ways[n - 2])`) },
        hints: ['Each cell is the sum of the two before it.', 'n=3: 2 + 1 = 3.'],
        stages: [
          { kind: 'grid', rule: 'stairs', n: 8, prompt: 'Fill in the ways to climb n steps (1 or 2 at a time).', cellHelp: 'ways(n) = ways(n−1) + ways(n−2).' },
        ],
      },
      {
        id: '11-3', title: 'The Grid Golem', foe: { name: 'Grid Golem', body: 'golem', hue: 40 },
        story: 'A golem made of tiles. You may only move right or down, and one tile is solid rock.',
        lesson: { title: '2-D DP: counting paths', text: 'The number of ways to reach a tile is the ways to reach the tile above plus the tile to the left. Rocks have 0 ways. Filling row by row means both of those are ready when you need them.', code: code(`
for r in range(R):
    for c in range(C):
        if rock[r][c]: dp[r][c] = 0
        elif r == c == 0: dp[r][c] = 1
        else: dp[r][c] = dp[r-1][c] + dp[r][c-1]`) },
        hints: ['Above + left. Off the grid counts as 0.', 'The top row has only one way to each tile (until a rock).'],
        stages: [
          { kind: 'grid', rule: 'paths', rows: 3, cols: 4, rocks: [[1, 2]], prompt: 'Fill in the number of paths to each tile.', cellHelp: 'Paths = above + left (rocks count as 0).' },
        ],
      },
      {
        id: '11-4', title: 'The Coin Changer', foe: { name: 'Coin Changer', body: 'slime', hue: 50, horns: true },
        story: 'It demands exact change, in as few coins as possible. Greed will not save you here.',
        lesson: { title: 'DP beats greedy', text: 'Fewest coins for amount a: try each coin c as the last coin, and take 1 + best(a − c). Each table cell uses smaller amounts already solved, so the result is optimal even where greedy fails.', code: code(`
best = [0] + [inf] * A
for a in range(1, A + 1):
    best[a] = 1 + min(best[a - c] for c in coins if c <= a)`) },
        hints: ['Look at the cells 1, 4 and 5 to the left of the current one.', 'best(8) = 1 + min(best(7), best(4), best(3)).'],
        stages: [
          { kind: 'grid', rule: 'coins', coins: [1, 4, 5], amount: 8, prompt: 'Coins 1, 4, 5. Fill in the fewest coins for each amount.', cellHelp: '1 + the smallest of the highlighted cells.' },
        ],
      },
      {
        id: '11-5', title: 'The Scribe of Echoes', foe: { name: 'Scribe of Echoes', body: 'skull', hue: 35 },
        story: 'Two inscriptions, RUNE and TRUE. The scribe asks how much of them they share, in order.',
        lesson: { title: 'Longest common subsequence', text: 'LCS of strings a and b: if the current letters match, it is 1 + the LCS without both letters (diagonal). Otherwise it is the better of dropping one letter (up or left). This powers diff tools and DNA alignment. O(n·m).', code: code(`
if a[i-1] == b[j-1]:
    dp[i][j] = dp[i-1][j-1] + 1
else:
    dp[i][j] = max(dp[i-1][j], dp[i][j-1])`) },
        hints: ['Matching letters: diagonal + 1.', 'No match: the larger of above and left.'],
        stages: [
          { kind: 'grid', rule: 'lcs', a: 'RUNE', b: 'TRUE', prompt: 'Fill in the LCS table. Rows: RUNE. Columns: TRUE.', cellHelp: 'Match: diagonal + 1. Otherwise max(above, left).' },
        ],
      },
      {
        id: '11-6', title: 'The Brute', boss: true, final: true, foe: { name: 'The Brute', body: 'golem', hue: 0, horns: true },
        story: 'The Brute rises from the throne, ready to try every possible combination of the treasure. All 2ⁿ of them. Show it a better way.',
        lesson: { title: '0/1 knapsack', text: 'Each treasure has a weight and a value, and your bag holds 5 kg. For each item and each capacity: skip the item (value above), or take it (its value + the best for the remaining capacity in the row above). n items × W capacities instead of 2ⁿ subsets.', code: code(`
for i, (w, v) in enumerate(items, 1):
    for c in range(W + 1):
        dp[i][c] = dp[i-1][c]
        if w <= c:
            dp[i][c] = max(dp[i][c], v + dp[i-1][c - w])`) },
        hints: ['Skip = the cell above. Take = value + the cell above, w columns to the left.', 'A row can only use items up to and including its own.'],
        stages: [
          { kind: 'grid', rule: 'knap', cap: 5, items: [{ name: 'Lamp', w: 2, v: 3 }, { name: 'Idol', w: 3, v: 4 }, { name: 'Crown', w: 4, v: 5 }], prompt: 'Best value for each bag size using the items so far.', cellHelp: 'max(skip = above, take = value + above-and-w-left).' },
        ],
      },
    ],
  },
];
