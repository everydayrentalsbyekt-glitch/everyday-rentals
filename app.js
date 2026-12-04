/* Everyday Rentals by EKT — rental business tracker
 * Data is saved on this device (localStorage). First run loads local-seed.json (converted from the
 * Google Sheet) if it exists; that file is never published. Use More → Backup to move data between devices.
 */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const addDays = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); const t = new Date(y, m - 1, d + n); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const peso = (n) => '₱' + Number(n || 0).toLocaleString('en-PH', { maximumFractionDigits: 2 });
  const fmtDate = (iso) => { if (!iso) return 'No date yet'; const [y, m, d] = iso.split('-').map(Number); return `${MON[m - 1]} ${d}, ${y}`; };
  const fmtLong = (iso) => { if (!iso) return 'No date yet'; const [y, m, d] = iso.split('-').map(Number); return `${DOW[new Date(y, m - 1, d).getDay()]}, ${MONTH[m - 1]} ${d}, ${y}`; };
  const monthKey = (iso) => (iso || '').slice(0, 7);
  const monthName = (mk) => { const [y, m] = mk.split('-').map(Number); return `${MONTH[m - 1]} ${y}`; };
  const shiftMonth = (mk, n) => { const [y, m] = mk.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };

  const EVENT_TYPES = ['Birthday', 'Wedding', 'Baptism', 'Debut', 'Reunion', 'Fiesta', 'Barangay Event', 'Corporate', 'Funeral', 'Other'];
  const SOURCES = ['Messenger', 'Marketplace', 'Facebook Page', 'Referral', 'Repeat client', 'Walk-in', 'Warm lead', 'Other'];
  const MODES = ['Cash', 'GCash', 'Maya', 'Bank Transfer', 'Other'];
  const PAY_TYPES = ['Downpayment', 'Full Payment', 'Balance', 'Partial Payment', 'Extra Fee', 'Other'];
  const DELIVERY = ['Pending', 'Out for Delivery', 'Delivered', 'Picked Up'];
  const STATUS = ['Inquiry', 'Confirmed', 'Cancelled'];
  const EXP_TYPES = ['Supplies', 'New Equipment', 'Transport / Fuel', 'Repairs', 'Food', 'Communication', 'Marketing', 'Other'];

  // ---------- default message templates (placeholders in {curly}) ----------
  // Booking confirmation: price per item ({breakdown}) + terms (Dec 2026).
  const CONFIRM_TEXT = 'Hi po {client}! 🤍\nYour booking with {business} is now officially reserved ✨\n\n📋 BOOKING DETAILS\n• Event Date: {date}\n• Location: {location}\n\n🪑 RENTAL BREAKDOWN\n{breakdown}\n\n💰 Total Amount: {total}\n✅ Down Payment: {paid}\n🧾 Remaining Balance: {balance} (to be settled on the event day)\n\n📌 TERMS & CONDITIONS\n✔ All items are checked and delivered in good condition.\n✔ Rental is valid for the agreed event date and schedule only.\n✔ Kindly handle all rented items with care during use.\n✔ Damaged or missing items may be subject to corresponding charges.\n✔ Pick-up and delivery time will be coordinated accordingly.\n✔ Additional charges may apply for extended use beyond the agreed schedule.\n\nKindly reply “Agreed” once noted po 😊\n\nThank you so much for trusting {business}! 🪑✨';
  const DEFAULT_TEMPLATES = [
    { id: 'inquiry', name: 'First inquiry reply', text: 'Hi po! 🤍\nThank you for messaging {business}.\n\nMay I know po the following details? ✨\n\n📅 Event date\n📍 Location\n🪑 Quantity/items needed\n⏰ Preferred delivery/pick-up time\n🚚 Delivery or Pick-up?\n\nKindly note:\n✔ Free delivery within 2km\n✔ Beyond 2km, delivery fee may apply depending on location\n\nWe’ll check availability and send the quotation right away. Thank you! 🤍' },
    { id: 'available', name: 'Available + rates', text: 'Hi po! 🤍\nYour requested items are available for your event date{dateSuffix}.\n\nHere are our current rates:\n{rates}\n\nWe also offer package rates depending on quantity needed ✨\n\nDelivery fee may vary depending on location. Thank you!' },
    { id: 'confirm', name: 'Booking confirmation', text: CONFIRM_TEXT },
    { id: 'terms', name: 'Terms & rental details', text: '📌 {BUSINESS}\nSimple Terms & Conditions\n\n✔ All tables are checked and delivered in good condition.\n✔ Rental is valid for the agreed event date and schedule only.\n✔ Kindly handle all rented items with care during use.\n✔ Damaged or missing items may be subject to corresponding charges.\n✔ Pick-up and delivery time will be coordinated accordingly.\n✔ Additional charges may apply for extended use beyond the agreed schedule.\n\n📦 RENTAL DETAILS\n\n{itemLines}\n\n💰 TOTAL AMOUNT: {total}\n\n💳 PAYMENT TERMS\n{payment}\n\nKindly acknowledge or reply “Agreed” once noted po 😊\n\nThank you so much for supporting our small business 🤍\nGod bless! 🪑✨' },
    { id: 'reminder', name: 'Balance reminder', text: 'Hi po {client}! 😊 Friendly reminder lang po!\n\n💰 Remaining Balance: {balance}\n📅 Event Date: {date}\n\nPwede pong bayaran on or before delivery day.\n{payment}\n\nExcited na kaming maging parte ng inyong {eventType}! 🎉\n— {business}' },
    { id: 'thanks', name: 'Thank you (after pickup)', text: 'Hi po! 🤍\n\nNakuha na po namin ang rented tables and chairs. Thank you so much for choosing {business} 🪑✨\n\nWe truly appreciate your support to our small business 😊\n\nWe hope to serve you again in your future events and celebrations 🤍\n\nIf ever po na mangailangan ulit kayo for future events or gatherings, feel free to message us anytime 😊\n\nGod bless po! 🙏🏻' },
    { id: 'cancel', name: 'Cancellation policy', text: 'Hi po {client}.\n\nRegarding cancellation, ito po ang aming policy:\n\n❌ CANCELLATION POLICY:\n• Ang downpayment ay non-refundable kapag confirmed na.\n• Pwedeng i-reschedule subject to availability.\n• Para sa rescheduling, mag-message po at least 3 days before.\n\nKung gusto ninyong i-reschedule, just let us know! 🙏\nLagi kaming handang tumulong.\n\n— {business}' },
  ];
  const DEFAULT_RULES = `BOOKING RULES
✔ Check the Calendar before confirming — make sure there are enough chairs and tables for that date.
✔ Downpayment = confirmed booking. No DP received = date NOT reserved.
✔ Use the booking ID format (EKT-001, EKT-002…). The app numbers new bookings for you.

DELIVERY & PICKUP
✔ Within 2km — free delivery. Beyond 2km — agree on the delivery fee at booking (fuel & distance).
✔ Arrive 1–2 hours before the event starts. Account for traffic and loading.
✔ Set the pickup schedule during booking — same day or next day.
✔ Client or a representative must be present for delivery AND pickup.

DAMAGE & LOSS
✔ Photo all items before delivery — proof in case of disputes.
✔ All items from delivery to pickup are the client's responsibility.
✔ Replacement costs: see More → Inventory.
✔ Inspect everything on pickup. Document damage right away with photos.

PAYMENT RULES
✔ Accepted: Cash, GCash, Maya.
✔ Collect the remaining balance on or before delivery day.
✔ Always send a payment confirmation message. Screenshot = receipt.
✔ Record every payment in the app right after receiving it. Don't rely on memory.`;

  const EMPTY = () => ({
    version: 1,
    settings: { businessName: 'Everyday Rentals by EKT', area: '', owners: '', paymentDetails: '', idPrefix: 'EKT-', nextNo: 1, lowStockAt: 10 },
    items: [
      { id: 'chair', name: 'Monoblock Chair', short: 'Chairs', price: 15, owned: 0, damaged: 0, capital: 0, replacement: 0 },
      { id: 't4', name: '4ft Folding Table', short: '4ft Table', price: 130, owned: 0, damaged: 0, capital: 0, replacement: 0 },
      { id: 't6', name: '6ft Folding Table', short: '6ft Table', price: 170, owned: 0, damaged: 0, capital: 0, replacement: 0 },
    ],
    packages: [], bookings: [], expenses: [],
  });

  // ---------- line icons (one consistent style) ----------
  const ICONS = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    calc: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7.5h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 15.5h.01M12 15.5h.01M15.5 15.5h.01"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><path d="M15.5 5.2a3 3 0 0 1 0 5.6M17.5 14.3c1.6.6 2.6 2.1 3 4.7"/>',
    truck: '<path d="M3 6.5h11v9H3zM14 9.5h3.6l3 3.2v2.8H14"/><circle cx="7" cy="17" r="1.8"/><circle cx="17" cy="17" r="1.8"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
    alert: '<path d="M12 4l9 15.5H3z"/><path d="M12 10v4M12 17h.01"/>',
    wallet: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M16 12.5h2M3 9.5h18"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    tag: '<path d="M3.5 12.5V4.5h8l9 9-8 8z"/><circle cx="8" cy="9" r="1.4"/>',
    box: '<path d="M3.5 7.5L12 3.5l8.5 4v9L12 20.5l-8.5-4z"/><path d="M3.5 7.5L12 11.5l8.5-4M12 11.5v9"/>',
    chat: '<path d="M4 5.5h16v10H9.5L5 19.5v-4H4z"/>',
    pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>',
    save: '<path d="M5 3.5h11l3.5 3.5v13.5H5z"/><path d="M8 3.5v5h7v-5M8 20.5v-6h8v6"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    chev: '<path d="M9 5l7 7-7 7"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1.5 1.5 0 0 1-1.6 1.5C10.5 20 4 13.5 3.5 5.6A1.5 1.5 0 0 1 5 4z"/>',
    book: '<path d="M5 4.5h10.5l3.5 3.5v12H5z"/><path d="M9 11h6M9 15h6"/>',
    chair: '<path d="M7 3.5v9h10v-9M7 12.5v8M17 12.5v8M7 16.5h10"/>',
    cloud: '<path d="M7 18.5h10.5a4 4 0 0 0 .6-8 6 6 0 0 0-11.6 1.2A3.4 3.4 0 0 0 7 18.5z"/>',
  };
  const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

  // item groups (for the booking form, stock and price list)
  const GROUPS = [
    { id: 'main', name: 'Chairs & tables', ico: '🪑' },
    { id: 'covers', name: 'Covers', ico: '🧺' },
    { id: 'kids', name: 'Kids table', ico: '🧸' },
    { id: 'bunny', name: 'Bunny chairs (kids)', ico: '🐰' },
    { id: 'kidscover', name: 'Disposable kids table covers', ico: '🎀' },
    { id: 'other', name: 'Other items', ico: '📦' },
  ];
  const groupOf = (it) => it.group || ({ chair: 'main', t4: 'main', t6: 'main', cc: 'covers', c4: 'covers', c6: 'covers' }[it.id]) || 'other';
  const COLORS = { Pink: '#f08fb4', Purple: '#a98bdc', Yellow: '#f4cf4f', Blue: '#6fb3e8', Green: '#7cc68a', Orange: '#f59a52', White: '#ffffff' };
  // Dec 2026 stock update: 4ft tables → 4, 6ft → 5, plus the kids party items
  function migrateItems(d) {
    if (Number(d.invV || 0) >= 3) return;
    const has = (id) => d.items.some((i) => i.id === id);
    const t4 = d.items.find((i) => i.id === 't4'); if (t4) t4.owned = Math.max(4, Number(t4.owned || 0));
    const t6 = d.items.find((i) => i.id === 't6'); if (t6) t6.owned = Math.max(5, Number(t6.owned || 0));
    const add = (it) => { if (!has(it.id)) d.items.push({ damaged: 0, capital: 0, replacement: 0, ...it }); };
    add({ id: 'kfeet', name: 'Adjustable Kids Table Feet (for 4ft)', short: 'Kids table feet', price: 0, owned: 2, group: 'kids', hint: 'Turns a 4ft table into a kids table — add a 4ft table too' });
    for (const c of ['Pink', 'Purple', 'Yellow', 'Blue', 'Green', 'Orange']) add({ id: 'bunny_' + c.toLowerCase(), name: `Bunny Chair – ${c}`, short: `Bunny ${c}`, color: c, price: 0, owned: 5, group: 'bunny' });
    for (const c of ['Pink', 'White', 'Blue']) add({ id: 'dc_' + c.toLowerCase(), name: `Disposable Kids Table Cover – ${c}`, short: `Kids Cover ${c}`, color: c, price: 35, owned: 0, consumable: true, group: 'kidscover' });
    d.invV = 3;
  }
  const DEFAULT_ZONES = [{ name: 'Within 2 km', fee: 0 }, { name: '2–5 km', fee: 50 }, { name: '5–10 km', fee: 100 }, { name: 'Beyond 10 km', fee: 150 }];
  function migrateV4(d) {
    if (Number(d.invV || 0) >= 4) return;
    if (!d.packages.some((p) => p.id === 'kidsset')) d.packages.push({ id: 'kidsset', name: 'Kids Party Set', price: 0, active: false,
      items: { t4: 1, kfeet: 1 }, groups: { bunny: 6, kidscover: 1 } });
    d.settings.zones = d.settings.zones || DEFAULT_ZONES.map((z) => ({ ...z }));
    d.invV = 4;
  }
  function migrateV5(d) { // prices from the official price list poster
    if (Number(d.invV || 0) >= 5) return;
    const set = (id, price) => { const it = d.items.find((i) => i.id === id); if (it) it.price = price; };
    set('chair', 15); set('t4', 130); set('t6', 170); set('cc', 10); set('c4', 30); set('c6', 35);
    for (const it of d.items) {
      if (it.group === 'bunny') { it.price = 20; if (it.color === 'Purple') it.alias = 'Violet'; }
      if (it.group === 'kidscover') it.price = 50;
      if (it.id === 'kfeet') { it.price = 0; it.noCharge = true; it.hint = 'Included with the kids table — add a 4ft table too'; }
    }
    const k = d.packages.find((x) => x.id === 'kidsset');
    if (k) Object.assign(k, { name: 'Kids Set', price: 250, active: true, items: { t4: 1, kfeet: 1 }, groups: { bunny: 6 } });
    d.invV = 5;
  }
  const dot = (it) => it.color ? `<i class="cdot" style="background:${COLORS[it.color] || it.color}"></i>` : '';
  const grouped = (items) => GROUPS.map((g) => ({ g, items: items.filter((it) => groupOf(it) === g.id) })).filter((x) => x.items.length);

  // ---------- storage ----------
  const KEY = 'ekt:data';
  let data;
  function normalize(d) {
    d.settings = { ...EMPTY().settings, ...(d.settings || {}) };
    d.templates = d.templates && d.templates.length ? d.templates : DEFAULT_TEMPLATES.map((t) => ({ ...t }));
    d.rules = d.rules || DEFAULT_RULES;
    d.items = d.items || []; d.packages = d.packages || []; d.bookings = d.bookings || []; d.expenses = d.expenses || [];
    for (const b of d.bookings) {
      b.id = b.id || uid(); b.items = b.items || {}; b.payments = (b.payments || []).map((p) => ({ id: p.id || uid(), ...p }));
      b.status = b.status || 'Confirmed'; b.delivery = b.delivery || 'Pending';
    }
    for (const x of d.expenses) x.id = x.id || uid();
    migrateItems(d);
    migrateV4(d);
    migrateV5(d);
    if ((d.tplV || 0) < 1) { const c = d.templates.find((t) => t.id === 'confirm'); if (c) c.text = CONFIRM_TEXT; else d.templates.push({ id: 'confirm', name: 'Booking confirmation', text: CONFIRM_TEXT }); d.tplV = 1; }
    for (const p of d.packages) p.groups = p.groups || {};
    return d;
  }
  async function load() {
    const saved = localStorage.getItem(KEY);
    if (saved) { data = normalize(JSON.parse(saved)); return; }
    try {
      const r = await fetch('local-seed.json', { cache: 'no-store' });
      if (r.ok) { data = normalize(await r.json()); save(false); toast('Loaded your bookings from the Google Sheet ✓'); return; }
    } catch { /* no seed file */ }
    data = normalize(EMPTY());
  }
  function save(rerender = true) {
    data.savedAt = new Date().toISOString();
    stamp(data);
    localStorage.setItem(KEY, JSON.stringify(data));
    if (rerender) render();
    if (syncCfg()) { clearTimeout(syncTimer); syncTimer = setTimeout(sync, 1200); }
  }

  // ---------- cloud sync: phone ↔ laptop through a PRIVATE GitHub repo ----------
  // Each booking/expense carries `u` (last changed). Settings, items, packages etc. move together (`metaU`).
  // Deleted records leave a tombstone in `deleted` so they don't come back from the other device.
  const SYNC_KEY = 'ekt:sync', SIG_KEY = 'ekt:sigs';
  const SYNC_REPO = 'everydayrentalsbyekt-glitch/everyday-rentals-data';
  const META = ['settings', 'items', 'packages', 'templates', 'rules', 'prep', 'lastBackup', 'invV', 'tplV', 'version'];
  let syncTimer, syncing = false, syncAgain = false, syncState = 'off';
  const syncCfg = () => { try { return JSON.parse(localStorage.getItem(SYNC_KEY)) || null; } catch { return null; } };
  const recSig = (r) => { const { u, ...x } = r; return JSON.stringify(x); };
  const metaSig = (d) => JSON.stringify(META.map((k) => (k === 'settings' ? { ...(d.settings || {}), nextNo: 0 } : d[k] ?? null)));
  function stamp(d, quiet = false) {
    let sigs = null; try { sigs = JSON.parse(localStorage.getItem(SIG_KEY)); } catch { /* none */ }
    const first = quiet || !sigs; sigs = sigs || { r: {}, m: '' };
    const now = Date.now(); const seen = {};
    d.deleted = d.deleted || {};
    for (const r of [...d.bookings, ...d.expenses]) { const sg = recSig(r); seen[r.id] = sg; if (!first && sigs.r[r.id] !== sg) r.u = now; }
    if (!first) for (const id of Object.keys(sigs.r)) if (!(id in seen)) d.deleted[id] = now;
    const ms = metaSig(d); if (!first && sigs.m !== ms) d.metaU = now;
    localStorage.setItem(SIG_KEY, JSON.stringify({ r: seen, m: ms }));
  }
  function mergeDocs(local, remote) {
    const del = { ...(remote.deleted || {}) };
    for (const [k, v] of Object.entries(local.deleted || {})) del[k] = Math.max(del[k] || 0, v);
    const mergeList = (L = [], R = []) => {
      const lm = new Map(L.map((r) => [r.id, r])); const rm = new Map(R.map((r) => [r.id, r]));
      const out = [];
      for (const id of new Set([...lm.keys(), ...rm.keys()])) {
        const l = lm.get(id), r = rm.get(id);
        let w = l || r;
        if (l && r && (r.u || 0) > (l.u || 0)) { for (const k of Object.keys(l)) delete l[k]; Object.assign(l, JSON.parse(JSON.stringify(r))); w = l; }
        if (del[id] && del[id] >= (w.u || 0)) continue;
        out.push(w);
      }
      return out;
    };
    const m = local;
    const fromRemote = (remote.metaU || 0) > (local.metaU || 0) || (!local.metaU && !(local.bookings || []).length);
    if (fromRemote) for (const k of META) if (k in remote) m[k] = JSON.parse(JSON.stringify(remote[k]));
    m.metaU = Math.max(local.metaU || 0, remote.metaU || 0);
    m.bookings = mergeList(local.bookings, remote.bookings);
    m.expenses = mergeList(local.expenses, remote.expenses);
    m.deleted = del;
    m.settings.nextNo = Math.max(Number(m.settings.nextNo || 1), Number((remote.settings || {}).nextNo || 1), ...m.bookings.map((b) => Number(String(b.code || '').replace(/\D/g, '')) + 1 || 1));
    // two devices made a booking at the same time → same number: the newer one gets the next number
    const seenCodes = new Map();
    for (const b of [...m.bookings].sort((x, y) => (x.createdAt || 0) - (y.createdAt || 0) || String(x.id).localeCompare(String(y.id)))) {
      if (!seenCodes.has(b.code)) { seenCodes.set(b.code, b); continue; }
      b.code = `${m.settings.idPrefix || ''}${String(m.settings.nextNo).padStart(3, '0')}`; m.settings.nextNo += 1; b.u = Date.now();
      seenCodes.set(b.code, b);
    }
    return m;
  }
  const b64enc = (str) => btoa(unescape(encodeURIComponent(str)));
  const b64dec = (b) => decodeURIComponent(escape(atob(b.replace(/\s/g, ''))));
  const docJSON = (d) => JSON.stringify({ ...d, savedAt: undefined });
  const ghFile = (cfg, method = 'GET', body) => fetch(`https://api.github.com/repos/${cfg.repo}/contents/data.json`, {
    method, cache: 'no-store', body: body && JSON.stringify(body),
    headers: { Authorization: `Bearer ${cfg.token}`, Accept: 'application/vnd.github+json' } });
  const deviceName = () => /iPhone/.test(navigator.userAgent) ? 'iPhone' : /iPad/.test(navigator.userAgent) ? 'iPad' : /Android/.test(navigator.userAgent) ? 'Android phone' : /Mac/.test(navigator.userAgent) ? 'MacBook' : 'computer';
  function setSync(st) {
    syncState = st; const el = $('#syncPill'); if (!el) return;
    const cfg = syncCfg();
    const txt = { off: 'Sync off', busy: 'Syncing…', ok: 'Synced', offline: 'Offline', err: 'Sync problem', key: 'Key needed' }[st];
    el.className = `sync-pill s-${st}`; el.querySelector('span').textContent = txt;
    el.title = st === 'ok' && cfg && cfg.last ? `Last synced ${new Date(cfg.last).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' })}` : txt;
  }
  async function sync() {
    const cfg = syncCfg(); if (!cfg) { setSync('off'); return false; }
    if (syncing) { syncAgain = true; return true; }
    syncing = true; setSync('busy');
    let ok = false;
    try {
      for (let attempt = 0; attempt < 4 && !ok; attempt++) {
        const r = await ghFile(cfg);
        let remote = null, sha;
        if (r.status === 200) { const j = await r.json(); sha = j.sha; remote = JSON.parse(b64dec(j.content)); }
        else if (r.status === 401 || r.status === 403) throw new Error('key');
        else if (r.status !== 404) throw new Error('http');
        const before = docJSON(data);
        if (remote) { data = normalize(mergeDocs(data, remote)); }
        stamp(data, true); localStorage.setItem(KEY, JSON.stringify(data));
        const out = docJSON(data);
        if (out !== before) render();
        if (remote && docJSON(remote) === out) { ok = true; break; }
        const put = await ghFile(cfg, 'PUT', { message: `Update from ${deviceName()}`, content: b64enc(out), ...(sha ? { sha } : {}) });
        if (put.ok) ok = true;
        else if (put.status === 401 || put.status === 403) throw new Error('key');
        else if (put.status !== 409 && put.status !== 422) throw new Error('http');
      }
      if (ok) { cfg.last = Date.now(); localStorage.setItem(SYNC_KEY, JSON.stringify(cfg)); }
      setSync(ok ? 'ok' : 'err');
    } catch (e) {
      setSync(e.message === 'key' ? 'key' : navigator.onLine === false || e instanceof TypeError ? 'offline' : 'err');
    }
    syncing = false;
    if (syncAgain) { syncAgain = false; return sync(); }
    return ok;
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && syncCfg()) sync(); });
  window.addEventListener('online', () => { if (syncCfg()) sync(); });
  setInterval(() => { if (document.visibilityState === 'visible' && syncCfg() && !dlg.open) sync(); }, 45000);
  function openSync() {
    const cfg = syncCfg();
    if (!cfg) {
      sheet('Sync phone ↔ laptop', `<div class="sec">
        <p class="small" style="margin:0">Connect this device and every booking, payment and expense you record here shows up on your other devices automatically. Your data is kept in a <b>private</b> place on your GitHub account — no one else can see it.</p>
        <label>GitHub key <input id="syKey" type="password" autocomplete="off" placeholder="Paste your key (starts with gho_ or ghp_)"></label>
        <p class="muted small" style="margin:0">Use the same key on your phone and your MacBook. Keep it secret — it unlocks your GitHub account.</p></div>
        <div class="sec"><h4>What happens when you connect</h4><p class="small" style="margin:0">Bookings on this device and in the cloud are combined — nothing is deleted. Receipt photos stay on the device that took them.</p></div>`,
        `<button class="btn alt" data-close>Cancel</button><button class="btn" id="syGo">Connect</button>`);
      $('#syGo').addEventListener('click', async () => {
        const token = $('#syKey').value.trim(); if (!token) { toast('Paste your GitHub key first'); return; }
        $('#syGo').disabled = true; $('#syGo').textContent = 'Checking…';
        try {
          const r = await fetch(`https://api.github.com/repos/${SYNC_REPO}`, { cache: 'no-store', headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' } });
          if (r.status !== 200) throw new Error(r.status === 401 ? 'That key did not work. Check you copied all of it.' : 'This key cannot open the private data storage.');
          const j = await r.json(); if (!j.permissions || !j.permissions.push) throw new Error('This key can only read, not save. Use the full key.');
        } catch (e) { toast(e.message.includes('fetch') ? 'No internet connection' : e.message, 4200); $('#syGo').disabled = false; $('#syGo').textContent = 'Connect'; return; }
        localStorage.setItem(SYNC_KEY, JSON.stringify({ token, repo: SYNC_REPO }));
        const ok = await sync();
        toast(ok ? `Connected ✓ ${data.bookings.length} bookings synced` : 'Connected, but the first sync failed — it will retry', 3500);
        openSync();
      });
    } else {
      sheet('Sync phone ↔ laptop', `<div class="sec">
        <div class="between"><b>${{ ok: '✓ Synced', busy: 'Syncing…', offline: 'Offline — will sync when back online', err: 'Sync problem — will retry', key: 'Key no longer works', off: '—' }[syncState]}</b>
          <span class="pill ${syncState === 'ok' ? 'p-paid' : syncState === 'key' || syncState === 'err' ? 'p-unpaid' : 'p-info'}">${esc(deviceName())}</span></div>
        <p class="small muted" style="margin:0">${cfg.last ? `Last synced ${new Date(cfg.last).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' })}` : 'Not synced yet'} · ${data.bookings.length} bookings · ${data.expenses.length} expenses</p>
        <p class="small" style="margin:0">Changes sync by themselves a moment after you save, when you open the app, and every minute while it's open.</p>
        <button class="btn" id="syNow">Sync now</button></div>
        <div class="sec"><h4>This device</h4><p class="small muted" style="margin:0">Disconnecting keeps the data on this device but stops syncing.</p>
        <button class="btn danger" id="syOff">Disconnect this device</button></div>`,
        `<button class="btn alt" data-close>Close</button>`);
      $('#syNow').addEventListener('click', async () => { $('#syNow').textContent = 'Syncing…'; const ok = await sync(); toast(ok ? 'Synced ✓' : 'Could not sync — check the internet'); openSync(); });
      $('#syOff').addEventListener('click', () => { if (!confirm('Stop syncing on this device?')) return; localStorage.removeItem(SYNC_KEY); setSync('off'); openSync(); });
    }
  }

  function toast(msg, ms = 2600) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), ms);
  }

  // ---------- booking math ----------
  const itemById = (id) => data.items.find((i) => i.id === id);
  const pkgById = (id) => data.packages.find((p) => p.id === id);
  function subtotal(b) {
    const pkg = b.packageId && pkgById(b.packageId);
    const left = { ...((pkg && pkg.groups) || {}) }; // e.g. 6 bunny chairs of any colour
    let s = 0;
    for (const it of data.items) {
      let q = Number(b.items[it.id] || 0);
      q = Math.max(0, q - (pkg ? Number(pkg.items[it.id] || 0) : 0));
      const g = groupOf(it);
      if (left[g] > 0 && q > 0) { const use = Math.min(q, left[g]); q -= use; left[g] -= use; }
      s += q * Number(it.price || 0);
    }
    return s + (pkg ? Number(pkg.price || 0) : 0);
  }
  const total = (b) => b.status === 'Cancelled' ? Number(b.damageCharge || 0) : Math.max(0, subtotal(b) + Number(b.deliveryFee || 0) + Number(b.damageCharge || 0) - Number(b.discount || 0));
  const paid = (b) => b.payments.reduce((s, p) => s + Number(p.amount || 0), 0);
  const balance = (b) => Math.max(0, total(b) - paid(b));
  function payStatus(b) {
    if (b.status === 'Cancelled') return 'Cancelled';
    const t = total(b), p = paid(b);
    if (t > 0 && p >= t) return 'Paid';
    if (p > 0) return 'Partial';
    return 'Unpaid';
  }
  const PILL = { Paid: 'p-paid', Partial: 'p-partial', Unpaid: 'p-unpaid', Cancelled: 'p-cancel' };
  const itemsText = (b) => data.items.filter((it) => Number(b.items[it.id] || 0) > 0).map((it) => `${b.items[it.id]} ${it.short || it.name}`).join(', ') || 'No items yet';
  const active = (b) => b.status !== 'Cancelled';
  // How many of an item are already out on a date (other bookings), and what's left.
  const endDate = (b) => (b.returnDate && b.returnDate > b.eventDate ? b.returnDate : b.eventDate);
  const outOn = (b, date) => b.eventDate && b.eventDate <= date && date <= endDate(b);
  const usedOn = (itemId, date, exceptId) => data.bookings
    .filter((b) => active(b) && b.id !== exceptId && outOn(b, date))
    .reduce((s, b) => s + Number(b.items[itemId] || 0), 0);
  // disposables: owned = total bought; every active booking uses some up (any date)
  const coversLeft = (it, exceptId) => Number(it.owned || 0) - data.bookings.filter((b) => active(b) && b.id !== exceptId).reduce((s, b) => s + Number(b.items[it.id] || 0), 0);
  const availableOn = (it, date, exceptId) => it.consumable ? coversLeft(it, exceptId) : Number(it.owned || 0) - Number(it.damaged || 0) - (date ? usedOn(it.id, date, exceptId) : 0);
  function overbooked(date) {
    return data.items.filter((it) => !it.consumable && availableOn(it, date) < 0);
  }
  // grouped +/- rows for the booking form and quick quote; kids groups fold away when empty
  function qtyRows(items, attr) {
    return grouped(data.items).map(({ g, items: list }) => {
      const used = list.some((it) => Number(items[it.id] || 0) > 0);
      const fold = ['kids', 'bunny', 'kidscover'].includes(g.id);
      const rows = list.map((it) => `<div class="qty" data-item="${esc(it.id)}"><div class="nm"><b>${dot(it)}${esc(fold && it.color ? it.color : it.name)}</b><span class="av"></span></div>
        <div class="step"><button type="button" data-d="-1">−</button><input type="number" min="0" inputmode="numeric" ${attr(it)} value="${Number(items[it.id] || 0)}"><button type="button" data-d="1">+</button></div></div>`).join('');
      return fold ? `<details class="qgroup" ${used ? 'open' : ''}><summary>${esc(g.name)}<span>${list.length} item${list.length > 1 ? 's' : ''}</span></summary>${rows}</details>`
        : `<div class="qgroup"><div class="qhead">${esc(g.name)}</div>${rows}</div>`;
    }).join('');
  }
  function avText(it, date, exceptId, want) {
    const price = Number(it.price) ? `${peso(it.price)} each` : it.noCharge ? 'Free with the kids table' : '⚠️ set a price (More → Prices)';
    if (it.consumable) { const l = coversLeft(it, exceptId); return `${price} · ${l} left in stock${want > l ? ' — NOT ENOUGH, buy more' : ''}`; }
    const av = availableOn(it, date, exceptId);
    return `${price} · ${date ? `${av} free that day` : `${Number(it.owned || 0) - Number(it.damaged || 0)} owned`}${want > av && date ? ' — NOT ENOUGH' : ''}${it.hint && want ? ` · ${it.hint}` : ''}`;
  }
  function stockList(date) {
    const items = data.items.filter((it) => !it.consumable);
    const row = (name, a, owned, extra = '') => {
      const pct = owned ? Math.max(0, Math.min(100, (a / owned) * 100)) : 0;
      return `<div class="srow ${a <= 0 ? 'out' : pct < 34 ? 'low' : ''}"><span class="sn">${name}</span><span class="sbar"><i style="width:${pct}%"></i></span><b>${a}<small>/${owned}</small></b>${extra}</div>`;
    };
    const plain = items.filter((it) => groupOf(it) !== 'bunny').map((it) => row(esc(it.short || it.name), availableOn(it, date), Number(it.owned || 0) - Number(it.damaged || 0))).join('');
    const bun = items.filter((it) => groupOf(it) === 'bunny');
    const bunRow = bun.length ? row('Bunny chairs', bun.reduce((s, it) => s + availableOn(it, date), 0), bun.reduce((s, it) => s + Number(it.owned || 0) - Number(it.damaged || 0), 0),
      `<div class="sdots">${bun.map((it) => `<span>${dot(it)}${availableOn(it, date)}</span>`).join('')}</div>`) : '';
    const dc = data.items.filter((it) => it.consumable);
    const dcRow = dc.length ? row('Disposable covers', dc.reduce((s, it) => s + coversLeft(it), 0), dc.reduce((s, it) => s + Number(it.owned || 0), 0),
      `<div class="sdots">${dc.map((it) => `<span>${dot(it)}${coversLeft(it)}</span>`).join('')}</div>`) : '';
    return `<div class="slist">${plain}${bunRow}${dcRow}</div>`;
  }
  function stockTiles(date) {
    const low = Number(data.settings.lowStockAt || 10);
    return grouped(data.items.filter((it) => !it.consumable)).map(({ g, items }) => `<div class="sgroup"><div class="slabel">${g.ico} ${esc(g.name)}</div><div class="stock">${items.map((it) => {
      const a = availableOn(it, date);
      return `<div class="${a <= 0 ? 'out' : a < Math.min(low, it.owned) && g.id === 'main' ? 'low' : ''}"><b>${a}</b><span>${dot(it)}${esc(it.color && g.id === 'bunny' ? it.color : it.short || it.name)}</span></div>`;
    }).join('')}</div></div>`).join('');
  }
  const nextCode = () => `${data.settings.idPrefix || ''}${String(data.settings.nextNo || 1).padStart(3, '0')}`;

  // ---------- navigation ----------
  let tab = 'home';
  let bFilter = 'upcoming';
  let bQuery = '';
  let calMonth = monthKey(todayISO());
  let calSel = todayISO();
  let moneyMonth = monthKey(todayISO());
  let moneySeg = 'summary';
  let moneyAll = false;

  function go(t) {
    tab = t;
    $$('.tabbar button').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
    $('#pageTitle').textContent = { home: 'Home', bookings: 'Bookings', calendar: 'Calendar', money: 'Money', more: 'More' }[t];
    window.scrollTo(0, 0);
    render();
  }
  function render() {
    $('#bizName').textContent = (data.settings.businessName || 'Everyday Rentals by EKT').replace(/\s+by\s+EKT\s*$/i, '');
    ({ home: renderHome, bookings: renderBookings, calendar: renderCalendar, money: renderMoney, more: renderMore })[tab]();
  }

  // ---------- shared bits ----------
  function dateTile(b) {
    if (!b.eventDate) return '<div class="dtile none"><div class="m">DATE</div><div class="d">?</div><div class="w">add</div></div>';
    const [y, m, d] = b.eventDate.split('-').map(Number);
    const past = b.eventDate < todayISO();
    return `<div class="dtile ${past ? 'past' : ''}"><div class="m">${MON[m - 1].toUpperCase()}</div><div class="d">${d}</div><div class="w">${DOW[new Date(y, m - 1, d).getDay()]}</div></div>`;
  }
  function bookingCard(b) {
    const ps = payStatus(b);
    const tags = [`<span class="pill ${PILL[ps]}">${ps}${ps === 'Partial' || ps === 'Unpaid' ? ' · ' + peso(balance(b)) + ' due' : ''}</span>`];
    if (b.status === 'Inquiry') tags.push('<span class="pill p-violet">Inquiry</span>');
    if (b.status !== 'Cancelled') tags.push(`<span class="pill p-info">${esc(b.delivery)}</span>`);
    if (b.dateEstimated) tags.push('<span class="pill p-gold">Check date</span>');
    if (b.eventDate && active(b) && overbooked(b.eventDate).length) tags.push('<span class="pill p-unpaid">Not enough stock!</span>');
    return `<button class="bcard ps-${ps.toLowerCase()}" data-open="${esc(b.id)}">${dateTile(b)}
      <div class="bmain"><div class="t"><h3>${esc(b.client || 'No name')}</h3><span class="amt">${peso(total(b))}</span></div>
      <div class="sub">${esc(b.code)} · ${esc(itemsText(b))}</div>
      <div class="sub">${ic('pin', 'tiny')}${esc(b.location || 'No location')}${b.eventType ? ' · ' + esc(b.eventType) : ''}</div>
      <div class="tags">${tags.join('')}</div></div></button>`;
  }
  const kpi = (k, v, s, cls = '', ico = '') => `<div class="kpi ${cls}">${ico ? `<span class="ki">${ico}</span>` : ''}<div class="k">${k}</div><div class="v">${v}</div>${s ? `<div class="s">${s}</div>` : ''}</div>`;
  const monthBar = (mk, id) => `<div class="month-bar">
    <button class="round" data-mstep="-1" data-mbar="${id}" aria-label="Previous month"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
    <h2>${monthName(mk)}</h2>
    <button class="round" data-mstep="1" data-mbar="${id}" aria-label="Next month"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div>`;

  // payments dated in a month (payments without a date count in the event's month)
  const paymentsIn = (mk) => data.bookings.flatMap((b) => b.payments.map((p) => ({ ...p, b })))
    .filter((p) => !mk || monthKey(p.date || p.b.eventDate) === mk);
  const expensesIn = (mk) => data.expenses.filter((x) => !mk || monthKey(x.date) === mk);

  // ---------- HOME ----------
  function renderHome() {
    const t = todayISO();
    const mk = monthKey(t);
    const monthB = data.bookings.filter((b) => active(b) && monthKey(b.eventDate) === mk);
    const sales = monthB.reduce((s, b) => s + total(b), 0);
    const collected = paymentsIn(mk).reduce((s, p) => s + Number(p.amount || 0), 0);
    const spent = expensesIn(mk).reduce((s, x) => s + Number(x.amount || 0), 0);
    const toCollect = data.bookings.filter(active).reduce((s, b) => s + balance(b), 0);
    const upcoming = data.bookings.filter((b) => active(b) && b.eventDate && b.eventDate >= t).sort((a, b) => a.eventDate.localeCompare(b.eventDate));
    const allCollected = paymentsIn('').reduce((s, p) => s + Number(p.amount || 0), 0);
    const capital = data.expenses.reduce((s, x) => s + Number(x.amount || 0), 0);
    const bePct = capital ? Math.min(100, (allCollected / capital) * 100) : 100;

    const todo = [];
    const todoRow = (ic_, html, attrs, tone = '') => `<button class="todo-row ${tone}" ${attrs}><span class="ti">${ic(ic_)}</span><span class="tt">${html}</span>${ic('chev', 'tc')}</button>`;
    const todays = upcoming.filter((b) => b.eventDate === t);
    const tomorrows = upcoming.filter((b) => b.eventDate === addDays(t, 1));
    if (todays.length) todo.push(todoRow('truck', `<b>Event today</b> — ${todays.map((b) => esc(b.client)).join(', ')}. Open the prep list.`, `data-prep="${t}"`));
    if (tomorrows.length) todo.push(todoRow('list', `<b>Prepare for tomorrow</b> — ${tomorrows.map((b) => esc(b.client)).join(', ')}`, `data-prep="${addDays(t, 1)}"`));
    const over = [...new Set(upcoming.filter((b) => overbooked(b.eventDate).length).map((b) => b.eventDate))];
    if (over.length) todo.push(todoRow('alert', `<b>Not enough stock</b> on ${over.map(fmtDate).join(', ')}`, `data-goto="calendar" data-date="${over[0]}"`, 'bad'));
    const overdue = data.bookings.filter((b) => active(b) && b.eventDate && b.eventDate < t && balance(b) > 0);
    if (overdue.length) todo.push(todoRow('wallet', `<b>Collect ${peso(overdue.reduce((s, b) => s + balance(b), 0))}</b> — ${overdue.length} past event${overdue.length > 1 ? 's' : ''} not fully paid`, `data-goto="bookings" data-filter="unpaid"`, 'bad'));
    const noDate = data.bookings.filter((b) => active(b) && (!b.eventDate || b.dateEstimated));
    if (noDate.length) todo.push(todoRow('calendar', `<b>Check ${noDate.length} event date${noDate.length > 1 ? 's' : ''}</b> — missing or estimated from the Google Sheet`, `data-goto="bookings" data-filter="nodate"`));
    const soon = upcoming.filter((b) => b.eventDate <= addDays(t, 3) && balance(b) > 0 && b.eventDate > t);
    for (const b of soon) todo.push(todoRow('chat', `<b>Remind ${esc(b.client)}</b> — ${peso(balance(b))} balance before ${fmtDate(b.eventDate)}`, `data-tpl="reminder" data-bid="${esc(b.id)}"`));
    const deps = data.bookings.filter((b) => Number(b.deposit) && !b.depositReturned && b.delivery === 'Picked Up');
    if (deps.length) todo.push(todoRow('wallet', `<b>Return deposit${deps.length > 1 ? 's' : ''}</b> — ${deps.map((b) => `${esc(b.client)} ${peso(b.deposit)}`).join(', ')}`, `data-open="${esc(deps[0].id)}"`));
    const dcs = data.items.filter((it) => it.consumable);
    if (dcs.length && !dcs.some((it) => Number(it.owned))) todo.push(todoRow('box', '<b>Enter your disposable cover stock</b> — how many of each colour you have', 'data-more="inventory"'));
    else { const lowC = dcs.filter((it) => coversLeft(it) <= 5); if (lowC.length) todo.push(todoRow('box', `<b>Buy more disposable covers</b> — ${lowC.map((it) => `${esc(it.color)} ${Math.max(0, coversLeft(it))} left`).join(', ')}`, 'data-more="inventory"', lowC.some((it) => coversLeft(it) < 0) ? 'bad' : '')); }
    const lb = data.lastBackup ? Math.floor((new Date(t) - new Date(data.lastBackup.slice(0, 10))) / 864e5) : null;
    if (lb === null || lb >= 7) todo.push(todoRow('save', `<b>Make a backup</b> — ${lb === null ? 'no backup yet on this device' : `last one was ${lb} days ago`}`, 'data-more="backup"'));
    const noPrice = data.items.filter((it) => !Number(it.price) && !it.noCharge);
    const pkgNoPrice = data.packages.filter((p) => !Number(p.price));
    if (pkgNoPrice.length) todo.push(todoRow('tag', `<b>Set the package price</b> — ${esc(pkgNoPrice.map((p) => p.name).join(', '))}`, 'data-more="pricing"'));
    if (noPrice.length) todo.push(todoRow('tag', `<b>Set prices</b> — ${esc([...new Set(noPrice.map((it) => groupOf(it) === 'bunny' ? 'Bunny chairs' : it.short || it.name))].join(', '))}`, `data-more="pricing"`));

    const nx = upcoming[0];
    const days = nx ? Math.round((new Date(nx.eventDate) - new Date(t)) / 864e5) : 0;
    const when = !nx ? '' : days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`;
    const nps = nx && payStatus(nx);
    const nextCard = nx ? `<section class="next">
        <div class="nx-top"><span class="nx-when">${when}</span><span class="pill ${PILL[nps]}">${nps === 'Paid' ? 'Paid' : `${peso(balance(nx))} to collect`}</span></div>
        <div class="nx-main">${dateTile(nx)}<div><h3>${esc(nx.client)}</h3>
          <div class="nx-meta">${ic('pin')}${esc(nx.location || 'No address')}</div>
          <div class="nx-meta">${ic('chair')}${esc(itemsText(nx))}</div>
          ${nx.deliveryTime ? `<div class="nx-meta">${ic('clock')}${esc(nx.deliveryTime)}</div>` : ''}</div></div>
        <div class="nx-act"><button class="btn" data-prep="${nx.eventDate}">${ic('list')}Prep list</button><button class="btn alt" data-open="${esc(nx.id)}">Open booking</button></div>
      </section>` : `<section class="next empty-next"><img src="icons/mark.png" alt="" class="empty-art"><div>No upcoming events yet.</div><button class="btn sm" style="margin-top:12px" data-new="">${ic('plus')}Add a booking</button></section>`;

    $('#view').innerHTML = `
      <section class="welcome">
        <img class="mark" src="icons/mark.png" alt="">
        <h2>Hi ${esc((data.settings.owners || '').split(/[,&]/)[0].trim() || 'there')}!</h2>
        <div class="date">${fmtLong(t)}</div>
        <div class="quick">
          <button class="main" data-new="">${ic('plus')}New booking</button>
          <button data-quote="1">${ic('calc')}Quick quote</button>
          <button data-clients="1">${ic('users')}Clients</button>
        </div>
      </section>
      ${dailyCard(t)}
      <h2>Next event</h2>
      ${nextCard}
      ${todo.length ? `<h2>To-do <span class="count">${todo.length}</span></h2><div class="card todo">${todo.join('')}</div>` : ''}
      <h2>${MONTH[Number(mk.slice(5)) - 1]} at a glance</h2>
      <div class="kpis k3">
        ${kpi('Collected', peso(collected), `${monthB.length} booking${monthB.length === 1 ? '' : 's'} this month`, 'k-green')}
        ${kpi('To collect', peso(toCollect), 'all unpaid balances', toCollect ? 'k-red' : '')}
        ${kpi('Profit', peso(collected - spent), `after ${peso(spent)} expenses`, collected - spent < 0 ? 'k-red' : '')}
      </div>
      <div class="card be">
        <div class="between"><span class="be-k">Capital recovered</span><b class="be-v">${Math.floor(bePct)}%</b></div>
        <div class="bar ${bePct >= 100 ? 'done' : ''}"><i style="width:${bePct}%"></i></div>
        <div class="between small muted" style="margin-top:8px"><span>${peso(allCollected)} of ${peso(capital)}</span><span>${allCollected >= capital ? 'Break-even reached 🎉' : `${peso(capital - allCollected)} to go`}</span></div>
      </div>
      <h2>Next 7 days</h2>
      ${weekStrip(t)}
      ${upcoming.length > 1 ? `<h2>Coming up</h2><div class="blist">${upcoming.slice(1, 4).map(bookingCard).join('')}</div>
        ${upcoming.length > 4 ? `<button class="link-btn" data-goto="bookings" data-filter="upcoming">See all ${upcoming.length} upcoming ${ic('chev')}</button>` : ''}` : ''}
      <h2>Stock today</h2>
      <div class="card">${stockList(t)}<button class="link-btn" data-more="inventory">Manage inventory ${ic('chev')}</button></div>`;
  }

  // ---------- daily inspiration (changes every day) ----------
  const QUOTES = [
    'Small steps every day add up to big results.',
    'Every chair delivered is a promise kept.',
    'Your small business is part of someone’s big celebration today.',
    'Consistency beats intensity. Show up again today.',
    'Take care of your clients, and your business will take care of you.',
    'Every booking starts with one kind reply.',
    'Progress, not perfection.',
    'Kaya mo ’yan — one booking at a time.',
    'Done is better than perfect. Keep moving.',
    'Great service is remembered long after the party ends.',
    'Grow slowly, grow surely.',
    'Your effort today is your income tomorrow.',
    'Be the rental they recommend to their friends.',
    'Laban lang! Every small win counts.',
    'Hard work in silence — let the success make the noise.',
    'A satisfied client is the best advertisement.',
    'Dream big, start small, act now.',
    'Discipline is choosing what you want most over what you want now.',
    'Every “thank you” from a client is a reason to keep going.',
    'Clean chairs, on-time delivery, kind words — that’s the brand.',
    'Don’t compare your beginning to someone else’s middle.',
    'The best time to grow was yesterday. The next best time is today.',
    'Treat every event like it’s your own family’s celebration.',
    'Little by little, a little becomes a lot.',
    'Rest if you must, but don’t quit.',
    'Be proud of how far you’ve come, and excited for where you’re going.',
    'Opportunities don’t happen — you create them.',
    'Your business grows when you grow.',
    'Focus on the next right step.',
    'Today’s hustle is tomorrow’s break-even. 💪',
    'Believe in your business — it started with your courage.',
  ];
  const VERSES = [
    ['I can do all things through Christ which strengtheneth me.', 'Philippians 4:13'],
    ['Commit thy works unto the LORD, and thy thoughts shall be established.', 'Proverbs 16:3'],
    ['For I know the thoughts that I think toward you, saith the LORD, thoughts of peace, and not of evil, to give you an expected end.', 'Jeremiah 29:11'],
    ['Trust in the LORD with all thine heart; and lean not unto thine own understanding. In all thy ways acknowledge him, and he shall direct thy paths.', 'Proverbs 3:5–6'],
    ['And whatsoever ye do, do it heartily, as to the Lord, and not unto men.', 'Colossians 3:23'],
    ['Fear thou not; for I am with thee: be not dismayed; for I am thy God: I will strengthen thee; yea, I will help thee.', 'Isaiah 41:10'],
    ['Be strong and of a good courage; be not afraid, neither be thou dismayed: for the LORD thy God is with thee whithersoever thou goest.', 'Joshua 1:9'],
    ['Commit thy way unto the LORD; trust also in him; and he shall bring it to pass.', 'Psalm 37:5'],
    ['Be careful for nothing; but in every thing by prayer and supplication with thanksgiving let your requests be made known unto God.', 'Philippians 4:6'],
    ['But my God shall supply all your need according to his riches in glory by Christ Jesus.', 'Philippians 4:19'],
    ['But seek ye first the kingdom of God, and his righteousness; and all these things shall be added unto you.', 'Matthew 6:33'],
    ['This is the day which the LORD hath made; we will rejoice and be glad in it.', 'Psalm 118:24'],
    ['His compassions fail not. They are new every morning: great is thy faithfulness.', 'Lamentations 3:22–23'],
    ['And let us not be weary in well doing: for in due season we shall reap, if we faint not.', 'Galatians 6:9'],
    ['The thoughts of the diligent tend only to plenteousness.', 'Proverbs 21:5'],
    ['And we know that all things work together for good to them that love God.', 'Romans 8:28'],
    ['The LORD is my shepherd; I shall not want.', 'Psalm 23:1'],
    ['But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary; and they shall walk, and not faint.', 'Isaiah 40:31'],
    ['Come unto me, all ye that labour and are heavy laden, and I will give you rest.', 'Matthew 11:28'],
    ['God is our refuge and strength, a very present help in trouble.', 'Psalm 46:1'],
    ['Casting all your care upon him; for he careth for you.', '1 Peter 5:7'],
    ['Seest thou a man diligent in his business? he shall stand before kings.', 'Proverbs 22:29'],
    ['But thou shalt remember the LORD thy God: for it is he that giveth thee power to get wealth.', 'Deuteronomy 8:18'],
    ['And let the beauty of the LORD our God be upon us: and establish thou the work of our hands upon us.', 'Psalm 90:17'],
    ['Whatsoever thy hand findeth to do, do it with thy might.', 'Ecclesiastes 9:10'],
    ['For who hath despised the day of small things?', 'Zechariah 4:10'],
    ['The LORD bless thee, and keep thee: the LORD make his face shine upon thee, and be gracious unto thee.', 'Numbers 6:24–25'],
    ['Cast thy burden upon the LORD, and he shall sustain thee.', 'Psalm 55:22'],
    ['I will never leave thee, nor forsake thee.', 'Hebrews 13:5'],
    ['He that gathereth by labour shall increase.', 'Proverbs 13:11'],
    ['Delight thyself also in the LORD; and he shall give thee the desires of thine heart.', 'Psalm 37:4'],
  ];
  function dailyCard(t) {
    const [y, m, d] = t.split('-').map(Number);
    const n = Math.floor(Date.UTC(y, m - 1, d) / 864e5);
    const q = QUOTES[n % QUOTES.length];
    const [v, ref] = VERSES[(n * 7 + 3) % VERSES.length];
    return `<section class="daily">
      <div class="dq"><span class="dl">Today’s motivation</span><p>“${esc(q)}”</p></div>
      <div class="dv"><span class="dl">Verse of the day</span><p>${esc(v)}</p><cite>— ${esc(ref)} (KJV)</cite></div>
    </section>`;
  }

  function weekStrip(t) {
    return `<div class="week">${[...Array(7)].map((_, i) => {
      const d = addDays(t, i); const [y, m, dd] = d.split('-').map(Number);
      const bs = data.bookings.filter((b) => active(b) && b.eventDate === d);
      return `<button class="wday ${bs.length ? 'busy' : ''} ${i === 0 ? 'now' : ''}" data-goto="calendar" data-date="${d}">
        <span class="w">${i === 0 ? 'Today' : DOW[new Date(y, m - 1, dd).getDay()]}</span><b>${dd}</b>
        <span class="c">${bs.length ? `${bs.length} event${bs.length > 1 ? 's' : ''}` : 'free'}</span></button>`;
    }).join('')}</div>`;
  }

  // ---------- BOOKINGS ----------
  function renderBookings() {
    const t = todayISO();
    const filters = {
      upcoming: { n: 'Upcoming', f: (b) => active(b) && b.eventDate && b.eventDate >= t },
      unpaid: { n: 'Unpaid', f: (b) => active(b) && balance(b) > 0 },
      nodate: { n: 'Needs date', f: (b) => active(b) && (!b.eventDate || b.dateEstimated) },
      inquiry: { n: 'Inquiries', f: (b) => b.status === 'Inquiry' },
      past: { n: 'Past', f: (b) => active(b) && b.eventDate && b.eventDate < t },
      all: { n: 'All', f: () => true },
      cancelled: { n: 'Cancelled', f: (b) => b.status === 'Cancelled' },
    };
    const q = bQuery.trim().toLowerCase();
    let list = data.bookings.filter(filters[bFilter].f).filter((b) => !q ||
      [b.client, b.code, b.location, b.contact, b.eventType, b.notes].join(' ').toLowerCase().includes(q));
    list.sort((a, b) => bFilter === 'upcoming'
      ? (a.eventDate || '').localeCompare(b.eventDate || '')
      : (b.eventDate || '9999').localeCompare(a.eventDate || '9999') || b.code.localeCompare(a.code));
    $('#view').innerHTML = `
      <div class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
        <input id="bSearch" placeholder="Search client, booking ID, place…" value="${esc(bQuery)}"></div>
      <div class="chips">${Object.entries(filters).map(([k, v]) => `<button class="chip ${bFilter === k ? 'on' : ''}" data-bfilter="${k}">${v.n}<span class="n">${data.bookings.filter(v.f).length}</span></button>`).join('')}</div>
      ${list.length ? `<div class="blist">${list.map(bookingCard).join('')}</div>` : '<div class="empty">No bookings here.</div>'}
      <button class="btn terra block" style="margin-top:16px" data-new="">＋ New booking</button>`;
    const s = $('#bSearch');
    s.addEventListener('input', () => { bQuery = s.value; const pos = s.selectionStart; renderBookings(); const n = $('#bSearch'); n.focus(); n.setSelectionRange(pos, pos); });
  }

  // ---------- CALENDAR ----------
  function renderCalendar() {
    const [y, m] = calMonth.split('-').map(Number);
    const first = new Date(y, m - 1, 1).getDay();
    const days = new Date(y, m, 0).getDate();
    const t = todayISO();
    let cells = '';
    for (let i = 0; i < first; i++) cells += '<div class="day out"></div>';
    for (let d = 1; d <= days; d++) {
      const iso = `${y}-${pad(m)}-${pad(d)}`;
      const bs = data.bookings.filter((b) => active(b) && b.eventDate === iso);
      const cls = [iso === t ? 'today' : '', iso === calSel ? 'sel' : '', bs.length ? 'has' : '', bs.length && overbooked(iso).length ? 'full' : ''].join(' ');
      cells += `<button class="day ${cls}" data-day="${iso}"><span class="n">${d}</span>${bs.slice(0, 3).map((b) => `<span class="ev">${esc(b.client.split(' ')[0] || b.code)}</span>`).join('')}${bs.length > 3 ? `<span class="ev">+${bs.length - 3} more</span>` : ''}</button>`;
    }
    const selB = data.bookings.filter((b) => b.eventDate === calSel).sort((a, b) => a.code.localeCompare(b.code));
    const low = Number(data.settings.lowStockAt || 10);
    $('#view').innerHTML = `
      ${monthBar(calMonth, 'cal')}
      <div class="cal"><div class="cal-head">${DOW.map((d) => `<span>${d}</span>`).join('')}</div><div class="cal-grid">${cells}</div></div>
      <h2>${fmtLong(calSel)}</h2>
      <div class="card"><div class="muted small" style="font-weight:600;margin-bottom:8px">AVAILABLE THIS DAY</div>
        ${stockList(calSel)}</div>
      ${selB.length ? `<div class="blist">${selB.map(bookingCard).join('')}</div>` : '<div class="empty">No bookings on this day.</div>'}
      ${selB.some(active) ? `<button class="btn block" style="margin-top:14px" data-prep="${calSel}">${ic('list')}Prep list for ${fmtDate(calSel)}</button>` : ''}
      <button class="btn terra block" style="margin-top:10px" data-new="${calSel}">＋ New booking on ${fmtDate(calSel)}</button>`;
  }

  // ---------- MONEY ----------
  function renderMoney() {
    const mk = moneyAll ? '' : moneyMonth;
    const head = `<div class="seg">${[['summary', 'Summary'], ['income', 'Income'], ['expenses', 'Expenses']].map(([k, n]) => `<button class="${moneySeg === k ? 'on' : ''}" data-seg="${k}">${n}</button>`).join('')}</div>
      ${moneyAll ? '<div class="month-bar"><h2>All time</h2></div>' : monthBar(moneyMonth, 'money')}
      ${moneyAll ? '' : `<button class="btn alt block" style="margin-top:10px" data-report="1">${ic('book')}Monthly report for ${monthName(moneyMonth)}</button>`}
      <div class="chips"><button class="chip ${!moneyAll ? 'on' : ''}" data-all="0">By month</button><button class="chip ${moneyAll ? 'on' : ''}" data-all="1">All time</button></div>`;
    const pays = paymentsIn(mk);
    const exps = expensesIn(mk).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const collected = pays.reduce((s, p) => s + Number(p.amount || 0), 0);
    const spent = exps.reduce((s, x) => s + Number(x.amount || 0), 0);
    let body = '';
    if (moneySeg === 'summary') {
      const bs = data.bookings.filter((b) => active(b) && (!mk || monthKey(b.eventDate) === mk));
      const rows = data.items.map((it) => { const pcs = bs.reduce((s, b) => s + Number(b.items[it.id] || 0), 0); return { it, pcs, rev: pcs * Number(it.price || 0) }; });
      const fees = bs.reduce((s, b) => s + Number(b.deliveryFee || 0), 0);
      const grand = rows.reduce((s, r) => s + r.rev, 0) + fees;
      const byStatus = ['Paid', 'Partial', 'Unpaid'].map((st) => { const l = bs.filter((b) => payStatus(b) === st); return { st, n: l.length, amt: l.reduce((s, b) => s + (st === 'Paid' ? total(b) : balance(b)), 0) }; });
      body = `
        <div class="kpis">${kpi('Collected', peso(collected), `${pays.length} payments`, 'k-green')}${kpi('Expenses', peso(spent), `${exps.length} entries`, 'k-terra')}${kpi('Net', peso(collected - spent), collected - spent >= 0 ? 'profit' : 'still recovering', collected - spent >= 0 ? 'k-green' : 'k-red')}</div>
        <h2>Income by item</h2>
        <div class="card"><table class="tbl"><thead><tr><th>Item</th><th class="r">Pcs</th><th class="r">Revenue</th><th class="r">%</th></tr></thead><tbody>
          ${rows.map((r) => `<tr><td>${esc(r.it.name)}<div class="muted small">${peso(r.it.price)} each</div></td><td class="r">${r.pcs}</td><td class="r">${peso(r.rev)}</td><td class="r">${grand ? Math.round((r.rev / grand) * 100) : 0}%</td></tr>`).join('')}
          <tr><td>🚚 Delivery fees</td><td class="r">${bs.filter((b) => Number(b.deliveryFee) > 0).length}</td><td class="r">${peso(fees)}</td><td class="r">${grand ? Math.round((fees / grand) * 100) : 0}%</td></tr>
        </tbody><tfoot><tr><td>Total (${bs.length} bookings)</td><td></td><td class="r">${peso(grand)}</td><td></td></tr></tfoot></table>
        <p class="muted small" style="margin:8px 0 0">Item revenue at regular rates. Package discounts show in each booking's total.</p></div>
        <h2>Payment status</h2>
        <div class="card"><table class="tbl"><tbody>${byStatus.map((s) => `<tr><td><span class="pill ${PILL[s.st]}">${s.st}</span></td><td class="r">${s.n} booking${s.n === 1 ? '' : 's'}</td><td class="r">${s.st === 'Paid' ? '' : 'Due '}${peso(s.amt)}</td></tr>`).join('')}</tbody></table>
        <p class="muted small" style="margin:8px 0 0">Average per booking: ${peso(bs.length ? grand / bs.length : 0)}</p></div>`;
    } else if (moneySeg === 'income') {
      const byMode = MODES.map((m) => ({ m, s: pays.filter((p) => (p.mode || 'Other') === m).reduce((t, p) => t + Number(p.amount || 0), 0) })).filter((x) => x.s);
      pays.sort((a, b) => (b.date || b.b.eventDate || '').localeCompare(a.date || a.b.eventDate || ''));
      body = `<div class="kpis">${kpi('Total collected', peso(collected), `${pays.length} payments`, 'k-green')}${byMode.map((x) => kpi(x.m, peso(x.s))).join('')}</div>
        <div class="card">${pays.length ? pays.map((p) => `<div class="line-item" data-open="${esc(p.b.id)}"><div class="l"><b>${esc(p.b.client)} · ${esc(p.b.code)}</b><span>${fmtDate(p.date || p.b.eventDate)} · ${esc(p.type || 'Payment')} · ${esc(p.mode || '—')}</span></div><div class="r">${peso(p.amount)}</div></div>`).join('') : '<p class="muted">No payments recorded.</p>'}</div>
        <p class="muted small">To add a payment, open the booking and tap “Add payment”.</p>`;
    } else {
      body = `<div class="kpis">${kpi('Total expenses', peso(spent), `${exps.length} entries`, 'k-terra')}</div>
        <button class="btn terra block" style="margin-top:12px" data-newexp="1">＋ Add expense</button>
        <div class="card">${exps.length ? exps.map((x) => `<div class="line-item" data-exp="${esc(x.id)}"><div class="l"><b>${esc(x.description)}${x.hasPhoto ? ic('receipt', 'tiny') : ''}</b><span>${x.date ? fmtDate(x.date) : 'No date'} · ${esc(x.type)} · ${esc(x.paidBy || '')}${x.bookingCode ? ' · ' + esc(x.bookingCode) : ''}</span></div><div class="r">${peso(x.amount)}</div></div>`).join('') : '<p class="muted">No expenses recorded.</p>'}</div>`;
    }
    $('#view').innerHTML = head + body;
  }

  // ---------- MORE ----------
  function renderMore() {
    $('#view').innerHTML = `<div class="menu">
      <button data-quote="1"><div class="e">${ic('calc')}</div><b>Quick quote</b><span>Price an inquiry in seconds & copy the reply</span></button>
      <button data-clients="1"><div class="e">${ic('users')}</div><b>Clients</b><span>Repeat clients, history & total spent</span></button>
      <button data-more="inventory"><div class="e">${ic('box')}</div><b>Inventory</b><span>Stock, damaged items, capital & replacement cost</span></button>
      <button data-more="pricing"><div class="e">${ic('tag')}</div><b>Prices & packages</b><span>Item rates and package deals</span></button>
      <button data-more="templates"><div class="e">${ic('chat')}</div><b>Message templates</b><span>Replies that fill in booking details</span></button>
      <button data-more="rules"><div class="e">${ic('book')}</div><b>Operations rules</b><span>How we run bookings & deliveries</span></button>
      <button data-more="settings"><div class="e">${ic('gear')}</div><b>Business settings</b><span>Name, payment details, booking IDs</span></button>
      <button data-sync="1"><div class="e">${ic('cloud')}</div><b>Sync phone ↔ laptop</b><span>Same bookings on every device</span></button>
      <button data-more="backup"><div class="e">${ic('save')}</div><b>Backup & restore</b><span>Save a copy or move to another phone</span></button>
    </div>
    <p class="muted small" style="margin-top:16px">${syncCfg() ? 'Syncing with your other devices. A backup now and then is still a good idea.' : 'Everything is saved on this device only. Turn on Sync, or make a backup regularly.'}</p>`;
  }

  // ---------- sheet (dialog) helpers ----------
  const dlg = $('#sheet');
  function sheet(title, body, foot = '') {
    $('#sheetBody').innerHTML = `<div class="sh-head"><h3>${title}</h3><button class="x" data-close aria-label="Close">✕</button></div>
      <div class="sh-body">${body}</div>${foot ? `<div class="sh-foot">${foot}</div>` : ''}`;
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
  }
  const close = () => dlg.close();

  // ---------- booking detail ----------
  function openBooking(id) {
    const b = data.bookings.find((x) => x.id === id);
    if (!b) return;
    const ps = payStatus(b);
    const lines = data.items.filter((it) => Number(b.items[it.id] || 0) > 0)
      .map((it) => `<tr><td>${esc(it.name)}</td><td class="r">${b.items[it.id]} × ${peso(it.price)}</td><td class="r">${peso(b.items[it.id] * it.price)}</td></tr>`).join('');
    const pkg = b.packageId && pkgById(b.packageId);
    const nextDel = { Pending: 'Out for Delivery', 'Out for Delivery': 'Delivered', Delivered: 'Picked Up' }[b.delivery];
    sheet(`${esc(b.code)}`, `
      <div class="detail-top"><h3>${esc(b.client || 'No name')}</h3>
        <div class="meta">${ic('calendar', 'tiny')}${fmtLong(b.eventDate)}${b.dateEstimated ? ' <b>(estimated — please check)</b>' : ''}<br>${ic('pin', 'tiny')}${esc(b.location || '—')}${b.eventType ? ' · ' + esc(b.eventType) : ''}</div>
        <div class="money"><div><span>Total</span><b>${peso(total(b))}</b></div><div><span>Paid</span><b>${peso(paid(b))}</b></div><div><span>Balance</span><b>${peso(balance(b))}</b></div></div></div>
      <button class="btn block" style="margin-top:12px" data-addpay="${esc(b.id)}">${ic('wallet')}Add payment</button>
      ${Number(b.deposit) && !b.depositReturned && b.delivery === 'Picked Up' ? `<button class="btn alt block" style="margin-top:8px" data-depret="${esc(b.id)}">Mark deposit ${peso(b.deposit)} returned</button>` : ''}
      <div class="act4">
        <button data-msg="${esc(b.id)}">${ic('chat')}<span>Message</span></button>
        <button data-receipt="${esc(b.id)}">${ic('receipt')}<span>Receipt</span></button>
        ${nextDel && active(b) ? `<button data-deliv="${esc(b.id)}" data-to="${nextDel}">${ic('truck')}<span>${{ 'Out for Delivery': 'Out for delivery', Delivered: 'Delivered', 'Picked Up': 'Picked up' }[nextDel]}</span></button>` : `<button disabled>${ic('truck')}<span>${esc(b.delivery)}</span></button>`}
        <button data-edit="${esc(b.id)}">${ic('edit')}<span>Edit</span></button>
      </div>
      <div class="sec"><h4>Status</h4><div class="row" style="flex-wrap:wrap">
        <span class="pill ${PILL[ps]}">${ps}</span><span class="pill p-info">${esc(b.delivery)}</span>${b.status !== 'Confirmed' ? `<span class="pill p-violet">${esc(b.status)}</span>` : ''}</div></div>
      <div class="sec"><h4>Items</h4><table class="tbl"><tbody>${lines || '<tr><td class="muted">No items</td></tr>'}
        ${pkg ? `<tr><td colspan="2">📦 ${esc(pkg.name)} price</td><td class="r">${peso(pkg.price)}</td></tr>` : ''}
        <tr><td>Delivery fee${b.zone ? ` · ${esc(b.zone)}` : ''}</td><td></td><td class="r">${peso(b.deliveryFee)}</td></tr>
        ${Number(b.damageCharge) ? `<tr><td>Damage charge</td><td></td><td class="r">${peso(b.damageCharge)}</td></tr>` : ''}
        ${Number(b.discount) ? `<tr><td>Discount</td><td></td><td class="r">−${peso(b.discount)}</td></tr>` : ''}
        </tbody><tfoot><tr><td>Total</td><td></td><td class="r">${peso(total(b))}</td></tr></tfoot></table></div>
      <div class="sec"><h4>Payments</h4>${b.payments.length ? `<table class="tbl"><tbody>${b.payments.map((p) => `<tr><td>${p.date ? fmtDate(p.date) : '—'}<div class="muted small">${esc(p.type || '')} · ${esc(p.mode || '')}</div></td><td class="r">${peso(p.amount)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted small" style="margin:0">No payments yet.</p>'}</div>
      <div class="sec"><h4>Details</h4><dl class="kv">
        <dt>Contact</dt><dd>${b.contact ? `<a href="tel:${esc(b.contact)}">${esc(b.contact)}</a>` : '—'}</dd>
        <dt>Found us via</dt><dd>${esc(b.source || '—')}</dd>
        <dt>Delivery time</dt><dd>${esc(b.deliveryTime || '—')}</dd>
        <dt>Pickup</dt><dd>${esc(b.pickup || '—')}</dd>
        <dt>Assigned to</dt><dd>${esc(b.assignedTo || '—')}</dd>
        <dt>Return date</dt><dd>${b.returnDate ? fmtDate(b.returnDate) : 'Same day'}</dd>
        <dt>Deposit</dt><dd>${Number(b.deposit) ? `${peso(b.deposit)} · ${b.depositReturned ? 'returned ✓' : 'to return'}` : '—'}</dd>
        <dt>Damage</dt><dd>${esc(b.damage || 'None')}${b.damageItem && b.damageQty ? ` (${b.damageQty} ${esc((itemById(b.damageItem) || {}).short || '')} marked damaged)` : ''}</dd>
        <dt>Notes</dt><dd>${esc(b.notes || '—')}</dd></dl></div>`);
  }

  // ---------- booking form ----------
  function openForm(id, presetDate = '', preset = null) {
    const editing = id ? data.bookings.find((x) => x.id === id) : null;
    const b = editing ? JSON.parse(JSON.stringify(editing)) : {
      id: uid(), code: nextCode(), client: '', contact: '', source: '', eventType: '', eventDate: presetDate, dateEstimated: false,
      location: '', deliveryTime: '', pickup: '', assignedTo: '', items: {}, packageId: '', deliveryFee: 0, discount: 0,
      status: 'Confirmed', delivery: 'Pending', payments: [], damage: '', notes: '', createdAt: Date.now(),
      ...(preset || {}),
    };
    const opt = (list, v, blank) => (blank ? `<option value="">${blank}</option>` : '') + list.map((x) => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('');
    sheet(editing ? `Edit ${esc(b.code)}` : 'New booking', `
      <form id="bForm" autocomplete="off">
      <div class="sec"><h4>Client</h4>
        <label>Client name <input name="client" value="${esc(b.client)}" required placeholder="e.g. Ate Aisa"></label>
        <div class="grid2"><label>Contact # <input name="contact" value="${esc(b.contact)}" inputmode="tel" placeholder="09…"></label>
        <label>Found us via <select name="source">${opt(SOURCES, b.source, '—')}</select></label></div>
      </div>
      <div class="sec"><h4>Event</h4>
        <div class="grid2"><label>Event date <input type="date" name="eventDate" value="${esc(b.eventDate)}"></label>
        <label>Event type <select name="eventType">${opt(EVENT_TYPES, b.eventType, '—')}</select></label></div>
        <label>Location / address <input name="location" value="${esc(b.location)}" placeholder="e.g. Pajo, Alfonso"></label>
        <div class="grid2"><label>Delivery time <input name="deliveryTime" value="${esc(b.deliveryTime)}" placeholder="e.g. 7:00 AM"></label>
        <label>Pickup time <input name="pickup" value="${esc(b.pickup)}" placeholder="e.g. 10 PM"></label></div>
        <label>Pickup / return date <input type="date" name="returnDate" value="${esc(b.returnDate || '')}"></label>
        <p class="muted small" style="margin:-4px 0 0">Leave blank if picked up the same day. Items stay "out" until this date, so they can't be double-booked.</p>
        <div class="grid2"><label>Booking status <select name="status">${opt(STATUS, b.status)}</select></label>
        <label>Assigned to <input name="assignedTo" value="${esc(b.assignedTo)}" placeholder="Who delivers?"></label></div>
      </div>
      <div class="sec"><h4>Items</h4>
        ${data.packages.filter((p) => p.active !== false || p.id === b.packageId).length ? `<label>Package <select name="packageId"><option value="">No package (regular rates)</option>${data.packages.filter((p) => p.active !== false || p.id === b.packageId).map((p) => `<option value="${esc(p.id)}" ${p.id === b.packageId ? 'selected' : ''}>${esc(p.name)} — ${peso(p.price)}</option>`).join('')}</select></label>` : ''}
        <div id="qtyList">${qtyRows(b.items, (it) => `name="q_${esc(it.id)}"`)}</div>
        <label>Delivery area <select name="zone"><option value="">— choose to fill the fee —</option>${(data.settings.zones || []).map((z) => `<option value="${esc(z.name)}" data-fee="${Number(z.fee)}" ${z.name === b.zone ? 'selected' : ''}>${esc(z.name)} — ${Number(z.fee) ? peso(z.fee) : 'Free'}</option>`).join('')}</select></label>
        <div class="grid2"><label>Delivery fee (₱) <input type="number" min="0" name="deliveryFee" value="${Number(b.deliveryFee || 0)}" inputmode="numeric"></label>
        <label>Discount (₱) <input type="number" min="0" name="discount" value="${Number(b.discount || 0)}" inputmode="numeric"></label></div>
      </div>
      <div id="totalBox" class="total-box"></div>
      <div class="sec"><h4>Payments</h4><div id="payList"></div>
        <button type="button" class="btn alt sm" id="addPayRow">＋ Add payment</button></div>
      <div class="sec"><h4>Delivery & notes</h4>
        <label>Delivery status <select name="delivery">${opt(DELIVERY, b.delivery)}</select></label>
      </div>
      <div class="sec"><h4>Deposit & damage</h4>
        <div class="grid2"><label>Security deposit (₱) <input type="number" min="0" name="deposit" value="${Number(b.deposit || 0) || ''}" inputmode="numeric" placeholder="0"></label>
        <label class="row" style="align-self:end;color:var(--text);font-size:.88rem;padding-bottom:12px"><input type="checkbox" name="depositReturned" ${b.depositReturned ? 'checked' : ''}> Deposit returned</label></div>
        <label>Damage / missing items <input name="damage" value="${esc(b.damage)}" placeholder="e.g. 1 chair cracked"></label>
        <div class="grid3"><label>Damage charge (₱) <input type="number" min="0" name="damageCharge" value="${Number(b.damageCharge || 0) || ''}" inputmode="numeric" placeholder="0"></label>
        <label>Damaged item <select name="damageItem"><option value="">—</option>${data.items.filter((it) => !it.consumable).map((it) => `<option value="${esc(it.id)}" ${it.id === b.damageItem ? 'selected' : ''}>${esc(it.short || it.name)}</option>`).join('')}</select></label>
        <label>How many <input type="number" min="0" name="damageQty" value="${Number(b.damageQty || 0) || ''}" inputmode="numeric" placeholder="0"></label></div>
        <p class="muted small" style="margin:-4px 0 0">The charge is added to the client's total. Damaged items are marked in Inventory so they aren't rented out.</p>
        <label>Notes <textarea name="notes" placeholder="Anything to remember">${esc(b.notes)}</textarea></label>
        ${b.dateEstimated ? '<label class="row" style="font-size:.9rem;color:var(--text)"><input type="checkbox" name="dateOk"> The event date is correct now</label>' : ''}
      </div>
      </form>`,
      `${editing ? `<button class="btn danger" id="delBooking">Delete</button>` : ''}<button class="btn alt" data-close>Cancel</button><button class="btn" id="saveBooking">Save</button>`);

    const f = $('#bForm');
    const payRow = (p = {}) => `<div class="pay-row" data-pid="${esc(p.id || uid())}">
      <label>Amount (₱) <input type="number" min="0" class="p-amt" value="${p.amount ?? ''}" inputmode="numeric"></label>
      <label>Mode <select class="p-mode">${MODES.map((m) => `<option ${m === (p.mode || 'GCash') ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
      <button type="button" class="del" title="Delete payment">✕</button>
      <label class="pr-date">Date received <input type="date" class="p-date" value="${esc(p.date || todayISO())}"></label>
      <input type="hidden" class="p-type" value="${esc(p.type || '')}"></div>`;
    $('#payList').innerHTML = b.payments.map(payRow).join('');

    const read = () => {
      const x = { ...b, items: {} };
      for (const k of ['client', 'contact', 'source', 'eventType', 'eventDate', 'returnDate', 'location', 'deliveryTime', 'pickup', 'assignedTo', 'status', 'delivery', 'damage', 'notes', 'zone', 'damageItem']) x[k] = (f[k].value || '').trim();
      if (x.returnDate && x.eventDate && x.returnDate <= x.eventDate) x.returnDate = '';
      x.deposit = Number(f.deposit.value || 0); x.depositReturned = f.depositReturned.checked;
      x.damageCharge = Number(f.damageCharge.value || 0); x.damageQty = x.damageItem ? Number(f.damageQty.value || 0) : 0;
      x.packageId = f.packageId ? f.packageId.value : '';
      x.deliveryFee = Number(f.deliveryFee.value || 0);
      x.discount = Number(f.discount.value || 0);
      for (const it of data.items) { const q = Number(f[`q_${it.id}`].value || 0); if (q > 0) x.items[it.id] = q; }
      x.payments = $$('#payList .pay-row').map((r) => ({ id: r.dataset.pid, amount: Number($('.p-amt', r).value || 0), date: $('.p-date', r).value, mode: $('.p-mode', r).value, type: $('.p-type', r).value }))
        .filter((p) => p.amount > 0);
      x.dateEstimated = b.dateEstimated && !(f.dateOk && f.dateOk.checked) && x.eventDate === b.eventDate;
      return x;
    };
    const refresh = () => {
      const x = read();
      for (const row of $$('#qtyList .qty')) {
        const it = itemById(row.dataset.item);
        const av = availableOn(it, x.eventDate, b.id);
        const want = Number(x.items[it.id] || 0);
        const span = $('.av', row);
        span.textContent = avText(it, x.eventDate, b.id, want);
        span.classList.toggle('warn', !!x.eventDate && want > av);
      }
      const pkg = x.packageId && pkgById(x.packageId);
      $('#totalBox').innerHTML = `
        <div class="r"><span>${pkg ? `${esc(pkg.name)} + extras` : 'Items'}</span><span>${peso(subtotal(x))}</span></div>
        <div class="r"><span>Delivery fee</span><span>${peso(x.deliveryFee)}</span></div>
        ${x.damageCharge ? `<div class="r"><span>Damage charge</span><span>${peso(x.damageCharge)}</span></div>` : ''}
        ${x.discount ? `<div class="r"><span>Discount</span><span>−${peso(x.discount)}</span></div>` : ''}
        ${x.deposit ? `<div class="r"><span>Security deposit (refundable, not in total)</span><span>${peso(x.deposit)}</span></div>` : ''}
        <div class="r"><span>Paid</span><span>${peso(paid(x))}</span></div>
        <div class="big"><span>Total ${peso(total(x))}</span><span style="font-size:1rem">Balance ${peso(balance(x))}</span></div>`;
    };
    f.zone.addEventListener('change', () => { const o = f.zone.selectedOptions[0]; if (o && o.dataset.fee !== undefined) f.deliveryFee.value = o.dataset.fee; refresh(); });
    f.addEventListener('input', refresh);
    f.addEventListener('change', refresh);
    $('#qtyList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-d]'); if (!btn) return;
      const inp = $('input', btn.parentElement);
      inp.value = Math.max(0, Number(inp.value || 0) + Number(btn.dataset.d));
      refresh();
    });
    $('#addPayRow').addEventListener('click', () => {
      const x = read();
      $('#payList').insertAdjacentHTML('beforeend', payRow({ amount: balance(x) || '', type: x.payments.length ? 'Balance' : (balance(x) >= total(x) ? 'Downpayment' : 'Balance') }));
      refresh();
    });
    $('#payList').addEventListener('click', (e) => { const d = e.target.closest('.del'); if (d) { const row = d.closest('.pay-row'); row.parentNode.removeChild(row); refresh(); } });
    refresh();

    $('#saveBooking').addEventListener('click', () => {
      if (!f.client.value.trim()) { toast('Please type the client name'); f.client.focus(); return; }
      const x = read();
      for (const p of x.payments) if (!p.type) p.type = paid(x) >= total(x) && x.payments.length === 1 ? 'Full Payment' : 'Payment';
      const short = x.eventDate ? data.items.filter((it) => Number(x.items[it.id] || 0) > availableOn(it, x.eventDate, x.id)) : [];
      if (short.length && active(x) && !confirm(`Not enough ${short.map((i) => i.short || i.name).join(', ')} on ${fmtDate(x.eventDate)}. Save anyway?`)) return;
      // keep Inventory's damaged count in step with this booking's damage
      const adj = (id, n) => { const it = id && itemById(id); if (it && n) it.damaged = Math.max(0, Number(it.damaged || 0) + n); };
      if (editing) adj(editing.damageItem, -Number(editing.damageQty || 0));
      adj(x.damageItem, Number(x.damageQty || 0));
      if (editing) Object.assign(editing, x);
      else { data.bookings.push(x); data.settings.nextNo = Number(data.settings.nextNo || 1) + 1; }
      save(); toast(`${x.code} saved ✓`);
      openBooking(x.id);
    });
    const del = $('#delBooking');
    if (del) del.addEventListener('click', () => {
      if (!confirm(`Delete booking ${b.code} (${b.client})? This can't be undone. Tip: use "Cancelled" status instead to keep a record.`)) return;
      data.bookings = data.bookings.filter((x) => x.id !== b.id);
      save(); close(); toast('Booking deleted');
    });
  }

  function addPayment(id) {
    const b = data.bookings.find((x) => x.id === id);
    sheet(`Add payment · ${esc(b.code)}`, `<div class="sec">
      <p class="small" style="margin:0"><b>${esc(b.client)}</b> · Total ${peso(total(b))} · Paid ${peso(paid(b))} · <b>Balance ${peso(balance(b))}</b></p>
      <div class="grid2"><label>Amount (₱) <input type="number" id="pAmt" min="0" inputmode="numeric" value="${balance(b) || ''}"></label>
      <label>Date received <input type="date" id="pDate" value="${todayISO()}"></label></div>
      <div class="grid2"><label>Mode <select id="pMode">${MODES.map((m) => `<option ${m === 'GCash' ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
      <label>Type <select id="pType">${PAY_TYPES.map((t) => `<option ${t === (paid(b) ? 'Balance' : 'Downpayment') ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
      <label>Note <input id="pNote" placeholder="optional"></label></div>`,
      `<button class="btn alt" data-back="${esc(b.id)}">Back</button><button class="btn" id="pSave">Save payment</button>`);
    $('#pSave').addEventListener('click', () => {
      const amount = Number($('#pAmt').value || 0);
      if (amount <= 0) { toast('Type the amount received'); return; }
      b.payments.push({ id: uid(), amount, date: $('#pDate').value, mode: $('#pMode').value, type: $('#pType').value, note: $('#pNote').value.trim() });
      save(); toast(`Payment ${peso(amount)} saved ✓${balance(b) ? ` · ${peso(balance(b))} left` : ' · Fully paid!'}`);
      openBooking(b.id);
    });
  }

  // ---------- messages ----------
  function rateLines() {
    const out = [];
    for (const { g, items } of grouped(data.items)) {
      if (g.id === 'bunny' || g.id === 'kidscover') {
        const pr = items.find((it) => Number(it.price)) || items[0];
        out.push(`${g.ico} ${g.id === 'bunny' ? 'Bunny Chair (kids)' : 'Disposable Kids Table Cover'} – ${Number(pr.price) ? peso(pr.price) : '₱[PRICE]'} each (${items.map((it) => it.color).join(', ').toLowerCase()})`);
      } else for (const it of items.filter((x) => !x.noCharge)) out.push(`${g.ico} ${it.short || it.name} – ${Number(it.price) ? peso(it.price) : '₱[PRICE]'}${/chair/i.test(it.name) && !/cover/i.test(it.name) ? ' each' : ''}`);
    }
    for (const pk of data.packages.filter((x) => x.active !== false && Number(x.price))) out.push(`🎉 ${pk.name} – ${peso(pk.price)} (${[...data.items.filter((it) => pk.items[it.id] && !it.noCharge).map((it) => `${pk.items[it.id]} ${it.short || it.name}`), ...Object.entries(pk.groups || {}).map(([g, n]) => `${n} ${g === 'bunny' ? 'bunny chairs' : 'disposable covers'}`)].join(' + ')})`);
    return out.join('\n');
  }
  // Price per line for messages — same rules as subtotal()/total(), so the lines always add up to the total:
  // the package at its price (with what's in it), then only the items beyond the package, then fees / discount.
  function breakdownLines(b) {
    const pkg = b.packageId && pkgById(b.packageId);
    const left = { ...((pkg && pkg.groups) || {}) };
    const out = [];
    if (pkg) {
      const inside = [...data.items.filter((it) => pkg.items[it.id] && !it.noCharge).map((it) => `${pkg.items[it.id]} ${it.short || it.name}`),
        ...Object.entries(pkg.groups || {}).map(([g, n]) => `${n} ${g === 'bunny' ? 'bunny chairs' : 'disposable covers'}`)];
      out.push({ text: `🎉 ${pkg.name}${inside.length ? ` (${inside.join(' + ')})` : ''}`, amount: Number(pkg.price || 0) });
    }
    for (const it of data.items) {
      let q = Number(b.items[it.id] || 0);
      q = Math.max(0, q - (pkg ? Number(pkg.items[it.id] || 0) : 0));
      const g = groupOf(it);
      if (left[g] > 0 && q > 0) { const use = Math.min(q, left[g]); q -= use; left[g] -= use; }
      if (q > 0 && !it.noCharge) out.push({ text: `${it.short || it.name}: ${q} × ${peso(it.price)}`, amount: q * Number(it.price || 0) });
    }
    if (Number(b.deliveryFee)) out.push({ text: '🚚 Delivery Fee', amount: Number(b.deliveryFee) });
    if (Number(b.damageCharge)) out.push({ text: 'Damage / Missing Items Charge', amount: Number(b.damageCharge) });
    if (Number(b.discount)) out.push({ text: '🏷️ Discount', amount: -Number(b.discount) });
    return out.map((l) => `• ${l.text} = ${l.amount < 0 ? '−' + peso(-l.amount) : peso(l.amount)}`);
  }
  function fillTemplate(text, b) {
    const s = data.settings;
    const lines = b ? breakdownLines(b) : [];
    const pkg = b && b.packageId && pkgById(b.packageId);
    const rates = rateLines();
    const map = {
      business: s.businessName, BUSINESS: (s.businessName || '').toUpperCase(), payment: s.paymentDetails || '[add payment details in Settings]', rates,
      client: b ? b.client : '[CLIENT NAME]', code: b ? b.code : '[EKT-XXX]', date: b && b.eventDate ? fmtLong(b.eventDate) : '[DATE]',
      dateSuffix: b && b.eventDate ? ` (${fmtLong(b.eventDate)})` : '', location: b ? b.location || '[ADDRESS]' : '[ADDRESS]',
      items: b ? (pkg ? `${pkg.name} — ` : '') + itemsText(b) : '[PACKAGE]', itemLines: lines.join('\n') || '[ITEMS]', breakdown: lines.join('\n') || '[ITEMS]',
      total: b ? peso(total(b)) : '₱[AMOUNT]', paid: b ? peso(paid(b)) : '₱[DP]', balance: b ? peso(balance(b)) : '₱[BALANCE]',
      eventType: b && b.eventType ? b.eventType.toLowerCase() : 'event',
    };
    return text.replace(/\{(\w+)\}/g, (m, k) => (k in map ? map[k] : m));
  }
  function openMessages(bookingId, tplId) {
    const b = bookingId ? data.bookings.find((x) => x.id === bookingId) : null;
    const tpl = data.templates.find((t) => t.id === tplId) || data.templates[b ? (balance(b) && paid(b) ? 4 : 2) : 0];
    sheet(b ? `Message · ${esc(b.client)}` : 'Messages', `
      <div class="chips">${data.templates.map((t) => `<button class="chip ${t.id === tpl.id ? 'on' : ''}" data-tpl="${esc(t.id)}" data-bid="${esc(bookingId || '')}">${esc(t.name)}</button>`).join('')}</div>
      <textarea class="msg" id="msgText">${esc(fillTemplate(tpl.text, b))}</textarea>
      <p class="muted small">Details are filled in from the booking. You can edit the text before copying.</p>`,
      `${b ? `<button class="btn alt" data-back="${esc(b.id)}">Back</button>` : ''}${navigator.share ? '<button class="btn alt" id="msgShare">Share</button>' : ''}<button class="btn" id="msgCopy">📋 Copy</button>`);
    $('#msgCopy').addEventListener('click', async () => {
      const txt = $('#msgText').value;
      try { await navigator.clipboard.writeText(txt); } catch { $('#msgText').select(); document.execCommand('copy'); }
      toast('Copied! Paste it in Messenger ✓');
    });
    const sh = $('#msgShare');
    if (sh) sh.addEventListener('click', () => navigator.share({ text: $('#msgText').value }).catch(() => {}));
  }

  // ---------- quick quote ----------
  let quote = { items: {}, packageId: '', deliveryFee: 0, discount: 0, eventDate: '' };
  function quoteText(q) {
    const lines = data.items.filter((it) => Number(q.items[it.id] || 0) > 0)
      .map((it) => `• ${it.short || it.name} – ${q.items[it.id]} pcs × ${peso(it.price)} = ${peso(q.items[it.id] * it.price)}`);
    const pkg = q.packageId && pkgById(q.packageId);
    if (pkg) lines.push(`• ${pkg.name} (promo) — ${peso(pkg.price)} covers ${[...data.items.filter((it) => pkg.items[it.id]).map((it) => `${pkg.items[it.id]} ${it.short || it.name}`), ...Object.entries(pkg.groups || {}).map(([g, n]) => `${n} ${g === 'bunny' ? 'bunny chairs' : 'disposable covers'}`)].join(', ')}`);
    if (Number(q.deliveryFee)) lines.push(`• Delivery Fee = ${peso(q.deliveryFee)}`);
    if (Number(q.discount)) lines.push(`• Discount = −${peso(q.discount)}`);
    const b = { ...q, status: 'Inquiry', payments: [] };
    return `Hi po! 🤍\nHere's your quotation from ${data.settings.businessName}${q.eventDate ? ` for ${fmtLong(q.eventDate)}` : ''} ✨\n\n${lines.join('\n') || '• (no items yet)'}\n\n💰 TOTAL: ${peso(total({ ...b, status: 'Confirmed' }))}\n\nTo reserve your date, a downpayment is needed po 😊\n${data.settings.paymentDetails || ''}\n\nThank you! 🪑✨`;
  }
  function openQuote() {
    const q = quote;
    sheet('Quick quote', `
      <div class="sec">
        <label>Event date (optional — to check stock) <input type="date" id="qDate" value="${esc(q.eventDate)}"></label>
        ${data.packages.filter((p) => p.active !== false).length ? `<label>Package <select id="qPkg"><option value="">No package (regular rates)</option>${data.packages.filter((p) => p.active !== false).map((p) => `<option value="${esc(p.id)}" ${p.id === q.packageId ? 'selected' : ''}>${esc(p.name)} — ${peso(p.price)}</option>`).join('')}</select></label>` : ''}
        <div id="qQty">${qtyRows(q.items, (it) => `data-q="${esc(it.id)}"`)}</div>
        <label>Delivery area <select id="qZone"><option value="">— choose to fill the fee —</option>${(data.settings.zones || []).map((z) => `<option data-fee="${Number(z.fee)}">${esc(z.name)} — ${Number(z.fee) ? peso(z.fee) : 'Free'}</option>`).join('')}</select></label>
        <div class="grid2"><label>Delivery fee (₱) <input type="number" min="0" id="qFee" value="${Number(q.deliveryFee || 0)}" inputmode="numeric"></label>
        <label>Discount (₱) <input type="number" min="0" id="qDisc" value="${Number(q.discount || 0)}" inputmode="numeric"></label></div>
      </div>
      <div class="quote-total"><div class="s">TOTAL</div><div class="big" id="qTotal">₱0</div><div class="s" id="qStock"></div></div>
      <div class="sec"><h4>Reply to send</h4><textarea class="msg" id="qMsg" style="min-height:220px"></textarea></div>`,
      `<button class="btn alt" id="qReset">Clear</button><button class="btn alt" id="qBook">Make booking</button><button class="btn" id="qCopy">Copy reply</button>`);
    const readQ = () => {
      q.eventDate = $('#qDate').value; q.packageId = $('#qPkg') ? $('#qPkg').value : '';
      q.deliveryFee = Number($('#qFee').value || 0); q.discount = Number($('#qDisc').value || 0);
      q.items = {}; $$('[data-q]').forEach((i) => { if (Number(i.value) > 0) q.items[i.dataset.q] = Number(i.value); });
    };
    const upd = () => {
      readQ();
      const short = [];
      for (const row of $$('#qQty .qty')) {
        const it = itemById(row.dataset.item); const want = Number(q.items[it.id] || 0);
        const av = availableOn(it, q.eventDate);
        $('.av', row).textContent = avText(it, q.eventDate, null, want);
        $('.av', row).classList.toggle('warn', !!q.eventDate && want > av);
        if (q.eventDate && want > av) short.push(it.short || it.name);
      }
      $('#qTotal').textContent = peso(total({ ...q, status: 'Confirmed', payments: [] }));
      $('#qStock').textContent = q.eventDate ? (short.length ? `⚠️ Not enough ${short.join(', ')} on ${fmtDate(q.eventDate)}` : `✓ Available on ${fmtDate(q.eventDate)}`) : '';
      $('#qMsg').value = quoteText(q);
    };
    $('#qZone').addEventListener('change', () => { const o = $('#qZone').selectedOptions[0]; if (o && o.dataset.fee !== undefined) $('#qFee').value = o.dataset.fee; });
    $('#sheetBody .sh-body').addEventListener('input', (e) => { if (e.target.id !== 'qMsg') upd(); });
    $('#sheetBody .sh-body').addEventListener('change', (e) => { if (e.target.id !== 'qMsg') upd(); });
    $('#qQty').addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (!b) return; const i = $('input', b.parentElement); i.value = Math.max(0, Number(i.value || 0) + Number(b.dataset.d)); upd(); });
    $('#qCopy').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('#qMsg').value); } catch { $('#qMsg').select(); document.execCommand('copy'); } toast('Quote copied! Paste it in Messenger ✓'); });
    $('#qReset').addEventListener('click', () => { quote = { items: {}, packageId: '', deliveryFee: 0, discount: 0, eventDate: '' }; openQuote(); });
    $('#qBook').addEventListener('click', () => { readQ(); openForm(null, q.eventDate, { items: { ...q.items }, packageId: q.packageId, deliveryFee: q.deliveryFee, discount: q.discount }); });
    upd();
  }

  // ---------- monthly report ----------
  function openReport() {
    const mk = moneyMonth;
    const bs = data.bookings.filter((b) => active(b) && monthKey(b.eventDate) === mk);
    const pays = paymentsIn(mk); const exps = expensesIn(mk);
    const sales = bs.reduce((s, b) => s + total(b), 0);
    const collected = pays.reduce((s, x) => s + Number(x.amount || 0), 0);
    const spent = exps.reduce((s, x) => s + Number(x.amount || 0), 0);
    const due = bs.reduce((s, b) => s + balance(b), 0);
    const count = (key) => { const m = {}; for (const b of bs) { const k = b[key] || 'Not set'; m[k] = (m[k] || 0) + 1; } return Object.entries(m).sort((a, b) => b[1] - a[1]); };
    const top = data.items.map((it) => ({ it, n: bs.reduce((s, b) => s + Number(b.items[it.id] || 0), 0) })).filter((x) => x.n).sort((a, b) => b.n - a.n);
    const bar = (n, max) => `<span class="rbar"><i style="width:${max ? (n / max) * 100 : 0}%"></i></span>`;
    const list = (rows) => rows.length ? rows.map(([k, n]) => `<div class="rrow"><span>${esc(k)}</span>${bar(n, rows[0][1])}<b>${n}</b></div>`).join('') : '<p class="muted small" style="margin:0">Nothing yet.</p>';
    sheet(`Report · ${monthName(mk)}`, `<div class="report">
      <div class="rc-head"><img src="icons/logo.png" alt=""><div><b>${esc(data.settings.businessName)}</b><span>Monthly report · ${monthName(mk)}</span></div></div>
      <div class="rgrid">
        <div><span>Bookings</span><b>${bs.length}</b></div><div><span>Sales</span><b>${peso(sales)}</b></div>
        <div><span>Collected</span><b>${peso(collected)}</b></div><div><span>Expenses</span><b>${peso(spent)}</b></div>
        <div class="hl"><span>Profit</span><b>${peso(collected - spent)}</b></div><div><span>Still to collect</span><b>${peso(due)}</b></div>
      </div>
      <h4>Top items</h4>${list(top.map((x) => [x.it.name, x.n]))}
      <h4>Where clients found you</h4>${list(count('source'))}
      <h4>Event types</h4>${list(count('eventType'))}
      <h4>Expenses</h4>${exps.length ? exps.map((x) => `<div class="rrow"><span>${esc(x.description)}</span><b>${peso(x.amount)}</b></div>`).join('') : '<p class="muted small" style="margin:0">No expenses this month.</p>'}
      <p class="muted small" style="margin:14px 0 0">Generated ${fmtDate(todayISO())}</p></div>`,
      `<button class="btn alt" data-close>Close</button><button class="btn" id="repPrint">Print / Save PDF</button>`);
    $('#repPrint').addEventListener('click', () => { document.body.classList.add('printing'); window.print(); setTimeout(() => document.body.classList.remove('printing'), 500); });
  }

  // ---------- prep list (what to load + where to go) ----------
  function openPrep(date) {
    const bs = data.bookings.filter((b) => active(b) && b.eventDate === date).sort((a, b) => (a.deliveryTime || '').localeCompare(b.deliveryTime || ''));
    data.prep = data.prep || {};
    const done = data.prep[date] = data.prep[date] || {};
    const need = data.items.map((it) => ({ it, n: bs.reduce((s, b) => s + Number(b.items[it.id] || 0), 0) })).filter((x) => x.n);
    const collect = bs.reduce((s, b) => s + balance(b), 0);
    const chk = (k, html) => `<label class="tick ${done[k] ? 'on' : ''}"><input type="checkbox" data-tick="${esc(k)}" ${done[k] ? 'checked' : ''}><span>${html}</span></label>`;
    const text = () => [`📋 ${fmtLong(date)}`, '', 'LOAD:', ...need.map((x) => `☐ ${x.n} × ${x.it.name}`), '',
      ...bs.map((b, i) => `${i + 1}. ${b.client}${b.deliveryTime ? ` · ${b.deliveryTime}` : ''}\n   📍 ${b.location || '—'}${b.contact ? `\n   📞 ${b.contact}` : ''}\n   🪑 ${itemsText(b)}${balance(b) ? `\n   💰 Collect ${peso(balance(b))}` : '\n   ✅ Fully paid'}`)].join('\n');
    sheet(`Prep list`, `
      <div class="prep-top"><div><div class="muted small">${fmtLong(date)}</div><b>${bs.length} event${bs.length === 1 ? '' : 's'}</b></div>
        <div class="r"><div class="muted small">To collect</div><b>${peso(collect)}</b></div></div>
      <div class="sec"><h4>Load these items</h4>${need.length ? need.map((x) => chk('i:' + x.it.id, `${dot(x.it)}<b>${x.n}</b> × ${esc(x.it.name)}`)).join('') : '<p class="muted small" style="margin:0">No items on these bookings.</p>'}
        ${need.length ? chk('photo', '📸 Photo all items before leaving') : ''}</div>
      ${bs.map((b, i) => `<div class="sec stop"><h4>Stop ${i + 1}${b.deliveryTime ? ` · ${esc(b.deliveryTime)}` : ''}</h4>
        <div class="between"><b style="font-size:1.05rem">${esc(b.client)}</b><span class="pill ${PILL[payStatus(b)]}">${balance(b) ? `Collect ${peso(balance(b))}` : 'Paid'}</span></div>
        <div class="small">📍 ${esc(b.location || 'No address')}${b.contact ? ` · <a href="tel:${esc(b.contact)}">📞 ${esc(b.contact)}</a>` : ''}</div>
        <div class="small muted">🪑 ${esc(itemsText(b))}${b.pickup ? ` · Pickup: ${esc(b.pickup)}` : ''}</div>
        ${chk('d:' + b.id, 'Delivered & set up')}${chk('p:' + b.id, 'Picked up — all items complete')}
        <button class="btn alt sm" data-open="${esc(b.id)}">Open booking</button></div>`).join('')}`,
      `<button class="btn alt" data-close>Close</button><button class="btn" id="prepCopy">Copy for helper</button>`);
    $('#sheetBody .sh-body').addEventListener('change', (e) => {
      const k = e.target.dataset.tick; if (!k) return;
      if (e.target.checked) done[k] = true; else delete done[k];
      e.target.closest('.tick').classList.toggle('on', e.target.checked);
      const b = k.length > 2 && data.bookings.find((x) => x.id === k.slice(2));
      if (b && k[0] === 'd' && e.target.checked && b.delivery === 'Pending') b.delivery = 'Delivered';
      if (b && k[0] === 'p' && e.target.checked) b.delivery = 'Picked Up';
      save(false); render();
    });
    $('#prepCopy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(text()); } catch { /* ignore */ } toast('Prep list copied ✓'); });
  }

  // ---------- receipt ----------
  function openReceipt(id) {
    const b = data.bookings.find((x) => x.id === id); if (!b) return;
    const s = data.settings; const pkg = b.packageId && pkgById(b.packageId); const ps = payStatus(b);
    const rows = data.items.filter((it) => Number(b.items[it.id] || 0) > 0).map((it) => `<tr><td>${esc(it.name)}</td><td class="r">${b.items[it.id]} × ${peso(it.price)}</td><td class="r">${peso(b.items[it.id] * it.price)}</td></tr>`).join('');
    const txt = `🧾 RECEIPT — ${s.businessName}\n${b.code} · ${fmtDate(todayISO())}\n\nClient: ${b.client}\nEvent: ${fmtLong(b.eventDate)}\n📍 ${b.location || '—'}\n\n${data.items.filter((it) => Number(b.items[it.id] || 0) > 0).map((it) => `• ${it.name} – ${b.items[it.id]} × ${peso(it.price)} = ${peso(b.items[it.id] * it.price)}`).join('\n')}${pkg ? `\n• ${pkg.name} price applied` : ''}${Number(b.deliveryFee) ? `\n• Delivery fee – ${peso(b.deliveryFee)}` : ''}${Number(b.discount) ? `\n• Discount – −${peso(b.discount)}` : ''}\n\nTOTAL: ${peso(total(b))}\nPAID: ${peso(paid(b))}\nBALANCE: ${peso(balance(b))}${ps === 'Paid' ? '\n\n✅ FULLY PAID — thank you so much! 🤍' : ''}`;
    sheet(`Receipt · ${esc(b.code)}`, `
      <div class="receipt" id="receipt">
        <div class="rc-head"><img src="icons/logo.png" alt=""><div><b>${esc(s.businessName)}</b><span>Tables &amp; Chairs Rental</span></div></div>
        <div class="rc-meta"><div><span>Receipt</span><b>${esc(b.code)}</b></div><div><span>Date issued</span><b>${fmtDate(todayISO())}</b></div></div>
        <div class="rc-meta"><div><span>Billed to</span><b>${esc(b.client)}</b>${b.contact ? `<small>${esc(b.contact)}</small>` : ''}</div><div><span>Event</span><b>${fmtDate(b.eventDate)}</b><small>${esc(b.location || '')}</small></div></div>
        <table class="tbl"><tbody>${rows}
          ${pkg ? `<tr><td colspan="2">${esc(pkg.name)} price</td><td class="r">${peso(pkg.price)}</td></tr>` : ''}
          ${Number(b.deliveryFee) ? `<tr><td colspan="2">Delivery fee</td><td class="r">${peso(b.deliveryFee)}</td></tr>` : ''}
          ${Number(b.damageCharge) ? `<tr><td colspan="2">Damage charge${b.damage ? ` — ${esc(b.damage)}` : ''}</td><td class="r">${peso(b.damageCharge)}</td></tr>` : ''}
          ${Number(b.discount) ? `<tr><td colspan="2">Discount</td><td class="r">−${peso(b.discount)}</td></tr>` : ''}
        </tbody></table>
        ${Number(b.deposit) ? `<p class="small" style="margin:8px 0 0">Security deposit: <b>${peso(b.deposit)}</b> (refundable) — ${b.depositReturned ? 'returned ✓' : 'to be returned after pickup'}</p>` : ''}
        <div class="rc-sum"><div><span>Total</span><b>${peso(total(b))}</b></div><div><span>Paid</span><b>${peso(paid(b))}</b></div><div class="bal"><span>Balance</span><b>${peso(balance(b))}</b></div></div>
        ${b.payments.length ? `<div class="rc-pays">${b.payments.map((p) => `<div><span>${p.date ? fmtDate(p.date) : '—'} · ${esc(p.type || 'Payment')} · ${esc(p.mode || '')}</span><b>${peso(p.amount)}</b></div>`).join('')}</div>` : ''}
        ${ps === 'Paid' ? '<div class="stamp">PAID</div>' : ''}
        <p class="rc-thanks">Thank you for choosing ${esc(s.businessName)}! 🤍</p>
      </div>
      <p class="muted small">Print → “Save as PDF” to send it as a file, or copy the text version for Messenger.</p>`,
      `<button class="btn alt" data-back="${esc(b.id)}">Back</button><button class="btn alt" id="rcCopy">Copy text</button><button class="btn" id="rcPrint">Print / PDF</button>`);
    $('#rcCopy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(txt); } catch { /* ignore */ } toast('Receipt copied ✓'); });
    $('#rcPrint').addEventListener('click', () => { document.body.classList.add('printing'); window.print(); setTimeout(() => document.body.classList.remove('printing'), 500); });
  }

  // ---------- clients ----------
  const clientKey = (n) => String(n || '').trim().toLowerCase().replace(/\s+/g, ' ');
  function clientList() {
    const map = new Map();
    for (const b of data.bookings) {
      const k = clientKey(b.client); if (!k) continue;
      if (!map.has(k)) map.set(k, { key: k, name: b.client.trim(), bookings: [] });
      map.get(k).bookings.push(b);
    }
    return [...map.values()].map((c) => {
      const act = c.bookings.filter(active);
      const dated = c.bookings.filter((b) => b.eventDate).sort((a, b) => b.eventDate.localeCompare(a.eventDate));
      const withContact = c.bookings.find((b) => b.contact);
      return { ...c, count: act.length, spent: act.reduce((s, b) => s + paid(b), 0), owed: act.reduce((s, b) => s + balance(b), 0),
        last: dated[0] ? dated[0].eventDate : '', contact: withContact ? withContact.contact : '', location: (c.bookings[c.bookings.length - 1] || {}).location || '',
        source: (c.bookings.find((b) => b.source) || {}).source || '' };
    });
  }
  let clientQuery = '';
  function openClients() {
    const q = clientKey(clientQuery);
    const list = clientList().filter((c) => !q || c.key.includes(q) || (c.contact || '').includes(q))
      .sort((a, b) => b.count - a.count || b.spent - a.spent || a.name.localeCompare(b.name));
    const repeat = clientList().filter((c) => c.count > 1).length;
    sheet('Clients', `
      <div class="kpis">${kpi('Clients', clientList().length, `${repeat} repeat client${repeat === 1 ? '' : 's'}`)}${kpi('Top client', esc((list[0] || {}).name || '—'), list[0] ? `${list[0].count} bookings · ${peso(list[0].spent)}` : '', 'k-gold')}</div>
      <div class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="cSearch" placeholder="Search client or number…" value="${esc(clientQuery)}"></div>
      <div class="clist">${list.map((c, i) => `<button class="client" data-client="${esc(c.key)}">
        <span class="avatar a${i % 4}">${esc(c.name.replace(/^(ate|tita|tito|kuya|ninang|ninong|sir|ma'?am)\s+/i, '').charAt(0).toUpperCase())}</span>
        <span class="info"><b>${esc(c.name)} ${c.count > 1 ? '<span class="pill p-gold">Repeat</span>' : ''}</b>
        <span>${c.count} booking${c.count === 1 ? '' : 's'}${c.last ? ' · last ' + fmtDate(c.last) : ''}${c.owed ? ` · <b style="display:inline;color:var(--red)">${peso(c.owed)} due</b>` : ''}</span></span>
        <span class="spent">${peso(c.spent)}<small>paid</small></span></button>`).join('') || '<div class="empty">No clients found.</div>'}</div>`);
    const s = $('#cSearch');
    s.addEventListener('input', () => { clientQuery = s.value; const pos = s.selectionStart; openClients(); const n = $('#cSearch'); n.focus(); n.setSelectionRange(pos, pos); });
  }
  function openClient(key) {
    const c = clientList().find((x) => x.key === key);
    if (!c) return openClients();
    const bs = c.bookings.slice().sort((a, b) => (b.eventDate || '').localeCompare(a.eventDate || ''));
    sheet(esc(c.name), `
      <div class="detail-top"><h3>${esc(c.name)}</h3>
        <div class="meta">${c.contact ? `📞 <a style="color:#fff" href="tel:${esc(c.contact)}">${esc(c.contact)}</a><br>` : ''}📍 ${esc(c.location || '—')}${c.source ? ' · found us via ' + esc(c.source) : ''}</div>
        <div class="money"><div><span>Bookings</span><b>${c.count}</b></div><div><span>Paid</span><b>${peso(c.spent)}</b></div><div><span>Due</span><b>${peso(c.owed)}</b></div></div></div>
      <div class="actions"><button class="btn terra" data-bookagain="${esc(c.key)}">＋ Book again</button><button class="btn alt" data-clients="1">← All clients</button></div>
      <div class="blist">${bs.map(bookingCard).join('')}</div>`);
  }

  // ---------- receipt photos (IndexedDB) ----------
  const idb = () => new Promise((res, rej) => { const r = indexedDB.open('ekt-photos', 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const photoGet = async (k) => { const db = await idb(); return new Promise((res) => { const q = db.transaction('p').objectStore('p').get(k); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); };
  const photoPut = async (k, v) => { const db = await idb(); return new Promise((res) => { const tx = db.transaction('p', 'readwrite'); if (v) tx.objectStore('p').put(v, k); else tx.objectStore('p').delete(k); tx.oncomplete = () => res(); tx.onerror = () => res(); }); };
  function shrinkPhoto(file) {
    return new Promise((res, rej) => { const img = new Image(); img.onload = () => {
      const sc = Math.min(1, 1100 / Math.max(img.width, img.height)); const c = document.createElement('canvas');
      c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src); res(c.toDataURL('image/jpeg', 0.72)); }; img.onerror = rej; img.src = URL.createObjectURL(file); });
  }

  // ---------- expenses ----------
  function openExpense(id) {
    const ex = id ? data.expenses.find((x) => x.id === id) : null;
    const x = ex || { id: uid(), date: todayISO(), type: 'Supplies', description: '', amount: '', paidBy: (data.settings.owners || 'Owner').split(',')[0].trim(), bookingCode: '' };
    sheet(ex ? 'Edit expense' : 'New expense', `<div class="sec">
      <label>Description <input id="xDesc" value="${esc(x.description)}" placeholder="e.g. 10 monoblock chairs"></label>
      <div class="grid2"><label>Amount (₱) <input type="number" id="xAmt" min="0" inputmode="decimal" value="${esc(x.amount)}"></label>
      <label>Date <input type="date" id="xDate" value="${esc(x.date)}"></label></div>
      <div class="grid2"><label>Type <select id="xType">${EXP_TYPES.map((t) => `<option ${t === x.type ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>Paid by <input id="xBy" value="${esc(x.paidBy)}"></label></div>
      <label>Related booking (optional) <input id="xBk" value="${esc(x.bookingCode)}" placeholder="e.g. EKT-120"></label>
      <div><label>Receipt photo (optional)</label>
        <div class="xphoto"><img id="xImg" alt="Receipt photo" hidden><label class="btn alt sm" style="cursor:pointer">${ic('receipt')}<span id="xPhLbl">Add photo</span><input type="file" id="xPh" accept="image/*" hidden></label>
        <button type="button" class="btn alt sm" id="xPhDel" hidden>Remove</button></div></div></div>`,
      `${ex ? '<button class="btn danger" id="xDel">Delete</button>' : ''}<button class="btn alt" data-close>Cancel</button><button class="btn" id="xSave">Save</button>`);
    let photo; // undefined = unchanged, null = removed, string = new
    const showPh = (src) => { const im = $('#xImg'); im.hidden = !src; if (src) im.src = src; $('#xPhDel').hidden = !src; $('#xPhLbl').textContent = src ? 'Change photo' : 'Add photo'; };
    if (x.hasPhoto) photoGet(x.id).then(showPh);
    $('#xPh').addEventListener('change', async (e) => { const f = e.target.files[0]; if (!f) return; try { photo = await shrinkPhoto(f); showPh(photo); } catch { toast('Could not read that photo'); } });
    $('#xPhDel').addEventListener('click', () => { photo = null; showPh(null); });
    $('#xImg').addEventListener('click', () => { const w = window.open(); if (w) w.document.write(`<img src="${$('#xImg').src}" style="max-width:100%">`); });
    $('#xSave').addEventListener('click', async () => {
      const amount = Number($('#xAmt').value || 0);
      if (!$('#xDesc').value.trim() || amount <= 0) { toast('Add a description and amount'); return; }
      Object.assign(x, { description: $('#xDesc').value.trim(), amount, date: $('#xDate').value, type: $('#xType').value, paidBy: $('#xBy').value.trim(), bookingCode: $('#xBk').value.trim() });
      if (photo !== undefined) { await photoPut(x.id, photo); x.hasPhoto = !!photo; }
      if (!ex) data.expenses.push(x);
      save(); close(); toast('Expense saved ✓');
    });
    const d = $('#xDel');
    if (d) d.addEventListener('click', () => { if (confirm('Delete this expense?')) { data.expenses = data.expenses.filter((e) => e.id !== x.id); photoPut(x.id, null); save(); close(); } });
  }

  // ---------- More pages ----------
  function openMore(page) {
    if (page === 'inventory') {
      sheet('Inventory', `<p class="muted small">Available = owned − damaged. On each date, booked items are also subtracted (see Calendar).</p>
        ${data.items.map((it, i) => `${i === 0 || groupOf(data.items[i - 1]) !== groupOf(it) ? `<div class="qhead" style="margin-top:18px">${esc(GROUPS.find((g) => g.id === groupOf(it)).name)}</div>` : ''}<div class="sec" data-inv="${i}"><h4>${dot(it)}${esc(it.name)}${it.consumable ? ' <span class="pill p-gold">disposable — stock on hand</span>' : ''}</h4>
          <div class="grid3"><label>${it.consumable ? 'Bought (total)' : 'Owned'} <input type="number" min="0" class="i-owned" value="${it.owned}"></label>
          <label>Damaged <input type="number" min="0" class="i-dam" value="${it.damaged || 0}"></label>
          <label>${it.consumable ? 'Left' : 'Available'} <input disabled value="${it.consumable ? coversLeft(it) : Number(it.owned || 0) - Number(it.damaged || 0)}"></label></div>
          <div class="grid2"><label>Capital cost (₱) <input type="number" min="0" class="i-cap" value="${it.capital || 0}"></label>
          <label>Replacement cost (₱) <input type="number" min="0" class="i-rep" value="${it.replacement || 0}"></label></div></div>`).join('')}
        <div class="sec"><h4>Add a new item</h4><div class="grid2"><label>Name <input id="newItemName" placeholder="e.g. Tiffany Chair"></label><label>Price (₱) <input type="number" id="newItemPrice" min="0"></label></div></div>
        <p class="small"><b>Total capital in items:</b> ${peso(data.items.reduce((s, it) => s + Number(it.capital || 0), 0))}</p>`,
        `<button class="btn alt" data-close>Cancel</button><button class="btn" id="invSave">Save</button>`);
      $('#invSave').addEventListener('click', () => {
        $$('[data-inv]').forEach((sec) => { const it = data.items[sec.dataset.inv];
          it.owned = Number($('.i-owned', sec).value || 0); it.damaged = Number($('.i-dam', sec).value || 0);
          it.capital = Number($('.i-cap', sec).value || 0); it.replacement = Number($('.i-rep', sec).value || 0); });
        const nm = $('#newItemName').value.trim();
        if (nm) data.items.push({ id: 'i' + uid(), name: nm, short: nm, price: Number($('#newItemPrice').value || 0), owned: 0, damaged: 0, capital: 0, replacement: 0 });
        save(); close(); toast('Inventory saved ✓');
      });
    } else if (page === 'pricing') {
      sheet('Prices & packages', `<div class="sec"><h4>Item rates (per event)</h4>
        ${grouped(data.items).map(({ g, items }) => `<div class="qhead">${esc(g.name)}</div>` + (g.id === 'bunny' || g.id === 'kidscover'
          ? `<div class="grid2" data-gprice="${g.id}"><label>Price per piece — all colours (₱) <input class="gp" type="number" min="0" value="${Number(items[0].price) || ''}" placeholder="set price"></label><label>Colours <input disabled value="${esc(items.map((it) => it.color).join(', '))}"></label></div>`
          : items.map((it) => `<div class="grid2" data-price="${data.items.indexOf(it)}"><label>${esc(it.name)} <input class="pr" type="number" min="0" value="${Number(it.price) || ''}" placeholder="set price"></label><label>Short name <input class="sn" value="${esc(it.short || '')}"></label></div>`).join(''))).join('')}</div>
        ${data.packages.map((p, i) => `<div class="sec" data-pkg="${i}"><h4>Package</h4>
          <div class="grid2"><label>Name <input class="pn" value="${esc(p.name)}"></label><label>Price (₱) <input class="pp" type="number" min="0" value="${p.price}"></label></div>
          <div class="grid3">${data.items.filter((it) => !['bunny', 'kidscover'].includes(groupOf(it))).map((it) => `<label>${esc(it.short || it.name)} <input class="pi" data-item="${esc(it.id)}" type="number" min="0" value="${Number(p.items[it.id] || 0)}"></label>`).join('')}
          ${data.items.some((it) => groupOf(it) === 'bunny') ? `<label>Bunny chairs (any colour) <input class="pg" data-group="bunny" type="number" min="0" value="${Number((p.groups || {}).bunny || 0)}"></label>` : ''}
          ${data.items.some((it) => groupOf(it) === 'kidscover') ? `<label>Disposable covers (any colour) <input class="pg" data-group="kidscover" type="number" min="0" value="${Number((p.groups || {}).kidscover || 0)}"></label>` : ''}</div>
          <label class="row" style="color:var(--text);font-size:.9rem"><input type="checkbox" class="pa" ${p.active !== false ? 'checked' : ''}> Offer this package for new bookings</label>
          <p class="muted small" style="margin:0">Regular price of these items: ${peso(data.items.reduce((s, it) => s + Number(p.items[it.id] || 0) * it.price, 0) + Object.entries(p.groups || {}).reduce((s, [g, n]) => s + n * Number((data.items.find((it) => groupOf(it) === g) || {}).price || 0), 0))}</p></div>`).join('')}
        <button class="btn alt block" id="addPkg" style="margin-top:12px">＋ Add a package</button>`,
        `<button class="btn alt" data-close>Cancel</button><button class="btn" id="priceSave">Save</button>`);
      const savePrices = () => {
        $$('[data-price]').forEach((r) => { const it = data.items[r.dataset.price]; it.price = Number($('.pr', r).value || 0); it.short = $('.sn', r).value.trim() || it.name; });
        $$('[data-gprice]').forEach((r) => { const v = Number($('.gp', r).value || 0); data.items.filter((it) => groupOf(it) === r.dataset.gprice).forEach((it) => { it.price = v; }); });
        $$('[data-pkg]').forEach((s) => { const p = data.packages[s.dataset.pkg]; p.name = $('.pn', s).value.trim() || p.name; p.price = Number($('.pp', s).value || 0); p.active = $('.pa', s).checked;
          p.items = {}; $$('.pi', s).forEach((x) => { if (Number(x.value) > 0) p.items[x.dataset.item] = Number(x.value); });
          p.groups = {}; $$('.pg', s).forEach((x) => { if (Number(x.value) > 0) p.groups[x.dataset.group] = Number(x.value); }); });
      };
      $('#priceSave').addEventListener('click', () => { savePrices(); save(); close(); toast('Prices saved ✓'); });
      $('#addPkg').addEventListener('click', () => { savePrices(); data.packages.push({ id: 'pk' + uid(), name: 'New package', price: 0, items: {}, groups: {}, active: true }); save(false); openMore('pricing'); });
    } else if (page === 'templates') {
      sheet('Message templates', `<p class="muted small">Placeholders like {client}, {code}, {date}, {location}, {items}, {breakdown} (price per item), {itemLines}, {total}, {paid}, {balance}, {payment}, {rates}, {business} are filled in automatically.</p>
        ${data.templates.map((t, i) => `<div class="sec" data-tpli="${i}"><label>Name <input class="tn" value="${esc(t.name)}"></label><label>Text <textarea class="tt" style="min-height:160px">${esc(t.text)}</textarea></label></div>`).join('')}
        <button class="btn alt block" id="openMsgs" style="margin-top:12px">Preview & copy a message</button>`,
        `<button class="btn alt" data-close>Cancel</button><button class="btn" id="tplSave">Save</button>`);
      $('#tplSave').addEventListener('click', () => { $$('[data-tpli]').forEach((s) => { const t = data.templates[s.dataset.tpli]; t.name = $('.tn', s).value.trim() || t.name; t.text = $('.tt', s).value; }); save(); close(); toast('Templates saved ✓'); });
      $('#openMsgs').addEventListener('click', () => openMessages(null));
    } else if (page === 'rules') {
      sheet('Operations rules', `<div class="sec"><textarea id="rulesText" style="min-height:420px">${esc(data.rules)}</textarea></div>`,
        `<button class="btn alt" data-close>Close</button><button class="btn" id="rulesSave">Save</button>`);
      $('#rulesSave').addEventListener('click', () => { data.rules = $('#rulesText').value; save(); close(); toast('Rules saved ✓'); });
    } else if (page === 'settings') {
      const s = data.settings;
      sheet('Business settings', `<div class="sec">
        <label>Business name <input id="sName" value="${esc(s.businessName)}"></label>
        <label>Area <input id="sArea" value="${esc(s.area)}" placeholder="e.g. Alfonso, Cavite"></label>
        <label>Owners (comma separated) <input id="sOwners" value="${esc(s.owners)}"></label>
        <label>Payment details (used in messages) <textarea id="sPay">${esc(s.paymentDetails)}</textarea></label>
        <div class="grid2"><label>Booking ID prefix <input id="sPre" value="${esc(s.idPrefix)}"></label><label>Next booking number <input type="number" id="sNext" min="1" value="${s.nextNo}"></label></div>
        <label>Low stock warning below <input type="number" id="sLow" min="0" value="${s.lowStockAt}"></label>
        <label>Delivery areas & fees — one per line, like <i>2–5 km = 50</i> <textarea id="sZones" style="min-height:120px">${esc((s.zones || []).map((z) => `${z.name} = ${z.fee}`).join('\n'))}</textarea></label>
        <p class="muted small" style="margin:0">Next new booking will be <b>${esc(nextCode())}</b>.</p></div>`,
        `<button class="btn alt" data-close>Cancel</button><button class="btn" id="setSave">Save</button>`);
      $('#setSave').addEventListener('click', () => {
        s.zones = $('#sZones').value.split('\n').map((l) => l.split('=')).filter((x) => x[0].trim()).map(([n, f]) => ({ name: n.trim(), fee: Number(String(f || '0').replace(/[^\d.]/g, '')) || 0 }));
        Object.assign(s, { businessName: $('#sName').value.trim() || s.businessName, area: $('#sArea').value.trim(), owners: $('#sOwners').value.trim(), paymentDetails: $('#sPay').value.trim(), idPrefix: $('#sPre').value.trim(), nextNo: Number($('#sNext').value || 1), lowStockAt: Number($('#sLow').value || 0) });
        save(); close(); toast('Settings saved ✓');
      });
    } else if (page === 'backup') {
      sheet('Backup & restore', `<div class="sec">
        <p class="small" style="margin:0">Your data is saved <b>on this device only</b>: ${data.bookings.length} bookings, ${data.expenses.length} expenses. Download a backup regularly, and use it to move everything to another phone or laptop.</p>
        <button class="btn" id="bkDown">⬇ Download backup</button>
        <label class="btn alt" style="cursor:pointer">⬆ Restore from a backup<input type="file" id="bkUp" accept=".json,application/json" hidden></label>
        ${data.savedAt ? `<p class="muted small" style="margin:0">Last saved ${new Date(data.savedAt).toLocaleString('en-PH')}</p>` : ''}</div>`,
        `<button class="btn alt" data-close>Close</button>`);
      $('#bkDown').addEventListener('click', () => {
        const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `EKT Rentals Backup ${todayISO()}.json`;
        document.body.appendChild(a); a.click(); a.parentNode.removeChild(a);
        data.lastBackup = new Date().toISOString(); save(); toast('Backup downloaded ✓');
      });
      $('#bkUp').addEventListener('change', async (e) => {
        const file = e.target.files[0]; if (!file) return;
        try {
          const d = JSON.parse(await file.text());
          if (!Array.isArray(d.bookings) || !Array.isArray(d.items)) throw new Error();
          if (!confirm(`Replace everything on this device with this backup (${d.bookings.length} bookings)?`)) return;
          data = normalize(d); save(); close(); toast('Backup restored ✓');
        } catch { toast('That file is not an EKT Rentals backup'); }
      });
    }
  }

  // ---------- events ----------
  document.addEventListener('click', (e) => {
    const t = (sel) => e.target.closest(sel);
    let el;
    if ((el = t('.tabbar button'))) return go(el.dataset.tab);
    if (t('#quickNew')) return openForm(null, tab === 'calendar' ? calSel : '');
    if ((el = t('[data-close]'))) return close();
    if ((el = t('[data-open]'))) return openBooking(el.dataset.open);
    if ((el = t('[data-back]'))) return openBooking(el.dataset.back);
    if ((el = t('[data-edit]'))) return openForm(el.dataset.edit);
    if ((el = t('[data-new]'))) return openForm(null, el.dataset.new);
    if ((el = t('[data-addpay]'))) return addPayment(el.dataset.addpay);
    if ((el = t('[data-msg]'))) return openMessages(el.dataset.msg);
    if ((el = t('[data-tpl]'))) return openMessages(el.dataset.bid || null, el.dataset.tpl);
    if ((el = t('[data-deliv]'))) {
      const b = data.bookings.find((x) => x.id === el.dataset.deliv); b.delivery = el.dataset.to; save(); toast(`${b.code}: ${b.delivery} ✓`);
      if (b.delivery === 'Picked Up') return openMessages(b.id, 'thanks');
      return openBooking(b.id);
    }
    if ((el = t('[data-bfilter]'))) { bFilter = el.dataset.bfilter; return renderBookings(); }
    if ((el = t('[data-day]'))) { calSel = el.dataset.day; return renderCalendar(); }
    if ((el = t('[data-mstep]'))) {
      const n = Number(el.dataset.mstep);
      if (el.dataset.mbar === 'cal') { calMonth = shiftMonth(calMonth, n); calSel = `${calMonth}-01`; return renderCalendar(); }
      moneyMonth = shiftMonth(moneyMonth, n); return renderMoney();
    }
    if ((el = t('[data-seg]'))) { moneySeg = el.dataset.seg; return renderMoney(); }
    if ((el = t('[data-all]'))) { moneyAll = el.dataset.all === '1'; return renderMoney(); }
    if ((el = t('[data-quote]'))) return openQuote();
    if ((el = t('[data-prep]'))) return openPrep(el.dataset.prep);
    if ((el = t('[data-report]'))) return openReport();
    if ((el = t('[data-sync]'))) return openSync();
    if ((el = t('[data-depret]'))) { const b = data.bookings.find((x) => x.id === el.dataset.depret); b.depositReturned = true; save(); toast('Deposit marked returned ✓'); return openBooking(b.id); }
    if ((el = t('[data-receipt]'))) return openReceipt(el.dataset.receipt);
    if ((el = t('[data-clients]'))) return openClients();
    if ((el = t('[data-client]'))) return openClient(el.dataset.client);
    if ((el = t('[data-bookagain]'))) {
      const c = clientList().find((x) => x.key === el.dataset.bookagain);
      return openForm(null, '', { client: c.name, contact: c.contact, location: c.location, source: c.count ? 'Repeat client' : c.source });
    }
    if ((el = t('[data-newexp]'))) return openExpense(null);
    if ((el = t('[data-exp]'))) return openExpense(el.dataset.exp);
    if ((el = t('[data-more]'))) return openMore(el.dataset.more);
    if ((el = t('[data-goto]'))) {
      if (el.dataset.date) { calSel = el.dataset.date; calMonth = monthKey(el.dataset.date); }
      if (el.dataset.filter) bFilter = el.dataset.filter;
      return go(el.dataset.goto);
    }
  });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });

  load().then(() => { save(false); render(); setSync(syncCfg() ? 'busy' : 'off'); if (syncCfg()) sync(); });
})();
