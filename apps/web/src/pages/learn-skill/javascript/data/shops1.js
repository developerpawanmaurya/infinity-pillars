// Byte Street, shops 1 to 5: from console.log to objects.
//
// Each shop is a small website that the Glitch broke. Each level:
//   story    what the shop owner says
//   task     exactly what to build
//   lesson   the Field Guide page (example code must run on its own)
//   html     the shop page's markup for this level (css comes from the shop)
//   setup    optional JS that runs before the learner's code ("given")
//   chalk    optional selector: console.log lines also appear there
//   api      optional fake routes for fetch()
//   checks   [{ label, test: (h) => true | 'message' }] run in the live page
//   hints    three hints, the last one is the whole answer
//   solution reference answer, checked by tools/test-javascript-levels.mjs
//
// Checks are stringified into the page, so they may only use their argument
// `h` (see engine/harness.js for what it holds).

const BEAN_HTML = `<div class="cart">
  <div class="top"><h1>☕ <span id="name">????</span></h1><span id="sign">CLOSED</span></div>
  <ul class="board" id="board"></ul>
  <div class="menu"><span>Espresso</span><span>$3.50</span><span>Flat white</span><span>$4.20</span><span>Chai latte</span><span>$4.00</span><span>Cinnamon bun</span><span>$3.00</span></div>
</div>`;

const BAKERY_HTML = `<main class="bakery">
  <header><div class="logo">🧁 Pixel Bakery</div><div id="greeting" class="greeting">Welcome!</div></header>
  <div id="special" class="special">Today's special: ???</div>
  <div class="case">
    <div class="item"><div class="emoji">🥐</div><div class="nm">Croissant</div><div class="pr">$2.50</div></div>
    <div class="item"><div class="emoji">🍩</div><div class="nm">Donut</div><div class="pr">$2.00</div></div>
    <div class="item"><div class="emoji">🎂</div><div class="nm">Cake slice</div><div class="pr">$4.75</div></div>
    <div class="item"><div class="emoji">🥖</div><div class="nm">Baguette</div><div class="pr">$3.20</div></div>
  </div>
</main>`;

const ARCADE_HTML = `<main class="arcade">
  <h1>VOLT ARCADE</h1>
  <div id="screen" class="screen">
    <div class="row"><span>SCORE</span><b id="score">0000</b></div>
    <div class="row"><span>RANK</span><b id="rank">-</b></div>
    <div id="message" class="msg">INSERT COIN</div>
  </div>
  <div class="cabinets"><div class="cab">👾</div><div class="cab">🏎️</div><div class="cab">🥊</div><div class="cab">🚀</div></div>
</main>`;

const NOODLE_HTML = `<main class="noodles">
  <div class="lanterns">🏮 🏮 🏮</div>
  <h1>NEON NOODLES</h1>
  <p class="sub">open late · slurp loud</p>
  <ul id="menu" class="menu"><li class="ghost">menu offline</li></ul>
  <div class="foot"><span id="count">0 dishes</span><span id="bill"></span></div>
</main>`;

const CINEMA_HTML = `<main class="cinema">
  <div class="marquee"><div class="bulbs"></div><h1>STARLIGHT</h1><div class="bulbs"></div></div>
  <p id="now" class="now">NOW SHOWING: ???</p>
  <div id="shows" class="shows"></div>
</main>`;

