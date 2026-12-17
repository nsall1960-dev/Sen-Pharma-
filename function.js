const MEDS = [
  { id: 'doliprane', name: 'Doliprane 1000 mg', cat: 'Paracétamol', img: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=300&q=80' },
  { id: 'amoxicilline', name: 'Amoxicilline 1g', cat: 'Antibiotique', img: 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?auto=format&fit=crop&w=300&q=80' },
  { id: 'vitc', name: 'Vitamine C 500 mg', cat: 'Complément alimentaire', img: 'https://images.unsplash.com/photo-1550572017-edd951b55104?auto=format&fit=crop&w=300&q=80' },
  { id: 'metformine', name: 'Metformine 850 mg', cat: 'Antidiabétique', img: '' }
];

function ymd(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
const D = n => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return ymd(d);
};

const PHARMS = [
  {
    id: 'p1', tel: '+221338000001', gardes: [{ type: 'sunday', from: D(-60), to: D(300) }],
    name: 'Pharmacie du Point E', quartier: 'Point E, Dakar', address: "Rue 10 x Bd de l'Est",
    lat: 14.6937, lng: -17.4601, status: 'certified',
    stock: {
      doliprane: { qty: 40, price: 2500, rx: false },
      amoxicilline: { qty: 12, price: 3200, rx: false },
      vitc: { qty: 3, price: 1500, rx: false }
    }
  },
  {
    id: 'p2', tel: '+221338000002', gardes: [{ type: 'night', from: D(-60), to: D(300) }],
    name: 'Pharmacie Médina', quartier: 'Médina, Dakar', address: 'Rue 6 x Blaise Diagne',
    lat: 14.6786, lng: -17.4519, status: 'certified',
    stock: {
      doliprane: { qty: 25, price: 2400, rx: false },
      metformine: { qty: 30, price: 4100, rx: true },
      vitc: { qty: 0, price: 1400, rx: false }
    }
  },
  {
    id: 'p3', tel: '+221338000003', gardes: [{ type: 'full', from: D(-3), to: D(3) }],
    name: 'Pharmacie Pikine Centre', quartier: 'Pikine', address: 'Route de Rufisque',
    lat: 14.7549, lng: -17.3985, status: 'certified',
    stock: {
      amoxicilline: { qty: 8, price: 3000, rx: true },
      doliprane: { qty: 60, price: 2550, rx: false }
    }
  }
];

const STATUS = {
  pending: ['En attente de vérification', 'fa-hourglass-half'],
  certified: ['Éligible / Certifiée', 'fa-circle-check'],
  unverified: ['Non vérifiée', 'fa-circle-xmark'],
  suspended: ['Suspendue', 'fa-ban']
};

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Number(n).toLocaleString('fr-FR') + ' FCFA';

let rxOk = false, rxPending = null, rxUrl = '', userPos = null, cart = [], myPharm = null, session = null;

function showSpace(s) {
  if (s === 'login' && session) s = session.role;
  if ((s === 'admin' || s === 'verifier') && (!session || session.role !== s)) s = 'login';
  ['client', 'vendor', 'admin', 'verifier', 'login'].forEach(v => {
    $(v + '-view').style.display = v === s ? 'block' : 'none';
    const t = $('tab-' + v);
    if (t) t.classList.toggle('active', v === s);
  });
  if (s === 'client') renderCatalogue();
  if (s === 'admin' || s === 'verifier') renderTeam();
  window.scrollTo(0, 0);
}

function previewRx(input) {
  const f = input.files[0];
  if (!f) return;
  if (f.size > 8 * 1024 * 1024) {
    alert('Fichier trop lourd (8 Mo max).');
    input.value = '';
    return;
  }
  rxPending = f;
  const box = $('rx-preview');
  box.innerHTML = '';
  if (f.type.startsWith('image/')) {
    const i = document.createElement('img');
    i.src = URL.createObjectURL(f);
    i.alt = 'Aperçu ordonnance';
    box.appendChild(i);
  } else {
    box.textContent = '📄 ' + f.name;
  }
  $('rx-validate').disabled = false;
}

function validateRx() {
  if (rxPending) {
    rxOk = true;
    rxUrl = URL.createObjectURL(rxPending);
    updateRxUI();
  }
}

function removeRx() {
  rxOk = false;
  rxPending = null;
  rxUrl = '';
  $('rx-file').value = '';
  $('rx-preview').innerHTML = '';
  $('rx-validate').disabled = true;
  updateRxUI();
}

function updateRxUI() {
  const s = $('rx-status');
  s.className = 'rx-status ' + (rxOk ? 'ok' : 'locked');
  s.innerHTML = rxOk ? '<i class="fa-solid fa-lock-open"></i> Ordonnance ajoutée' : '<i class="fa-solid fa-lock"></i> Aucune ordonnance';
  $('rx-remove').style.display = rxOk ? 'inline-block' : 'none';
  $('rx-validate').style.display = rxOk ? 'none' : 'inline-flex';
  renderCatalogue();
}

function dist(a, b) {
  const r = x => x * Math.PI / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

function locateUser() {
  if (!navigator.geolocation) return alert('Géolocalisation non supportée.');
  $('loc-label').textContent = 'Localisation...';
  navigator.geolocation.getCurrentPosition(
    p => {
      userPos = { lat: p.coords.latitude, lng: p.coords.longitude };
      $('loc-label').textContent = 'Position détectée';
      renderCatalogue();
    },
    () => {
      $('loc-label').textContent = 'Me localiser';
      alert('Position refusée ou indisponible.');
    }
  );
}

const mapLink = p => `https://www.google.com/maps?q=${p.lat},${p.lng}`;

function offersFor(m) {
  const byPrice = $('sort-select').value === 'price';
  return PHARMS
    .filter(p => p.status === 'certified' && p.stock[m.id] && (!$('garde-only').checked || dutyNow(p)))
    .map(p => ({ p, ...p.stock[m.id], d: userPos ? dist(userPos, p) : null }))
    .sort((a, b) => byPrice ? a.price - b.price : (a.d ?? 1e9) - (b.d ?? 1e9) || a.price - b.price);
}

function renderCatalogue() {
  renderGarde();
  const q = $('client-search-input').value.trim().toLowerCase();
  const list = MEDS.filter(m => (!q || (m.name + ' ' + m.cat).toLowerCase().includes(q)) && offersFor(m).length > 0);
  if (!list.length) {
    $('products-grid-container').innerHTML = '<p class="empty-cart-msg">Aucun médicament trouvé.</p>';
    return;
  }
  $('products-grid-container').innerHTML = list.map(m => {
    const offers = offersFor(m);
    const nRx = offers.filter(o => o.rx).length;
    const badge = nRx === 0
      ? '<span class="tag-stock in">Sans ordonnance</span>'
      : nRx === offers.length
      ? '<span class="tag-rx">Sur ordonnance</span>'
      : '<span class="tag-mix">Selon la pharmacie</span>';
    const rows = offers.map(o => {
      const out = o.qty <= 0;
      const locked = o.rx && !rxOk;
      const st = out ? '<span class="s-out">Rupture</span>' : o.qty <= 5 ? `<span class="s-low">Stock faible (${o.qty})</span>` : `<span class="s-in">En stock (${o.qty})</span>`;
      const btn = out ? '' : locked
        ? '<button class="btn-add" disabled><i class="fa-solid fa-lock"></i> Ordonnance requise</button>'
        : `<button class="btn-add" onclick="addToCart('${m.id}','${o.p.id}')"><i class="fa-solid fa-cart-plus"></i> Ajouter</button>`;
      return `<div class="offer"><div class="offer-info"><strong>${esc(o.p.name)} <i class="fa-solid fa-circle-check verified-ico" title="Pharmacie certifiée"></i></strong>${dutyNow(o.p) ? ' <span class="tag-garde"><i class="fa-solid fa-moon"></i> De garde</span>' : ''}
        <small><i class="fa-solid fa-location-dot"></i> ${esc(o.p.quartier)} – ${esc(o.p.address)}${o.d !== null ? ' · ' + o.d.toFixed(1) + ' km' : ''} · <a href="${mapLink(o.p)}" target="_blank" rel="noopener">Voir sur la carte</a></small>
        ${st} ${o.rx ? '<span class="tag-rx">Sur ordonnance</span>' : ''}</div>
        <div class="offer-buy"><span class="price">${fmt(o.price)}</span>${btn}</div></div>`;
    }).join('');
    const media = m.img ? `<img src="${m.img}" alt="${esc(m.name)}" onerror="imgFail(this)">` : '<div class="med-icon"><i class="fa-solid fa-pills"></i></div>';
    return `<div class="product-card">${badge}${media}<h3>${esc(m.name)}</h3><p class="product-category">${esc(m.cat)}</p>
      ${nRx && !rxOk ? '<div class="lock-msg"><i class="fa-solid fa-lock"></i> Ordonnance requise dans certaines pharmacies. <a href="#rx-box">Ajouter mon ordonnance</a></div>' : ''}
      <div class="offers">${rows}</div></div>`;
  }).join('');
}

const GARDE_LABEL = { night: 'Garde de nuit · 20h–8h', sunday: 'Garde du dimanche', full: 'Garde 24h/24' };
const fdate = x => x.split('-').reverse().join('/');

function dutyNow(p, now = new Date()) {
  const h = now.getHours(), today = ymd(now);
  return (p.gardes || []).find(g => {
    if (g.type === 'night') {
      const r = new Date(now);
      if (h < 8) r.setDate(r.getDate() - 1);
      const k = ymd(r);
      return (h >= 20 || h < 8) && k >= g.from && k <= g.to;
    }
    if (g.type === 'sunday') return now.getDay() === 0 && today >= g.from && today <= g.to;
    return today >= g.from && today <= g.to;
  });
}

function renderGarde() {
  $('garde-time').textContent = new Date().toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' });
  const list = PHARMS
    .filter(p => p.status === 'certified' && dutyNow(p))
    .map(p => ({ p, g: dutyNow(p), d: userPos ? dist(userPos, p) : null }))
    .sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9));
  $('garde-client').innerHTML = list.length
    ? list.map(({ p, g, d }) => `<div class="garde-card"><strong>${esc(p.name)} <i class="fa-solid fa-circle-check verified-ico"></i></strong>
      <span class="garde-type"><i class="fa-solid fa-moon"></i> ${GARDE_LABEL[g.type]}</span>
      <small><i class="fa-solid fa-location-dot"></i> ${esc(p.quartier)} – ${esc(p.address)}${d !== null ? ' · ' + d.toFixed(1) + ' km' : ''}</small>
      <span class="garde-actions">${p.tel ? `<a href="tel:${esc(p.tel)}"><i class="fa-solid fa-phone"></i> Appeler</a>` : ''}<a href="${mapLink(p)}" target="_blank" rel="noopener"><i class="fa-solid fa-route"></i> Itinéraire</a></span></div>`).join('')
    : '<p class="garde-empty">Aucune pharmacie de garde enregistrée en ce moment.</p>';
}

function renderGardePlan() {
  const g = myPharm ? myPharm.gardes : [], on = myPharm && dutyNow(myPharm);
  $('garde-now').className = 'verif-badge ' + (on ? 'certified' : 'pending');
  $('garde-now').innerHTML = on ? '<i class="fa-solid fa-moon"></i> Actuellement de garde' : '<i class="fa-regular fa-clock"></i> Pas de garde en ce moment';
  $('garde-list').innerHTML = g.length
    ? g.map((x, i) => `<div class="garde-row"><span><strong>${GARDE_LABEL[x.type]}</strong> · du ${fdate(x.from)} au ${fdate(x.to)}</span><button class="btn-secondary" title="Supprimer" onclick="delGarde(${i})"><i class="fa-solid fa-trash"></i></button></div>`).join('')
    : '<p class="empty-cart-msg">Aucune garde programmée.</p>';
}

$('gardeForm').addEventListener('submit', e => {
  e.preventDefault();
  if (!myPharm || myPharm.status !== 'certified') return;
  const g = { type: $('g-type').value, from: $('g-from').value, to: $('g-to').value };
  if (g.to < g.from) return alert('La date de fin doit être après la date de début.');
  myPharm.gardes.push(g);
  e.target.reset();
  renderGardePlan();
  renderCatalogue();
});

function delGarde(i) {
  myPharm.gardes.splice(i, 1);
  renderGardePlan();
  renderCatalogue();
}

function toggleCart() { $('cart-drawer').classList.toggle('open'); }

function addToCart(mid, pid) {
  const m = MEDS.find(x => x.id === mid), p = PHARMS.find(x => x.id === pid), st = p && p.stock[mid];
  if (!m || !st) return;
  if (st.rx && !rxOk) return alert('Ordonnance requise pour ce médicament dans cette pharmacie.');
  const key = mid + '|' + pid, it = cart.find(i => i.key === key);
  if (it) { if (it.quantity < st.qty) it.quantity++; }
  else cart.push({ key, mid, pid, name: m.name, pharm: p.name, price: st.price, quantity: 1 });
  updateCartUI();
  $('cart-drawer').classList.add('open');
}

const cartRx = i => {
  const p = PHARMS.find(x => x.id === i.pid);
  return !!(p && p.stock[i.mid] && p.stock[i.mid].rx);
};

function removeFromCart(key) {
  cart = cart.filter(i => i.key !== key);
  updateCartUI();
}

function updateCartUI() {
  $('cart-badge').textContent = cart.reduce((s, i) => s + i.quantity, 0);
  if (!cart.length) {
    $('cart-items-container').innerHTML = '<p class="empty-cart-msg">Votre panier est vide.</p>';
    $('cart-footer-section').style.display = 'none';
    return;
  }
  $('cart-footer-section').style.display = 'block';
  const nPh = new Set(cart.map(i => i.pid)).size;
  $('cart-split').textContent = nPh > 1
    ? `Votre panier concerne ${nPh} pharmacies : une commande sera envoyée à chacune.`
    : 'Ces informations seront envoyées à la pharmacie choisie.';
  $('cart-items-container').innerHTML = cart.map(i => `<div class="cart-item"><div><h4>${esc(i.name)} ${cartRx(i) ? '<span class="tag-rx">Ord.</span>' : ''}</h4><p>${fmt(i.price)} x ${i.quantity}</p><small>${esc(i.pharm)}</small></div>
    <button onclick="removeFromCart('${i.key}')" style="background:none;border:none;color:red;cursor:pointer"><i class="fa-solid fa-trash"></i></button></div>`).join('');
  $('cart-total-price').textContent = fmt(cart.reduce((s, i) => s + i.price * i.quantity, 0));
}

let clientPos = null, ORDERS = [], lastOrderIds = [];
const ORD_STATUS = {
  new: ['Commande reçue', 0, 'pending'],
  preparing: ['En préparation', 1, 'progress'],
  delivering: ['En cours de route', 2, 'progress'],
  delivered: ['Livrée', 3, 'certified']
};

function addClientPos() {
  if (!navigator.geolocation) return alert('Géolocalisation non supportée : saisissez votre adresse.');
  $('ck-gps-label').textContent = 'Localisation...';
  navigator.geolocation.getCurrentPosition(
    p => {
      clientPos = { lat: p.coords.latitude, lng: p.coords.longitude };
      $('ck-gps-label').textContent = 'Position ajoutée';
      $('ck-gps-status').innerHTML = `<i class="fa-solid fa-circle-check verified-ico"></i> Position enregistrée (précision ≈ ${Math.round(p.coords.accuracy)} m)`;
    },
    () => {
      $('ck-gps-label').textContent = 'Ajouter ma position';
      $('ck-gps-status').textContent = 'Position refusée ou indisponible : saisissez votre adresse.';
    }
  );
}

function checkout() {
  const g = id => $(id).value.trim(), F = ['ck-prenom', 'ck-nom', 'ck-tel', 'ck-addr'];
  const prenom = g('ck-prenom'), nom = g('ck-nom'), tel = g('ck-tel').replace(/[\s.\-]/g, ''), addr = g('ck-addr');
  F.forEach(i => $(i).classList.remove('err'));
  const bad = [];
  if (prenom.length < 2) bad.push('ck-prenom');
  if (nom.length < 2) bad.push('ck-nom');
  if (!/^(\+?221)?(7[05678]|3[03])\d{7}$/.test(tel)) bad.push('ck-tel');
  if (!addr && !clientPos) bad.push('ck-addr');
  if (bad.length) {
    bad.forEach(i => $(i).classList.add('err'));
    $(bad[0]).focus();
    return alert('Merci de renseigner votre prénom, votre nom, un numéro de téléphone valide (ex : 77 123 45 67) et votre adresse ou votre position.');
  }
  if (cart.some(cartRx) && !rxOk) return alert('Une ordonnance est requise pour certains produits du panier.');
  const method = document.querySelector('input[name="payment_method"]:checked').value;
  const groups = {};
  cart.forEach(i => (groups[i.pid] = groups[i.pid] || []).push(i));
  const ids = [], names = [];
  Object.entries(groups).forEach(([pid, items]) => {
    const p = PHARMS.find(x => x.id === pid);
    if (!p) return;
    const id = 'MPC' + Math.floor(10000 + Math.random() * 90000);
    const lines = items.map(i => ({ name: i.name, qty: i.quantity, price: i.price, rx: cartRx(i) }));
    items.forEach(i => { const s = p.stock[i.mid]; if (s) s.qty = Math.max(0, s.qty - i.quantity); });
    ORDERS.push({
      id, pid, pharm: p.name, customer: { prenom, nom, tel, addr, pos: clientPos },
      items: lines, total: lines.reduce((s, l) => s + l.price * l.qty, 0),
      method, rxUrl, rxName: rxPending ? rxPending.name : '', status: 'new', at: new Date()
    });
    ids.push(id);
    names.push(p.name);
  });
  lastOrderIds = ids;
  alert(`Commande validée avec succès !\nEnvoyée à : ${names.join(', ')}\nMode de règlement choisi : ${method}\nExpédition express en cours (10-15 min).`);
  cart = [];
  updateCartUI();
  toggleCart();
  $('tracking-section').style.display = 'block';
  updateTracking();
  $('tracking-section').scrollIntoView({ behavior: 'smooth' });
  renderOrders();
  renderCatalogue();
}

function updateTracking() {
  const os = ORDERS.filter(o => lastOrderIds.includes(o.id));
  if (!os.length) return;
  const idx = Math.min(...os.map(o => ORD_STATUS[o.status][1]));
  [...$('stepper').children].forEach((s, i) => s.className = 'step' + (idx === 3 || i < idx ? ' completed' : i === idx ? ' active' : ''));
  $('track-badge').textContent = Object.values(ORD_STATUS)[idx][0];
  $('order-id').textContent = 'Commande' + (os.length > 1 ? 's ' : ' ') + os.map(o => '#' + o.id).join(', ');
  $('order-pharms').textContent = [...new Set(os.map(o => o.pharm))].join(', ');
}

function orderCard(o) {
  const [lab, , cls] = ORD_STATUS[o.status], c = o.customer;
  const next = { new: ['preparing', 'Accepter et préparer'], preparing: ['delivering', 'Lancer la livraison'], delivering: ['delivered', 'Marquer livrée'] }[o.status];
  return `<div class="order-card"><div class="order-head"><strong>#${o.id} · ${o.at.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</strong><span class="verif-badge ${cls}">${lab}</span></div>
    <div class="order-cust"><span><i class="fa-solid fa-user"></i> ${esc(c.prenom)} ${esc(c.nom)}</span>
      <span><i class="fa-solid fa-phone"></i> <a href="tel:${esc(c.tel)}">${esc(c.tel)}</a></span>
      <span><i class="fa-solid fa-location-dot"></i> ${esc(c.addr || 'Adresse non saisie')}${c.pos ? ` · <a href="${mapLink(c.pos)}" target="_blank" rel="noopener">Position GPS du client</a>` : ''}</span></div>
    <ul class="order-items">${o.items.map(i => `<li>${i.qty} × ${esc(i.name)} – ${fmt(i.price * i.qty)}${i.rx ? ' <span class="tag-rx">Ordonnance</span>' : ''}</li>`).join('')}</ul>
    <div class="order-head"><span>Paiement : <strong>${esc(o.method)}</strong> · Total <strong>${fmt(o.total)}</strong></span>
      ${o.rxUrl && o.items.some(i => i.rx) ? `<a href="${o.rxUrl}" target="_blank" rel="noopener"><i class="fa-solid fa-file-prescription"></i> Voir l'ordonnance</a>` : ''}</div>
    ${next ? `<div class="order-actions"><button class="btn-primary" onclick="setOrder('${o.id}','${next[0]}')">${next[1]}</button></div>` : ''}</div>`;
}

function setOrder(id, st) {
  const o = ORDERS.find(x => x.id === id);
  if (o) { o.status = st; renderOrders(); updateTracking(); }
}

function renderOrders() {
  const sel = $('ord-ph'), cur = sel.value;
  sel.innerHTML = PHARMS.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
  sel.value = PHARMS.some(p => p.id === cur) ? cur : PHARMS[0].id;
  const list = ORDERS.filter(o => o.pid === sel.value).reverse();
  $('ord-count').textContent = list.length;
  const nNew = ORDERS.filter(o => o.status === 'new').length;
  $('ord-badge').style.display = nNew ? 'inline' : 'none';
  $('ord-badge').textContent = nNew;
  $('orders-list').innerHTML = list.length ? list.map(orderCard).join('') : '<p class="empty-cart-msg">Aucune commande pour le moment.</p>';
}

function gpsStatus() {
  const la = parseFloat($('ph-lat').value), ln = parseFloat($('ph-lng').value);
  const ok = !isNaN(la) && !isNaN(ln) && Math.abs(la) <= 90 && Math.abs(ln) <= 180;
  $('gps-status').innerHTML = ok ? `<i class="fa-solid fa-circle-check verified-ico"></i> Position enregistrée (${la.toFixed(5)}, ${ln.toFixed(5)})` : 'Position non renseignée.';
  $('gps-label').textContent = ok ? 'Position enregistrée ✓' : 'Utiliser ma position';
  return ok;
}

function fillGps() {
  if (!navigator.geolocation) return alert('Géolocalisation non supportée. Utilisez la saisie manuelle.');
  $('gps-label').textContent = 'Localisation en cours...';
  navigator.geolocation.getCurrentPosition(
    p => { $('ph-lat').value = p.coords.latitude.toFixed(6); $('ph-lng').value = p.coords.longitude.toFixed(6); gpsStatus(); },
    () => { gpsStatus(); alert('Position refusée ou indisponible. Autorisez la localisation ou utilisez la saisie manuelle.'); },
    { enableHighAccuracy: true, timeout: 15000 }
  );
}

function parseMapLink(v) {
  const m = v.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || v.match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/) || v.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  if (m) { $('ph-lat').value = m[1]; $('ph-lng').value = m[2]; }
  gpsStatus();
}

$('pharmForm').addEventListener('submit', e => {
  e.preventDefault();
  const c = $('ph-cert').files[0];
  if (!gpsStatus()) return alert('Veuillez enregistrer la position de la pharmacie (bouton « Utiliser ma position »).');
  const d = {
    name: $('ph-name').value.trim(), agrement: $('ph-agrement').value.trim(),
    address: $('ph-address').value.trim(), quartier: $('ph-quartier').value.trim(), tel: $('ph-tel').value.trim(),
    lat: parseFloat($('ph-lat').value), lng: parseFloat($('ph-lng').value),
    certName: c ? c.name : '', certUrl: c ? URL.createObjectURL(c) : '',
    submittedAt: new Date(), status: 'pending', review: null, draft: null
  };
  const re = !!myPharm;
  if (re) Object.assign(myPharm, d);
  else { myPharm = { id: 'my', gardes: [], stock: {}, ...d }; PHARMS.push(myPharm); }
  $('register-section').style.display = 'none';
  notify(['admin', 'verifier'], `${re ? 'Dossier corrigé' : 'Nouvelle pharmacie'} : « ${d.name} » a soumis ses documents (agrément ${d.agrement}). En attente de vérification.`);
  logEvent(`${re ? 'Dossier renvoyé' : 'Dossier soumis'} par « ${d.name} »`);
  renderPharmStatus();
  renderOrders();
  $('ord-ph').value = 'my';
  renderOrders();
});

function resubmit() {
  const p = myPharm;
  $('register-section').style.display = 'block';
  $('ph-name').value = p.name; $('ph-agrement').value = p.agrement; $('ph-address').value = p.address;
  $('ph-quartier').value = p.quartier; $('ph-tel').value = p.tel; $('ph-lat').value = p.lat; $('ph-lng').value = p.lng;
  gpsStatus();
  $('register-section').scrollIntoView({ behavior: 'smooth' });
}

function renderPharmStatus() {
  const p = myPharm, [label, ico] = STATUS[p.status], ok = p.status === 'certified';
  $('status-section').style.display = 'block';
  $('st-name').textContent = p.name;
  $('st-info').textContent = `Agrément ${p.agrement} · ${p.address}, ${p.quartier} · Justificatif : ${p.certName || 'non fourni'}`;
  $('st-badge').className = 'verif-badge ' + p.status;
  $('st-badge').innerHTML = `<i class="fa-solid ${ico}"></i> ${label}`;
  $('prod-fieldset').disabled = !ok;
  $('garde-fieldset').disabled = !ok;
  $('prod-note').textContent = {
    pending: "Dossier en cours d'examen par notre vérificateur. Vous pourrez ajouter vos médicaments dès la validation.",
    certified: 'Compte actif : vos produits sont visibles par les clients.',
    unverified: 'Dossier rejeté : corrigez-le et renvoyez-le pour pouvoir ajouter vos médicaments.',
    suspended: "Compte suspendu par l'administrateur : ajout de produits impossible."
  }[p.status];
  const rv = $('st-review'), m = p.review && p.review.motif;
  rv.style.display = m && p.status === 'unverified' ? 'block' : 'none';
  rv.textContent = m ? `Motif du vérificateur : ${m}` : '';
  $('resubmit-btn').style.display = p.status === 'unverified' ? 'inline-flex' : 'none';
  renderCatalogue();
}

function toDataUrl(file, max = 400) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onerror = rej;
    r.onload = () => {
      const im = new Image();
      im.onerror = rej;
      im.onload = () => {
        const k = Math.min(1, max / Math.max(im.width, im.height));
        const c = document.createElement('canvas');
        c.width = im.width * k;
        c.height = im.height * k;
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', .8));
      };
      im.src = r.result;
    };
    r.readAsDataURL(file);
  });
}

async function autoImage(name) {
  const key = name.toLowerCase().split(/[\s\d]/)[0];
  if (key.length < 3) return '';
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 4000);
    const u = 'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=5&gsrsearch=' + encodeURIComponent(key) + '&prop=imageinfo&iiprop=url|mime&iiurlwidth=300&format=json&origin=*';
    const d = await (await fetch(u, { signal: ctl.signal })).json();
    clearTimeout(t);
    const pg = Object.values(d.query?.pages || {}).find(p => p.title.toLowerCase().includes(key) && /^image\/(jpeg|png)/.test(p.imageinfo?.[0]?.mime || ''));
    return pg ? pg.imageinfo[0].thumburl : '';
  } catch (e) { return ''; }
}

function previewPd(input) {
  const f = input.files[0], p = $('pd-prev');
  if (!f) { p.style.display = 'none'; return; }
  p.src = URL.createObjectURL(f);
  p.style.display = 'block';
}

function imgFail(i) {
  i.replaceWith(Object.assign(document.createElement('div'), { className: 'med-icon', innerHTML: '<i class="fa-solid fa-pills"></i>' }));
}

async function setPhoto(id, input) {
  const f = input.files[0];
  if (!f) return;
  const m = MEDS.find(x => x.id === id);
  try { m.img = await toDataUrl(f); } catch (e) { alert('Image illisible.'); }
  renderStock();
  renderCatalogue();
}

$('addProductForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!myPharm || myPharm.status !== 'certified') return;
  const form = e.target, btn = form.querySelector('button[type=submit]'), name = $('pd-name').value.trim();
  btn.disabled = true;
  btn.textContent = 'Ajout en cours...';
  let m = MEDS.find(x => x.name.toLowerCase() === name.toLowerCase()), img = '';
  const file = $('pd-img').files[0];
  if (file) { try { img = await toDataUrl(file); } catch (err) {} }
  else if (!m || !m.img) { img = await autoImage(name); }
  if (!m) { m = { id: 'm' + Date.now(), name, cat: $('pd-cat').value, img }; MEDS.push(m); }
  else if (img) m.img = img;
  myPharm.stock[m.id] = { qty: +$('pd-qty').value, price: +$('pd-price').value, exp: $('pd-exp').value, rx: $('pd-rx').value === '1' };
  form.reset();
  $('pd-prev').style.display = 'none';
  btn.disabled = false;
  btn.innerHTML = '<i class="fa-solid fa-plus-circle"></i> Publier le produit';
  renderStock();
  renderCatalogue();
});

function renderStock() {
  const ents = myPharm ? Object.entries(myPharm.stock) : [];
  if (!ents.length) {
    $('stock-list').innerHTML = '<p class="empty-cart-msg">Aucun produit pour le moment.</p>';
    return;
  }
  $('stock-list').innerHTML = ents.map(([id, s]) => {
    const m = MEDS.find(x => x.id === id);
    return `<div class="stock-row">
      <div class="stock-name">${m.img ? `<img class="stock-thumb" src="${m.img}" alt="" onerror="this.style.display='none'">` : '<span class="stock-thumb ph"><i class="fa-solid fa-pills"></i></span>'}
        <span class="stock-txt"><strong>${esc(m.name)}</strong><small>${esc(m.cat)}</small>
        <label class="photo-btn"><i class="fa-solid fa-camera"></i> Photo<input type="file" accept="image/*" hidden onchange="setPhoto('${id}',this)"></label></span></div>
      <label class="field-mini">Prix (FCFA)<input type="number" min="0" value="${s.price}" onchange="updStock('${id}','price',this.value)"></label>
      <label class="field-mini">Stock<input type="number" min="0" value="${s.qty}" onchange="updStock('${id}','qty',this.value)"></label>
      <label class="rx-toggle"><span class="switch"><input type="checkbox" ${s.rx ? 'checked' : ''} onchange="updStock('${id}','rx',this.checked)"><span class="slider"></span></span>${s.rx ? 'Sur ordonnance' : 'Sans ordonnance'}</label>
      <button class="btn-secondary" title="Retirer" onclick="delStock('${id}')"><i class="fa-solid fa-trash"></i></button></div>`;
  }).join('');
}

function updStock(id, f, v) {
  if (!myPharm || myPharm.status !== 'certified') return;
  const s = myPharm.stock[id];
  s[f] = f === 'rx' ? !!v : Math.max(0, +v || 0);
  if (f === 'rx') renderStock();
  renderCatalogue();
  updateCartUI();
}

function delStock(id) {
  if (!myPharm || myPharm.status !== 'certified') return;
  delete myPharm.stock[id];
  cart = cart.filter(i => !(i.mid === id && i.pid === 'my'));
  updateCartUI();
  renderStock();
  renderCatalogue();
}

const ADMIN = { email: 'admin@senpharma.sn', password: 'Admin@2026', name: 'Administrateur' };
const INVITES = [], VERIFIERS = [], NOTIFS = [], LOG = [];
const nowFr = d => new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const invLink = t => location.href.split('#')[0] + '#invite=' + t;

function logEvent(t) {
  LOG.unshift({ at: new Date(), t });
  if (LOG.length > 40) LOG.pop();
  renderAdmin();
}

function notify(to, text) {
  NOTIFS.unshift({ id: Math.random().toString(36).slice(2), to, text, at: new Date(), read: {} });
  if (session && to.includes(session.role)) toast(text);
  renderBell();
  renderTeam();
}

function toast(t) {
  const d = document.createElement('div');
  d.className = 'toast';
  d.innerHTML = '<i class="fa-solid fa-bell"></i> ' + esc(t);
  $('toasts').appendChild(d);
  setTimeout(() => d.remove(), 7000);
}

const myNotifs = () => session ? NOTIFS.filter(n => n.to.includes(session.role)) : [];

function renderBell() {
  const n = myNotifs().filter(x => !x.read[session.role]).length, b = $('notif-badge');
  b.textContent = n;
  b.style.display = n ? 'inline' : 'none';
  if ($('notif-panel').style.display !== 'none') renderNotifPanel();
}

function renderNotifPanel() {
  const l = myNotifs().slice(0, 20);
  $('notif-panel').innerHTML = '<div class="np-head"><strong>Notifications</strong><button class="btn-secondary" onclick="markRead()">Tout marquer comme lu</button></div>' +
    (l.length ? l.map(n => `<div class="np-item ${n.read[session.role] ? '' : 'new'}"><span>${esc(n.text)}</span><small>${nowFr(n.at)}</small></div>`).join('') : '<p class="empty-cart-msg">Aucune notification.</p>');
}

function toggleNotifs() {
  const p = $('notif-panel');
  if (p.style.display === 'none') { renderNotifPanel(); p.style.display = 'block'; }
  else p.style.display = 'none';
}

function markRead() {
  myNotifs().forEach(n => { n.read[session.role] = true; });
  renderBell();
}

function teamLogin(role, email, name) {
  session = { role, email, name };
  $('tab-admin').style.display = role === 'admin' ? '' : 'none';
  $('tab-verifier').style.display = role === 'verifier' ? '' : 'none';
  $('team-tools').style.display = 'inline-flex';
  renderBell();
  showSpace(role);
}

function teamLogout() {
  session = null;
  $('tab-admin').style.display = 'none';
  $('tab-verifier').style.display = 'none';
  $('team-tools').style.display = 'none';
  $('notif-panel').style.display = 'none';
  showSpace('client');
}

function showActivation(on) {
  $('login-form-wrap').style.display = on ? 'none' : 'block';
  $('activate-wrap').style.display = on ? 'block' : 'none';
}

$('loginForm').addEventListener('submit', e => {
  e.preventDefault();
  const em = $('l-email').value.trim().toLowerCase(), pw = $('l-pass').value;
  if (em === ADMIN.email && pw === ADMIN.password) {
    $('l-err').textContent = '';
    teamLogin('admin', em, ADMIN.name);
    logEvent('Connexion administrateur');
  } else {
    const v = VERIFIERS.find(x => x.email === em && x.password === pw);
    if (v) { $('l-err').textContent = ''; teamLogin('verifier', em, v.name); }
    else $('l-err').textContent = 'Identifiants incorrects.';
  }
  $('l-pass').value = '';
});

$('activateForm').addEventListener('submit', e => {
  e.preventDefault();
  const tk = $('a-token').value.trim(), em = $('a-email').value.trim().toLowerCase();
  const inv = INVITES.find(i => i.token === tk && i.status === 'En attente' && Date.now() <= i.exp);
  if (!inv || inv.email !== em) return $('a-err').textContent = "Invitation invalide, expirée ou adresse e-mail différente.";
  const v = { email: em, name: $('a-name').value.trim(), password: $('a-pass').value, since: new Date() };
  VERIFIERS.push(v);
  inv.status = 'Acceptée';
  $('a-err').textContent = '';
  e.target.reset();
  notify(['admin'], `${v.name} (${em}) a accepté l'invitation et rejoint l'équipe de vérification.`);
  logEvent(`Vérificateur activé : ${em}`);
  teamLogin('verifier', em, v.name);
});

$('inviteForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!session || session.role !== 'admin') return;
  const em = $('inv-email').value.trim().toLowerCase();
  if (VERIFIERS.some(v => v.email === em)) return alert('Cette personne est déjà vérificateur.');
  if (INVITES.some(i => i.email === em && i.status === 'En attente' && Date.now() <= i.exp)) return alert('Une invitation est déjà en attente pour cette adresse.');

  const btn = $('inv-submit-btn');
  const prevHtml = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Envoi...'; }

  const token = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
  const link = invLink(token);
  const invObj = { id: 'i' + Date.now(), email: em, token, status: 'En attente', at: new Date(), exp: Date.now() + 7 * 864e5 };

  let mailStatus = '';
  let mailOk = false;
  try {
    const res = await fetch('/.netlify/functions/invite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: em, token, inviteLink: link })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) {
      mailOk = true;
      mailStatus = `<span style="color:#008f5d;font-weight:600">E-mail envoyé avec succès à ${esc(em)}</span> (Code : <code>${esc(token)}</code>).`;
    } else {
      mailStatus = `<span style="color:#DC2626;font-weight:600">Échec de l'envoi (${res.status}) :</span> ${esc(data.error || 'erreur inconnue')}.`;
    }
  } catch (err) {
    mailStatus = `<span style="color:#DC2626;font-weight:600">Erreur de connexion à /.netlify/functions/invite :</span> ${esc(err.message)}.`;
  }

  INVITES.unshift(invObj);
  $('inv-last').innerHTML = `${mailStatus} Code : <code>${esc(token)}</code> · Lien : <code>${esc(link)}</code>`;
  toast(mailOk ? `Invitation envoyée par e-mail à ${em}.` : `Invitation créée pour ${em} (envoi e-mail à vérifier).`);
  e.target.reset();
  if (btn) { btn.disabled = false; btn.innerHTML = prevHtml; }
  logEvent(mailOk ? `Invitation e-mail envoyée à ${em}` : `Invitation créée (erreur e-mail) pour ${em}`);
  renderAdmin();
});

