// Port Ashgrove, November 1947 — the city's records, as one SQLite database
// that the in-browser engine loads for every case. All filler rows are
// generated from a fixed seed so the database (and every case's expected
// answer) is identical on every machine.

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const q = (v) => (v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const rows = (table, cols, data) =>
  `INSERT INTO ${table} (${cols.join(', ')}) VALUES\n` + data.map((r) => `(${r.map(q).join(', ')})`).join(',\n') + ';\n';

const SCHEMA = `
CREATE TABLE officers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  badge_no INTEGER,
  rank TEXT,
  precinct TEXT,
  hired_on DATE,
  status TEXT
);
CREATE TABLE evidence_log (
  id INTEGER PRIMARY KEY,
  item TEXT,
  signed_by TEXT,
  action TEXT,
  logged_at DATETIME
);
CREATE TABLE people (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  occupation TEXT,
  district TEXT,
  phone TEXT
);
CREATE TABLE ships (
  id INTEGER PRIMARY KEY,
  name TEXT,
  flag TEXT,
  berth TEXT,
  arrived_on DATE,
  departed_on DATE,
  tonnage INTEGER
);
CREATE TABLE cargo (
  id INTEGER PRIMARY KEY,
  ship_id INTEGER REFERENCES ships(id),
  manifest_code TEXT,
  description TEXT,
  weight_kg REAL,
  declared_value REAL,
  inspected_by TEXT
);
CREATE TABLE receipts (
  id INTEGER PRIMARY KEY,
  shop TEXT,
  customer TEXT,
  clerk TEXT,
  item TEXT,
  qty INTEGER,
  unit_price REAL,
  amount REAL,
  issued_on DATE
);
CREATE TABLE accounts (
  id INTEGER PRIMARY KEY,
  holder TEXT,
  bank TEXT,
  opened_on DATE,
  balance REAL
);
CREATE TABLE transactions (
  id INTEGER PRIMARY KEY,
  account_id INTEGER REFERENCES accounts(id),
  txn_type TEXT,
  amount REAL,
  txn_at DATETIME,
  memo TEXT
);
CREATE TABLE phone_calls (
  id INTEGER PRIMARY KEY,
  caller_id INTEGER REFERENCES people(id),
  receiver_id INTEGER REFERENCES people(id),
  called_at DATETIME,
  duration_sec INTEGER
);
CREATE TABLE tram_tickets (
  id INTEGER PRIMARY KEY,
  person_id INTEGER REFERENCES people(id),
  line TEXT,
  stop TEXT,
  boarded_at DATETIME
);
CREATE TABLE witnesses (
  id INTEGER PRIMARY KEY,
  person_id INTEGER REFERENCES people(id),
  case_ref TEXT,
  statement TEXT
);
CREATE TABLE permits (
  id INTEGER PRIMARY KEY,
  person_id INTEGER REFERENCES people(id),
  permit_type TEXT,
  issued_on DATE,
  approved_by TEXT
);
CREATE TABLE case_files (
  id INTEGER PRIMARY KEY,
  title TEXT,
  year INTEGER,
  lead_officer_id INTEGER REFERENCES officers(id),
  suspect_id INTEGER REFERENCES people(id),
  status TEXT
);
CREATE TABLE ledger_members (
  id INTEGER PRIMARY KEY,
  alias TEXT,
  person_id INTEGER REFERENCES people(id),
  reports_to INTEGER REFERENCES ledger_members(id)
);
CREATE TABLE telegrams (
  id INTEGER PRIMARY KEY,
  sent_at DATETIME,
  payload TEXT
);
CREATE TABLE personnel_files (
  officer_id INTEGER REFERENCES officers(id),
  note TEXT
);
`;

function officers() {
  return rows('officers', ['id', 'name', 'badge_no', 'rank', 'precinct', 'hired_on', 'status'], [
    [1, 'Harlan Booth', 1001, 'Chief', 'Central', '1921-03-14', 'active'],
    [2, 'Ray Kessler', 1187, 'Sergeant', 'Central', '1929-06-02', 'active'],
    [3, 'Mae Calloway', 1342, 'Sergeant', 'Harbor', '1933-09-19', 'active'],
    [4, 'Tom Hale', 1405, 'Detective', 'Harbor', '1935-01-07', 'deceased'],
    [5, 'Vera Lindqvist', 1466, 'Detective', 'Northside', '1937-04-22', 'active'],
    [6, 'Gus Moretti', 1502, 'Patrolman', 'Central', '1939-11-30', 'active'],
    [7, 'Earl Dobbs', 1555, 'Patrolman', 'Harbor', '1941-02-11', 'suspended'],
    [8, 'Nora Quinn', 1610, 'Detective', 'Central', '1942-08-05', 'active'],
    [9, 'Sam Whitlock', 1688, 'Patrolman', 'Northside', '1944-05-17', 'active'],
    [10, 'Ida Brennan', 1723, 'Patrolman', 'Harbor', '1945-10-03', 'active'],
    [11, 'Leo Varga', 1790, 'Patrolman', 'Central', '1946-07-21', 'active'],
    [12, 'The Rookie', 1847, 'Rookie', 'Central', '1947-11-10', 'active'],
  ]);
}

function evidence() {
  return rows('evidence_log', ['id', 'item', 'signed_by', 'action', 'logged_at'], [
    [1, 'Revolver .38 (case 4471)', 'Nora Quinn', 'out', '1947-11-03 09:12:00'],
    [2, 'Revolver .38 (case 4471)', 'Nora Quinn', 'in', '1947-11-03 17:40:00'],
    [3, 'Ledger page (torn)', 'Tom Hale', 'in', '1947-11-05 22:15:00'],
    [4, 'Badge #1405', 'Mae Calloway', 'in', '1947-11-08 08:30:00'],
    [5, 'Harbor keys', 'Gus Moretti', 'out', '1947-11-08 13:05:00'],
    [6, 'Harbor keys', 'Gus Moretti', 'in', '1947-11-08 19:20:00'],
    [7, 'Ledger page (torn)', 'Vera Lindqvist', 'out', '1947-11-09 10:00:00'],
    [8, 'Ledger page (torn)', 'Vera Lindqvist', 'in', '1947-11-09 15:45:00'],
    [9, 'Photograph roll', 'Sam Whitlock', 'out', '1947-11-10 11:11:00'],
    [10, 'Badge #1405', 'Earl Dobbs', 'out', '1947-11-11 02:47:00'],
  ]);
}

function people() {
  return rows('people', ['id', 'name', 'occupation', 'district', 'phone'], [
    [1, 'Lionel Marsh', 'Shipping clerk', 'Docks', 'AS-2201'],
    [2, 'Agnes Holt', 'Seamstress', 'Market', 'AS-3345'],
    [3, 'Victor Crane', 'City councilman', 'Hill', 'AS-1001'],
    [4, 'Frank Doyle', 'Dockworker', 'Docks', 'AS-2290'],
    [5, 'Rosa Klein', 'Nightclub singer', 'Midtown', 'AS-4410'],
    [6, 'Otto Pryce', 'Bookkeeper', 'Market', 'AS-3388'],
    [7, 'Earl Dobbs', 'Police officer (suspended)', 'Harbor', 'AS-2777'],
    [8, 'Mae Calloway', 'Police sergeant', 'Harbor', 'AS-2004'],
    [9, 'Harlan Booth', 'Chief of police', 'Hill', 'AS-1010'],
    [10, 'Iris Fontaine', 'Opera singer', 'Midtown', 'AS-4499'],
    [11, 'Nico Bellini', 'Restaurant owner', 'Midtown', 'AS-4420'],
    [12, 'Walter Ames', 'Tram conductor', 'Northside', 'AS-5150'],
    [13, 'Sadie Monroe', 'Telephone operator', 'Exchange', 'AS-6001'],
    [14, 'Jack Turner', 'Harbor pilot', 'Docks', 'AS-2233'],
    [15, 'Pearl Ito', 'Florist', 'Market', null],
    [16, 'Hank Rourke', 'Bartender', 'Docks', 'AS-2266'],
  ]);
}

function ships() {
  return rows('ships', ['id', 'name', 'flag', 'berth', 'arrived_on', 'departed_on', 'tonnage'], [
    [1, 'Mary Ellen', 'Ashgrove', 'Pier 1', '1947-10-28', '1947-11-02', 3200],
    [2, 'Northern Star', 'Norway', 'Pier 3', '1947-11-01', '1947-11-06', 5400],
    [3, 'Calypso', 'Greece', 'Pier 7', '1947-11-03', '1947-11-09', 4100],
    [4, 'Iron Duchess', 'Ashgrove', 'Pier 3', '1947-11-04', '1947-11-08', 6100],
    [5, 'Bonaventure', 'France', 'Pier 5', '1947-11-05', null, 2800],
    [6, 'Sea Wren', 'Ashgrove', 'Pier 1', '1947-11-06', '1947-11-07', 900],
    [7, 'Kestrel', 'Panama', 'Pier 9', '1947-11-07', null, 3700],
    [8, 'Golden Hind', 'Britain', 'Pier 7', '1947-11-08', '1947-11-12', 4800],
    [9, 'Morning Tide', 'Ashgrove', 'Pier 5', '1947-11-09', '1947-11-11', 2200],
    [10, 'Valparaiso', 'Chile', 'Pier 3', '1947-11-10', '1947-11-13', 5100],
    [11, 'Halcyon', 'Panama', 'Pier 9', '1947-10-30', '1947-11-04', 3300],
    [12, 'Marigold', 'Ashgrove', 'Pier 7', '1947-11-11', null, 1500],
    [13, 'Oslofjord', 'Norway', 'Pier 1', '1947-10-25', '1947-10-31', 4400],
    [14, 'Stella Maris', 'Italy', 'Pier 5', '1947-11-12', null, 3900],
    [15, 'Corsair', 'Panama', 'Pier 9', '1947-11-02', '1947-11-05', 2600],
    [16, 'Blue Heron', 'Ashgrove', 'Pier 3', '1947-11-13', null, 1200],
    [17, 'Santa Lucia', 'Panama', 'Pier 9', '1947-11-09', '1947-11-12', 4600],
    [18, 'Westwind', 'Britain', 'Pier 1', '1947-11-03', '1947-11-06', 3000],
    [19, 'Orchid', 'Greece', 'Pier 5', '1947-11-06', '1947-11-10', 2900],
    [20, 'Dauntless', 'Ashgrove', 'Pier 7', '1947-11-12', '1947-11-14', 5800],
  ]);
}

function cargo() {
  const rnd = mulberry32(1947);
  const goods = ['Coffee sacks', 'Canned peaches', 'Cotton bales', 'Tobacco leaf', 'Engine oil', 'Timber', 'Wool', 'Copper wire',
    'Rice', 'Sugar', 'Rubber', 'Paper rolls', 'Olive oil', 'Wine barrels', 'Tea chests', 'Machine parts', 'Glassware', 'Spices'];
  const inspectors = ['Customs: A. Pell', 'Customs: J. Ortiz', 'Customs: R. Fenn'];
  const prefixes = ['AG', 'PT', 'NM'];
  const data = [];
  let id = 1;
  for (let i = 0; i < 1200; i += 1) {
    const ship = 1 + Math.floor(rnd() * 20);
    const desc = goods[Math.floor(rnd() * goods.length)];
    const weight = Math.round((20 + rnd() * 780) * 10) / 10;
    const value = Math.round((40 + rnd() * 2000) * 100) / 100;
    const code = `${prefixes[Math.floor(rnd() * 3)]}-${1000 + Math.floor(rnd() * 8999)}`;
    data.push([id++, ship, code, desc, weight, value, inspectors[Math.floor(rnd() * 3)]]);
  }
  const specials = [
    [17, 'LXA-701', 'Machine parts (assorted)', 640, 120, null],
    [17, 'LXB-702', 'Tinned sardines', 210, 80, null],
    [17, 'NM-7713', 'Machine parts', 95, 300, null],
    [7, 'LX-7003', 'Machine parts (assorted)', 720, 150, null],
    [4, 'AG-9921', 'Locomotive boiler', 1450, 9000, 'Customs: A. Pell'],
    [10, 'PT-9934', 'Marble slabs', 1200, 2400, 'Customs: J. Ortiz'],
    [2, 'NM-9950', 'Anchor chain', 980, 700, 'Customs: R. Fenn'],
  ];
  // Slot the specials in among the filler so they are not just "the last rows".
  specials.forEach((s, i) => {
    data.splice(150 * (i + 1), 0, [0, ...s]);
  });
  data.forEach((r, i) => { r[0] = i + 1; });
  return rows('cargo', ['id', 'ship_id', 'manifest_code', 'description', 'weight_kg', 'declared_value', 'inspected_by'], data);
}

function receipts() {
  return rows('receipts', ['id', 'shop', 'customer', 'clerk', 'item', 'qty', 'unit_price', 'amount', 'issued_on'], [
    [1, 'Golden Lantern', 'Lionel Marsh', 'Mei Lin', 'Silk scarf', 2, 12.5, 25.0, '1947-11-03'],
    [2, 'Jade Teahouse', 'Agnes Holt', 'Sun Wah', 'Oolong tea', 3, 4.2, 12.6, '1947-11-03'],
    [3, 'Wing Fat Grocers', 'Frank Doyle', 'Ada Chu', 'Rice sack', 4, 6.75, 27.0, '1947-11-04'],
    [4, 'Golden Lantern', 'Victor Crane', 'Otto Pryce', 'Porcelain vase', 1, 85.0, 850.0, '1947-11-09'],
    [5, 'Red Kite Pharmacy', 'Rosa Klein', null, 'Tonic', 2, 3.1, 6.2, '1947-11-05'],
    [6, 'Jade Teahouse', 'Lionel Marsh', 'Sun Wah', 'Jasmine tea', 5, 3.8, 19.0, '1947-11-06'],
    [7, 'Golden Lantern', 'Agnes Holt', 'Mei Lin', 'Paper lantern', 6, 2.25, 13.5, '1947-11-07'],
    [8, 'Wing Fat Grocers', 'Harlan Booth', 'Ada Chu', 'Dried mushrooms', 2, 9.4, 18.8, '1947-11-08'],
    [9, 'Golden Lantern', 'Victor Crane', 'Otto Pryce', 'Jade figurine', 2, 40.0, 480.0, '1947-11-16'],
    [10, 'Red Kite Pharmacy', 'Frank Doyle', null, 'Ginseng root', 1, 22.0, 22.0, '1947-11-10'],
    [11, 'Golden Lantern', 'Lionel Marsh', 'Otto Pryce', 'Lacquer box', 3, 15.0, 45.0, '1947-11-11'],
    [12, 'Jade Teahouse', 'Rosa Klein', 'Mei Lin', 'Pu-erh cake', 1, 18.0, 18.0, '1947-11-16'],
    [13, 'Wing Fat Grocers', 'Agnes Holt', 'Ada Chu', 'Soy sauce', 4, 1.15, 4.6, '1947-11-12'],
    [14, 'Golden Lantern', 'Victor Crane', 'Otto Pryce', 'Silk robe', 1, 60.0, 600.0, '1947-11-23'],
    [15, 'Red Kite Pharmacy', 'Lionel Marsh', null, 'Bandages', 10, 0.35, 3.5, '1947-11-13'],
    [16, 'Jade Teahouse', 'Frank Doyle', 'Sun Wah', 'Green tea', 2, 4.0, 9.0, '1947-11-14'],
    [17, 'Golden Lantern', 'Rosa Klein', 'Mei Lin', 'Folding fan', 2, 7.5, 15.0, '1947-11-14'],
    [18, 'Wing Fat Grocers', 'Victor Crane', 'Ada Chu', 'Tea set', 1, 32.0, 32.0, '1947-11-15'],
  ]);
}

function accounts() {
  return rows('accounts', ['id', 'holder', 'bank', 'opened_on', 'balance'], [
    [1, 'Lionel Marsh', 'Ashgrove Savings', '1938-05-02', 1840.0],
    [2, 'Agnes Holt', 'Harbor Trust', '1941-09-13', 920.5],
    [3, 'Victor Crane', 'Ashgrove Savings', '1935-02-28', 15200.0],
    [4, 'Frank Doyle', 'Harbor Trust', '1944-12-01', 310.75],
    [5, 'Rosa Klein', 'First Merchants', '1939-07-19', 2750.0],
    [6, 'Harbor Holdings Ltd', 'First Merchants', '1946-03-03', 48800.0],
    [7, 'Otto Pryce', 'Ashgrove Savings', '1943-06-21', 6420.0],
    [8, 'Earl Dobbs', 'Harbor Trust', '1940-01-15', 3980.0],
    [9, 'Mae Calloway', 'First Merchants', '1933-10-01', 1210.0],
    [10, 'Harlan Booth', 'Ashgrove Savings', '1921-04-01', 7300.0],
  ]);
}

function transactions() {
  const rnd = mulberry32(42);
  // [account, typical deposit, deposits, withdrawals]
  const profile = [
    [1, 180, 6, 4], [2, 90, 6, 5], [3, 1400, 6, 3], [4, 60, 5, 6], [5, 260, 6, 4],
    [6, 6000, 6, 2], [7, 420, 6, 3], [8, 190, 6, 4], [9, 150, 6, 3], [10, 380, 6, 2],
  ];
  const events = [];
  profile.forEach(([acct, base, nDep, nWd]) => {
    for (let i = 0; i < nDep; i += 1) {
      const day = 1 + Math.floor(rnd() * 13);
      const month = i < 3 ? 10 : 11;
      const amount = Math.round(base * (1 + rnd() * 0.5) * 100) / 100;
      events.push([acct, 'deposit', amount, `1947-${month}-${String(day).padStart(2, '0')} ${String(9 + Math.floor(rnd() * 7)).padStart(2, '0')}:${String(Math.floor(rnd() * 60)).padStart(2, '0')}:00`, 'payroll']);
    }
    for (let i = 0; i < nWd; i += 1) {
      const day = 1 + Math.floor(rnd() * 13);
      const month = rnd() < 0.5 ? 10 : 11;
      const amount = Math.round(base * (0.3 + rnd() * 0.6) * 100) / 100;
      events.push([acct, 'withdrawal', amount, `1947-${month}-${String(day).padStart(2, '0')} ${String(10 + Math.floor(rnd() * 7)).padStart(2, '0')}:${String(Math.floor(rnd() * 60)).padStart(2, '0')}:00`, 'cash']);
    }
  });
  // The badge job pays out.
  events.push([8, 'deposit', 2500.0, '1947-11-11 10:30:00', 'cash deposit']);
  // Harbor Holdings pays The Ledger's people (sender row + receiver row).
  const payouts = [
    [7, 1200.0, '1947-11-02 23:10:00'],
    [3, 4000.0, '1947-11-05 23:40:00'],
    [8, 800.0, '1947-11-09 23:05:00'],
    [7, 1500.0, '1947-11-12 23:30:00'],
    [3, 5200.0, '1947-11-12 23:45:00'],
    [8, 1000.0, '1947-11-13 00:15:00'],
  ];
  payouts.forEach(([to, amt, at]) => {
    events.push([6, 'transfer_out', amt, at, 'L.']);
    events.push([to, 'transfer_in', amt, at, 'L.']);
  });
  // Make the timestamps strictly increasing per account so window functions have a clean order.
  events.forEach((e) => {
    const [d, t] = e[3].split(' ');
    const [y, m, dd] = d.split('-');
    e[3] = `${y}-${m.padStart(2, '0')}-${dd} ${t}`;
  });
  events.sort((a, b) => (a[3] < b[3] ? -1 : a[3] > b[3] ? 1 : a[0] - b[0]));
  const seen = new Set();
  events.forEach((e) => {
    while (seen.has(`${e[0]}|${e[3]}`)) {
      const [d, t] = e[3].split(' ');
      const [h, mi] = t.split(':').map(Number);
      const next = h * 60 + mi + 1;
      e[3] = `${d} ${String(Math.floor(next / 60) % 24).padStart(2, '0')}:${String(next % 60).padStart(2, '0')}:00`;
    }
    seen.add(`${e[0]}|${e[3]}`);
  });
  events.sort((a, b) => (a[3] < b[3] ? -1 : a[3] > b[3] ? 1 : a[0] - b[0]));
  return rows('transactions', ['id', 'account_id', 'txn_type', 'amount', 'txn_at', 'memo'], events.map((e, i) => [i + 1, ...e]));
}

function calls() {
  return rows('phone_calls', ['id', 'caller_id', 'receiver_id', 'called_at', 'duration_sec'], [
    [1, 1, 4, '1947-11-10 08:15:00', 120],
    [2, 3, 5, '1947-11-10 21:30:00', 300],
    [3, 5, 11, '1947-11-11 12:00:00', 60],
    [4, 7, 6, '1947-11-11 02:55:00', 45],
    [5, 6, 3, '1947-11-11 09:10:00', 180],
    [6, 2, 1, '1947-11-11 18:20:00', 240],
    [7, 13, 8, '1947-11-11 23:59:00', 30],
    [8, 14, 4, '1947-11-12 06:30:00', 90],
    [9, 10, 11, '1947-11-12 19:05:00', 150],
    [10, 4, 16, '1947-11-12 20:10:00', 200],
    [11, 7, 9, '1947-11-12 22:05:00', 40],
    [12, 6, 9, '1947-11-12 22:20:00', 35],
    [13, 3, 9, '1947-11-12 22:41:00', 55],
    [14, 16, 7, '1947-11-12 23:15:00', 25],
    [15, 11, 5, '1947-11-13 10:00:00', 120],
    [16, 8, 13, '1947-11-13 11:30:00', 60],
    [17, 9, 3, '1947-11-13 08:00:00', 30],
    [18, 1, 14, '1947-11-13 14:45:00', 100],
    [19, 5, 3, '1947-11-13 22:00:00', 400],
    [20, 3, 9, '1947-11-10 19:00:00', 20],
    [21, 7, 9, '1947-11-09 22:00:00', 15],
  ]);
}

function trams() {
  return rows('tram_tickets', ['id', 'person_id', 'line', 'stop', 'boarded_at'], [
    [1, 4, 'Line 2', 'Harbor', '1947-11-12 21:50:00'],
    [2, 10, 'Line 4', 'Opera House', '1947-11-12 18:30:00'],
    [3, 5, 'Line 4', 'Opera House', '1947-11-12 19:00:00'],
    [4, 12, 'Line 2', 'Depot', '1947-11-12 05:00:00'],
    [5, 1, 'Line 1', 'Harbor', '1947-11-11 07:45:00'],
    [6, 14, 'Line 2', 'Harbor', '1947-11-12 06:00:00'],
    [7, 2, 'Line 3', 'Market', '1947-11-12 08:10:00'],
    [8, 4, 'Line 1', 'Docks', '1947-11-10 07:30:00'],
    [9, 6, 'Line 3', 'Market', '1947-11-13 09:00:00'],
    [10, 3, 'Line 4', 'Opera House', '1947-11-12 19:05:00'],
  ]);
}

function witnesses() {
  return rows('witnesses', ['id', 'person_id', 'case_ref', 'statement'], [
    [1, 10, 'HALE', 'I sang at the opera until midnight.'],
    [2, 4, 'HALE', 'I was at the opera all night, ask anyone.'],
    [3, 11, 'HALE', 'The restaurant was full. I never left the kitchen.'],
    [4, 14, 'HALE', 'Saw a man in a police coat by Pier 9 around ten.'],
    [5, 16, 'HALE', 'Frank left the bar at nine. Said he had a job.'],
    [6, 5, 'HALE', 'I was at the opera all night with Victor.'],
  ]);
}

function permits() {
  return rows('permits', ['id', 'person_id', 'permit_type', 'issued_on', 'approved_by'], [
    [1, 1, 'Dock access', '1946-02-11', 'City Clerk Holm'],
    [2, 3, 'Liquor license', '1945-07-01', 'City Clerk Holm'],
    [3, 6, 'Market stall', '1944-03-15', 'City Clerk Holm'],
    [4, 11, 'Liquor license', '1946-09-30', 'City Clerk Hlom'],
    [5, 14, 'Harbor pilot', '1940-05-05', 'Harbor Office'],
    [6, 4, 'Dock access', '1947-01-20', 'City Clerk Holm'],
    [7, 3, 'Building permit', '1899-12-31', 'L.'],
    [8, 6, 'Import license', '1890-01-01', 'L.'],
    [9, 16, 'Liquor license', '1947-03-03', 'City Clerk Holm'],
    [10, 5, 'Cabaret license', '1946-11-11', 'City Clerk Holm'],
    [11, 7, 'Firearm permit', '1948-02-01', 'L.'],
    [12, 3, 'Dock access', '1947-06-06', 'L.'],
    [13, 2, 'Market stall', '1943-08-08', 'City Clerk Hlom'],
    [14, 6, 'Firearm permit', '1948-05-01', 'L.'],
  ]);
}

function caseFiles() {
  return rows('case_files', ['id', 'title', 'year', 'lead_officer_id', 'suspect_id', 'status'], [
    [1, 'The Pier 9 Fire', 1939, 4, 4, 'unsolved'],
    [2, 'Missing Payroll', 1941, 2, 6, 'closed'],
    [3, 'Opera Box Theft', 1942, 5, 5, 'closed'],
    [4, 'Harbor Holdings Fraud', 1944, 4, 3, 'unsolved'],
    [5, 'The Lantern Murders', 1945, 8, null, 'unsolved'],
    [6, 'Counterfeit Ration Books', 1945, 2, 11, 'closed'],
    [7, 'The Drowned Clerk', 1946, 4, 7, 'unsolved'],
    [8, 'Customs Bribes', 1946, 3, 14, 'closed'],
    [9, 'Stolen Morphine', 1947, 5, 16, 'unsolved'],
    [10, "The Councilman's Ledger", 1947, 4, 3, 'unsolved'],
  ]);
}

function ledger() {
  return rows('ledger_members', ['id', 'alias', 'person_id', 'reports_to'], [
    [1, 'The Architect', null, null],
    [2, 'The Banker', 3, 1],
    [3, 'The Bookkeeper', 6, 1],
    [4, 'The Badge', 7, 1],
    [5, 'The Courier', 4, 4],
    [6, 'The Songbird', 5, 2],
    [7, 'The Barman', 16, 5],
  ]);
}

function telegrams() {
  const t = (o) => JSON.stringify(o);
  return rows('telegrams', ['id', 'sent_at', 'payload'], [
    [1, '1947-11-04 17:00:00', t({ from: 'HARBOR HOLDINGS', to: 'BANKER', code: 'LEDGER', text: 'Council vote moved to Friday. Make it go our way.' })],
    [2, '1947-11-06 09:30:00', t({ from: 'AUNT MAY', to: 'IRIS FONTAINE', code: 'FAMILY', text: 'Break a leg on opening night.' })],
    [3, '1947-11-10 23:50:00', t({ from: 'BADGE', to: 'ARCHITECT', code: 'LEDGER', text: 'Hale\'s badge is in the locker. I can get it.' })],
    [4, '1947-11-11 08:15:00', t({ from: 'ARCHITECT', to: 'BOOKKEEPER', code: 'LEDGER', text: 'Pay the Badge. Cash. No receipt.' })],
    [5, '1947-11-12 12:00:00', t({ from: 'NORTHERN STAR LINES', to: 'LIONEL MARSH', code: 'SHIPPING', text: 'Manifest delayed one day.' })],
    [6, '1947-11-12 21:00:00', t({ from: 'ARCHITECT', to: 'ALL', code: 'LEDGER', text: 'Call me at ten tonight. Use the private line on the Hill.' })],
    [7, '1947-11-13 07:45:00', t({ from: 'ARCHITECT', to: 'BADGE', code: 'LEDGER', text: 'The rookie is asking questions. Keep the cases small.' })],
  ]);
}

function personnel() {
  return rows('personnel_files', ['officer_id', 'note'], [
    [2, 'Reliable. Thirty years on the job. Hates paperwork.'],
    [3, 'Sharp. Too sharp. Keep her on the harbor beat.'],
    [4, 'Asked about Harbor Holdings again. Handle it.'],
    [7, 'Suspended pending review. Review indefinitely postponed.'],
    [12, 'The new rookie. Give them small cases. Watch them. -- H.B.'],
  ]);
}

export function buildSeedSQL() {
  return [
    SCHEMA,
    officers(), evidence(), people(), ships(), cargo(), receipts(), accounts(), transactions(),
    calls(), trams(), witnesses(), permits(), caseFiles(), ledger(), telegrams(), personnel(),
  ].join('\n');
}

// Short descriptions shown in the case-file drawer ("manila folders").
export const TABLE_NOTES = {
  officers: 'Every officer of the Ashgrove Police Department.',
  evidence_log: 'Sign-outs and returns at the precinct evidence locker.',
  people: 'Citizens of Port Ashgrove who turn up in the files.',
  ships: 'Vessels that docked in the harbor this autumn.',
  cargo: 'Customs manifest: every crate unloaded at the docks.',
  receipts: 'Receipts collected from Chinatown Market shops.',
  accounts: 'Bank accounts at the three city banks.',
  transactions: 'Every deposit, withdrawal and transfer.',
  phone_calls: 'The telephone exchange switchboard log.',
  tram_tickets: 'Tram tickets punched by conductors.',
  witnesses: 'Statements taken about the death of Det. Tom Hale.',
  permits: 'City Hall permits and licenses.',
  case_files: 'Old cases from the precinct archive.',
  ledger_members: 'An informant\'s chart of The Ledger\'s ranks.',
  telegrams: 'Intercepted telegrams, stored as JSON.',
  personnel_files: 'Confidential notes on officers. You should not be reading this.',
};
