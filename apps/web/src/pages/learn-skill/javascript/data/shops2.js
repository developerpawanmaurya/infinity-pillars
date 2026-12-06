// Byte Street, shops 6 to 10: events, array methods, async, classes and the
// advanced patterns behind every framework. Same level shape as shops1.js.

const FLORIST_HTML = `<main class="florist">
  <header><h1>🌸 Bloom &amp; Byte</h1><button id="theme" class="ghost">🌙 Night</button></header>
  <section class="hero"><div class="bouquet-art">💐</div><div><p class="tag">Fresh today</p><button id="like" class="like">♥ Like</button> <span id="likes" class="likes">0</span></div></section>
  <section class="card-writer"><label for="note">Card message</label><input id="note" placeholder="Type your message" autocomplete="off"><div id="card-preview" class="card">Your message here</div></section>
</main>`;

const FLORIST_ORDER_HTML = `<main class="florist">
  <header><h1>🌸 Bloom &amp; Byte</h1></header>
  <form id="order-form" class="order"><input id="flower" placeholder="Which flower?" autocomplete="off"><button type="submit">Add to order</button></form>
  <ul id="orders" class="orders"></ul>
</main>`;

const FLORIST_BUILDER_HTML = `<main class="florist">
  <header><h1>🌸 Bloom &amp; Byte</h1><span class="tag">Bouquet builder</span></header>
  <div id="flowers" class="flowers">
    <button data-name="Rose" data-price="4"><span>🌹</span> Rose $4</button>
    <button data-name="Tulip" data-price="3"><span>🌷</span> Tulip $3</button>
    <button data-name="Sunflower" data-price="5"><span>🌻</span> Sunflower $5</button>
    <button data-name="Daisy" data-price="2"><span>🌼</span> Daisy $2</button>
  </div>
  <div class="basket"><ul id="bouquet" class="orders"></ul><div class="basket-foot"><b id="total">$0.00</b><button id="clear" class="ghost">Start over</button></div></div>
</main>`;

const RECORDS = `const records = [
  { title: "Midnight Circuit", artist: "The Voltages", year: 1984, price: 24, format: "vinyl", genre: "synth" },
  { title: "Paper Moons", artist: "Lila Grey", year: 1971, price: 31, format: "vinyl", genre: "folk" },
  { title: "Static Hearts", artist: "The Voltages", year: 1989, price: 12, format: "cd", genre: "synth" },
  { title: "Blue Basement", artist: "Otis Crane", year: 1959, price: 45, format: "vinyl", genre: "jazz" },
  { title: "Glass City", artist: "Nova Kid", year: 2003, price: 9, format: "cd", genre: "pop" },
  { title: "Harbor Lights", artist: "Lila Grey", year: 1975, price: 28, format: "vinyl", genre: "folk" },
  { title: "Sugar Rush", artist: "Nova Kid", year: 2006, price: 11, format: "cd", genre: "pop" },
];`;

const RECORDS_HTML = `<main class="records">
  <h1>ARRAYFIRE <span>RECORDS</span></h1>
  <div class="bar"><input id="search" placeholder="Search title or artist" autocomplete="off"><select id="genre"><option value="all">All genres</option><option value="synth">Synth</option><option value="folk">Folk</option><option value="jazz">Jazz</option><option value="pop">Pop</option></select></div>
  <p id="found" class="found">crates offline</p>
  <ul id="results" class="crate"></ul>
</main>`;

const KITCHEN_HTML = `<main class="kitchen">
  <h1>☁️ Cloud Kitchen</h1>
  <div class="oven"><div class="window">🍕</div><div id="status" class="status">Baking...</div></div>
  <div id="loading" class="loading" hidden>Loading the dashboard…</div>
  <div class="dash"><div class="tile"><span>In stock</span><b id="stock">?</b></div><div class="tile"><span>Orders</span><ul id="orders"></ul></div></div>
</main>`;

const KITCHEN_API = {
  '/api/menu': { body: [{ name: 'Cloud Pizza', price: 12 }, { name: 'Nimbus Noodles', price: 10 }, { name: 'Thunder Tacos', price: 9 }] },
  '/api/orders/7': { body: { id: 7, status: 'Out for delivery' } },
  '/api/orders/12': { body: { id: 12, status: 'In the oven' } },
  '/api/orders/99': { fail: true },
  '/api/stock': { body: { items: 42 }, delay: 300 },
  '/api/orders': { body: [{ id: 1, dish: 'Cloud Pizza' }, { id: 2, dish: 'Thunder Tacos' }, { id: 3, dish: 'Nimbus Noodles' }], delay: 300 },
};

const BANK_HTML = `<main class="bank">
  <div class="brand">◆ BYTE BANK</div>
  <div id="app" class="atm">
    <div class="screen"><span class="lbl">Balance</span><b id="balance">$--</b><p id="msg" class="msg"></p></div>
    <div class="keys"><button class="deposit">Deposit $10</button><button class="withdraw">Withdraw $50</button></div>
  </div>
</main>`;

const ACCOUNT = `class Account {
  constructor(owner) {
    this.owner = owner;
    this.balance = 0;
  }
  deposit(amount) {
    this.balance += amount;
    return this.balance;
  }
  withdraw(amount) {
    if (amount > this.balance) throw new Error("Insufficient funds");
    this.balance -= amount;
    return this.balance;
  }
}`;

const TOWER_HTML = `<main class="tower">
  <div class="mast"><div class="dish"></div></div>
  <h1>SIGNAL TOWER</h1>
  <p class="sub">broadcasting to all of Byte Street</p>
  <div class="panel"><div class="meter"><span>Listeners</span><b id="listeners">0</b></div><button id="tune">📻 Tune in</button></div>
  <input id="q" placeholder="Search the airwaves" autocomplete="off"><p id="results" class="sub"></p>
</main>`;