function copyInvite(id) {
  const i = INVITES.find(x => x.id === id);
  if (!i) return;
  const l = invLink(i.token);
  (navigator.clipboard ? navigator.clipboard.writeText(l).then(() => toast("Lien d'invitation copié."), () => prompt('Copiez ce lien :', l)) : prompt('Copiez ce lien :', l));
}

function cancelInvite(id) {
  const i = INVITES.find(x => x.id === id);
  if (i) { i.status = 'Annulée'; logEvent(`Invitation annulée : ${i.email}`); renderAdmin(); }
}

function removeVerifier(em) {
  if (!confirm('Retirer ce vérificateur ?')) return;
  const k = VERIFIERS.findIndex(v => v.email === em);
  if (k >= 0) { VERIFIERS.splice(k, 1); logEvent(`Vérificateur retiré : ${em}`); renderAdmin(); }
}

function adminAct(id, act) {
  const p = PHARMS.find(x => x.id === id);
  if (!p || !session || session.role !== 'admin') return;
  if (act === 'suspend') { if (!confirm(`Suspendre « ${p.name} » ?`)) return; p.status = 'suspended'; logEvent(`Pharmacie suspendue : ${p.name}`); }
  if (act === 'reverify') { p.status = 'pending'; p.review = null; p.draft = null; logEvent(`Dossier remis en vérification : ${p.name}`); notify(['verifier'], `Dossier « ${p.name} » remis en vérification par l'administrateur.`); }
  if (myPharm && p === myPharm) renderPharmStatus();
  renderCatalogue();
  renderTeam();
}