export const SHOPS_A = [
  {
    id: 's1', n: 1, name: 'Bean There', owner: 'Ada', role: 'runs the coffee cart', color: '#FF9F43', emoji: '☕',
    domain: 'beanthere.byte', topic: 'console.log, variables, numbers and strings',
    intro: 'The Glitch wiped the coffee cart\'s chalkboard and its sign is stuck on CLOSED. Ada needs her first lines of JavaScript.',
    css: `body{font-family:Georgia,'Times New Roman',serif;background:radial-gradient(circle at 50% 0,#4a2f1f,#1d130d);color:#f6e8d6;min-height:100vh;padding:22px}
.cart{max-width:560px;margin:0 auto;background:#3a271b;border-radius:18px;padding:22px;box-shadow:0 14px 50px #000a;border:3px solid #6b4a32}
.top{display:flex;justify-content:space-between;align-items:center;gap:12px}
h1{margin:0;font-size:30px;color:#ffcf99}
#sign{font:800 14px/1 system-ui,sans-serif;letter-spacing:.25em;padding:9px 12px;border:2px solid currentColor;border-radius:8px;color:#ff6b8b;text-shadow:0 0 10px currentColor;box-shadow:0 0 14px #ff6b8b55}
.board{background:#1f2a22;border:9px solid #7a5534;border-radius:6px;padding:14px 18px;margin:18px 0 0;font:17px/1.6 'Comic Sans MS','Chalkboard SE','Segoe Print',cursive;color:#f2f2e9;min-height:130px;list-style:none}
.board li::before{content:'✎ ';opacity:.45}
.board:empty::after{content:'the chalkboard is blank';opacity:.35}
.menu{display:grid;grid-template-columns:1fr auto;gap:6px 16px;margin-top:16px;font-size:15px;color:#e8d3bd}
.menu span:nth-child(even){color:#ffcf99}`,
    levels: [
      {
        id: 's1-1', title: 'Wake the Chalkboard',
        story: 'Oh, thank goodness, a fixer! The Glitch wiped my chalkboard clean. Anything you console.log will show up on it. Write something so people know we\'re here.',
        task: 'Log exactly: Bean There is open!',
        lesson: {
          title: 'console.log()',
          body: 'console.log() prints whatever you put between its brackets. Text is a string: characters inside quotes, "double", \'single\' or `backticks`. Every statement can end with a semicolon. In this shop, logs also appear on the chalkboard.',
          example: 'console.log("Hello, Byte Street");\nconsole.log(\'Single quotes work too\');\nconsole.log(2 + 3);',
        },
        html: BEAN_HTML, chalk: '#board',
        starter: '// Write on the chalkboard with console.log\n',
        checks: [
          { label: 'The chalkboard says: Bean There is open!', test: (h) => h.logged('Bean There is open!') || (h.logs.length ? `The board says "${h.logs[h.logs.length - 1]}". Check the capital letters and the "!"` : 'Nothing was logged yet') },
        ],
        hints: [
          'You need console.log() with a string inside the brackets.',
          'Strings go in quotes: "Bean There is open!" with a capital B and T, and the exclamation mark.',
          'console.log("Bean There is open!");',
        ],
        solution: 'console.log("Bean There is open!");',
      },
      {
        id: 's1-2', title: 'The Cup Counter',
        story: 'My till forgot everything. I need to remember my shop\'s name, which never changes, and how many cups I\'ve sold, which goes up all day.',
        task: 'Make a const called shopName holding "Bean There". Make a let called cups starting at 0. Then add 3 to cups (three customers just walked up) and log cups.',
        lesson: {
          title: 'let and const',
          body: 'A variable is a named box for a value. const makes a box you can never refill. let makes one you can change later with =. Names are camelCase by habit: shopName, cupsSold. Once a variable exists, write its name without quotes to use its value.',
          example: 'const city = "Byte Street";\nlet visitors = 10;\nvisitors = visitors + 5;\nconsole.log(city, visitors); // Byte Street 15',
        },
        html: BEAN_HTML, chalk: '#board',
        starter: '// const for things that never change, let for things that do\n',
        checks: [
          { label: 'shopName is "Bean There"', test: (h) => h.get('shopName') === 'Bean There' || `shopName is ${h.show(h.get('shopName'))}` },
          { label: 'shopName is a const', test: (h) => h.uses(/const\s+shopName\b/) || 'Declare it with const shopName = ...' },
          { label: 'cups is a let that ends up at 3', test: (h) => (!h.uses(/let\s+cups\b/) ? 'Declare cups with let, since it changes' : h.get('cups') === 3 || `cups is ${h.show(h.get('cups'))}`) },
          { label: 'cups started at 0 and you added 3', test: (h) => h.uses(/let\s+cups\s*=\s*0\b/) && h.uses(/cups\s*(\+=\s*3|=\s*cups\s*\+\s*3|=\s*3\s*\+\s*cups)/) || 'Start with let cups = 0; and then add 3 to it on its own line' },
          { label: 'The board shows 3', test: (h) => h.logged('3') || 'Log cups after adding to it' },
        ],
        hints: [
          'const shopName = "Bean There"; makes the name. let cups = 0; makes the counter.',
          'To add 3 to a let: cups = cups + 3; (or the short form cups += 3;). Then console.log(cups);',
          'const shopName = "Bean There";\nlet cups = 0;\ncups = cups + 3;\nconsole.log(cups);',
        ],
        solution: 'const shopName = "Bean There";\nlet cups = 0;\ncups = cups + 3;\nconsole.log(cups);',
      },
      {
        id: 's1-3', title: 'Price Check',
        story: 'A regular wants four espressos. The till knows the price and the quantity, but the Glitch broke the multiplication button. Can you work out the total?',
        task: 'The page gives you price and qty. Make a const total that multiplies them, then log "Total: " joined to total, so the board reads Total: 14.',
        lesson: {
          title: 'Numbers and joining strings',
          body: 'JavaScript does maths with + - * / and % (remainder). Numbers can have decimals. When you + a string and a number, the number becomes text and they are joined: "Total: " + 14 gives "Total: 14". Use brackets to control the order.',
          example: 'const apples = 6;\nconst each = 0.5;\nconst cost = apples * each;\nconsole.log("Cost: " + cost); // Cost: 3\nconsole.log(10 % 3);           // 1',
        },
        html: BEAN_HTML, chalk: '#board',
        setup: 'const price = 3.5;\nconst qty = 4;',
        starter: '// price and qty are already set for you\n',
        checks: [
          { label: 'total is price times qty (14)', test: (h) => h.get('total') === 14 || `total is ${h.show(h.get('total'))}` },
          { label: 'total uses the variables, not a typed-in 14', test: (h) => h.uses(/price\s*\*\s*qty|qty\s*\*\s*price/) || 'Work it out from price and qty, so it stays right when prices change' },
          { label: 'The board reads Total: 14', test: (h) => h.logged('Total: 14') || `The board says ${h.show(h.logs[h.logs.length - 1] || 'nothing')}` },
        ],
        hints: [
          '* multiplies: price * qty.',
          'const total = price * qty; then console.log("Total: " + total);',
          'const total = price * qty;\nconsole.log("Total: " + total);',
        ],
        solution: 'const total = price * qty;\nconsole.log("Total: " + total);',
      },
      {
        id: 's1-4', title: 'Welcome Back',
        story: 'Mo comes every morning. I used to greet him on the board by name and visit count. Joining with + gets messy, though. There\'s a neater way.',
        task: 'The page gives you customer and visits. Make a const greeting with a template literal so it reads Welcome back, Mo! Visit #7 and log it.',
        lesson: {
          title: 'Template literals',
          body: 'Strings in `backticks` can hold ${ } placeholders. Any expression inside ${ } is worked out and dropped into the text. They can also span several lines. The backtick key is usually above Tab.',
          example: 'const item = "latte";\nconst cost = 4.2;\nconsole.log(`One ${item}, that\'s $${cost}`);\nconsole.log(`2 + 2 = ${2 + 2}`);',
        },
        html: BEAN_HTML, chalk: '#board',
        setup: 'const customer = "Mo";\nconst visits = 7;',
        starter: '// customer and visits are set for you\nconst greeting = ',
        checks: [
          { label: 'greeting is "Welcome back, Mo! Visit #7"', test: (h) => h.get('greeting') === 'Welcome back, Mo! Visit #7' || `greeting is ${h.show(h.get('greeting'))}` },
          { label: 'It\'s a template literal using ${customer} and ${visits}', test: (h) => (h.uses(/`[^`]*\$\{\s*customer\s*\}[^`]*`/) && h.uses(/`[^`]*\$\{\s*visits\s*\}[^`]*`/)) || 'Use backticks with ${customer} and ${visits} inside' },
          { label: 'The greeting is on the board', test: (h) => h.logged('Welcome back, Mo! Visit #7') || 'Log greeting' },
        ],
        hints: [
          'Backticks, not quotes: `Welcome back, ...`',
          'Inside the backticks, ${customer} becomes Mo and ${visits} becomes 7.',
          'const greeting = `Welcome back, ${customer}! Visit #${visits}`;\nconsole.log(greeting);',
        ],
        solution: 'const greeting = `Welcome back, ${customer}! Visit #${visits}`;\nconsole.log(greeting);',
      },
      {
        id: 's1-5', title: 'Open the Cart', big: true,
        story: 'Last job, and the big one: the website itself. The header lost the shop name and the sign still says CLOSED. Reach into the page with JavaScript and fix them both.',
        task: 'Put "Bean There" into the #name span and change the #sign text to OPEN. Then log Ready for customers.',
        lesson: {
          title: 'Your first DOM change',
          body: 'The page is the DOM: a tree of elements JavaScript can reach. document.querySelector("#id") finds the first element matching a CSS selector (# for an id, . for a class). Set its .textContent to replace the text inside it.',
          example: 'const title = document.querySelector("h1");\nconsole.log(title);\n// title.textContent = "New words";',
        },
        html: BEAN_HTML, chalk: '#board',
        starter: '// document.querySelector finds an element by CSS selector\n',
        checks: [
          { label: 'The header says Bean There', test: (h) => h.text('#name') === 'Bean There' || `#name says "${h.text('#name')}"` },
          { label: 'The sign says OPEN', test: (h) => h.text('#sign') === 'OPEN' || `The sign says "${h.text('#sign')}"` },
          { label: 'The board says Ready for customers', test: (h) => h.logged('Ready for customers') || 'Log Ready for customers' },
        ],
        hints: [
          'document.querySelector("#name") gives you the span. Store it in a const.',
          'Set .textContent on it: nameEl.textContent = "Bean There"; Do the same for #sign.',
          'const nameEl = document.querySelector("#name");\nnameEl.textContent = "Bean There";\ndocument.querySelector("#sign").textContent = "OPEN";\nconsole.log("Ready for customers");',
        ],
        solution: 'const nameEl = document.querySelector("#name");\nnameEl.textContent = "Bean There";\ndocument.querySelector("#sign").textContent = "OPEN";\nconsole.log("Ready for customers");',
      },
    ],
  },

  {
    id: 's2', n: 2, name: 'Pixel Bakery', owner: 'Rosa', role: 'bakes in pixels', color: '#FF6FB5', emoji: '🧁',
    domain: 'pixelbakery.byte', topic: 'functions, parameters, return and arrow functions',
    intro: 'Rosa\'s recipes were all functions, and the Glitch deleted every one. Rebuild them so the bakery can greet, price and label again.',
    css: `body{font-family:'Trebuchet MS',system-ui,sans-serif;background:linear-gradient(160deg,#ffe3f1,#ffd1e8 50%,#ffe9d6);color:#5b2140;min-height:100vh;padding:22px}
.bakery{max-width:600px;margin:0 auto}
header{display:flex;justify-content:space-between;align-items:center;gap:10px}
.logo{font-weight:900;font-size:28px;letter-spacing:-.02em;color:#d6336c}
.greeting{background:#fff;border-radius:999px;padding:8px 16px;font-weight:700;box-shadow:0 4px 0 #f3a6c8}
.special{margin:18px 0;background:#d6336c;color:#fff;border-radius:16px;padding:16px 18px;font-size:20px;font-weight:800;box-shadow:0 6px 0 #a61e4d;text-align:center}
.case{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}
.item{background:#fff;border-radius:16px;padding:14px;text-align:center;box-shadow:0 5px 0 #f3a6c8}
.emoji{font-size:34px}.nm{font-weight:800;margin-top:4px}.pr{color:#d6336c;font-weight:700}`,
    levels: [
      {
        id: 's2-1', title: 'Say Hello',
        story: 'Every customer used to get a cheery hello with their name. Now the greeter just stares. Teach it again, as a function I can reuse for anyone.',
        task: 'Write a function greet(name) that returns the string Hello, NAME! (for example greet("Rosa") returns Hello, Rosa!).',
        lesson: {
          title: 'Functions and return',
          body: 'A function is a recipe you name once and use many times. Parameters (in brackets) are the ingredients it receives. return hands a result back to whoever called it. Logging is not returning: a function that only logs gives back undefined.',
          example: 'function double(n) {\n  return n * 2;\n}\nconsole.log(double(4));  // 8\nconsole.log(double(10)); // 20',
        },
        html: BAKERY_HTML,
        starter: 'function greet(name) {\n  \n}\n\ndocument.querySelector("#greeting").textContent = greet("friend");\n',
        checks: [
          { label: 'greet("Rosa") returns "Hello, Rosa!"', test: (h) => h.fn('greet')('Rosa') === 'Hello, Rosa!' || `greet("Rosa") returned ${h.show(h.fn('greet')('Rosa'))}` },
          { label: 'It works for any name', test: (h) => h.fn('greet')('Sam') === 'Hello, Sam!' || `greet("Sam") returned ${h.show(h.fn('greet')('Sam'))}` },
          { label: 'The bakery greets: Hello, friend!', test: (h) => h.text('#greeting') === 'Hello, friend!' || `The greeting says "${h.text('#greeting')}"` },
        ],
        hints: [
          'Inside the function, build the text from the name parameter and return it.',
          'return "Hello, " + name + "!"; or with a template: return `Hello, ${name}!`;',
          'function greet(name) {\n  return `Hello, ${name}!`;\n}\n\ndocument.querySelector("#greeting").textContent = greet("friend");',
        ],
        solution: 'function greet(name) {\n  return `Hello, ${name}!`;\n}\n\ndocument.querySelector("#greeting").textContent = greet("friend");',
      },
      {
        id: 's2-2', title: 'Box It Up',
        story: 'People buy pastries by the box. The box pricer had two inputs, how many and the price of each, and the Glitch ate it.',
        task: 'Write a function boxPrice(count, each) that returns count times each.',
        lesson: {
          title: 'More than one parameter',
          body: 'Separate parameters with commas. When you call the function, the arguments are matched up in order: the first argument goes into the first parameter, and so on.',
          example: 'function area(width, height) {\n  return width * height;\n}\nconsole.log(area(3, 4)); // 12',
        },
        html: BAKERY_HTML,
        starter: 'function boxPrice(count, each) {\n  \n}\n\nconsole.log(boxPrice(6, 2));\n',
        checks: [
          { label: 'boxPrice(6, 2) is 12', test: (h) => h.fn('boxPrice')(6, 2) === 12 || `got ${h.show(h.fn('boxPrice')(6, 2))}` },
          { label: 'boxPrice(12, 1.5) is 18', test: (h) => h.fn('boxPrice')(12, 1.5) === 18 || `got ${h.show(h.fn('boxPrice')(12, 1.5))}` },
          { label: 'boxPrice(0, 9) is 0', test: (h) => h.fn('boxPrice')(0, 9) === 0 || `got ${h.show(h.fn('boxPrice')(0, 9))}` },
        ],
        hints: [
          'Multiply the two parameters.',
          'Remember the return keyword: return count * each;',
          'function boxPrice(count, each) {\n  return count * each;\n}\n\nconsole.log(boxPrice(6, 2));',
        ],
        solution: 'function boxPrice(count, each) {\n  return count * each;\n}\n\nconsole.log(boxPrice(6, 2));',
      },
      {
        id: 's2-3', title: 'Arrow Express',
        story: 'The card reader wants prices in cents, as whole numbers. A tiny one-line helper will do. I hear arrows are fast.',
        task: 'Make a const toCents as an arrow function that turns dollars into whole cents: toCents(4.2) returns 420. Use Math.round so 1.005 style decimals do not leave fractions.',
        lesson: {
          title: 'Arrow functions',
          body: 'An arrow function is a shorter way to write a function: const name = (params) => expression. With a single expression after =>, its value is returned automatically, no return keyword needed. Math.round(x) rounds to the nearest whole number.',
          example: 'const square = (n) => n * n;\nconst add = (a, b) => a + b;\nconsole.log(square(5), add(2, 3)); // 25 5\nconsole.log(Math.round(2.6));      // 3',
        },
        html: BAKERY_HTML,
        starter: 'const toCents = \n',
        checks: [
          { label: 'toCents is an arrow function', test: (h) => (h.uses(/const\s+toCents\s*=\s*(\([^)]*\)|\w+)\s*=>/) ? true : 'Write it as const toCents = (dollars) => ...') },
          { label: 'toCents(4.2) is 420', test: (h) => h.fn('toCents')(4.2) === 420 || `got ${h.show(h.fn('toCents')(4.2))}` },
          { label: 'toCents(0.07) is 7, a whole number', test: (h) => h.fn('toCents')(0.07) === 7 || `got ${h.show(h.fn('toCents')(0.07))}. Use Math.round` },
        ],
        hints: [
          'Dollars times 100 gives cents.',
          '0.07 * 100 is 7.000000000000001 in JavaScript (floating point!). Wrap it: Math.round(dollars * 100).',
          'const toCents = (dollars) => Math.round(dollars * 100);',
        ],
        solution: 'const toCents = (dollars) => Math.round(dollars * 100);',
      },
      {
        id: 's2-4', title: 'Default Sizes',
        story: 'Labels say the item and its size. Most people never pick a size, so it should just say Regular unless someone asks.',
        task: 'Write a function label(item, size) where size defaults to "Regular". label("Bagel") returns Bagel (Regular) and label("Cake", "Large") returns Cake (Large).',
        lesson: {
          title: 'Default parameters',
          body: 'If a caller leaves out an argument, the parameter is undefined. Give it a default with = in the parameter list: function f(x = 10). The default is used only when that argument is missing.',
          example: 'function brew(drink = "coffee", cups = 1) {\n  return `${cups} x ${drink}`;\n}\nconsole.log(brew());          // 1 x coffee\nconsole.log(brew("tea", 2));  // 2 x tea',
        },
        html: BAKERY_HTML,
        starter: 'function label(item, size) {\n  \n}\n',
        checks: [
          { label: 'label("Bagel") is "Bagel (Regular)"', test: (h) => h.fn('label')('Bagel') === 'Bagel (Regular)' || `got ${h.show(h.fn('label')('Bagel'))}` },
          { label: 'label("Cake", "Large") is "Cake (Large)"', test: (h) => h.fn('label')('Cake', 'Large') === 'Cake (Large)' || `got ${h.show(h.fn('label')('Cake', 'Large'))}` },
        ],
        hints: [
          'Put the default right in the brackets: size = "Regular".',
          'Return a template literal: `${item} (${size})`.',
          'function label(item, size = "Regular") {\n  return `${item} (${size})`;\n}',
        ],
        solution: 'function label(item, size = "Regular") {\n  return `${item} (${size})`;\n}',
      },
      {
        id: 's2-5', title: 'Price Tags', big: true,
        story: 'Tonight\'s special banner is blank and every price tag lost its cents. Build me a tag maker, then put tonight\'s special up in lights.',
        task: 'Write priceTag(name, price) that returns NAME - $PRICE with two decimals: priceTag("Donut", 2) is Donut - $2.00. Then set the #special banner to priceTag("Strawberry tart", 4.5).',
        lesson: {
          title: 'toFixed() and putting it together',
          body: 'number.toFixed(2) turns a number into a string with exactly two decimals, which is what prices need. Functions can call other functions and their results can go straight into the page.',
          example: 'const p = 3.5;\nconsole.log(p.toFixed(2));   // "3.50"\nconsole.log((7).toFixed(2)); // "7.00"',
        },
        html: BAKERY_HTML,
        starter: 'function priceTag(name, price) {\n  \n}\n',
        checks: [
          { label: 'priceTag("Donut", 2) is "Donut - $2.00"', test: (h) => h.fn('priceTag')('Donut', 2) === 'Donut - $2.00' || `got ${h.show(h.fn('priceTag')('Donut', 2))}` },
          { label: 'priceTag("Cake slice", 4.75) is "Cake slice - $4.75"', test: (h) => h.fn('priceTag')('Cake slice', 4.75) === 'Cake slice - $4.75' || `got ${h.show(h.fn('priceTag')('Cake slice', 4.75))}` },
          { label: 'The banner shows Strawberry tart - $4.50', test: (h) => h.text('#special') === 'Strawberry tart - $4.50' || `The banner says "${h.text('#special')}"` },
        ],
        hints: [
          'price.toFixed(2) gives "2.00". The dollar sign is just text.',
          'In a template literal, $${...} prints a $ and then the value: `${name} - $${price.toFixed(2)}`.',
          'function priceTag(name, price) {\n  return `${name} - $${price.toFixed(2)}`;\n}\n\ndocument.querySelector("#special").textContent = priceTag("Strawberry tart", 4.5);',
        ],
        solution: 'function priceTag(name, price) {\n  return `${name} - $${price.toFixed(2)}`;\n}\n\ndocument.querySelector("#special").textContent = priceTag("Strawberry tart", 4.5);',
      },
    ],
  },

  {
    id: 's3', n: 3, name: 'Volt Arcade', owner: 'Kenji', role: 'keeps the high scores', color: '#7CFF4F', emoji: '👾',
    domain: 'voltarcade.byte', topic: 'if/else, comparisons, logic, switch and the ternary',
    intro: 'The arcade lets everyone in, charges nothing and ranks every score as a loss. Kenji needs it to make decisions again.',
    css: `body{font-family:'Courier New',ui-monospace,monospace;background:#05060a;color:#c8ffc0;min-height:100vh;padding:22px;background-image:linear-gradient(#0f1a0f 1px,transparent 1px),linear-gradient(90deg,#0f1a0f 1px,transparent 1px);background-size:28px 28px}
.arcade{max-width:560px;margin:0 auto;text-align:center}
h1{font-size:40px;margin:4px 0 16px;color:#7CFF4F;text-shadow:0 0 6px #7CFF4F,0 0 22px #3bff00;letter-spacing:.12em}
.screen{background:#000;border:4px solid #2c3a2c;border-radius:14px;padding:20px;box-shadow:inset 0 0 40px #7cff4f22,0 0 30px #000}
.row{display:flex;justify-content:space-between;font-size:22px;margin:6px 0}.row b{color:#fff}
.msg{margin-top:14px;font-size:18px;color:#ffe14f;animation:bl 1s steps(1) infinite}@keyframes bl{50%{opacity:.35}}
.screen.legend{border-color:#ffe14f;box-shadow:0 0 30px #ffe14f88,inset 0 0 50px #ffe14f44}.screen.legend #rank{color:#ffe14f;text-shadow:0 0 12px #ffe14f}
.cabinets{display:flex;justify-content:center;gap:12px;margin-top:18px}.cab{font-size:32px;width:64px;height:84px;display:grid;place-items:center;background:#111a11;border:2px solid #2c3a2c;border-radius:10px 10px 4px 4px}`,
    levels: [
      {
        id: 's3-1', title: 'The Age Gate',
        story: 'Some cabinets are for 13 and up. Right now the gate waves everyone through, including toddlers holding tokens. I need a yes or no.',
        task: 'Write canPlay(age) that returns true when age is 13 or more, and false otherwise.',
        lesson: {
          title: 'Comparisons and booleans',
          body: 'Comparisons give true or false (booleans): > < >= <= and === (equal) and !== (not equal). Always use === in JavaScript, never ==, because == quietly converts types ("5" == 5 is true!). You can return a comparison directly.',
          example: 'console.log(10 >= 13);    // false\nconsole.log("a" === "a"); // true\nconsole.log(5 !== 4);     // true\nconst isTall = (cm) => cm > 180;\nconsole.log(isTall(190)); // true',
        },
        html: ARCADE_HTML,
        starter: 'function canPlay(age) {\n  \n}\n',
        checks: [
          { label: 'canPlay(13) is true', test: (h) => h.fn('canPlay')(13) === true || `got ${h.show(h.fn('canPlay')(13))}` },
          { label: 'canPlay(12) is false', test: (h) => h.fn('canPlay')(12) === false || `got ${h.show(h.fn('canPlay')(12))}` },
          { label: 'canPlay(40) is true', test: (h) => h.fn('canPlay')(40) === true || `got ${h.show(h.fn('canPlay')(40))}` },
        ],
        hints: [
          'The comparison age >= 13 is already true or false.',
          'Return it: return age >= 13;',
          'function canPlay(age) {\n  return age >= 13;\n}',
        ],
        solution: 'function canPlay(age) {\n  return age >= 13;\n}',
      },
      {
        id: 's3-2', title: 'Ticket Prices',
        story: 'Prices depend on age. Under 6 play free. Under 18 pay 5. Seniors, 65 and over, pay 4. Everyone else pays 8. The Glitch made it all free.',
        task: 'Write ticketPrice(age) that returns 0 under 6, 5 under 18, 4 for 65 and over, and 8 for everyone else.',
        lesson: {
          title: 'if / else if / else',
          body: 'if (condition) { ... } runs its block only when the condition is true. Chain more tests with else if, and catch everything left with else. Only the first matching branch runs, so order matters: check the narrow cases first.',
          example: 'function weather(temp) {\n  if (temp > 30) {\n    return "hot";\n  } else if (temp > 15) {\n    return "nice";\n  } else {\n    return "cold";\n  }\n}\nconsole.log(weather(20)); // nice',
        },
        html: ARCADE_HTML,
        starter: 'function ticketPrice(age) {\n  \n}\n',
        checks: [
          { label: 'Age 4 plays free (0)', test: (h) => h.fn('ticketPrice')(4) === 0 || `got ${h.show(h.fn('ticketPrice')(4))}` },
          { label: 'Age 6 and 17 pay 5', test: (h) => (h.fn('ticketPrice')(6) === 5 && h.fn('ticketPrice')(17) === 5) || `6 → ${h.show(h.fn('ticketPrice')(6))}, 17 → ${h.show(h.fn('ticketPrice')(17))}` },
          { label: 'Age 18 and 64 pay 8', test: (h) => (h.fn('ticketPrice')(18) === 8 && h.fn('ticketPrice')(64) === 8) || `18 → ${h.show(h.fn('ticketPrice')(18))}, 64 → ${h.show(h.fn('ticketPrice')(64))}` },
          { label: 'Age 65 and 80 pay 4', test: (h) => (h.fn('ticketPrice')(65) === 4 && h.fn('ticketPrice')(80) === 4) || `65 → ${h.show(h.fn('ticketPrice')(65))}, 80 → ${h.show(h.fn('ticketPrice')(80))}` },
        ],
        hints: [
          'Start with the smallest ages: if (age < 6) return 0;',
          'Then else if (age < 18) return 5; else if (age >= 65) return 4; and else return 8.',
          'function ticketPrice(age) {\n  if (age < 6) {\n    return 0;\n  } else if (age < 18) {\n    return 5;\n  } else if (age >= 65) {\n    return 4;\n  } else {\n    return 8;\n  }\n}',
        ],
        solution: 'function ticketPrice(age) {\n  if (age < 6) {\n    return 0;\n  } else if (age < 18) {\n    return 5;\n  } else if (age >= 65) {\n    return 4;\n  } else {\n    return 8;\n  }\n}',
      },
      {
        id: 's3-3', title: 'The Bouncer Bot',
        story: 'The VIP room lets you in with a ticket or a membership card. But anyone on the banned list stays out, no matter what they hold.',
        task: 'Write canEnter(hasTicket, isMember, isBanned) that returns true when the guest has a ticket or is a member, and is not banned.',
        lesson: {
          title: 'Logical operators: && || !',
          body: '&& (and) is true only if both sides are. || (or) is true if either side is. ! (not) flips true and false. Combine them with brackets to make the meaning clear.',
          example: 'const sunny = true;\nconst weekend = false;\nconsole.log(sunny && weekend); // false\nconsole.log(sunny || weekend); // true\nconsole.log(!weekend);         // true',
        },
        html: ARCADE_HTML,
        starter: 'function canEnter(hasTicket, isMember, isBanned) {\n  \n}\n',
        checks: [
          { label: 'Ticket holders get in', test: (h) => h.fn('canEnter')(true, false, false) === true || 'canEnter(true, false, false) should be true' },
          { label: 'Members get in', test: (h) => h.fn('canEnter')(false, true, false) === true || 'canEnter(false, true, false) should be true' },
          { label: 'Nothing to show, no entry', test: (h) => h.fn('canEnter')(false, false, false) === false || 'canEnter(false, false, false) should be false' },
          { label: 'Banned guests never get in', test: (h) => (h.fn('canEnter')(true, true, true) === false && h.fn('canEnter')(true, false, true) === false) || 'A banned guest got in' },
        ],
        hints: [
          'Two parts: (has a ticket OR is a member) AND (is NOT banned).',
          '(hasTicket || isMember) && !isBanned',
          'function canEnter(hasTicket, isMember, isBanned) {\n  return (hasTicket || isMember) && !isBanned;\n}',
        ],
        solution: 'function canEnter(hasTicket, isMember, isBanned) {\n  return (hasTicket || isMember) && !isBanned;\n}',
      },
      {
        id: 's3-4', title: 'Token Colors',
        story: 'Prize tokens glow in their metal\'s color. A long if/else chain checking one value against many options is begging for a switch.',
        task: 'Write tokenColor(kind) with a switch: "gold" gives "#FFD700", "silver" gives "#C0C0C0", "bronze" gives "#CD7F32", and anything else gives "#888888".',
        lesson: {
          title: 'switch',
          body: 'switch (value) compares one value against each case with ===. Execution starts at the matching case and keeps going until a break or return, so end every case with one. default catches anything that matched nothing.',
          example: 'function dayType(day) {\n  switch (day) {\n    case "Sat":\n    case "Sun":\n      return "weekend";\n    default:\n      return "weekday";\n  }\n}\nconsole.log(dayType("Sun")); // weekend',
        },
        html: ARCADE_HTML,
        starter: 'function tokenColor(kind) {\n  switch (kind) {\n    \n  }\n}\n',
        checks: [
          { label: 'It uses a switch', test: (h) => h.uses(/switch\s*\(/) || 'Use switch (kind) { ... }' },
          { label: 'gold, silver and bronze glow right', test: (h) => { const f = h.fn('tokenColor'); return (f('gold') === '#FFD700' && f('silver') === '#C0C0C0' && f('bronze') === '#CD7F32') || `gold → ${h.show(f('gold'))}, silver → ${h.show(f('silver'))}, bronze → ${h.show(f('bronze'))}`; } },
          { label: 'Anything else is #888888', test: (h) => h.fn('tokenColor')('plastic') === '#888888' || `tokenColor("plastic") gave ${h.show(h.fn('tokenColor')('plastic'))}` },
        ],
        hints: [
          'Each option is a case "gold": followed by a return.',
          'case "gold": return "#FFD700"; ... and default: return "#888888";',
          'function tokenColor(kind) {\n  switch (kind) {\n    case "gold":\n      return "#FFD700";\n    case "silver":\n      return "#C0C0C0";\n    case "bronze":\n      return "#CD7F32";\n    default:\n      return "#888888";\n  }\n}',
        ],
        solution: 'function tokenColor(kind) {\n  switch (kind) {\n    case "gold":\n      return "#FFD700";\n    case "silver":\n      return "#C0C0C0";\n    case "bronze":\n      return "#CD7F32";\n    default:\n      return "#888888";\n  }\n}',
      },
      {
        id: 's3-5', title: 'High Score Board', big: true,
        story: 'The big screen is dead. When a game ends it should show the score and a rank, and a legendary run should make the whole screen glow gold. If the next player does worse, the glow goes away.',
        task: 'Write showScore(score). It sets #score to the score, and #rank to "S" for 9000 or more, "A" for 7000 or more, "B" for 4000 or more, else "C". It adds the class legend to #screen for an S rank and removes it otherwise.',
        lesson: {
          title: 'The ternary and classList',
          body: 'condition ? a : b is a one-line if/else that gives a value: a when true, b when false. element.classList.add("x"), .remove("x") and .toggle("x", condition) change an element\'s classes, which is how JavaScript switches CSS styles on and off.',
          example: 'const n = 7;\nconst kind = n % 2 === 0 ? "even" : "odd";\nconsole.log(kind); // odd\n// el.classList.toggle("active", n > 5);',
        },
        html: ARCADE_HTML,
        starter: 'function rankFor(score) {\n  \n}\n\nfunction showScore(score) {\n  \n}\n\nshowScore(9999);\n',
        checks: [
          { label: 'showScore(9500) shows 9500 and rank S', test: (h) => { h.fn('showScore')(9500); return (h.text('#score') === '9500' && h.text('#rank') === 'S') || `score "${h.text('#score')}", rank "${h.text('#rank')}"`; } },
          { label: 'An S rank makes the screen glow (class legend)', test: (h) => { h.fn('showScore')(9500); return h.$('#screen').classList.contains('legend') || '#screen has no legend class'; } },
          { label: '7200 is A, 4000 is B, 100 is C', test: (h) => { const s = h.fn('showScore'); const got = [7200, 4000, 100].map((n) => { s(n); return h.text('#rank'); }); return h.eq(got, ['A', 'B', 'C']) || `got ${got.join(', ')}`; } },
          { label: 'A lower score takes the glow away', test: (h) => { const s = h.fn('showScore'); s(9500); s(100); return !h.$('#screen').classList.contains('legend') || 'The screen still glows after a C rank'; } },
        ],
        hints: [
          'Write rankFor(score) with if / else if returning "S", "A", "B" or "C". Then showScore uses it.',
          'In showScore: set the two textContents, then document.querySelector("#screen").classList.toggle("legend", score >= 9000);',
          'function rankFor(score) {\n  if (score >= 9000) return "S";\n  if (score >= 7000) return "A";\n  if (score >= 4000) return "B";\n  return "C";\n}\n\nfunction showScore(score) {\n  document.querySelector("#score").textContent = score;\n  document.querySelector("#rank").textContent = rankFor(score);\n  const screen = document.querySelector("#screen");\n  screen.classList.toggle("legend", score >= 9000);\n}\n\nshowScore(9999);',
        ],
        solution: 'function rankFor(score) {\n  if (score >= 9000) return "S";\n  if (score >= 7000) return "A";\n  if (score >= 4000) return "B";\n  return "C";\n}\n\nfunction showScore(score) {\n  document.querySelector("#score").textContent = score;\n  document.querySelector("#rank").textContent = rankFor(score);\n  const screen = document.querySelector("#screen");\n  screen.classList.toggle("legend", score >= 9000);\n}\n\nshowScore(9999);',
      },
    ],
  },

  {
    id: 's4', n: 4, name: 'Neon Noodles', owner: 'Mei', role: 'runs the late-night noodle bar', color: '#FF5E5B', emoji: '🍜',
    domain: 'neonnoodles.byte', topic: 'arrays, for loops, for...of, while and building lists',
    intro: 'The noodle bar\'s menu board is dark and the bill adds up to nothing. Mei needs lists, and loops to walk through them.',
    css: `body{font-family:system-ui,-apple-system,sans-serif;background:#0d0607;color:#ffe9e6;min-height:100vh;padding:22px;background-image:radial-gradient(circle at 20% 0,#ff5e5b33,transparent 40%),radial-gradient(circle at 90% 100%,#ffb34722,transparent 45%)}
.noodles{max-width:540px;margin:0 auto;text-align:center}
.lanterns{font-size:26px;letter-spacing:.4em}
h1{margin:6px 0 0;font-size:44px;font-weight:900;letter-spacing:.06em;color:#ff5e5b;text-shadow:0 0 8px #ff5e5b,0 0 30px #ff2a2a}
.sub{margin:4px 0 18px;color:#ffb3ad;letter-spacing:.2em;text-transform:uppercase;font-size:12px}
.menu{list-style:none;margin:0;padding:12px;border:2px solid #ff5e5b66;border-radius:14px;background:#1a0b0c;text-align:left;min-height:120px}
.menu li{padding:10px 12px;border-bottom:1px dashed #ff5e5b44;font-size:18px;display:flex;justify-content:space-between}
.menu li:last-child{border-bottom:0}.menu li::after{content:'🍜';opacity:.6}
.menu li.ghost{color:#ff5e5b88;justify-content:center}.menu li.ghost::after{content:''}
.foot{display:flex;justify-content:space-between;margin-top:12px;color:#ffb3ad;font-size:14px}`,
    levels: [
      {
        id: 's4-1', title: 'Stock the Menu',
        story: 'The Glitch left me with three dishes on a napkin. We just made gyoza too. I need them all in one list I can work with.',
        task: 'Make a const dishes array holding "Shoyu Ramen", "Miso Ramen" and "Udon". Then push "Gyoza" onto the end and log dishes.length.',
        lesson: {
          title: 'Arrays',
          body: 'An array is an ordered list in square brackets: ["a", "b"]. Items are numbered from 0: list[0] is the first. .length is how many items there are. .push(x) adds x at the end, even to a const array (const stops you reassigning the name, not changing the contents).',
          example: 'const colors = ["red", "green"];\ncolors.push("blue");\nconsole.log(colors[0], colors.length); // red 3',
        },
        html: NOODLE_HTML,
        starter: 'const dishes = [];\n',
        checks: [
          { label: 'dishes holds the four dishes in order', test: (h) => h.eq(h.get('dishes'), ['Shoyu Ramen', 'Miso Ramen', 'Udon', 'Gyoza']) || `dishes is ${h.show(h.get('dishes'))}` },
          { label: 'Gyoza was added with push', test: (h) => h.uses(/dishes\.push\(\s*["'`]Gyoza["'`]\s*\)/) || 'Add "Gyoza" with dishes.push(...)' },
          { label: 'It logs 4', test: (h) => h.logged('4') || 'Log dishes.length' },
        ],
        hints: [
          'Put the three strings inside the square brackets, separated by commas.',
          'dishes.push("Gyoza"); then console.log(dishes.length);',
          'const dishes = ["Shoyu Ramen", "Miso Ramen", "Udon"];\ndishes.push("Gyoza");\nconsole.log(dishes.length);',
        ],
        solution: 'const dishes = ["Shoyu Ramen", "Miso Ramen", "Udon"];\ndishes.push("Gyoza");\nconsole.log(dishes.length);',
      },
      {
        id: 's4-2', title: 'Add Up the Bill',
        story: 'Every bill comes out as zero. Generous, but I\'ll be broke by Friday. Add up a list of prices for me, however long the list is.',
        task: 'Write billTotal(prices) that uses a for loop to add up every number in the prices array and return the total. An empty array totals 0.',
        lesson: {
          title: 'The for loop',
          body: 'for (let i = 0; i < list.length; i++) { ... } repeats its block once per index: i starts at 0, the loop runs while i < list.length, and i++ adds 1 each time. Use list[i] to get each item. Keep a running total in a let outside the loop.',
          example: 'const nums = [2, 4, 6];\nlet sum = 0;\nfor (let i = 0; i < nums.length; i++) {\n  sum += nums[i];\n}\nconsole.log(sum); // 12',
        },
        html: NOODLE_HTML,
        starter: 'function billTotal(prices) {\n  let total = 0;\n  \n  return total;\n}\n',
        checks: [
          { label: 'billTotal([8, 9.5, 3]) is 20.5', test: (h) => h.fn('billTotal')([8, 9.5, 3]) === 20.5 || `got ${h.show(h.fn('billTotal')([8, 9.5, 3]))}` },
          { label: 'billTotal([]) is 0', test: (h) => h.fn('billTotal')([]) === 0 || `got ${h.show(h.fn('billTotal')([]))}` },
          { label: 'It works for any length', test: (h) => h.fn('billTotal')([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) === 55 || 'A ten-item bill came out wrong' },
          { label: 'It uses a loop', test: (h) => h.uses(/\bfor\s*\(/) || 'Use a for loop' },
        ],
        hints: [
          'Loop with for (let i = 0; i < prices.length; i++).',
          'Inside, add each price to total: total += prices[i];',
          'function billTotal(prices) {\n  let total = 0;\n  for (let i = 0; i < prices.length; i++) {\n    total += prices[i];\n  }\n  return total;\n}',
        ],
        solution: 'function billTotal(prices) {\n  let total = 0;\n  for (let i = 0; i < prices.length; i++) {\n    total += prices[i];\n  }\n  return total;\n}',
      },
      {
        id: 's4-3', title: 'Spice Check',
        story: 'Customers keep asking how many spicy dishes we have. Count the dishes with "Spicy" in their name.',
        task: 'Write countSpicy(dishes) that uses for...of to count how many dish names include "Spicy", and returns that count.',
        lesson: {
          title: 'for...of and includes()',
          body: 'for (const item of list) { ... } walks through an array item by item, with no index to manage. string.includes("text") is true when the text appears anywhere in the string (it is case-sensitive).',
          example: 'const words = ["sunset", "moon", "sunrise"];\nlet n = 0;\nfor (const w of words) {\n  if (w.includes("sun")) n++;\n}\nconsole.log(n); // 2',
        },
        html: NOODLE_HTML,
        starter: 'function countSpicy(dishes) {\n  \n}\n',
        checks: [
          { label: 'Counts the spicy dishes', test: (h) => h.fn('countSpicy')(['Spicy Miso', 'Udon', 'Spicy Tantanmen', 'Gyoza']) === 2 || `got ${h.show(h.fn('countSpicy')(['Spicy Miso', 'Udon', 'Spicy Tantanmen', 'Gyoza']))} for 2 spicy dishes` },
          { label: 'No spicy dishes is 0', test: (h) => h.fn('countSpicy')(['Udon', 'Soba']) === 0 || `got ${h.show(h.fn('countSpicy')(['Udon', 'Soba']))}` },
          { label: 'It uses for...of', test: (h) => h.uses(/for\s*\(\s*(const|let)\s+\w+\s+of\s+/) || 'Use for (const dish of dishes)' },
        ],
        hints: [
          'Start a let count = 0, loop with for (const dish of dishes).',
          'Inside: if (dish.includes("Spicy")) count++; After the loop return count.',
          'function countSpicy(dishes) {\n  let count = 0;\n  for (const dish of dishes) {\n    if (dish.includes("Spicy")) {\n      count++;\n    }\n  }\n  return count;\n}',
        ],
        solution: 'function countSpicy(dishes) {\n  let count = 0;\n  for (const dish of dishes) {\n    if (dish.includes("Spicy")) {\n      count++;\n    }\n  }\n  return count;\n}',
      },
      {
        id: 's4-4', title: 'Order Up Countdown',
        story: 'The kitchen display counts down before an order is ready: 3, 2, 1, Order up! Build me that sequence for any starting number.',
        task: 'Write countdown(n) that uses a while loop to build an array from n down to 1, then adds "Order up!" at the end. countdown(3) returns [3, 2, 1, "Order up!"].',
        lesson: {
          title: 'while loops',
          body: 'while (condition) { ... } repeats as long as the condition is true. Something inside must eventually make it false, or the loop runs forever (this page will stop a runaway loop for you). Use it when you don\'t know the count ahead of time.',
          example: 'let fuel = 3;\nwhile (fuel > 0) {\n  console.log("vroom", fuel);\n  fuel--;\n}\nconsole.log("empty");',
        },
        html: NOODLE_HTML,
        starter: 'function countdown(n) {\n  const steps = [];\n  \n  return steps;\n}\n',
        checks: [
          { label: 'countdown(3) is [3, 2, 1, "Order up!"]', test: (h) => h.eq(h.fn('countdown')(3), [3, 2, 1, 'Order up!']) || `got ${h.show(h.fn('countdown')(3))}` },
          { label: 'countdown(1) is [1, "Order up!"]', test: (h) => h.eq(h.fn('countdown')(1), [1, 'Order up!']) || `got ${h.show(h.fn('countdown')(1))}` },
          { label: 'countdown(0) is just ["Order up!"]', test: (h) => h.eq(h.fn('countdown')(0), ['Order up!']) || `got ${h.show(h.fn('countdown')(0))}` },
          { label: 'It uses a while loop', test: (h) => h.uses(/while\s*\(/) || 'Use while' },
        ],
        hints: [
          'while (n > 0) { steps.push(n); n--; }',
          'After the loop, steps.push("Order up!"); then return steps.',
          'function countdown(n) {\n  const steps = [];\n  while (n > 0) {\n    steps.push(n);\n    n--;\n  }\n  steps.push("Order up!");\n  return steps;\n}',
        ],
        solution: 'function countdown(n) {\n  const steps = [];\n  while (n > 0) {\n    steps.push(n);\n    n--;\n  }\n  steps.push("Order up!");\n  return steps;\n}',
      },
      {
        id: 's4-5', title: 'Light Up the Menu', big: true,
        story: 'Now the real fix: the glowing menu board. Give it any list of dishes and it should show exactly those, one per line, and say how many there are. When the menu changes, the old dishes must disappear.',
        task: 'Write renderMenu(list). Empty the #menu list, then for each dish create an <li> with the dish as its text and append it to #menu. Set #count to "N dishes". Finally call renderMenu with the menu given to you.',
        lesson: {
          title: 'Creating elements',
          body: 'document.createElement("li") makes a new element that isn\'t on the page yet. Set its textContent, then parent.appendChild(el) puts it inside parent. element.innerHTML = "" removes everything inside an element, which is a quick way to clear a list before redrawing it.',
          example: 'const p = document.createElement("p");\np.textContent = "I was made by JavaScript";\ndocument.body.appendChild(p);\nconsole.log(document.querySelectorAll("p").length);',
        },
        html: NOODLE_HTML,
        setup: 'const todaysMenu = ["Shoyu Ramen", "Spicy Miso", "Tonkotsu", "Gyoza", "Matcha Ice"];',
        starter: '// todaysMenu is given to you\nfunction renderMenu(list) {\n  const menu = document.querySelector("#menu");\n  \n}\n\nrenderMenu(todaysMenu);\n',
        checks: [
          { label: 'The board shows today\'s five dishes', test: (h) => h.eq(h.texts('#menu li'), ['Shoyu Ramen', 'Spicy Miso', 'Tonkotsu', 'Gyoza', 'Matcha Ice']) || `The board shows ${h.show(h.texts('#menu li'))}` },
          { label: '#count says 5 dishes', test: (h) => h.text('#count') === '5 dishes' || `#count says "${h.text('#count')}"` },
          { label: 'A new menu replaces the old one', test: (h) => { h.fn('renderMenu')(['Udon', 'Soba']); return (h.eq(h.texts('#menu li'), ['Udon', 'Soba']) && h.text('#count') === '2 dishes') || `After renderMenu(["Udon", "Soba"]) the board shows ${h.show(h.texts('#menu li'))} and "${h.text('#count')}"`; } },
          { label: 'Items are made with createElement', test: (h) => h.uses(/createElement\(\s*["'`]li["'`]\s*\)/) || 'Use document.createElement("li")' },
        ],
        hints: [
          'Clear first: menu.innerHTML = "";',
          'Then for (const dish of list) { const li = document.createElement("li"); li.textContent = dish; menu.appendChild(li); }',
          'function renderMenu(list) {\n  const menu = document.querySelector("#menu");\n  menu.innerHTML = "";\n  for (const dish of list) {\n    const li = document.createElement("li");\n    li.textContent = dish;\n    menu.appendChild(li);\n  }\n  document.querySelector("#count").textContent = `${list.length} dishes`;\n}\n\nrenderMenu(todaysMenu);',
        ],
        solution: 'function renderMenu(list) {\n  const menu = document.querySelector("#menu");\n  menu.innerHTML = "";\n  for (const dish of list) {\n    const li = document.createElement("li");\n    li.textContent = dish;\n    menu.appendChild(li);\n  }\n  document.querySelector("#count").textContent = `${list.length} dishes`;\n}\n\nrenderMenu(todaysMenu);',
      },
    ],
  },

  {
    id: 's5', n: 5, name: 'Starlight Cinema', owner: 'Leo', role: 'projects old films', color: '#FFD166', emoji: '🎬',
    domain: 'starlight.byte', topic: 'objects, destructuring, spread and arrays of objects',
    intro: 'Every film\'s details were scrambled into loose variables. Leo needs them bundled into objects so the showtimes wall can light up again.',
    css: `body{font-family:Georgia,serif;background:#12060a;color:#ffeccc;min-height:100vh;padding:22px;background-image:radial-gradient(ellipse at 50% 0,#7a1020aa,transparent 60%)}
.cinema{max-width:600px;margin:0 auto;text-align:center}
.marquee{background:#2a0a10;border:4px solid #ffd166;border-radius:12px;padding:10px;box-shadow:0 0 30px #ffd16655}
.bulbs{height:10px;background:radial-gradient(circle,#ffd166 3px,transparent 4px) 0 0/18px 10px;filter:drop-shadow(0 0 4px #ffd166)}
h1{margin:6px 0;font-size:46px;letter-spacing:.25em;color:#ffd166;text-shadow:0 0 14px #ffb703}
.now{margin:18px 0;font:700 16px/1.4 system-ui;letter-spacing:.14em;color:#ffb4a2}
.shows{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px;text-align:left}
.show{background:#24090f;border:1px solid #ffd16655;border-radius:10px;padding:12px;position:relative;overflow:hidden}
.show h3{margin:0 0 6px;font-size:17px;color:#ffd166}.show .time{margin:0;font:600 14px system-ui;color:#ffb4a2}
.show.sold-out{opacity:.5}.show.sold-out::after{content:'SOLD OUT';position:absolute;right:-28px;top:14px;transform:rotate(35deg);background:#e63946;color:#fff;font:800 10px system-ui;padding:3px 34px;letter-spacing:.1em}`,
    levels: [
      {
        id: 's5-1', title: 'Now Showing',
        story: 'Tonight\'s film has a title, a year and a rating, and right now they float around as three separate variables. Bundle them into one object.',
        task: 'Make a const movie object with title "Neon Nights", year 2087 and rating 8.4. Then add a seats property set to 120, and put movie.title into the #now banner as NOW SHOWING: Neon Nights.',
        lesson: {
          title: 'Objects',
          body: 'An object groups named values (properties) in curly braces: { key: value, other: value }. Read or set a property with a dot: obj.key. Assigning a property that doesn\'t exist yet adds it. Square brackets work too, obj["key"], which lets the key come from a variable.',
          example: 'const pet = { name: "Pixel", legs: 4 };\npet.age = 2;\nconsole.log(pet.name, pet["legs"], pet.age);\nconsole.log(pet);',
        },
        html: CINEMA_HTML,
        starter: 'const movie = {\n  \n};\n',
        checks: [
          { label: 'movie has title, year and rating', test: (h) => { const m = h.get('movie'); return (m && m.title === 'Neon Nights' && m.year === 2087 && m.rating === 8.4) || `movie is ${h.show(m)}`; } },
          { label: 'movie.seats is 120', test: (h) => (h.get('movie') || {}).seats === 120 || 'Add movie.seats = 120' },
          { label: 'The banner says NOW SHOWING: Neon Nights', test: (h) => h.text('#now') === 'NOW SHOWING: Neon Nights' || `The banner says "${h.text('#now')}"` },
          { label: 'The banner uses movie.title', test: (h) => h.uses(/movie\.title/) || 'Build the banner from movie.title' },
        ],
        hints: [
          'Inside the braces: title: "Neon Nights", year: 2087, rating: 8.4',
          'Then movie.seats = 120; and set #now\'s textContent to `NOW SHOWING: ${movie.title}`.',
          'const movie = {\n  title: "Neon Nights",\n  year: 2087,\n  rating: 8.4,\n};\nmovie.seats = 120;\ndocument.querySelector("#now").textContent = `NOW SHOWING: ${movie.title}`;',
        ],
        solution: 'const movie = {\n  title: "Neon Nights",\n  year: 2087,\n  rating: 8.4,\n};\nmovie.seats = 120;\ndocument.querySelector("#now").textContent = `NOW SHOWING: ${movie.title}`;',
      },
      {
        id: 's5-2', title: 'Poster Caption',
        story: 'Posters need a caption: title, year in brackets, and the rating out of 10. Writing movie dot this, movie dot that is a lot of typing. Unpack it.',
        task: 'Write caption(movie) that uses destructuring to pull out title, year and rating, and returns TITLE (YEAR) - RATING/10, like Neon Nights (2087) - 8.4/10.',
        lesson: {
          title: 'Destructuring',
          body: 'const { a, b } = obj makes variables a and b from obj.a and obj.b in one line. You can destructure right in a parameter: function f({ a, b }). Arrays destructure by position: const [first, second] = list.',
          example: 'const film = { title: "Up", year: 2009 };\nconst { title, year } = film;\nconsole.log(title, year);\nconst [x, y] = [10, 20];\nconsole.log(x + y); // 30',
        },
        html: CINEMA_HTML,
        starter: 'function caption(movie) {\n  \n}\n',
        checks: [
          { label: 'Captions Neon Nights correctly', test: (h) => { const r = h.fn('caption')({ title: 'Neon Nights', year: 2087, rating: 8.4 }); return r === 'Neon Nights (2087) - 8.4/10' || `got ${h.show(r)}`; } },
          { label: 'Works for any film', test: (h) => { const r = h.fn('caption')({ title: 'Robo Love', year: 2091, rating: 7 }); return r === 'Robo Love (2091) - 7/10' || `got ${h.show(r)}`; } },
          { label: 'It uses destructuring', test: (h) => h.uses(/\{\s*\w+\s*,\s*\w+\s*,\s*\w+\s*\}\s*=|\(\s*\{\s*\w+\s*,\s*\w+\s*,\s*\w+\s*\}\s*\)/) || 'Use const { title, year, rating } = movie;' },
        ],
        hints: [
          'const { title, year, rating } = movie;',
          'Then return `${title} (${year}) - ${rating}/10`;',
          'function caption(movie) {\n  const { title, year, rating } = movie;\n  return `${title} (${year}) - ${rating}/10`;\n}',
        ],
        solution: 'function caption(movie) {\n  const { title, year, rating } = movie;\n  return `${title} (${year}) - ${rating}/10`;\n}',
      },
      {
        id: 's5-3', title: 'Critic\'s Picks',
        story: 'I want a "critic\'s picks" list: the titles of every film rated 8 or higher. The films arrive as a list of objects.',
        task: 'Write topRated(movies) that loops over an array of movie objects and returns an array of the titles whose rating is 8 or more, in the same order.',
        lesson: {
          title: 'Arrays of objects',
          body: 'Real data is usually a list of objects: [{ name: "a", n: 1 }, { name: "b", n: 2 }]. Loop over the list and read each object\'s properties. Build the answer in a new array with push.',
          example: 'const people = [{ name: "Ana", age: 31 }, { name: "Bo", age: 12 }];\nconst adults = [];\nfor (const p of people) {\n  if (p.age >= 18) adults.push(p.name);\n}\nconsole.log(adults); // ["Ana"]',
        },
        html: CINEMA_HTML,
        starter: 'function topRated(movies) {\n  const picks = [];\n  \n  return picks;\n}\n',
        checks: [
          { label: 'Picks the films rated 8 or more', test: (h) => { const r = h.fn('topRated')([{ title: 'A', rating: 9 }, { title: 'B', rating: 6.5 }, { title: 'C', rating: 8 }]); return h.eq(r, ['A', 'C']) || `got ${h.show(r)}`; } },
          { label: 'No good films gives an empty list', test: (h) => h.eq(h.fn('topRated')([{ title: 'Z', rating: 2 }]), []) || 'Should return []' },
        ],
        hints: [
          'for (const m of movies) { ... }',
          'if (m.rating >= 8) picks.push(m.title);',
          'function topRated(movies) {\n  const picks = [];\n  for (const m of movies) {\n    if (m.rating >= 8) {\n      picks.push(m.title);\n    }\n  }\n  return picks;\n}',
        ],
        solution: 'function topRated(movies) {\n  const picks = [];\n  for (const m of movies) {\n    if (m.rating >= 8) {\n      picks.push(m.title);\n    }\n  }\n  return picks;\n}',
      },
      {
        id: 's5-4', title: 'Seat Assignment',
        story: 'When a ticket gets a seat, the box office makes a new ticket. Last night the Glitch scribbled seats onto the original tickets and now nobody knows which is which. Never change the original.',
        task: 'Write withSeat(ticket, seat) that returns a new object with everything from ticket plus a seat property. The original ticket must not change.',
        lesson: {
          title: 'Spread: copying objects and arrays',
          body: '{ ...obj } copies every property of obj into a new object. Add or override properties after it: { ...obj, x: 1 }. Arrays spread too: [...list, newItem]. The original is untouched, which avoids nasty surprises where two parts of a program share one object.',
          example: 'const base = { size: "M", color: "red" };\nconst big = { ...base, size: "L" };\nconsole.log(base.size, big.size); // M L\nconsole.log([...[1, 2], 3]);       // [1, 2, 3]',
        },
        html: CINEMA_HTML,
        starter: 'function withSeat(ticket, seat) {\n  \n}\n',
        checks: [
          { label: 'The new ticket has the seat and everything else', test: (h) => { const r = h.fn('withSeat')({ film: 'Neon Nights', time: '21:00' }, 'F7'); return h.eq(r, { film: 'Neon Nights', time: '21:00', seat: 'F7' }) || `got ${h.show(r)}`; } },
          { label: 'The original ticket is unchanged', test: (h) => { const t = { film: 'Robo Love', time: '19:30' }; const r = h.fn('withSeat')(t, 'A1'); return (!('seat' in t) && r !== t) || 'The original ticket was changed (or returned as is)'; } },
        ],
        hints: [
          'Return a brand new object literal.',
          'return { ...ticket, seat }; (seat is shorthand for seat: seat)',
          'function withSeat(ticket, seat) {\n  return { ...ticket, seat: seat };\n}',
        ],
        solution: 'function withSeat(ticket, seat) {\n  return { ...ticket, seat: seat };\n}',
      },
      {
        id: 's5-5', title: 'The Showtimes Wall', big: true,
        story: 'Doors open in ten minutes and the showtimes wall is blank. Draw a card for every show. Sold-out shows still get a card, but stamped SOLD OUT.',
        task: 'Write renderShows(shows). Empty #shows, then for each show object { title, time, seatsLeft } add a div with class show holding an h3 (the title) and a p with class time (the time). Add the class sold-out when seatsLeft is 0. Call it with the shows given to you.',
        lesson: {
          title: 'Building cards from data',
          body: 'This is how most of the web works: data in, elements out. For each object, create the elements, fill in text from its properties, nest them with appendChild, and add classes with classList.add. Use className or classList for classes, never string-glue HTML from data (that opens the door to injection).',
          example: 'const card = document.createElement("div");\ncard.classList.add("card");\nconst h = document.createElement("h3");\nh.textContent = "Title";\ncard.appendChild(h);\ndocument.body.appendChild(card);\nconsole.log(card.outerHTML);',
        },
        html: CINEMA_HTML,
        setup: 'const tonight = [\n  { title: "Neon Nights", time: "19:00", seatsLeft: 14 },\n  { title: "Robo Love", time: "20:30", seatsLeft: 0 },\n  { title: "The Last Byte", time: "22:15", seatsLeft: 52 },\n];',
        starter: '// tonight is given to you\nfunction renderShows(shows) {\n  const wall = document.querySelector("#shows");\n  \n}\n\nrenderShows(tonight);\n',
        checks: [
          { label: 'Three cards with titles', test: (h) => h.eq(h.texts('#shows .show h3'), ['Neon Nights', 'Robo Love', 'The Last Byte']) || `Titles on the wall: ${h.show(h.texts('#shows .show h3'))}` },
          { label: 'Each card shows its time', test: (h) => h.eq(h.texts('#shows .show .time'), ['19:00', '20:30', '22:15']) || `Times on the wall: ${h.show(h.texts('#shows .show .time'))}` },
          { label: 'Only Robo Love is stamped sold-out', test: (h) => { const s = h.$$('#shows .show').map((el) => el.classList.contains('sold-out')); return h.eq(s, [false, true, false]) || `sold-out flags: ${h.show(s)}`; } },
          { label: 'Redrawing replaces the wall', test: (h) => { h.fn('renderShows')([{ title: 'Late Show', time: '23:59', seatsLeft: 0 }]); return (h.$$('#shows .show').length === 1 && h.$('#shows .show').classList.contains('sold-out')) || `After a redraw with one show, the wall has ${h.$$('#shows .show').length} cards`; } },
        ],
        hints: [
          'Clear with wall.innerHTML = ""; then loop with for (const show of shows).',
          'Make a div (classList.add("show")), an h3 and a p (className = "time"), append h3 and p to the div, the div to wall. if (show.seatsLeft === 0) card.classList.add("sold-out");',
          'function renderShows(shows) {\n  const wall = document.querySelector("#shows");\n  wall.innerHTML = "";\n  for (const show of shows) {\n    const card = document.createElement("div");\n    card.classList.add("show");\n    if (show.seatsLeft === 0) card.classList.add("sold-out");\n    const h3 = document.createElement("h3");\n    h3.textContent = show.title;\n    const p = document.createElement("p");\n    p.className = "time";\n    p.textContent = show.time;\n    card.appendChild(h3);\n    card.appendChild(p);\n    wall.appendChild(card);\n  }\n}\n\nrenderShows(tonight);',
        ],
        solution: 'function renderShows(shows) {\n  const wall = document.querySelector("#shows");\n  wall.innerHTML = "";\n  for (const show of shows) {\n    const card = document.createElement("div");\n    card.classList.add("show");\n    if (show.seatsLeft === 0) card.classList.add("sold-out");\n    const h3 = document.createElement("h3");\n    h3.textContent = show.title;\n    const p = document.createElement("p");\n    p.className = "time";\n    p.textContent = show.time;\n    card.appendChild(h3);\n    card.appendChild(p);\n    wall.appendChild(card);\n  }\n}\n\nrenderShows(tonight);',
      },
    ],
  },
];