export const SHOPS_B = [
  {
    id: 's6', n: 6, name: 'Bloom & Byte', owner: 'Iris', role: 'arranges flowers and code', color: '#C77DFF', emoji: '🌸',
    domain: 'bloomandbyte.byte', topic: 'events: clicks, input, forms and event delegation',
    intro: 'The florist\'s site looks fine, but nothing responds: buttons, inputs and the order form are all dead. Iris needs it to listen again.',
    css: `body{font-family:'Segoe UI',system-ui,sans-serif;background:linear-gradient(170deg,#f6efff,#ffe9f6);color:#3d2357;min-height:100vh;padding:22px;transition:background .3s,color .3s}
body.dark{background:linear-gradient(170deg,#1b1030,#2a0f2a);color:#f1e6ff}
.florist{max-width:580px;margin:0 auto}
header{display:flex;justify-content:space-between;align-items:center}h1{margin:0;font-size:28px;color:#9d4edd}
button{font:inherit;border:0;border-radius:999px;padding:9px 16px;background:#9d4edd;color:#fff;font-weight:700;cursor:pointer}
button.ghost{background:transparent;border:2px solid #9d4edd;color:inherit}
.hero{display:flex;gap:18px;align-items:center;margin:18px 0;background:#fff8;border-radius:18px;padding:16px}body.dark .hero{background:#ffffff10}
.bouquet-art{font-size:60px}.tag{margin:0 0 8px;text-transform:uppercase;letter-spacing:.15em;font-size:12px;color:#9d4edd}
.likes{font-weight:900;font-size:22px;margin-left:8px}
.card-writer label{font-weight:700;font-size:13px;letter-spacing:.1em;text-transform:uppercase}
input,select{width:100%;font:inherit;padding:10px 12px;border-radius:12px;border:2px solid #d9c2f0;margin:6px 0 10px;background:#fff}
.card{background:#fff;border-radius:6px;padding:20px;min-height:80px;font:italic 22px Georgia,serif;color:#6a3d8f;box-shadow:0 8px 24px #9d4edd33;transform:rotate(-1.5deg)}
.order{display:flex;gap:8px;margin:16px 0}.order input{margin:0}
.orders{list-style:none;padding:0;margin:0}.orders li{background:#fff;border-radius:12px;padding:10px 14px;margin-bottom:8px;box-shadow:0 3px 0 #e3cdf7;color:#3d2357}
.flowers{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin:16px 0}.flowers button{border-radius:14px;padding:14px;background:#fff;color:#3d2357;box-shadow:0 4px 0 #e3cdf7}.flowers span{font-size:24px;margin-right:6px}
.basket{background:#fff8;border-radius:16px;padding:14px}.basket-foot{display:flex;justify-content:space-between;align-items:center;margin-top:8px}.basket-foot b{font-size:24px;color:#9d4edd}`,
    levels: [
      {
        id: 's6-1', title: 'The Like Button',
        story: 'People keep tapping the heart and nothing happens. Every tap should count, and the number next to it should go up.',
        task: 'Add a click listener to #like that adds 1 to a likes counter and shows the new number in #likes.',
        lesson: {
          title: 'addEventListener',
          body: 'element.addEventListener("click", handler) runs handler every time the element is clicked. The handler is a function: you pass it, the browser calls it later. Keep state (like a count) in a variable outside the handler so it survives between clicks.',
          example: 'const btn = document.createElement("button");\nbtn.textContent = "Click me";\ndocument.body.appendChild(btn);\nlet clicks = 0;\nbtn.addEventListener("click", () => {\n  clicks++;\n  console.log("clicked", clicks);\n});\nbtn.click(); // pretend a user clicked',
        },
        html: FLORIST_HTML,
        starter: 'const likeBtn = document.querySelector("#like");\nconst likesEl = document.querySelector("#likes");\nlet likes = 0;\n\n',
        checks: [
          { label: 'One click shows 1', test: (h) => { h.click('#like'); return h.text('#likes') === '1' || `After one click #likes says "${h.text('#likes')}"`; } },
          { label: 'Two more clicks show 3', test: (h) => { h.click('#like'); h.click('#like'); return h.text('#likes') === '3' || `After three clicks #likes says "${h.text('#likes')}"`; } },
          { label: 'It uses addEventListener', test: (h) => h.uses(/addEventListener\(\s*["'`]click["'`]/) || 'Use likeBtn.addEventListener("click", ...)' },
        ],
        hints: [
          'likeBtn.addEventListener("click", () => { ... });',
          'Inside: likes++; likesEl.textContent = likes;',
          'const likeBtn = document.querySelector("#like");\nconst likesEl = document.querySelector("#likes");\nlet likes = 0;\n\nlikeBtn.addEventListener("click", () => {\n  likes++;\n  likesEl.textContent = likes;\n});',
        ],
        solution: 'const likeBtn = document.querySelector("#like");\nconst likesEl = document.querySelector("#likes");\nlet likes = 0;\n\nlikeBtn.addEventListener("click", () => {\n  likes++;\n  likesEl.textContent = likes;\n});',
      },
      {
        id: 's6-2', title: 'Night Mode',
        story: 'My night-shift customers squint at the bright pink. The moon button should flip the whole site into night mode, and back again.',
        task: 'When #theme is clicked, toggle the class dark on document.body.',
        lesson: {
          title: 'classList.toggle',
          body: 'classList.toggle("x") adds the class if it is missing and removes it if it is there. It returns true when the class ends up on. Styling lives in CSS; JavaScript just flips classes. document.body is the <body> element.',
          example: 'const box = document.createElement("div");\nbox.classList.toggle("open");\nconsole.log(box.className); // open\nbox.classList.toggle("open");\nconsole.log(box.className); // (empty)',
        },
        html: FLORIST_HTML,
        starter: '',
        checks: [
          { label: 'One click turns night mode on', test: (h) => { h.click('#theme'); return h.doc.body.classList.contains('dark') || 'body has no dark class after one click'; } },
          { label: 'Another click turns it off', test: (h) => { h.click('#theme'); return !h.doc.body.classList.contains('dark') || 'body still has the dark class after two clicks'; } },
        ],
        hints: [
          'Listen for clicks on document.querySelector("#theme").',
          'In the handler: document.body.classList.toggle("dark");',
          'document.querySelector("#theme").addEventListener("click", () => {\n  document.body.classList.toggle("dark");\n});',
        ],
        solution: 'document.querySelector("#theme").addEventListener("click", () => {\n  document.body.classList.toggle("dark");\n});',
      },
      {
        id: 's6-3', title: 'The Card Writer',
        story: 'Customers type a message for the card and want to see it written on the card as they type, letter by letter. Blank it out and the card should say Your message here again.',
        task: 'Listen for input events on #note. Show its value in #card-preview as the user types; if the box is empty (after trimming spaces), show Your message here.',
        lesson: {
          title: 'Input events and the event object',
          body: 'The "input" event fires on every keystroke in a text box. Your handler receives an event object; event.target is the element that fired it, so event.target.value is the current text. string.trim() removes spaces from both ends.',
          example: 'const box = document.createElement("input");\ndocument.body.appendChild(box);\nbox.addEventListener("input", (event) => {\n  console.log("now:", event.target.value);\n});\nbox.value = "hi";\nbox.dispatchEvent(new Event("input"));',
        },
        html: FLORIST_HTML,
        starter: 'const note = document.querySelector("#note");\nconst preview = document.querySelector("#card-preview");\n\n',
        checks: [
          { label: 'Typing shows on the card', test: (h) => { h.type('#note', 'Happy birthday, Mo!'); return h.text('#card-preview') === 'Happy birthday, Mo!' || `The card says "${h.text('#card-preview')}"`; } },
          { label: 'It updates on every keystroke', test: (h) => { h.type('#note', 'Get well'); return h.text('#card-preview') === 'Get well' || `The card says "${h.text('#card-preview')}"`; } },
          { label: 'Empty or spaces shows Your message here', test: (h) => { h.type('#note', '   '); return h.text('#card-preview') === 'Your message here' || `The card says "${h.text('#card-preview')}"`; } },
        ],
        hints: [
          'note.addEventListener("input", (event) => { ... });',
          'const text = event.target.value.trim(); then preview.textContent = text === "" ? "Your message here" : event.target.value;',
          'const note = document.querySelector("#note");\nconst preview = document.querySelector("#card-preview");\n\nnote.addEventListener("input", (event) => {\n  const text = event.target.value;\n  preview.textContent = text.trim() === "" ? "Your message here" : text;\n});',
        ],
        solution: 'const note = document.querySelector("#note");\nconst preview = document.querySelector("#card-preview");\n\nnote.addEventListener("input", (event) => {\n  const text = event.target.value;\n  preview.textContent = text.trim() === "" ? "Your message here" : text;\n});',
      },
      {
        id: 's6-4', title: 'The Order Form',
        story: 'When someone submits the order form, the whole page reloads and their order vanishes. I need each order added to the list, and the box cleared for the next one. Blank orders are not orders.',
        task: 'On submit of #order-form: stop the page from reloading, read #flower\'s value (trimmed), and if it isn\'t empty add an <li> with it to #orders and clear the input.',
        lesson: {
          title: 'Forms and preventDefault()',
          body: 'Submitting a form (by pressing Enter or a submit button) fires a "submit" event on the form, and the browser\'s default is to reload the page. event.preventDefault() cancels that so your JavaScript can handle it. Listen on the form, not the button, so Enter works too.',
          example: 'const form = document.createElement("form");\ndocument.body.appendChild(form);\nform.addEventListener("submit", (event) => {\n  event.preventDefault();\n  console.log("handled without a reload");\n});\nform.requestSubmit();',
        },
        html: FLORIST_ORDER_HTML,
        starter: 'const form = document.querySelector("#order-form");\nconst input = document.querySelector("#flower");\nconst orders = document.querySelector("#orders");\n\n',
        checks: [
          { label: 'Submitting adds the order to the list', test: (h) => { h.type('#flower', 'Peonies'); h.submit('#order-form'); return h.eq(h.texts('#orders li'), ['Peonies']) || `The list shows ${h.show(h.texts('#orders li'))}`; } },
          { label: 'The page does not reload (preventDefault)', test: (h) => { h.type('#flower', 'Lilies'); const s = h.submit('#order-form'); return (s && s.prevented) || 'The form still reloads the page. Call event.preventDefault()'; } },
          { label: 'The input is cleared after each order', test: (h) => h.$('#flower').value === '' || `The input still holds "${h.$('#flower').value}"` },
          { label: 'Blank orders are ignored', test: (h) => { const before = h.$$('#orders li').length; h.type('#flower', '   '); h.submit('#order-form'); return h.$$('#orders li').length === before || 'A blank order was added'; } },
        ],
        hints: [
          'form.addEventListener("submit", (event) => { event.preventDefault(); ... });',
          'const name = input.value.trim(); if (name === "") return; then create the li, append it, and set input.value = "".',
          'const form = document.querySelector("#order-form");\nconst input = document.querySelector("#flower");\nconst orders = document.querySelector("#orders");\n\nform.addEventListener("submit", (event) => {\n  event.preventDefault();\n  const name = input.value.trim();\n  if (name === "") return;\n  const li = document.createElement("li");\n  li.textContent = name;\n  orders.appendChild(li);\n  input.value = "";\n});',
        ],
        solution: 'const form = document.querySelector("#order-form");\nconst input = document.querySelector("#flower");\nconst orders = document.querySelector("#orders");\n\nform.addEventListener("submit", (event) => {\n  event.preventDefault();\n  const name = input.value.trim();\n  if (name === "") return;\n  const li = document.createElement("li");\n  li.textContent = name;\n  orders.appendChild(li);\n  input.value = "";\n});',
      },
      {
        id: 's6-5', title: 'The Bouquet Builder', big: true,
        story: 'The bouquet builder is my pride. Tap a flower, it joins the bouquet and the total goes up. I add new flowers every season, so it must work for buttons that don\'t exist yet. And Start over empties everything.',
        task: 'Use ONE click listener on #flowers (event delegation). When a flower button is clicked, add an <li> with its data-name to #bouquet and add its data-price to the total, shown in #total as $X.00. Clicking #clear empties #bouquet and resets #total to $0.00.',
        lesson: {
          title: 'Event delegation and data attributes',
          body: 'Events bubble: a click on a button also fires on its parent, grandparent and so on. Put one listener on the container and use event.target.closest("button") to find which button (or null if the click missed). It even works for buttons added later. data-* attributes are read with element.dataset: data-price is el.dataset.price, always a string, so convert with Number().',
          example: 'const list = document.createElement("div");\nlist.innerHTML = \'<button data-id="7">Seven</button>\';\ndocument.body.appendChild(list);\nlist.addEventListener("click", (e) => {\n  const btn = e.target.closest("button");\n  if (!btn) return;\n  console.log("id", Number(btn.dataset.id));\n});\nlist.querySelector("button").click();',
        },
        html: FLORIST_BUILDER_HTML,
        starter: 'const flowers = document.querySelector("#flowers");\nconst bouquet = document.querySelector("#bouquet");\nconst totalEl = document.querySelector("#total");\nlet total = 0;\n\n',
        checks: [
          { label: 'Clicking a rose adds it and shows $4.00', test: (h) => { h.click('#flowers [data-name="Rose"]'); return (h.eq(h.texts('#bouquet li'), ['Rose']) && h.text('#total') === '$4.00') || `bouquet ${h.show(h.texts('#bouquet li'))}, total "${h.text('#total')}"`; } },
          { label: 'Clicking the emoji inside a button still counts', test: (h) => { h.click('#flowers [data-name="Daisy"] span'); return (h.texts('#bouquet li').slice(-1)[0] === 'Daisy' && h.text('#total') === '$6.00') || `bouquet ${h.show(h.texts('#bouquet li'))}, total "${h.text('#total')}". Use event.target.closest("button")`; } },
          { label: 'A brand new flower button works (delegation)', test: (h) => { const b = h.doc.createElement('button'); b.dataset.name = 'Orchid'; b.dataset.price = '7'; b.textContent = 'Orchid $7'; h.$('#flowers').appendChild(b); h.click(b); return (h.texts('#bouquet li').slice(-1)[0] === 'Orchid' && h.text('#total') === '$13.00') || `bouquet ${h.show(h.texts('#bouquet li'))}, total "${h.text('#total')}". Listen on #flowers, not on each button`; } },
          { label: 'Start over empties the bouquet', test: (h) => { h.click('#clear'); return (h.$$('#bouquet li').length === 0 && h.text('#total') === '$0.00') || `After Start over: ${h.$$('#bouquet li').length} flowers, total "${h.text('#total')}"`; } },
          { label: 'The total restarts from zero', test: (h) => { h.click('#flowers [data-name="Tulip"]'); return h.text('#total') === '$3.00' || `After Start over and a tulip, total is "${h.text('#total')}"`; } },
        ],
        hints: [
          'flowers.addEventListener("click", (e) => { const btn = e.target.closest("button"); if (!btn) return; ... });',
          'Inside: make an li with btn.dataset.name, total += Number(btn.dataset.price); totalEl.textContent = `$${total.toFixed(2)}`. For #clear: bouquet.innerHTML = ""; total = 0; and update the text.',
          'const flowers = document.querySelector("#flowers");\nconst bouquet = document.querySelector("#bouquet");\nconst totalEl = document.querySelector("#total");\nlet total = 0;\n\nfunction showTotal() {\n  totalEl.textContent = `$${total.toFixed(2)}`;\n}\n\nflowers.addEventListener("click", (e) => {\n  const btn = e.target.closest("button");\n  if (!btn) return;\n  const li = document.createElement("li");\n  li.textContent = btn.dataset.name;\n  bouquet.appendChild(li);\n  total += Number(btn.dataset.price);\n  showTotal();\n});\n\ndocument.querySelector("#clear").addEventListener("click", () => {\n  bouquet.innerHTML = "";\n  total = 0;\n  showTotal();\n});',
        ],
        solution: 'const flowers = document.querySelector("#flowers");\nconst bouquet = document.querySelector("#bouquet");\nconst totalEl = document.querySelector("#total");\nlet total = 0;\n\nfunction showTotal() {\n  totalEl.textContent = `$${total.toFixed(2)}`;\n}\n\nflowers.addEventListener("click", (e) => {\n  const btn = e.target.closest("button");\n  if (!btn) return;\n  const li = document.createElement("li");\n  li.textContent = btn.dataset.name;\n  bouquet.appendChild(li);\n  total += Number(btn.dataset.price);\n  showTotal();\n});\n\ndocument.querySelector("#clear").addEventListener("click", () => {\n  bouquet.innerHTML = "";\n  total = 0;\n  showTotal();\n});',
      },
    ],
  },

  {
    id: 's7', n: 7, name: 'Arrayfire Records', owner: 'Dex', role: 'digs through crates', color: '#00E5FF', emoji: '💿',
    domain: 'arrayfire.byte', topic: 'map, filter, reduce, find, sort and chaining',
    intro: 'Dex has thousands of records and the Glitch broke every loop in the shop. Time to learn the array methods that replace most loops.',
    css: `body{font-family:'Helvetica Neue',Arial,sans-serif;background:#050b10;color:#d8fbff;min-height:100vh;padding:22px;background-image:repeating-radial-gradient(circle at 110% -10%,#00e5ff10 0 2px,transparent 3px 14px)}
.records{max-width:600px;margin:0 auto}
h1{margin:0 0 14px;font-size:38px;font-weight:900;letter-spacing:.02em;color:#00e5ff;text-shadow:0 0 18px #00e5ff88}h1 span{color:#fff;font-weight:300}
.bar{display:flex;gap:8px}input,select{font:inherit;padding:10px 12px;border-radius:8px;border:1px solid #00e5ff55;background:#0b1820;color:#d8fbff}input{flex:1}
.found{color:#7fdbe6;font-size:13px;letter-spacing:.1em;text-transform:uppercase}
.crate{list-style:none;padding:0;margin:0;display:grid;gap:8px}
.crate li{display:flex;align-items:center;gap:12px;background:#0b1820;border:1px solid #00e5ff33;border-radius:10px;padding:10px 12px}
.crate li::before{content:'';width:38px;height:38px;border-radius:50%;background:radial-gradient(circle,#00e5ff 0 4px,#111 5px 12px,#222 13px);flex:none;box-shadow:0 0 0 2px #00e5ff44}`,
    levels: [
      {
        id: 's7-1', title: 'Shout the Titles',
        story: 'The window display wants every title in capitals. Loop, push, return... that\'s a lot of code for "do this to every item". Meet map.',
        task: 'Write titlesUpper(records) that uses .map to return an array of every record\'s title in UPPERCASE. The records list is given to you.',
        lesson: {
          title: 'map()',
          body: 'list.map(fn) calls fn on every item and returns a NEW array of the results, same length, same order. The original is unchanged. With an arrow function it\'s one line: nums.map((n) => n * 2).',
          example: 'const prices = [10, 20, 30];\nconst withTax = prices.map((p) => p * 1.2);\nconsole.log(withTax); // [12, 24, 36]\nconsole.log(["a", "b"].map((s) => s.toUpperCase()));',
        },
        html: RECORDS_HTML, setup: RECORDS,
        starter: '// records is given to you\nfunction titlesUpper(records) {\n  \n}\n\nconsole.log(titlesUpper(records));\n',
        checks: [
          { label: 'Returns every title in capitals', test: (h) => { const r = h.fn('titlesUpper')(h.get('records')); return h.eq(r, ['MIDNIGHT CIRCUIT', 'PAPER MOONS', 'STATIC HEARTS', 'BLUE BASEMENT', 'GLASS CITY', 'HARBOR LIGHTS', 'SUGAR RUSH']) || `got ${h.show(r)}`; } },
          { label: 'Uses .map', test: (h) => h.uses(/\.map\(/) || 'Use records.map(...)' },
        ],
        hints: [
          'return records.map((r) => ...);',
          'Each r is a record object; r.title.toUpperCase() is its shouty title.',
          'function titlesUpper(records) {\n  return records.map((r) => r.title.toUpperCase());\n}\n\nconsole.log(titlesUpper(records));',
        ],
        solution: 'function titlesUpper(records) {\n  return records.map((r) => r.title.toUpperCase());\n}\n\nconsole.log(titlesUpper(records));',
      },
      {
        id: 's7-2', title: 'Vinyl Only',
        story: 'Purists only want vinyl. Give me just the vinyl records, and while you\'re at it, a way to find everything under a price.',
        task: 'Write vinylOnly(records) that uses .filter to return only records whose format is "vinyl". Then write under(records, max) returning records with price below max.',
        lesson: {
          title: 'filter()',
          body: 'list.filter(fn) keeps the items where fn returns true and drops the rest. The result is a new, possibly shorter, array of the same items (not copies).',
          example: 'const nums = [5, 12, 8, 20];\nconsole.log(nums.filter((n) => n > 10)); // [12, 20]\nconst words = ["cat", "horse", "ox"];\nconsole.log(words.filter((w) => w.length <= 3));',
        },
        html: RECORDS_HTML, setup: RECORDS,
        starter: 'function vinylOnly(records) {\n  \n}\n\nfunction under(records, max) {\n  \n}\n',
        checks: [
          { label: 'vinylOnly keeps the 4 vinyl records', test: (h) => { const r = h.fn('vinylOnly')(h.get('records')); return (Array.isArray(r) && r.length === 4 && r.every((x) => x.format === 'vinyl')) || `got ${h.show(r)}`; } },
          { label: 'under(records, 12) finds the 2 cheapest', test: (h) => { const r = h.fn('under')(h.get('records'), 12); return (Array.isArray(r) && h.eq(r.map((x) => x.title), ['Glass City', 'Sugar Rush'])) || `got ${h.show(r)}`; } },
          { label: 'Both use .filter', test: (h) => ((h.code.match(/\.filter\(/g) || []).length >= 2) || 'Use .filter in both functions' },
        ],
        hints: [
          'return records.filter((r) => r.format === "vinyl");',
          'Same idea with a different test: r.price < max.',
          'function vinylOnly(records) {\n  return records.filter((r) => r.format === "vinyl");\n}\n\nfunction under(records, max) {\n  return records.filter((r) => r.price < max);\n}',
        ],
        solution: 'function vinylOnly(records) {\n  return records.filter((r) => r.format === "vinyl");\n}\n\nfunction under(records, max) {\n  return records.filter((r) => r.price < max);\n}',
      },
      {
        id: 's7-3', title: 'Ring It Up',
        story: 'At the counter I need the total of a stack of records. One number out of many: that\'s reduce\'s job.',
        task: 'Write cartTotal(items) that uses .reduce to add up the price of every record in items. An empty cart is 0.',
        lesson: {
          title: 'reduce()',
          body: 'list.reduce((acc, item) => newAcc, start) walks the list carrying an accumulator. It starts as start, and each step returns the next accumulator. The final accumulator is the result. Always give a start value, or an empty list will throw.',
          example: 'const nums = [1, 2, 3, 4];\nconst sum = nums.reduce((acc, n) => acc + n, 0);\nconsole.log(sum); // 10\nconst longest = ["hi", "hello", "hey"].reduce((a, w) => (w.length > a.length ? w : a), "");\nconsole.log(longest);',
        },
        html: RECORDS_HTML, setup: RECORDS,
        starter: 'function cartTotal(items) {\n  \n}\n\nconsole.log(cartTotal(records));\n',
        checks: [
          { label: 'The whole shop totals 160', test: (h) => h.fn('cartTotal')(h.get('records')) === 160 || `got ${h.show(h.fn('cartTotal')(h.get('records')))}` },
          { label: 'Two records total correctly', test: (h) => h.fn('cartTotal')([{ price: 9 }, { price: 31 }]) === 40 || `got ${h.show(h.fn('cartTotal')([{ price: 9 }, { price: 31 }]))}` },
          { label: 'An empty cart is 0', test: (h) => h.fn('cartTotal')([]) === 0 || `got ${h.show(h.fn('cartTotal')([]))}` },
          { label: 'Uses .reduce', test: (h) => h.uses(/\.reduce\(/) || 'Use items.reduce(...)' },
        ],
        hints: [
          'items.reduce((sum, r) => ..., 0)',
          'Each step adds this record\'s price: sum + r.price',
          'function cartTotal(items) {\n  return items.reduce((sum, r) => sum + r.price, 0);\n}\n\nconsole.log(cartTotal(records));',
        ],
        solution: 'function cartTotal(items) {\n  return items.reduce((sum, r) => sum + r.price, 0);\n}\n\nconsole.log(cartTotal(records));',
      },
      {
        id: 's7-4', title: 'Crate Digging',
        story: 'Collectors want the crate sorted oldest first, without me reshuffling the real crate. And they ask for one artist\'s first record by name.',
        task: 'Write oldestFirst(records) that returns a NEW array sorted by year, oldest first, without changing records. Write firstBy(records, artist) that uses .find to return the first record by that artist, or undefined.',
        lesson: {
          title: 'sort() and find()',
          body: 'list.sort((a, b) => a.n - b.n) sorts numbers ascending: a negative result puts a first. But sort changes the array in place! Copy first: [...list].sort(...). list.find(fn) returns the first item where fn is true, or undefined.',
          example: 'const ages = [40, 7, 19];\nconst sorted = [...ages].sort((a, b) => a - b);\nconsole.log(sorted, ages); // [7, 19, 40] [40, 7, 19]\nconsole.log(ages.find((a) => a > 10)); // 40',
        },
        html: RECORDS_HTML, setup: RECORDS,
        starter: 'function oldestFirst(records) {\n  \n}\n\nfunction firstBy(records, artist) {\n  \n}\n',
        checks: [
          { label: 'Sorted oldest first', test: (h) => { const r = h.fn('oldestFirst')(h.get('records')); return (Array.isArray(r) && h.eq(r.map((x) => x.year), [1959, 1971, 1975, 1984, 1989, 2003, 2006])) || `years: ${h.show(r && r.map ? r.map((x) => x.year) : r)}`; } },
          { label: 'The real crate keeps its order', test: (h) => { const recs = h.get('records'); h.fn('oldestFirst')(recs); return recs[0].title === 'Midnight Circuit' || 'records was reordered. Sort a copy: [...records].sort(...)'; } },
          { label: 'firstBy finds Lila Grey\'s first record', test: (h) => { const r = h.fn('firstBy')(h.get('records'), 'Lila Grey'); return (r && r.title === 'Paper Moons') || `got ${h.show(r)}`; } },
          { label: 'An unknown artist gives undefined', test: (h) => h.fn('firstBy')(h.get('records'), 'Nobody') === undefined || 'Should be undefined' },
          { label: 'Uses .sort and .find', test: (h) => (h.uses(/\.sort\(/) && h.uses(/\.find\(/)) || 'Use .sort and .find' },
        ],
        hints: [
          '[...records].sort((a, b) => a.year - b.year)',
          'records.find((r) => r.artist === artist)',
          'function oldestFirst(records) {\n  return [...records].sort((a, b) => a.year - b.year);\n}\n\nfunction firstBy(records, artist) {\n  return records.find((r) => r.artist === artist);\n}',
        ],
        solution: 'function oldestFirst(records) {\n  return [...records].sort((a, b) => a.year - b.year);\n}\n\nfunction firstBy(records, artist) {\n  return records.find((r) => r.artist === artist);\n}',
      },
      {
        id: 's7-5', title: 'Search the Crates', big: true,
        story: 'The search page is the heart of the shop. Type part of a title or an artist, pick a genre, and the crate shows only the matches, instantly. Capital letters shouldn\'t matter.',
        task: 'Write render() that filters records by the #search text (matching title or artist, ignoring case) and the #genre select ("all" matches everything), shows each match as an <li> with "TITLE - ARTIST" in #results, and sets #found to "N records". Call it on load and whenever #search or #genre changes.',
        lesson: {
          title: 'Chaining it all together',
          body: 'Array methods return arrays, so you can chain them: list.filter(...).map(...). A common UI pattern is a single render() function that reads the current inputs, computes what to show and redraws, called on load and from every event. Lowercase both sides to compare without caring about case.',
          example: 'const items = ["Apple", "banana", "Cherry"];\nconst q = "AN";\nconst hits = items\n  .filter((s) => s.toLowerCase().includes(q.toLowerCase()))\n  .map((s) => s.toUpperCase());\nconsole.log(hits); // ["BANANA"]',
        },
        html: RECORDS_HTML, setup: RECORDS,
        starter: 'const search = document.querySelector("#search");\nconst genre = document.querySelector("#genre");\nconst results = document.querySelector("#results");\nconst found = document.querySelector("#found");\n\nfunction render() {\n  \n}\n\nrender();\n',
        checks: [
          { label: 'On load it shows all 7 records', test: (h) => (h.$$('#results li').length === 7 && h.text('#found') === '7 records') || `${h.$$('#results li').length} items shown, #found says "${h.text('#found')}"` },
          { label: 'Each line reads TITLE - ARTIST', test: (h) => h.texts('#results li')[0] === 'Midnight Circuit - The Voltages' || `The first line is "${h.texts('#results li')[0]}"` },
          { label: 'Searching "grey" finds Lila Grey\'s two records', test: (h) => { h.type('#search', 'grey'); return (h.eq(h.texts('#results li'), ['Paper Moons - Lila Grey', 'Harbor Lights - Lila Grey']) && h.text('#found') === '2 records') || `shows ${h.show(h.texts('#results li'))}, "${h.text('#found')}"`; } },
          { label: 'Searching matches titles too', test: (h) => { h.type('#search', 'MOON'); return h.eq(h.texts('#results li'), ['Paper Moons - Lila Grey']) || `shows ${h.show(h.texts('#results li'))}`; } },
          { label: 'The genre select filters, together with search', test: (h) => { h.type('#search', ''); h.pick('#genre', 'synth'); const a = h.texts('#results li'); h.type('#search', 'static'); const b = h.texts('#results li'); return (a.length === 2 && h.eq(b, ['Static Hearts - The Voltages'])) || `synth: ${h.show(a)}, synth + "static": ${h.show(b)}`; } },
          { label: 'No matches says 0 records', test: (h) => { h.pick('#genre', 'jazz'); h.type('#search', 'zzz'); return (h.$$('#results li').length === 0 && h.text('#found') === '0 records') || `#found says "${h.text('#found')}"`; } },
        ],
        hints: [
          'In render(): const q = search.value.trim().toLowerCase(); const g = genre.value; then records.filter(r => (g === "all" || r.genre === g) && (title or artist includes q)).',
          'Clear results.innerHTML, then for each match append an li with `${r.title} - ${r.artist}`. Set found.textContent = `${matches.length} records`. Wire search "input" and genre "change" to render.',
          'const search = document.querySelector("#search");\nconst genre = document.querySelector("#genre");\nconst results = document.querySelector("#results");\nconst found = document.querySelector("#found");\n\nfunction render() {\n  const q = search.value.trim().toLowerCase();\n  const g = genre.value;\n  const matches = records\n    .filter((r) => g === "all" || r.genre === g)\n    .filter((r) => r.title.toLowerCase().includes(q) || r.artist.toLowerCase().includes(q));\n  results.innerHTML = "";\n  matches.forEach((r) => {\n    const li = document.createElement("li");\n    li.textContent = `${r.title} - ${r.artist}`;\n    results.appendChild(li);\n  });\n  found.textContent = `${matches.length} records`;\n}\n\nsearch.addEventListener("input", render);\ngenre.addEventListener("change", render);\nrender();',
        ],
        solution: 'const search = document.querySelector("#search");\nconst genre = document.querySelector("#genre");\nconst results = document.querySelector("#results");\nconst found = document.querySelector("#found");\n\nfunction render() {\n  const q = search.value.trim().toLowerCase();\n  const g = genre.value;\n  const matches = records\n    .filter((r) => g === "all" || r.genre === g)\n    .filter((r) => r.title.toLowerCase().includes(q) || r.artist.toLowerCase().includes(q));\n  results.innerHTML = "";\n  matches.forEach((r) => {\n    const li = document.createElement("li");\n    li.textContent = `${r.title} - ${r.artist}`;\n    results.appendChild(li);\n  });\n  found.textContent = `${matches.length} records`;\n}\n\nsearch.addEventListener("input", render);\ngenre.addEventListener("change", render);\nrender();',
      },
    ],
  },

  {
    id: 's8', n: 8, name: 'Cloud Kitchen', owner: 'Sol', role: 'cooks for delivery only', color: '#4D8BFF', emoji: '☁️',
    domain: 'cloudkitchen.byte', topic: 'setTimeout, promises, async/await, fetch and errors',
    intro: 'Everything in a delivery kitchen happens later: the oven dings, orders arrive, the API answers. The Glitch made the site expect everything instantly. Teach it to wait.',
    css: `body{font-family:'Avenir Next',system-ui,sans-serif;background:linear-gradient(180deg,#0a1a3a,#163a7a 70%,#2c5fc0);color:#eaf2ff;min-height:100vh;padding:22px}
.kitchen{max-width:560px;margin:0 auto;text-align:center}
h1{margin:0 0 16px;font-size:36px;text-shadow:0 4px 30px #4d8bff}
.oven{display:flex;align-items:center;gap:16px;background:#0d1f45;border:3px solid #4d8bff66;border-radius:18px;padding:16px;text-align:left}
.window{width:84px;height:64px;border-radius:12px;background:radial-gradient(circle,#ff9f43,#7a2e00);display:grid;place-items:center;font-size:34px;box-shadow:inset 0 0 20px #000}
.status{font-size:22px;font-weight:800}
.loading{margin:14px 0;padding:10px;border-radius:10px;background:#ffffff18;animation:pulse 1s infinite alternate}@keyframes pulse{to{opacity:.5}}
.dash{display:grid;grid-template-columns:1fr 1.4fr;gap:12px;margin-top:14px;text-align:left}
.tile{background:#ffffff12;border:1px solid #ffffff22;border-radius:14px;padding:14px}.tile span{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#a9c4ff}.tile b{display:block;font-size:30px}
.tile ul{margin:6px 0 0;padding-left:18px}`,
    levels: [
      {
        id: 's8-1', title: 'The Oven Timer',
        story: 'The status says Baking... forever, or Pizza ready! instantly. Neither is true. The pizza takes a moment. Make the ready message appear after a short wait.',
        task: 'Use setTimeout so that 300 milliseconds after the page loads, #status changes to Pizza ready! (and not before).',
        lesson: {
          title: 'setTimeout and "later"',
          body: 'setTimeout(fn, ms) asks the browser to run fn after ms milliseconds. It does not pause your code: the lines after it run straight away, and fn runs later. This is your first taste of asynchronous code.',
          example: 'console.log("one");\nsetTimeout(() => console.log("three (later)"), 100);\nconsole.log("two");',
        },
        html: KITCHEN_HTML, api: KITCHEN_API,
        starter: 'const status = document.querySelector("#status");\n\n',
        checks: [
          { label: 'Right away it still says Baking...', test: (h) => h.text('#status') === 'Baking...' || `It already says "${h.text('#status')}". Wait 300 ms first` },
          { label: 'After 300 ms it says Pizza ready!', test: async (h) => { await h.wait(400); return h.text('#status') === 'Pizza ready!' || `After 400 ms it says "${h.text('#status')}"`; } },
          { label: 'Uses setTimeout', test: (h) => h.uses(/setTimeout\(/) || 'Use setTimeout' },
        ],
        hints: [
          'setTimeout(() => { ... }, 300);',
          'Inside the arrow function: status.textContent = "Pizza ready!";',
          'const status = document.querySelector("#status");\n\nsetTimeout(() => {\n  status.textContent = "Pizza ready!";\n}, 300);',
        ],
        solution: 'const status = document.querySelector("#status");\n\nsetTimeout(() => {\n  status.textContent = "Pizza ready!";\n}, 300);',
      },
      {
        id: 's8-2', title: 'Promise a Pie',
        story: 'Other parts of the site want to know when something is baked, so they can react. A callback for everything gets messy. A promise is a ticket you hand out now and fulfil later.',
        task: 'Write bake(item) that returns a new Promise which resolves, after 200 ms, with the string ITEM is baked (for example "Pie is baked").',
        lesson: {
          title: 'Promises',
          body: 'new Promise((resolve, reject) => { ... }) creates a promise. Call resolve(value) when the work succeeds, or reject(error) when it fails. Whoever has the promise uses .then(value => ...) to run code once it resolves, and .catch(err => ...) for failures.',
          example: 'function wait(ms) {\n  return new Promise((resolve) => setTimeout(() => resolve(`waited ${ms}`), ms));\n}\nwait(50).then((msg) => console.log(msg));\nconsole.log("asked for a wait");',
        },
        html: KITCHEN_HTML, api: KITCHEN_API,
        starter: 'function bake(item) {\n  \n}\n\nbake("Pie").then((msg) => console.log(msg));\n',
        checks: [
          { label: 'bake returns a promise', test: (h) => { const p = h.fn('bake')('Bread'); return (p && typeof p.then === 'function') || `bake returned ${h.show(p)}, not a promise`; } },
          { label: 'It resolves with "Bread is baked"', test: async (h) => { const v = await h.fn('bake')('Bread'); return v === 'Bread is baked' || `It resolved with ${h.show(v)}`; } },
          { label: 'It takes about 200 ms', test: async (h) => { const t = Date.now(); await h.fn('bake')('Tart'); const ms = Date.now() - t; return (ms >= 180 && ms < 1000) || `It took ${ms} ms`; } },
        ],
        hints: [
          'return new Promise((resolve) => { ... });',
          'Inside: setTimeout(() => resolve(`${item} is baked`), 200);',
          'function bake(item) {\n  return new Promise((resolve) => {\n    setTimeout(() => resolve(`${item} is baked`), 200);\n  });\n}\n\nbake("Pie").then((msg) => console.log(msg));',
        ],
        solution: 'function bake(item) {\n  return new Promise((resolve) => {\n    setTimeout(() => resolve(`${item} is baked`), 200);\n  });\n}\n\nbake("Pie").then((msg) => console.log(msg));',
      },
      {
        id: 's8-3', title: 'Fetch the Menu',
        story: 'The menu lives on our server at /api/menu now, not in the page. Ask the server for it and give me back just the dish names.',
        task: 'Write an async function loadMenu() that fetches "/api/menu", reads the JSON (an array of { name, price }), and returns an array of just the names.',
        lesson: {
          title: 'async / await and fetch',
          body: 'An async function can await a promise: it pauses there (without freezing the page) until the promise resolves, then carries on with the value. fetch(url) returns a promise of a response; await response.json() turns its body into data. An async function always returns a promise.',
          example: 'async function hello() {\n  const res = await fetch("/api/hello");\n  const data = await res.json();\n  console.log(data.message);\n}\nhello();',
        },
        html: KITCHEN_HTML, api: KITCHEN_API,
        starter: 'async function loadMenu() {\n  \n}\n\nloadMenu().then((names) => console.log(names));\n',
        checks: [
          { label: 'loadMenu is an async function that fetches /api/menu', test: async (h) => { const n = h.fetches.length; await h.fn('loadMenu')(); return h.fetches.slice(n).some((f) => f.url === '/api/menu') || 'loadMenu did not fetch "/api/menu"'; } },
          { label: 'It returns the three dish names', test: async (h) => { const r = await h.fn('loadMenu')(); return h.eq(r, ['Cloud Pizza', 'Nimbus Noodles', 'Thunder Tacos']) || `It returned ${h.show(r)}`; } },
        ],
        hints: [
          'const res = await fetch("/api/menu"); const dishes = await res.json();',
          'dishes is an array of objects: return dishes.map((d) => d.name);',
          'async function loadMenu() {\n  const res = await fetch("/api/menu");\n  const dishes = await res.json();\n  return dishes.map((d) => d.name);\n}\n\nloadMenu().then((names) => console.log(names));',
        ],
        solution: 'async function loadMenu() {\n  const res = await fetch("/api/menu");\n  const dishes = await res.json();\n  return dishes.map((d) => d.name);\n}\n\nloadMenu().then((names) => console.log(names));',
      },
      {
        id: 's8-4', title: 'Lost Orders',
        story: 'Customers look up their order by number. Some numbers don\'t exist, and sometimes the kitchen server is down entirely. Right now the page just crashes. Handle both, kindly.',
        task: 'Write async orderStatus(id) that fetches /api/orders/ID. If the response is not ok (like a 404) return "Order not found". If fetch itself fails (network down) return "Kitchen offline". Otherwise return the order\'s status.',
        lesson: {
          title: 'try / catch and response.ok',
          body: 'fetch only rejects when the network fails. A 404 or 500 still resolves, with response.ok set to false, so check it. Wrap awaits in try { ... } catch (err) { ... } to handle a rejection: code in catch runs instead of the error crashing your function.',
          example: 'async function safe() {\n  try {\n    const res = await fetch("/api/nowhere");\n    console.log("status", res.status, "ok?", res.ok);\n  } catch (err) {\n    console.log("network problem:", err.message);\n  }\n}\nsafe();',
        },
        html: KITCHEN_HTML, api: KITCHEN_API,
        starter: 'async function orderStatus(id) {\n  \n}\n',
        checks: [
          { label: 'Order 7 is Out for delivery', test: async (h) => { const r = await h.fn('orderStatus')(7); return r === 'Out for delivery' || `got ${h.show(r)}`; } },
          { label: 'Order 3 (a 404) is Order not found', test: async (h) => { const r = await h.fn('orderStatus')(3); return r === 'Order not found' || `got ${h.show(r)}`; } },
          { label: 'Order 99 (server down) is Kitchen offline', test: async (h) => { const r = await h.fn('orderStatus')(99); return r === 'Kitchen offline' || `got ${h.show(r)}`; } },
        ],
        hints: [
          'Fetch with a template literal: await fetch(`/api/orders/${id}`). Check if (!res.ok) return "Order not found";',
          'Wrap the whole thing in try { ... } catch (err) { return "Kitchen offline"; }',
          'async function orderStatus(id) {\n  try {\n    const res = await fetch(`/api/orders/${id}`);\n    if (!res.ok) return "Order not found";\n    const order = await res.json();\n    return order.status;\n  } catch (err) {\n    return "Kitchen offline";\n  }\n}',
        ],
        solution: 'async function orderStatus(id) {\n  try {\n    const res = await fetch(`/api/orders/${id}`);\n    if (!res.ok) return "Order not found";\n    const order = await res.json();\n    return order.status;\n  } catch (err) {\n    return "Kitchen offline";\n  }\n}',
      },
      {
        id: 's8-5', title: 'The Live Dashboard', big: true,
        story: 'My dashboard needs stock and orders from two different endpoints. Each takes a while. Fetching them one after the other doubles the wait. Fetch both at once, and show a loading message while we wait.',
        task: 'Write async loadDashboard(): show #loading (set hidden to false), fetch /api/stock and /api/orders AT THE SAME TIME with Promise.all, then set #stock to "N items" and fill #orders with an <li> per order reading "#ID DISH", then hide #loading again.',
        lesson: {
          title: 'Promise.all',
          body: 'Promise.all([p1, p2]) waits for several promises at once and resolves with an array of their results, in order. Start the fetches first and await them together: the total wait is the slowest one, not the sum. Destructure the result: const [a, b] = await Promise.all([...]). element.hidden = true hides an element.',
          example: 'const slow = (v, ms) => new Promise((r) => setTimeout(() => r(v), ms));\nasync function both() {\n  const t = Date.now();\n  const [a, b] = await Promise.all([slow("A", 100), slow("B", 100)]);\n  console.log(a, b, "in about", Date.now() - t, "ms");\n}\nboth();',
        },
        html: KITCHEN_HTML, api: KITCHEN_API,
        starter: 'async function loadDashboard() {\n  const loading = document.querySelector("#loading");\n  \n}\n\nloadDashboard();\n',
        checks: [
          { label: 'Shows the loading message while it waits', test: async (h) => { const p = h.fn('loadDashboard')(); await h.wait(20); const shown = h.$('#loading').hidden === false; await p; return shown || '#loading was not visible during loading'; } },
          { label: 'Stock reads 42 items', test: (h) => h.text('#stock') === '42 items' || `#stock says "${h.text('#stock')}"` },
          { label: 'Orders read #1 Cloud Pizza, #2 Thunder Tacos, #3 Nimbus Noodles', test: (h) => { const t = h.texts('#orders li'); return h.eq(t.slice(-3), ['#1 Cloud Pizza', '#2 Thunder Tacos', '#3 Nimbus Noodles']) || `#orders shows ${h.show(t)}`; } },
          { label: 'Loading is hidden when done', test: (h) => h.$('#loading').hidden === true || '#loading is still showing' },
          { label: 'Both requests run at the same time', test: async (h) => { const n = h.fetches.length; await h.fn('loadDashboard')(); const f = h.fetches.slice(n); const s = f.find((x) => x.url === '/api/stock'); const o = f.find((x) => x.url === '/api/orders'); if (!s || !o) return 'It did not fetch both /api/stock and /api/orders'; const first = s.at <= o.at ? s : o; const second = first === s ? o : s; return second.at < first.done || 'The second request only started after the first finished. Use Promise.all'; } },
          { label: 'Running it again doesn\'t duplicate orders', test: (h) => h.$$('#orders li').length === 3 || `#orders has ${h.$$('#orders li').length} items. Clear it before filling` },
        ],
        hints: [
          'const [stockRes, ordersRes] = await Promise.all([fetch("/api/stock"), fetch("/api/orders")]); then await .json() on each.',
          'loading.hidden = false at the start and true at the end. Clear #orders with innerHTML = "" before adding `#${o.id} ${o.dish}` items.',
          'async function loadDashboard() {\n  const loading = document.querySelector("#loading");\n  loading.hidden = false;\n  const [stockRes, ordersRes] = await Promise.all([fetch("/api/stock"), fetch("/api/orders")]);\n  const stock = await stockRes.json();\n  const orders = await ordersRes.json();\n  document.querySelector("#stock").textContent = `${stock.items} items`;\n  const list = document.querySelector("#orders");\n  list.innerHTML = "";\n  for (const o of orders) {\n    const li = document.createElement("li");\n    li.textContent = `#${o.id} ${o.dish}`;\n    list.appendChild(li);\n  }\n  loading.hidden = true;\n}\n\nloadDashboard();',
        ],
        solution: 'async function loadDashboard() {\n  const loading = document.querySelector("#loading");\n  loading.hidden = false;\n  const [stockRes, ordersRes] = await Promise.all([fetch("/api/stock"), fetch("/api/orders")]);\n  const stock = await stockRes.json();\n  const orders = await ordersRes.json();\n  document.querySelector("#stock").textContent = `${stock.items} items`;\n  const list = document.querySelector("#orders");\n  list.innerHTML = "";\n  for (const o of orders) {\n    const li = document.createElement("li");\n    li.textContent = `#${o.id} ${o.dish}`;\n    list.appendChild(li);\n  }\n  loading.hidden = true;\n}\n\nloadDashboard();',
      },
    ],
  },

  {
    id: 's9', n: 9, name: 'Byte Bank', owner: 'Vera', role: 'guards everyone\'s coins', color: '#F72585', emoji: '🏦',
    domain: 'bytebank.byte', topic: 'classes, methods, private fields, getters, inheritance and this',
    intro: 'The bank\'s accounts are loose objects anyone can scribble on. Vera wants proper blueprints: classes that protect the money.',
    css: `body{font-family:'SF Mono',ui-monospace,Menlo,monospace;background:#0b0610;color:#ffe6f3;min-height:100vh;padding:22px;background-image:linear-gradient(135deg,#f7258512 25%,transparent 25% 50%,#f7258512 50% 75%,transparent 75%);background-size:36px 36px}
.bank{max-width:480px;margin:0 auto;text-align:center}
.brand{font-size:26px;font-weight:800;letter-spacing:.3em;color:#f72585;text-shadow:0 0 16px #f72585;margin-bottom:16px}
.atm{background:linear-gradient(180deg,#2a1530,#160a1c);border:2px solid #f7258566;border-radius:22px;padding:18px;box-shadow:0 20px 60px #000}
.screen{background:#04140c;border:3px solid #0f3;border-color:#1f6f45;border-radius:12px;padding:18px;color:#66ffb2;text-shadow:0 0 8px #33ff99}
.lbl{display:block;font-size:12px;letter-spacing:.2em;text-transform:uppercase;opacity:.7}.screen b{font-size:40px}
.msg{min-height:20px;margin:8px 0 0;color:#ff7aa8;text-shadow:none}
.keys{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}
.keys button{font:700 14px inherit;font-family:inherit;padding:14px;border-radius:12px;border:0;background:#f72585;color:#fff;box-shadow:0 5px 0 #a0124f;cursor:pointer}.keys .withdraw{background:#3a2440;box-shadow:0 5px 0 #1d1022}`,
    levels: [
      {
        id: 's9-1', title: 'Open an Account',
        story: 'Every account needs an owner and a balance, and the same deposit behavior. Copying that object by hand for every customer is how the Glitch got in. Write a blueprint.',
        task: 'Write a class Account. Its constructor(owner) sets this.owner and starts this.balance at 0. A deposit(amount) method adds to the balance and returns the new balance.',
        lesson: {
          title: 'Classes',
          body: 'A class is a blueprint for objects. new Account("Vera") creates one and runs its constructor, where this is the new object. Methods are functions every instance shares; inside them, this is the instance the method was called on.',
          example: 'class Dog {\n  constructor(name) {\n    this.name = name;\n  }\n  speak() {\n    return `${this.name} says woof`;\n  }\n}\nconst d = new Dog("Byte");\nconsole.log(d.speak());',
        },
        html: BANK_HTML,
        starter: 'class Account {\n  \n}\n\nconst acc = new Account("Vera");\nacc.deposit(25);\nconsole.log(acc);\n',
        checks: [
          { label: 'new Account("Vera") has owner Vera and balance 0', test: (h) => { const A = h.cls('Account'); const a = new A('Vera'); return (a.owner === 'Vera' && a.balance === 0) || `got ${h.show(a)}`; } },
          { label: 'deposit adds and returns the balance', test: (h) => { const A = h.cls('Account'); const a = new A('Mo'); const r1 = a.deposit(10); const r2 = a.deposit(5); return (r1 === 10 && r2 === 15 && a.balance === 15) || `deposit(10) → ${h.show(r1)}, deposit(5) → ${h.show(r2)}, balance ${h.show(a.balance)}`; } },
          { label: 'Each account keeps its own balance', test: (h) => { const A = h.cls('Account'); const a = new A('A'); const b = new A('B'); a.deposit(50); return b.balance === 0 || 'Depositing into one account changed another'; } },
        ],
        hints: [
          'class Account { constructor(owner) { this.owner = owner; this.balance = 0; } }',
          'Add a method below the constructor: deposit(amount) { this.balance += amount; return this.balance; }',
          'class Account {\n  constructor(owner) {\n    this.owner = owner;\n    this.balance = 0;\n  }\n  deposit(amount) {\n    this.balance += amount;\n    return this.balance;\n  }\n}\n\nconst acc = new Account("Vera");\nacc.deposit(25);\nconsole.log(acc);',
        ],
        solution: 'class Account {\n  constructor(owner) {\n    this.owner = owner;\n    this.balance = 0;\n  }\n  deposit(amount) {\n    this.balance += amount;\n    return this.balance;\n  }\n}\n\nconst acc = new Account("Vera");\nacc.deposit(25);\nconsole.log(acc);',
      },
      {
        id: 's9-2', title: 'No Overdrafts',
        story: 'Someone withdrew a million coins from an empty account and the bank just... let them. A withdrawal you can\'t cover must be refused loudly.',
        task: 'Add a withdraw(amount) method. If amount is more than the balance, throw new Error("Insufficient funds") and leave the balance alone. Otherwise subtract it and return the new balance.',
        lesson: {
          title: 'throw',
          body: 'throw new Error("message") stops the function immediately and sends an error up to whoever called it. If nobody catches it, it crashes the script. Callers use try { ... } catch (err) { err.message } to handle it. Throwing is how code says "I refuse to do this".',
          example: 'function half(n) {\n  if (typeof n !== "number") throw new Error("Need a number");\n  return n / 2;\n}\ntry {\n  half("ten");\n} catch (err) {\n  console.log("Refused:", err.message);\n}',
        },
        html: BANK_HTML,
        starter: 'class Account {\n  constructor(owner) {\n    this.owner = owner;\n    this.balance = 0;\n  }\n  deposit(amount) {\n    this.balance += amount;\n    return this.balance;\n  }\n}\n',
        checks: [
          { label: 'withdraw takes money out and returns the balance', test: (h) => { const A = h.cls('Account'); const a = new A('V'); a.deposit(100); const r = a.withdraw(30); return (r === 70 && a.balance === 70) || `withdraw(30) from 100 returned ${h.show(r)}, balance ${h.show(a.balance)}`; } },
          { label: 'Too big a withdrawal throws "Insufficient funds"', test: (h) => { const A = h.cls('Account'); const a = new A('V'); a.deposit(10); try { a.withdraw(50); } catch (e) { return e.message === 'Insufficient funds' || `It threw "${e.message}"`; } return 'withdraw(50) from 10 did not throw'; } },
          { label: 'A refused withdrawal leaves the balance alone', test: (h) => { const A = h.cls('Account'); const a = new A('V'); a.deposit(10); try { a.withdraw(50); } catch (e) { /* expected */ } return a.balance === 10 || `The balance became ${a.balance}`; } },
          { label: 'Withdrawing the exact balance is fine', test: (h) => { const A = h.cls('Account'); const a = new A('V'); a.deposit(20); try { return a.withdraw(20) === 0 || 'Should return 0'; } catch (e) { return `It threw "${e.message}" for the exact balance`; } } },
        ],
        hints: [
          'withdraw(amount) { if (amount > this.balance) { ... } ... }',
          'Inside the if: throw new Error("Insufficient funds"); After it: this.balance -= amount; return this.balance;',
          'class Account {\n  constructor(owner) {\n    this.owner = owner;\n    this.balance = 0;\n  }\n  deposit(amount) {\n    this.balance += amount;\n    return this.balance;\n  }\n  withdraw(amount) {\n    if (amount > this.balance) {\n      throw new Error("Insufficient funds");\n    }\n    this.balance -= amount;\n    return this.balance;\n  }\n}',
        ],
        solution: 'class Account {\n  constructor(owner) {\n    this.owner = owner;\n    this.balance = 0;\n  }\n  deposit(amount) {\n    this.balance += amount;\n    return this.balance;\n  }\n  withdraw(amount) {\n    if (amount > this.balance) {\n      throw new Error("Insufficient funds");\n    }\n    this.balance -= amount;\n    return this.balance;\n  }\n}',
      },
      {
        id: 's9-3', title: 'Vault-Grade Privacy',
        story: 'Anyone can still type account.balance = 1000000 and get rich. The balance must be readable but only changeable through deposit and withdraw.',
        task: 'Write a class Vault with a private #balance field starting at 0, a deposit(amount) method, and a getter balance that returns it. Setting vault.balance from outside must not change anything.',
        lesson: {
          title: 'Private fields and getters',
          body: 'Fields starting with # are private: only code inside the class body can touch them. vault.#balance outside the class is a syntax error. A getter, get balance() { ... }, looks like a property from outside (vault.balance) but runs a function. With no setter, assigning to it does nothing.',
          example: 'class Thermostat {\n  #temp = 20;\n  get temp() {\n    return this.#temp;\n  }\n  warmer() {\n    this.#temp += 1;\n  }\n}\nconst t = new Thermostat();\nt.warmer();\nt.temp = 99; // ignored: no setter\nconsole.log(t.temp); // 21',
        },
        html: BANK_HTML,
        starter: 'class Vault {\n  \n}\n',
        checks: [
          { label: 'deposit adds to the balance getter', test: (h) => { const V = h.cls('Vault'); const v = new V(); v.deposit(40); v.deposit(2); return v.balance === 42 || `balance is ${h.show(v.balance)}`; } },
          { label: 'Writing vault.balance from outside does nothing', test: (h) => { const V = h.cls('Vault'); const v = new V(); v.deposit(5); try { v.balance = 1000000; } catch (e) { /* strict mode may throw */ } return v.balance === 5 || `Someone set the balance to ${v.balance}`; } },
          { label: 'The balance is in a private #balance field', test: (h) => { const V = h.cls('Vault'); const v = new V(); return (h.uses(/#balance/) && !Object.keys(v).includes('balance')) || 'Keep it in #balance, not this.balance'; } },
          { label: 'It has a getter for balance', test: (h) => h.uses(/get\s+balance\s*\(\s*\)/) || 'Add get balance() { return this.#balance; }' },
        ],
        hints: [
          'Declare the field at the top of the class body: #balance = 0;',
          'get balance() { return this.#balance; } and deposit(amount) { this.#balance += amount; }',
          'class Vault {\n  #balance = 0;\n  deposit(amount) {\n    this.#balance += amount;\n    return this.#balance;\n  }\n  get balance() {\n    return this.#balance;\n  }\n}',
        ],
        solution: 'class Vault {\n  #balance = 0;\n  deposit(amount) {\n    this.#balance += amount;\n    return this.#balance;\n  }\n  get balance() {\n    return this.#balance;\n  }\n}',
      },
      {
        id: 's9-4', title: 'Savings Accounts',
        story: 'A savings account is an account, with one extra trick: it earns interest. Don\'t copy the whole Account class. Extend it.',
        task: 'The Account class is given. Write class SavingsAccount extends Account with constructor(owner, rate) that calls super(owner) and stores this.rate, and an addInterest() method that deposits balance times rate and returns the new balance.',
        lesson: {
          title: 'extends and super',
          body: 'class B extends A makes B a kind of A: B instances get all of A\'s methods and can add their own. In B\'s constructor, call super(...) first to run A\'s constructor; only then can you use this. Inside B\'s methods, this.someMethod() works for inherited methods too.',
          example: 'class Animal {\n  constructor(name) { this.name = name; }\n  hello() { return `I am ${this.name}`; }\n}\nclass Cat extends Animal {\n  constructor(name) { super(name); this.lives = 9; }\n  meow() { return `${this.hello()}, meow`; }\n}\nconsole.log(new Cat("Pixel").meow());',
        },
        html: BANK_HTML, setup: ACCOUNT,
        starter: '// class Account is given to you (owner, balance, deposit, withdraw)\nclass SavingsAccount extends Account {\n  \n}\n',
        checks: [
          { label: 'A SavingsAccount is an Account', test: (h) => { const S = h.cls('SavingsAccount'); const s = new S('Vera', 0.1); return (s instanceof h.cls('Account') && s.owner === 'Vera' && s.balance === 0) || `got ${h.show(s)}`; } },
          { label: 'It stores the rate', test: (h) => { const S = h.cls('SavingsAccount'); return new S('Vera', 0.05).rate === 0.05 || 'rate is missing'; } },
          { label: 'addInterest adds balance × rate', test: (h) => { const S = h.cls('SavingsAccount'); const s = new S('Vera', 0.1); s.deposit(200); const r = s.addInterest(); return (r === 220 && s.balance === 220) || `After 200 at 10% addInterest returned ${h.show(r)}`; } },
          { label: 'Inherited withdraw still works', test: (h) => { const S = h.cls('SavingsAccount'); const s = new S('Vera', 0.1); s.deposit(50); return s.withdraw(20) === 30 || 'withdraw is broken'; } },
        ],
        hints: [
          'constructor(owner, rate) { super(owner); this.rate = rate; }',
          'addInterest() { return this.deposit(this.balance * this.rate); } (deposit already returns the balance)',
          'class SavingsAccount extends Account {\n  constructor(owner, rate) {\n    super(owner);\n    this.rate = rate;\n  }\n  addInterest() {\n    return this.deposit(this.balance * this.rate);\n  }\n}',
        ],
        solution: 'class SavingsAccount extends Account {\n  constructor(owner, rate) {\n    super(owner);\n    this.rate = rate;\n  }\n  addInterest() {\n    return this.deposit(this.balance * this.rate);\n  }\n}',
      },
      {
        id: 's9-5', title: 'The ATM Screen', big: true,
        story: 'Last piece: the ATM on the website. It should wrap an account, show its balance, and handle the two buttons. If a withdrawal is refused, the screen must say why instead of crashing. Careful with this inside event handlers!',
        task: 'Account is given. Write class ATM with constructor(root) that creates this.account = new Account("You"), wires root\'s .deposit button to deposit 10 and .withdraw button to withdraw 50, and calls this.render(). render() shows the balance in #balance as $N. If a withdrawal throws, show the error message in #msg; clear #msg after a successful action. Then create new ATM(document.querySelector("#app")).',
        lesson: {
          title: 'this in callbacks',
          body: 'In a normal function, this depends on how it is called, and the browser calls event handlers with this set to the element, not your object. Arrow functions don\'t have their own this; they use the surrounding one. So inside a class, addEventListener("click", () => this.deposit()) keeps this pointing at your object.',
          example: 'class Counter {\n  constructor() {\n    this.n = 0;\n    const btn = document.createElement("button");\n    btn.addEventListener("click", () => {\n      this.n++;\n      console.log("count", this.n);\n    });\n    btn.click();\n  }\n}\nnew Counter();',
        },
        html: BANK_HTML, setup: ACCOUNT,
        starter: '// class Account is given to you. withdraw throws "Insufficient funds".\nclass ATM {\n  constructor(root) {\n    \n  }\n\n  render() {\n    \n  }\n}\n\nnew ATM(document.querySelector("#app"));\n',
        checks: [
          { label: 'The screen starts at $0', test: (h) => h.text('#balance') === '$0' || `#balance says "${h.text('#balance')}"` },
          { label: 'Two deposits show $20', test: (h) => { h.click('#app .deposit'); h.click('#app .deposit'); return h.text('#balance') === '$20' || `#balance says "${h.text('#balance')}"`; } },
          { label: 'A refused withdrawal shows Insufficient funds', test: (h) => { h.click('#app .withdraw'); return (h.text('#msg') === 'Insufficient funds' && h.text('#balance') === '$20') || `#msg "${h.text('#msg')}", #balance "${h.text('#balance')}"`; } },
          { label: 'Nothing crashed', test: (h) => h.errors().length === 0 || `An error escaped: ${h.errors()[0]}` },
          { label: 'A good withdrawal works and clears the message', test: (h) => { for (let i = 0; i < 3; i += 1) h.click('#app .deposit'); h.click('#app .withdraw'); return (h.text('#balance') === '$0' && h.text('#msg') === '') || `#balance "${h.text('#balance')}", #msg "${h.text('#msg')}"`; } },
          { label: 'ATM wraps an Account', test: (h) => { const ATM = h.cls('ATM'); const root = h.doc.createElement('div'); root.innerHTML = '<button class="deposit"></button><button class="withdraw"></button>'; const atm = new ATM(root); return atm.account instanceof h.cls('Account') || 'atm.account should be an Account'; } },
        ],
        hints: [
          'In the constructor: this.root = root; this.account = new Account("You"); root.querySelector(".deposit").addEventListener("click", () => { ... });',
          'Withdraw handler: try { this.account.withdraw(50); msg.textContent = ""; } catch (err) { msg.textContent = err.message; } then this.render(). render sets #balance to `$${this.account.balance}`.',
          'class ATM {\n  constructor(root) {\n    this.root = root;\n    this.account = new Account("You");\n    root.querySelector(".deposit").addEventListener("click", () => this.act(() => this.account.deposit(10)));\n    root.querySelector(".withdraw").addEventListener("click", () => this.act(() => this.account.withdraw(50)));\n    this.render();\n  }\n\n  act(fn) {\n    const msg = document.querySelector("#msg");\n    try {\n      fn();\n      if (msg) msg.textContent = "";\n    } catch (err) {\n      if (msg) msg.textContent = err.message;\n    }\n    this.render();\n  }\n\n  render() {\n    const el = document.querySelector("#balance");\n    if (el) el.textContent = `$${this.account.balance}`;\n  }\n}\n\nnew ATM(document.querySelector("#app"));',
        ],
        solution: 'class ATM {\n  constructor(root) {\n    this.root = root;\n    this.account = new Account("You");\n    root.querySelector(".deposit").addEventListener("click", () => this.act(() => this.account.deposit(10)));\n    root.querySelector(".withdraw").addEventListener("click", () => this.act(() => this.account.withdraw(50)));\n    this.render();\n  }\n\n  act(fn) {\n    const msg = document.querySelector("#msg");\n    try {\n      fn();\n      if (msg) msg.textContent = "";\n    } catch (err) {\n      if (msg) msg.textContent = err.message;\n    }\n    this.render();\n  }\n\n  render() {\n    const el = document.querySelector("#balance");\n    if (el) el.textContent = `$${this.account.balance}`;\n  }\n}\n\nnew ATM(document.querySelector("#app"));',
      },
    ],
  },

  {
    id: 's10', n: 10, name: 'Signal Tower', owner: 'Nova', role: 'keeps Byte Street on the air', color: '#E0E7FF', emoji: '📡',
    domain: 'signaltower.byte', topic: 'closures, debounce, memoization, the event loop and a reactive store',
    intro: 'The Glitch came from here. The tower that connects every shop is jammed. Fixing it takes the patterns that power every framework.',
    css: `body{font-family:'Space Grotesk',system-ui,sans-serif;background:radial-gradient(ellipse at 50% 120%,#3b2b8a,#0a0a1a 60%);color:#e0e7ff;min-height:100vh;padding:22px;text-align:center}
.tower{max-width:520px;margin:0 auto}
.mast{height:90px;width:6px;margin:0 auto;background:linear-gradient(#e0e7ff,#6b6bd6);position:relative}.dish{position:absolute;top:-14px;left:-14px;width:34px;height:34px;border-radius:50%;border:3px solid #e0e7ff;box-shadow:0 0 0 12px #e0e7ff18,0 0 0 26px #e0e7ff0c,0 0 40px #a5b4fc;animation:ping 2s infinite}@keyframes ping{50%{box-shadow:0 0 0 18px #e0e7ff10,0 0 0 40px #e0e7ff06,0 0 60px #a5b4fc}}
h1{margin:18px 0 0;font-size:40px;letter-spacing:.2em;font-weight:800;text-shadow:0 0 24px #a5b4fc}
.sub{color:#a5b4fc;letter-spacing:.08em}
.panel{display:flex;justify-content:center;align-items:center;gap:16px;margin:18px 0;background:#ffffff0d;border:1px solid #ffffff22;border-radius:16px;padding:16px}
.meter span{display:block;font-size:12px;letter-spacing:.2em;text-transform:uppercase;color:#a5b4fc}.meter b{font-size:40px}
button{font:700 16px inherit;font-family:inherit;padding:12px 18px;border-radius:12px;border:0;background:#e0e7ff;color:#1a1a3a;cursor:pointer;box-shadow:0 0 24px #a5b4fc88}
input{width:100%;font:inherit;padding:12px;border-radius:12px;border:1px solid #a5b4fc55;background:#0f0f26;color:#e0e7ff}`,
    levels: [
      {
        id: 's10-1', title: 'The Private Counter',
        story: 'The tower counts signals for each channel, and each channel\'s count must be private: no global variable anyone can reset. A function can remember things after it returns. That\'s a closure.',
        task: 'Write makeCounter() that returns an object with inc() (adds 1 and returns the new count) and value() (returns the count). Each counter keeps its own private count, starting at 0.',
        lesson: {
          title: 'Closures',
          body: 'A function remembers the variables around it where it was created, even after the outer function has returned. That remembered scope is a closure. It\'s how you get private state without classes: only the returned functions can reach the variable.',
          example: 'function makeGreeter(greeting) {\n  return (name) => `${greeting}, ${name}!`;\n}\nconst hi = makeGreeter("Hi");\nconst yo = makeGreeter("Yo");\nconsole.log(hi("Nova"), yo("Nova"));',
        },
        html: TOWER_HTML,
        starter: 'function makeCounter() {\n  \n}\n',
        checks: [
          { label: 'inc counts up from 1', test: (h) => { const c = h.fn('makeCounter')(); const a = c.inc(); const b = c.inc(); return (a === 1 && b === 2 && c.value() === 2) || `inc() gave ${h.show(a)} then ${h.show(b)}, value() ${h.show(c.value())}`; } },
          { label: 'Two counters don\'t share a count', test: (h) => { const mk = h.fn('makeCounter'); const a = mk(); const b = mk(); a.inc(); a.inc(); b.inc(); return (a.value() === 2 && b.value() === 1) || `a is ${a.value()}, b is ${b.value()}`; } },
          { label: 'The count can\'t be changed from outside', test: (h) => { const c = h.fn('makeCounter')(); c.inc(); const exposed = Object.values(c).some((v) => typeof v === 'number'); c.count = 100; return (c.value() === 1 && !exposed) || 'The count is visible on the returned object. Keep it in a let inside makeCounter'; } },
        ],
        hints: [
          'Inside makeCounter: let count = 0; then return an object of two arrow functions.',
          'return { inc: () => ++count, value: () => count };',
          'function makeCounter() {\n  let count = 0;\n  return {\n    inc() {\n      count += 1;\n      return count;\n    },\n    value() {\n      return count;\n    },\n  };\n}',
        ],
        solution: 'function makeCounter() {\n  let count = 0;\n  return {\n    inc() {\n      count += 1;\n      return count;\n    },\n    value() {\n      return count;\n    },\n  };\n}',
      },
      {
        id: 's10-2', title: 'Debounce the Airwaves',
        story: 'The airwave search fires a request on every single keystroke. Typing "jazz" sends four searches and jams the tower. Wait until the listener stops typing, then search once.',
        task: 'Write debounce(fn, ms) that returns a new function. Each call restarts a timer; fn only runs once ms milliseconds pass with no new calls, with the arguments of the LAST call.',
        lesson: {
          title: 'Debouncing',
          body: 'Debounce wraps a function so a burst of calls becomes one call after things go quiet. Keep the timer id in a closure: each call does clearTimeout(timer) then timer = setTimeout(...). Rest parameters (...args) collect all the arguments so you can pass them on with fn(...args).',
          example: 'let timer;\nfunction ping(label) {\n  clearTimeout(timer);\n  timer = setTimeout(() => console.log("only the last:", label), 50);\n}\nping("a");\nping("b");\nping("c");',
        },
        html: TOWER_HTML,
        starter: 'function debounce(fn, ms) {\n  \n}\n\nconst search = debounce((q) => {\n  document.querySelector("#results").textContent = `Searching for ${q}`;\n}, 200);\ndocument.querySelector("#q").addEventListener("input", (e) => search(e.target.value));\n',
        checks: [
          { label: 'A burst of calls runs fn once', test: async (h) => { const calls = []; const d = h.fn('debounce')((x) => calls.push(x), 80); d('j'); d('ja'); d('jaz'); d('jazz'); await h.wait(160); return calls.length === 1 || `fn ran ${calls.length} times`; } },
          { label: 'It uses the last call\'s arguments', test: async (h) => { const calls = []; const d = h.fn('debounce')((a, b) => calls.push(`${a}${b}`), 60); d('a', 1); d('b', 2); await h.wait(130); return calls[0] === 'b2' || `fn got ${h.show(calls[0])}`; } },
          { label: 'It waits for quiet before running', test: async (h) => { const calls = []; const d = h.fn('debounce')(() => calls.push(1), 120); d(); await h.wait(60); const early = calls.length; await h.wait(140); return (early === 0 && calls.length === 1) || (early ? 'fn ran before the quiet time passed' : 'fn never ran'); } },
          { label: 'Typing in the search box searches once', test: async (h) => { h.type('#q', 'j'); h.type('#q', 'ja'); h.type('#q', 'jazz'); await h.wait(320); return h.text('#results') === 'Searching for jazz' || `#results says "${h.text('#results')}"`; } },
        ],
        hints: [
          'let timer; return (...args) => { ... };',
          'Inside: clearTimeout(timer); timer = setTimeout(() => fn(...args), ms);',
          'function debounce(fn, ms) {\n  let timer;\n  return (...args) => {\n    clearTimeout(timer);\n    timer = setTimeout(() => fn(...args), ms);\n  };\n}\n\nconst search = debounce((q) => {\n  document.querySelector("#results").textContent = `Searching for ${q}`;\n}, 200);\ndocument.querySelector("#q").addEventListener("input", (e) => search(e.target.value));',
        ],
        solution: 'function debounce(fn, ms) {\n  let timer;\n  return (...args) => {\n    clearTimeout(timer);\n    timer = setTimeout(() => fn(...args), ms);\n  };\n}\n\nconst search = debounce((q) => {\n  document.querySelector("#results").textContent = `Searching for ${q}`;\n}, 200);\ndocument.querySelector("#q").addEventListener("input", (e) => search(e.target.value));',
      },
      {
        id: 's10-3', title: 'The Memory Cache',
        story: 'Decoding a signal is slow and the same signals come in again and again. Remember each answer the first time, and hand it back instantly after that.',
        task: 'Write memoize(fn) that returns a function taking one argument. The first time it sees an argument it calls fn and stores the result in a Map; after that it returns the stored result without calling fn again.',
        lesson: {
          title: 'Map and memoization',
          body: 'A Map stores key → value pairs, and any value can be a key: map.set(k, v), map.get(k), map.has(k), map.size. Memoization trades memory for speed: cache results by input so repeated calls are free. It only makes sense for pure functions (same input, same output).',
          example: 'const ages = new Map();\nages.set("Nova", 31);\nages.set(42, "a number key");\nconsole.log(ages.get("Nova"), ages.has(42), ages.size);',
        },
        html: TOWER_HTML,
        starter: 'function memoize(fn) {\n  const cache = new Map();\n  \n}\n',
        checks: [
          { label: 'Returns the same answers as fn', test: (h) => { const sq = h.fn('memoize')((n) => n * n); return (sq(4) === 16 && sq(9) === 81) || `got ${h.show(sq(4))} and ${h.show(sq(9))}`; } },
          { label: 'Repeat calls don\'t call fn again', test: (h) => { let calls = 0; const slow = h.fn('memoize')((n) => { calls += 1; return n + 1; }); slow(1); slow(1); slow(1); slow(2); slow(2); return calls === 2 || `fn was called ${calls} times for 2 different inputs`; } },
          { label: 'Remembers falsy answers too (0, false, "")', test: (h) => { let calls = 0; const z = h.fn('memoize')(() => { calls += 1; return 0; }); z('a'); z('a'); return calls === 1 || 'An answer of 0 was not cached. Check with cache.has(), not the stored value'; } },
          { label: 'Uses a Map', test: (h) => h.uses(/new\s+Map\s*\(/) || 'Use new Map()' },
        ],
        hints: [
          'return (arg) => { ... } inside memoize.',
          'if (cache.has(arg)) return cache.get(arg); otherwise compute, cache.set(arg, result) and return it.',
          'function memoize(fn) {\n  const cache = new Map();\n  return (arg) => {\n    if (cache.has(arg)) return cache.get(arg);\n    const result = fn(arg);\n    cache.set(arg, result);\n    return result;\n  };\n}',
        ],
        solution: 'function memoize(fn) {\n  const cache = new Map();\n  return (arg) => {\n    if (cache.has(arg)) return cache.get(arg);\n    const result = fn(arg);\n    cache.set(arg, result);\n    return result;\n  };\n}',
      },
      {
        id: 's10-4', title: 'The Event Loop Oracle',
        story: 'The tower logs came out in a strange order and the Glitch is hiding in the gap. Predict the order before you run it. If you understand this, you understand JavaScript.',
        task: 'Read the code in the editor\'s comment (it is also given to the page as tick()). Make a const order array of the numbers 1 to 6 in the order they get logged. You can call tick() to check yourself.',
        lesson: {
          title: 'The event loop',
          body: 'JavaScript runs one thing at a time. First all the synchronous code runs, top to bottom. Then the microtask queue empties: promise callbacks (.then) and the code after an await. Only then do tasks run, like setTimeout callbacks, even with a 0 ms delay. An async function runs synchronously until its first await.',
          example: 'setTimeout(() => console.log("timeout"), 0);\nPromise.resolve().then(() => console.log("promise"));\nconsole.log("sync");\n// sync, promise, timeout',
        },
        html: TOWER_HTML,
        setup: 'function tick() {\n  console.log(1);\n  setTimeout(() => console.log(2), 0);\n  Promise.resolve().then(() => console.log(3));\n  (async () => {\n    console.log(4);\n    await null;\n    console.log(5);\n  })();\n  console.log(6);\n}',
        starter: '// function tick() {\n//   console.log(1);\n//   setTimeout(() => console.log(2), 0);\n//   Promise.resolve().then(() => console.log(3));\n//   (async () => {\n//     console.log(4);\n//     await null;\n//     console.log(5);\n//   })();\n//   console.log(6);\n// }\n\nconst order = [];\n',
        checks: [
          { label: 'order holds the numbers 1 to 6', test: (h) => { const o = h.get('order'); return (Array.isArray(o) && o.length === 6 && [...o].sort().join() === '1,2,3,4,5,6') || `order is ${h.show(o)}`; } },
          { label: 'The synchronous logs come first', test: (h) => h.eq((h.get('order') || []).slice(0, 3), [1, 4, 6]) || 'Which logs run before anything is waited for? Remember an async function runs straight away until its first await' },
          { label: 'The whole order is right', test: (h) => h.eq(h.get('order'), [1, 4, 6, 3, 5, 2]) || 'Microtasks (then, code after await) run in the order they were queued, and all before any setTimeout' },
        ],
        hints: [
          'Synchronous first: 1, then the async function runs until await (4), then 6.',
          'Microtasks next, in queue order: the .then (3) was queued before the await resumed (5). The setTimeout (2) is last.',
          'const order = [1, 4, 6, 3, 5, 2];',
        ],
        solution: 'const order = [1, 4, 6, 3, 5, 2];',
      },
      {
        id: 's10-5', title: 'Back on the Air', big: true,
        story: 'The final repair. The tower\'s display, button and listener count must stay in sync, always. Build a tiny store: one place holds the state, and everything that cares subscribes to changes. It\'s the idea at the heart of React, Vue and Redux.',
        task: 'Write createStore(initial) returning { get(), set(patch), subscribe(fn) }. set merges patch into the state (as a new object) and calls every subscriber with the new state. subscribe returns an unsubscribe function. Then make const store = createStore({ listeners: 0 }), subscribe a function that shows listeners in #listeners, and make #tune add 1 to listeners through store.set.',
        lesson: {
          title: 'The observer pattern',
          body: 'A store keeps state private (in a closure) and a list of subscriber functions, often in a Set. Changing state goes through one function, which then notifies every subscriber. Returning an unsubscribe function from subscribe lets a listener leave cleanly. UI code never edits the DOM directly on a click; it changes state, and the subscriber redraws.',
          example: 'const subs = new Set();\nconst log = (msg) => console.log("heard:", msg);\nsubs.add(log);\nsubs.forEach((fn) => fn("hello"));\nsubs.delete(log);\nconsole.log(subs.size); // 0',
        },
        html: TOWER_HTML,
        starter: 'function createStore(initial) {\n  let state = initial;\n  const subscribers = new Set();\n  return {\n    \n  };\n}\n\nconst store = createStore({ listeners: 0 });\n',
        checks: [
          { label: 'get returns the state and set merges a patch', test: (h) => { const s = h.fn('createStore')({ a: 1, b: 2 }); s.set({ b: 3 }); return h.eq(s.get(), { a: 1, b: 3 }) || `get() gave ${h.show(s.get())}`; } },
          { label: 'set makes a new object, it doesn\'t mutate the old one', test: (h) => { const s = h.fn('createStore')({ n: 1 }); const before = s.get(); s.set({ n: 2 }); return (before.n === 1 && s.get() !== before) || 'The old state object was changed'; } },
          { label: 'Subscribers hear every change', test: (h) => { const s = h.fn('createStore')({ n: 0 }); const heard = []; s.subscribe((st) => heard.push(st.n)); s.subscribe((st) => heard.push(st.n * 10)); s.set({ n: 1 }); return h.eq(heard, [1, 10]) || `subscribers heard ${h.show(heard)}`; } },
          { label: 'Unsubscribing stops the calls', test: (h) => { const s = h.fn('createStore')({ n: 0 }); let calls = 0; const off = s.subscribe(() => { calls += 1; }); s.set({ n: 1 }); if (typeof off !== 'function') return 'subscribe must return a function'; off(); s.set({ n: 2 }); return calls === 1 || `The subscriber was called ${calls} times`; } },
          { label: 'Tuning in updates the listener count', test: (h) => { h.click('#tune'); h.click('#tune'); h.click('#tune'); return (h.text('#listeners') === '3' && h.get('store').get().listeners === 3) || `#listeners says "${h.text('#listeners')}", store says ${h.show(h.get('store') && h.get('store').get())}`; } },
          { label: 'The display follows the store, whoever changes it', test: (h) => { h.get('store').set({ listeners: 99 }); return h.text('#listeners') === '99' || `After store.set({ listeners: 99 }) the display says "${h.text('#listeners')}"`; } },
        ],
        hints: [
          'get: () => state. set(patch) { state = { ...state, ...patch }; subscribers.forEach((fn) => fn(state)); }',
          'subscribe(fn) { subscribers.add(fn); return () => subscribers.delete(fn); }. Then store.subscribe((s) => { #listeners.textContent = s.listeners; }) and a click on #tune does store.set({ listeners: store.get().listeners + 1 }).',
          'function createStore(initial) {\n  let state = initial;\n  const subscribers = new Set();\n  return {\n    get() {\n      return state;\n    },\n    set(patch) {\n      state = { ...state, ...patch };\n      subscribers.forEach((fn) => fn(state));\n    },\n    subscribe(fn) {\n      subscribers.add(fn);\n      return () => subscribers.delete(fn);\n    },\n  };\n}\n\nconst store = createStore({ listeners: 0 });\nstore.subscribe((s) => {\n  document.querySelector("#listeners").textContent = s.listeners;\n});\ndocument.querySelector("#tune").addEventListener("click", () => {\n  store.set({ listeners: store.get().listeners + 1 });\n});',
        ],
        solution: 'function createStore(initial) {\n  let state = initial;\n  const subscribers = new Set();\n  return {\n    get() {\n      return state;\n    },\n    set(patch) {\n      state = { ...state, ...patch };\n      subscribers.forEach((fn) => fn(state));\n    },\n    subscribe(fn) {\n      subscribers.add(fn);\n      return () => subscribers.delete(fn);\n    },\n  };\n}\n\nconst store = createStore({ listeners: 0 });\nstore.subscribe((s) => {\n  document.querySelector("#listeners").textContent = s.listeners;\n});\ndocument.querySelector("#tune").addEventListener("click", () => {\n  store.set({ listeners: store.get().listeners + 1 });\n});',
      },
    ],
  },
];