const INV_CLS = { 'En attente': 'pending', 'Acceptée': 'certified', 'Expirée': 'unverified', 'Annulée': 'unverified' };

function renderAdmin() {
  if (!session || session.role !== 'admin') return;
  $('admin-who').textContent = session.email;
  const sc = k => PHARMS.filter(p => p.status === k).length;
  const prods = PHARMS.filter(p => p.status === 'certified').reduce((n, p) => n + Object.keys(p.stock).length, 0);
  $('admin-stats').innerHTML = [
    ['fa-store', 'Pharmacies actives', sc('certified')],
    ['fa-hourglass-half', 'Dossiers en attente', sc('pending')],
    ['fa-ban', 'Rejetées / suspendues', sc('unverified') + sc('suspended')],
    ['fa-pills', 'Produits au catalogue', prods],
    ['fa-receipt', 'Commandes', ORDERS.length],
    ['fa-coins', 'Volume des commandes', fmt(ORDERS.reduce((n, o) => n + o.total, 0))],
    ['fa-user-check', 'Vérificateurs actifs', VERIFIERS.length]
  ].map(([i, l, v]) => `<div class="stat-card"><i class="fa-solid ${i}"></i><strong>${v}</strong><small>${l}</small></div>`).join('');

  $('inv-list').innerHTML = INVITES.length
    ? INVITES.map(i => {
        const st = i.status === 'En attente' && Date.now() > i.exp ? 'Expirée' : i.status;
        return `<div class="adm-row"><span><strong>${esc(i.email)}</strong><br><small>Code : <code>${esc(i.token)}</code> · Envoyée le ${nowFr(i.at)}</small></span><span class="verif-badge ${INV_CLS[st]}">${st}</span>
          ${st === 'En attente' ? `<span class="adm-btns"><button class="btn-outline" onclick="copyInvite('${i.id}')"><i class="fa-regular fa-copy"></i> Copier le lien</button><button class="btn-secondary" onclick="cancelInvite('${i.id}')">Annuler</button></span>` : ''}</div>`;
      }).join('')
    : '<p class="empty-cart-msg">Aucune invitation envoyée.</p>';

  $('ver-list').innerHTML = VERIFIERS.length
    ? VERIFIERS.map(v => `<div class="adm-row"><span><strong>${esc(v.name)}</strong><br><small>${esc(v.email)} · depuis le ${nowFr(v.since)}</small></span>
      <button class="btn-secondary" onclick="removeVerifier('${esc(v.email)}')">Retirer l'accès</button></div>`).join('')
    : '<p class="empty-cart-msg">Aucun vérificateur actif.</p>';

  $('adm-pharms').innerHTML = PHARMS.map(p => {
    const [lab, ico] = STATUS[p.status];
    const btn = p.status === 'certified'
      ? `<button class="btn-secondary" onclick="adminAct('${p.id}','suspend')">Suspendre</button>`
      : (p.status === 'suspended' || p.status === 'unverified')
      ? `<button class="btn-outline" onclick="adminAct('${p.id}','reverify')">Remettre en vérification</button>`
      : '';
    return `<div class="adm-row"><span><strong>${esc(p.name)}</strong><br><small>Agrément ${esc(p.agrement || '—')} · ${esc(p.quartier)}${p.submittedAt ? ' · soumis le ' + nowFr(p.submittedAt) : ''}${p.certUrl ? ` · <a href="${p.certUrl}" target="_blank" rel="noopener">justificatif</a>` : ''}</small></span>
      <span class="verif-badge ${p.status}"><i class="fa-solid ${ico}"></i> ${lab}</span>${btn}</div>`;
  }).join('');

  $('adm-orders').innerHTML = ORDERS.length
    ? ORDERS.slice(-15).reverse().map(o => `<div class="adm-row"><span><strong>#${esc(o.id)}</strong> · ${esc(o.pharm)}<br><small>${nowFr(o.at)} · ${fmt(o.total)}</small></span><span class="verif-badge ${ORD_STATUS[o.status][2]}">${ORD_STATUS[o.status][0]}</span></div>`).join('')
    : '<p class="empty-cart-msg">Aucune commande pour le moment.</p>';

  $('adm-log').innerHTML = LOG.length
    ? LOG.slice(0, 15).map(l => `<div class="adm-row"><span>${esc(l.t)}</span><small>${nowFr(l.at)}</small></div>`).join('')
    : '<p class="empty-cart-msg">Aucune activité.</p>';
}

