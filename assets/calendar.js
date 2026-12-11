/* Сторінка календаря: формати, сторінки по вкладках, перегляд, заявка. Лише українською. */
(function(){
  'use strict';
  var API = 'https://api.eprisjournal.com/book-orders';
  /* на локальній перевірці можна підставити свій сервер: ?api=http://127.0.0.1:9892 */
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)){
    var qa = (location.search.match(/[?&]api=([^&]+)/) || [])[1];
    if (qa) API = decodeURIComponent(qa);
  }
  var T = {
    e_items:'Оберіть хоча б один календар.', e_name:'Вкажіть прізвище та ім’я.', e_phone:'Вкажіть номер із кодом країни.',
    e_fail:'Не вдалося надіслати. Спробуйте ще раз трохи згодом.', e_rate:'Забагато спроб. Спробуйте пізніше.',
    e_deliv:'Оберіть спосіб доставки.', e_region:'Оберіть область і вкажіть населений пункт.',
    e_point:'Вкажіть номер відділення чи поштомата.', e_country:'Вкажіть країну й місто.',
    sending:'Надсилаємо…', total:'Разом: {n} грн', total_n:'Разом: {q} шт., {n} грн',
    done_p:'З вами зв’яжуться у {m} на {phone}.', code:'Код заявки: {c}.', add:'Додати до замовлення', added:'У замовленні: {n}',
    sticky:'Замовити', sticky_n:'Замовити · {n} шт.'
  };
  var MSG = { viber:'Viber', whatsapp:'WhatsApp', telegram:'Telegram' };
  var $ = function(id){ return document.getElementById(id); };
  var $$ = function(sel, root){ return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var form = $('order-form'), keys = $$('.cl-row', form).map(function(r){ return r.dataset.key; });
  var price = {};
  keys.forEach(function(k){ price[k] = parseInt(document.querySelector('[data-price="' + k + '"]').textContent, 10) || 0; });
  var titles = {};
  $$('.cl-pages').forEach(function(p){ titles[p.dataset.key] = p.dataset.title; });

  /* ── ціни й бот із сервера (якщо змінились — сторінку не правимо) ── */
  fetch(API + '/calendar/catalog').then(function(r){ return r.ok ? r.json() : null; }).then(function(j){
    if (!j) return;
    (j.formats || []).forEach(function(f){
      if (!(f.key in price) || !(f.price > 0)) return;
      price[f.key] = f.price;
      $$('[data-price="' + f.key + '"]').forEach(function(el){ el.textContent = f.price; });
    });
    var min = Math.min.apply(null, keys.map(function(k){ return price[k]; }));
    $$('[data-min-price]').forEach(function(el){ el.textContent = min; });
    sync();
    if (j.bot && /^[A-Za-z0-9_]{5,64}$/.test(j.bot)){
      $$('[data-tg-link]').forEach(function(a){ a.href = 'https://t.me/' + j.bot; a.target = '_blank'; a.rel = 'noopener'; });
      $$('[data-tg]').forEach(function(el){ el.hidden = false; });
    }
  }).catch(function(){});

  /* ── вкладки зі сторінками ─────────────────────────── */
  var tabs = $$('.cl-tabs [role=tab]');
  function selectTab(k, focus){
    tabs.forEach(function(t){
      var on = t.dataset.key === k;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    $$('.cl-pages').forEach(function(p){ p.hidden = p.dataset.key !== k; });
  }
  tabs.forEach(function(t, i){
    t.addEventListener('click', function(){ selectTab(t.dataset.key); });
    t.addEventListener('keydown', function(e){
      var j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
      if (j == null) return;
      e.preventDefault();
      selectTab(tabs[(j + tabs.length) % tabs.length].dataset.key, true);
    });
  });
  var hk = (location.hash.match(/^#f-(\w+)$/) || [])[1];
  if (hk && titles[hk]) selectTab(hk);

  /* ── перегляд сторінок ─────────────────────────────── */
  var lb = $('lb'), lbImg = $('lb-img'), lbCap = $('lb-cap'), lbCnt = $('lb-count');
  var lbOpen = false, lbIdx = 0, lbKey = '', lbBtns = [], lastFocus = null, pushed = false;
  function src(k, p, big){ return '/media/calendar/' + k + '/' + p + (big ? '-L' : '') + '.webp'; }
  function lbShow(i){
    var n = lbBtns.length;
    lbIdx = (i + n) % n;
    var b = lbBtns[lbIdx];
    lbImg.src = src(lbKey, b.dataset.p, true);
    lbImg.alt = titles[lbKey] + ', ' + b.dataset.l;
    lbCap.textContent = titles[lbKey] + ' · ' + b.dataset.l;
    lbCnt.textContent = (lbIdx + 1) + ' / ' + n;
    new Image().src = src(lbKey, lbBtns[(lbIdx + 1) % n].dataset.p, true);
  }
  function openLb(k, i, from){
    lbKey = k;
    lbBtns = $$('#pan-' + k + ' button');
    lastFocus = from || document.activeElement;
    lbOpen = true;
    lb.dataset.open = 'true';
    document.body.classList.add('bk-lock');
    lbShow(i);
    $('lb-x').focus();
    /* кнопка «Назад» на телефоні закриває перегляд, а не сторінку */
    try { history.pushState({ lb: 1 }, ''); pushed = true; } catch (e) { pushed = false; }
  }
  function closeLb(fromPop){
    if (!lbOpen) return;
    lbOpen = false;
    lb.dataset.open = 'false';
    document.body.classList.remove('bk-lock');
    lbImg.removeAttribute('src');
    if (pushed && !fromPop){ pushed = false; try { history.back(); } catch (e) {} }
    pushed = false;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  $$('.cl-pages').forEach(function(p){
    $$('button', p).forEach(function(b, i){ b.addEventListener('click', function(){ openLb(p.dataset.key, i, b); }); });
  });
  $$('button[data-open]').forEach(function(b){
    b.addEventListener('click', function(){ selectTab(b.dataset.open); openLb(b.dataset.open, 0, b); });
  });
  $('lb-x').addEventListener('click', function(){ closeLb(false); });
  $('lb-pv').addEventListener('click', function(){ lbShow(lbIdx - 1); });
  $('lb-nx').addEventListener('click', function(){ lbShow(lbIdx + 1); });
  window.addEventListener('popstate', function(){ if (lbOpen) closeLb(true); });
  lb.addEventListener('click', function(e){ if (e.target === lb || e.target.classList.contains('bk-lb-stage')) closeLb(false); });
  document.addEventListener('keydown', function(e){
    if (!lbOpen) return;
    if (e.key === 'Escape') closeLb(false);
    else if (e.key === 'ArrowLeft') lbShow(lbIdx - 1);
    else if (e.key === 'ArrowRight') lbShow(lbIdx + 1);
    else if (e.key === 'Tab'){
      var f = $$('button', lb), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
    }
  });
  var tx = null;
  lb.addEventListener('touchstart', function(e){ tx = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', function(e){
    if (tx == null) return;
    var dx = e.changedTouches[0].clientX - tx; tx = null;
    if (Math.abs(dx) > 50) lbShow(lbIdx + (dx < 0 ? 1 : -1));
  });

  /* ── кількість по форматах ─────────────────────────── */
  var totalEl = $('cl-total'), itemsBox = $('cl-items'), sticky = $('sticky');
  function qtyInput(k){ return form.elements['q_' + k]; }
  function qty(k){ var v = parseInt(qtyInput(k).value, 10); return isNaN(v) ? 0 : Math.max(0, Math.min(20, v)); }
  function setQty(k, v){ qtyInput(k).value = Math.max(0, Math.min(20, v)); sync(); }
  function sync(){
    var q = 0, sum = 0;
    keys.forEach(function(k){
      var n = qty(k);
      q += n; sum += n * price[k];
      form.querySelector('.cl-row[data-key="' + k + '"]').dataset.on = n ? 'true' : 'false';
      $$('[data-add="' + k + '"]').forEach(function(b){
        b.textContent = n ? T.added.replace('{n}', n) : T.add;
        b.dataset.added = n ? 'true' : 'false';
      });
    });
    totalEl.textContent = q ? T.total_n.replace('{q}', q).replace('{n}', sum) : T.total.replace('{n}', 0);
    sticky.textContent = q ? T.sticky_n.replace('{n}', q) : T.sticky;
    if (q) itemsBox.removeAttribute('aria-invalid');
    return { q: q, sum: sum };
  }
  keys.forEach(function(k){
    form.querySelector('[data-inc="' + k + '"]').addEventListener('click', function(){ setQty(k, qty(k) + 1); });
    form.querySelector('[data-dec="' + k + '"]').addEventListener('click', function(){ setQty(k, qty(k) - 1); });
    qtyInput(k).addEventListener('change', function(){ setQty(k, qty(k)); });
    qtyInput(k).addEventListener('input', sync);
  });
  $$('[data-add]').forEach(function(b){
    b.addEventListener('click', function(){ setQty(b.dataset.add, qty(b.dataset.add) + 1); });
  });

  /* ── плаваюча кнопка (телефон) ─────────────────────── */
  var hero = document.querySelector('.ep-acts, .hero-cta'), orderSec = $('order');
  if ('IntersectionObserver' in window){
    var heroOut = false, orderIn = false;
    var upd = function(){ sticky.dataset.show = (heroOut && !orderIn) ? 'true' : 'false'; };
    new IntersectionObserver(function(en){ heroOut = !en[0].isIntersecting && en[0].boundingClientRect.top < 0; upd(); }).observe(hero);
    new IntersectionObserver(function(en){ orderIn = en[0].isIntersecting; upd(); }, { threshold: 0.05 }).observe(orderSec);
  }
  sticky.setAttribute('tabindex', '-1');

  /* ── заявка ────────────────────────────────────────── */
  var t0 = Date.now();
  function normPhone(d){ return (d.length === 10 && d.charAt(0) === '0') ? '38' + d : d; }
  var done = $('of-done'), donep = $('of-done-p'), go = $('of-go'), status = $('of-status');
  function say(t, bad){ status.textContent = t || ''; status.className = 'sf-status' + (bad ? ' is-bad' : ''); }
  function mark(input, bad){ if (bad) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid'); }
  form.addEventListener('input', function(e){ mark(e.target, false); say(''); });
  form.addEventListener('change', function(e){ mark(e.target, false); });

  var dvUa = $('dv-ua'), dvIntl = $('dv-intl'), dvType = $('dv-type');
  function carrier(){ var c = form.querySelector('input[name=carrier]:checked'); return c ? c.value : ''; }
  function syncDelivery(){
    var c = carrier();
    dvUa.hidden = c !== 'np';
    dvIntl.hidden = c !== 'intl';
    dvType.hidden = c !== 'np';
  }
  $$('input[name=carrier]', form).forEach(function(r){ r.addEventListener('change', syncDelivery); });

  form.addEventListener('submit', function(e){
    e.preventDefault();
    var f = form.elements, items = {}, tot = sync();
    keys.forEach(function(k){ if (qty(k)) items[k] = qty(k); });
    if (!tot.q){ itemsBox.setAttribute('aria-invalid', 'true'); qtyInput(keys[0]).focus(); return say(T.e_items, true); }
    var name = f.name.value.trim(), surname = f.surname.value.trim(), digits = normPhone(f.phone.value.replace(/\D/g, ''));
    mark(f.surname, false); mark(f.name, false); mark(f.phone, false);
    if (!surname){ mark(f.surname, true); f.surname.focus(); return say(T.e_name, true); }
    if (!name){ mark(f.name, true); f.name.focus(); return say(T.e_name, true); }
    if (digits.length < 7 || digits.length > 15){ mark(f.phone, true); f.phone.focus(); return say(T.e_phone, true); }
    var messenger = form.querySelector('input[name=messenger]:checked').value;
    var c = carrier(), dv = { carrier: c, region: '', city: '', point_type: '', point: '' };
    if (!c){ form.querySelector('input[name=carrier]').focus(); return say(T.e_deliv, true); }
    if (c === 'intl'){
      dv.region = f.country.value.trim(); dv.city = f.city2.value.trim(); dv.point = f.addr.value.trim();
      if (!dv.region || !dv.city){ var b1 = dv.region ? f.city2 : f.country; mark(b1, true); b1.focus(); return say(T.e_country, true); }
    } else {
      dv.region = f.region.value; dv.city = f.city.value.trim(); dv.point = f.point.value.trim();
      dv.point_type = form.querySelector('input[name=point_type]:checked').value;
      if (!dv.region || !dv.city){ var b2 = dv.region ? f.city : f.region; mark(b2, true); b2.focus(); return say(T.e_region, true); }
      if (!dv.point){ mark(f.point, true); f.point.focus(); return say(T.e_point, true); }
    }
    var payload = {
      surname: surname, name: name, phone: '+' + digits, messenger: messenger, items: items,
      carrier: dv.carrier, region: dv.region, city: dv.city, point_type: dv.point_type, point: dv.point,
      note: f.note.value.trim(), hp: f.hp.value, elapsed: Date.now() - t0, lang: 'uk'
    };
    go.disabled = true; say(T.sending);
    fetch(API + '/calendar/order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ return { s: r.status, j: j }; }); })
      .then(function(res){
        go.disabled = false;
        if (res.s === 429) return say(T.e_rate, true);
        var err = res.s === 400 ? res.j.error : '';
        if (err === 'phone'){ mark(f.phone, true); f.phone.focus(); return say(T.e_phone, true); }
        if (err === 'delivery') return say(c === 'intl' ? T.e_country : T.e_region, true);
        if (err === 'items'){ itemsBox.setAttribute('aria-invalid', 'true'); return say(T.e_items, true); }
        if (err === 'name'){ var bn = f.surname.value.trim() ? f.name : f.surname; mark(bn, true); bn.focus(); return say(T.e_name, true); }
        if (res.s !== 200) return say(T.e_fail, true);
        donep.textContent = T.done_p.replace('{m}', MSG[messenger]).replace('{phone}', payload.phone) +
          (res.j.code ? ' ' + T.code.replace('{c}', res.j.code) : '');
        form.hidden = true; done.hidden = false; done.focus();
        form.reset(); syncDelivery(); sync(); say('');
      })
      .catch(function(){ go.disabled = false; say(T.e_fail, true); });
  });
  sync();

  /* ── перший екран: обидва календарі на столі, гортаємо місяці ── */
  (function(){
    var desk = $('desk'); if (!desk) return;
    var A = $('desk-a'), B = $('desk-b'), cap = $('desk-cap');
    var labels = $$('#pan-a5 button').slice(0, 13).map(function(b){ return b.dataset.l; });
    var n = labels.length, page = 2, busy = false, timer = 0, seen = false;
    var auto = !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    /* на телефоні квадратні кадри, на ширшому екрані широкі; перший кадр обирає <picture> */
    var kind = window.matchMedia && matchMedia('(max-width:699px)').matches ? 'pair' : 'wide';
    var pic = A.parentNode;
    if (pic.tagName === 'PICTURE'){ var cur = A.currentSrc || A.src; pic.parentNode.insertBefore(A, pic); pic.parentNode.removeChild(pic); A.src = cur; }
    function file(i){ return '/media/calendar/mock/' + kind + '-' + (i < 9 ? '0' : '') + (i + 1) + '.webp'; }
    function show(i){
      var next = (i + n) % n;
      if (busy || next === page) return;
      busy = true;
      B.onload = function(){
        B.onload = null;
        B.alt = 'Настільні календарі A5 і «Євро», ' + labels[next].toLowerCase(); A.alt = '';
        B.setAttribute('aria-hidden', 'false'); A.setAttribute('aria-hidden', 'true');
        B.classList.add('on'); A.classList.remove('on');
        var t = A; A = B; B = t;
        cap.textContent = labels[next]; page = next;
        setTimeout(function(){ busy = false; }, 520);
        new Image().src = file((next + 1) % n);
      };
      B.src = file(next);
    }
    function stopAuto(){ auto = false; clearInterval(timer); }
    $('desk-nx').addEventListener('click', function(){ stopAuto(); show(page + 1); });
    $('desk-pv').addEventListener('click', function(){ stopAuto(); show(page - 1); });
    var sx = null, stage = desk.querySelector('.cl-stage');
    stage.addEventListener('touchstart', function(e){ sx = e.touches[0].clientX; }, { passive: true });
    stage.addEventListener('touchend', function(e){
      if (sx == null) return;
      var dx = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(dx) > 40){ stopAuto(); show(page + (dx < 0 ? 1 : -1)); }
    });
    if ('IntersectionObserver' in window){
      new IntersectionObserver(function(es){ seen = es[0].isIntersecting; }, { threshold: .4 }).observe(stage);
    } else seen = true;
    new Image().src = file(page + 1); /* заставка: лютий */
    if (auto) timer = setInterval(function(){ if (auto && seen && !document.hidden) show(page + 1); }, 3400);
  })();
})();