const CHECKS = [
  "Le numéro d'agrément correspond au registre officiel",
  "Le justificatif est authentique, lisible et à jour",
  "L'adresse et la position correspondent à l'officine"
];

function dosCard(p) {
  const d = p.draft || (p.draft = { checks: [false, false, false], motif: '' });
  return `<div class="dossier" id="dos-${p.id}">
    <div class="dos-head"><strong>${esc(p.name)}</strong><span class="verif-badge pending">En attente</span><small>Soumis le ${nowFr(p.submittedAt)}</small></div>
    <div class="dos-grid">
      <div><small>N° d'agrément</small><b>${esc(p.agrement)}</b></div>
      <div><small>Adresse</small><b>${esc(p.address)} – ${esc(p.quartier)}</b></div>
      <div><small>Téléphone</small><b>${esc(p.tel || '—')}</b></div>
      <div><small>Position</small><b>${Number.isFinite(p.lat) && Number.isFinite(p.lng) ? `<a href="${mapLink(p)}" target="_blank" rel="noopener">Voir sur la carte</a>` : '—'}</b></div>
      <div><small>Justificatif</small><b>${p.certUrl ? `<a href="${p.certUrl}" target="_blank" rel="noopener"><i class="fa-solid fa-file"></i> ${esc(p.certName)}</a>` : esc(p.certName || 'Non fourni') + ' <em>(démo)</em>'}</b></div>
    </div>
    <div class="dos-checks">${CHECKS.map((c, i) => `<label><input type="checkbox" ${d.checks[i] ? 'checked' : ''} onchange="setCheck('${p.id}',${i},this.checked)"> ${c}</label>`).join('')}</div>
    <textarea placeholder="Commentaire / motif (obligatoire en cas de rejet)" oninput="setMotif('${p.id}',this.value)">${esc(d.motif)}</textarea>
    <div class="dos-actions"><button class="btn-primary" onclick="decide('${p.id}','certified')"><i class="fa-solid fa-circle-check"></i> Valider le dossier</button>
      <button class="btn-secondary" onclick="decide('${p.id}','unverified')"><i class="fa-solid fa-circle-xmark"></i> Rejeter</button></div></div>`;
}

const setCheck = (id, i, v) => { const p = PHARMS.find(x => x.id === id); if (p && p.draft) p.draft.checks[i] = v; };
const setMotif = (id, v) => { const p = PHARMS.find(x => x.id === id); if (p && p.draft) p.draft.motif = v; };

function decide(id, st) {
  const p = PHARMS.find(x => x.id === id);
  if (!p || !session || session.role !== 'verifier' || p.status !== 'pending') return;
  const d = p.draft || { checks: [], motif: '' };
  if (st === 'certified' && !(d.checks.length === 3 && d.checks.every(Boolean))) return alert('Cochez les trois contrôles avant de valider le dossier.');
  if (st