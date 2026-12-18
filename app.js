const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const products = Object.fromEntries(PRODUCTS.map(item => [item.id, item]));
const tones = Object.fromEntries(PALETTE.map(item => [item.id, item]));
const decor = DECOR_EFFECTS.map(key => products[SURFACES[key].product]);
const groups = {
  decor, paint: PRODUCTS.filter(item => item.type === 'paint'),
  plaster: PRODUCTS.filter(item => item.type === 'plaster')
};
const selected = { decor: 'seta', paint: 'capasilan', plaster: 'traverta' };
const state = { room: 'living', light: 'day', mode: 'decor', shade: 'sage' };
const current = () => products[selected[state.mode]];
const roomView = createScene($('#scene-canvas'), $('#previous'));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let keyboard = false;
let category = 'paint';
let quote;
let layers = 2;
const pagesVersion = document.documentElement.dataset.hosting === 'pages';
const localPreview = ['127.0.0.1','localhost',''].includes(location.hostname);
let shortlist = [];
let download;
const icon = name => '<svg class="icon" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
const nameOf = item => item.brand + ' ' + item.name;
const number = amount => amount.toLocaleString('ru-RU', { maximumFractionDigits: 3 });
const money = amount => number(Math.round(amount)) + ' ₽';
const animate = () => !keyboard && !reduced.matches;
const packShot = (item, lazy = false) => '<img class="can' + (item.brand === 'Decorazza' ? ' decor-can' : '') +
  '" src="assets/' + item.image + '" decoding="async" loading="' + (lazy ? 'lazy' : 'eager') + '" alt="Упаковка ' + nameOf(item) + '">';
const lighting = light => light === 'day' ? 'дневной свет' : 'вечерний свет';
const rateLabel = item => item.type === 'paint'
  ? number(item.rate[0] * 1000) + ' мл/м² за слой'
  : item.rate.map(number).join('–') + ' ' + item.unit + '/м² на покрытие';

function mark(key, value) {
  for (const button of all('[data-' + key + ']')) {
    button.setAttribute('aria-pressed', String(button.dataset[key] === value));
  }
}

function preview() {
  const product = current();
  const room = ROOM_SCENES[state.room];
  const surface = SURFACES[product.effect];
  const key = product.effect;
  const tone = tones[state.shade];
  mark('room', state.room);
  mark('light', state.light);
  mark('shade', tone.id);
  $('#shade-name').textContent = tone.label;
  const description = [room.label, nameOf(product), tone.label, lighting(state.light)].join(', ');
  roomView({ room, key, surface, light: state.light, tone: tone.color, description }, animate());
  refreshSaved();
}

function showMaterial() {
  const item = current();
  const effect = SURFACES[item.effect];
  const inDecor = state.mode === 'decor';
  mark('mode', state.mode);
  mark('effect', item.effect);
  $('#effects').hidden = !inDecor;
  $('#choices').hidden = inDecor;
  if (!inDecor) {
    const choices = $('#choices');
    if (choices.dataset.group !== state.mode) {
      choices.innerHTML = groups[state.mode].map(p =>
        '<button data-choice="' + p.id + '" title="' + nameOf(p) + '"><span>' + packShot(p) +
        '</span>' + p.name.replace(' E.L.F.', '').replace(' naturale', '').replace(' Veneziana', '').replace(' Veneziano', '') + '</button>'
      ).join('');
      choices.dataset.group = state.mode;
    }
    mark('choice', item.id);
  }
  for (const el of all('[data-shade]')) el.hidden = !!item.shades && !item.shades.includes(el.dataset.shade);
  if (item.shades && !item.shades.includes(state.shade)) state.shade = item.shades[0];
  const title = inDecor ? effect.name : item.name;
  const caption = inDecor ? nameOf(item) : item.brand + ' · ' + item.finish;
  $('#product').innerHTML = '<button class="photo" data-detail="' + item.id + '" aria-label="Подробнее о ' + nameOf(item) + '">' + packShot(item) +
    '</button><div><h2>' + title + '</h2><strong>' + caption + '</strong><p>' + item.description.split('. ')[0] + (item.description.includes('. ') ? '.' : '') +
    '</p><button class="link" data-detail="' + item.id + '">Все характеристики</button></div>';
  if (animate()) {
    $('#product .can').animate([{ opacity: .35, transform: 'translateY(9px) rotate(-4deg)' }, { opacity: 1, transform: 'none' }], { duration: 330, easing: 'cubic-bezier(.22,1,.36,1)' });
  }
  preview();
}

function select(item, mode, scroll = false) {
  selected[mode] = item.id;
  state.mode = mode;
  showMaterial();
  if (scroll) {
    $('#studio').scrollIntoView({ behavior: animate() ? 'smooth' : 'instant' });
    $('[data-mode][aria-pressed=true]').focus({ preventScroll: true });
  }
}

function renderCatalog() {
  mark('filter', category);
  $('#catalog').innerHTML = groups[category].map(item => {
    const tag = category === 'decor' ? SURFACES[item.effect].name : item.tag;
    return '<article><h3><button class="material-row" data-info="' + item.id +
      '" aria-expanded="false" aria-controls="info-' + item.id + '">' + packShot(item, true) +
      '<span class="material-name">' + nameOf(item) + '</span><span class="purpose">' + tag +
      '</span><span class="consumption">' + rateLabel(item) + '</span>' + '<span class="toggle-mark" aria-hidden="true"></span>' +
      '</button></h3><div class="inline" id="info-' + item.id + '" hidden></div></article>';
  }).join('');
}

function animatePanel(panel, opening) {
  const currentHeight = panel.getBoundingClientRect().height;
  panel.getAnimations().forEach(animation => animation.cancel());
  panel.hidden = false;
  panel.inert = !opening;
  if (reduced.matches) {
    panel.hidden = !opening;
    return;
  }
  const effect = panel.animate([
    { height: currentHeight + 'px', opacity: currentHeight ? 1 : 0 },
    { height: (opening ? panel.scrollHeight : 0) + 'px', opacity: opening ? 1 : 0 }
  ], { duration: opening ? 330 : 240, easing: 'cubic-bezier(.25,.8,.25,1)' });
  effect.onfinish = () => {
    panel.hidden = !opening;
    if (opening && panel.getBoundingClientRect().bottom > innerHeight) {
      panel.closest('article').scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  };
}

function toggleMaterial(button) {
  const previous = $('#catalog [aria-expanded=true]');
  if (previous) {
    previous.setAttribute('aria-expanded', 'false');
    animatePanel(document.getElementById(previous.getAttribute('aria-controls')), false);
  }
  if (previous === button) return;
  const panel = document.getElementById(button.getAttribute('aria-controls'));
  const item = products[button.dataset.info];
  button.setAttribute('aria-expanded', 'true');
  if (!panel.firstChild) {
    panel.innerHTML = '<div class="material-body"><div class="profile"><p>' + item.description + '</p>' +
      strengths(item) + '<button class="primary" data-try="' + item.id + '">Примерить в интерьере</button></div><div>' +
      specifications(item) + '</div></div>';
  }
  animatePanel(panel, true);
  if (reduced.matches && (panel.getBoundingClientRect().bottom > innerHeight || button.getBoundingClientRect().top < 0)) {
    button.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
}

const calculator = $('#calculator');
new ResizeObserver(alignCalculator).observe(calculator);
const phoneScreen = matchMedia('(max-width: 760px)');
function alignCalculator() {
  if (!calculator.open) return;
  const viewport = window.visualViewport;
  const height = viewport?.height ?? innerHeight;
  const offset = viewport?.offsetTop ?? 0;
  const start = $('#scene').getBoundingClientRect().top - offset;
  const top = Math.max(12, Math.min(start, height - calculator.offsetHeight - 12));
  calculator.style.setProperty('--calc-top', (offset + top) + 'px');
}
function fitSheets() {
  const viewport = window.visualViewport;
  document.documentElement.style.setProperty('--visible-height', (viewport?.height ?? innerHeight) + 'px');
  document.documentElement.style.setProperty('--visible-top', (viewport?.offsetTop ?? 0) + 'px');
  alignCalculator();
}
window.visualViewport?.addEventListener('resize', fitSheets);
window.visualViewport?.addEventListener('scroll', fitSheets);
window.addEventListener('resize', fitSheets);

function openSheet(id) {
  const dialog = $('#' + id);
  const heading = dialog.querySelector('h2');
  heading.tabIndex = -1;
  heading.setAttribute('autofocus','');
  dialog.showModal();
  dialog.scrollTop = 0;
  fitSheets();
  if (reduced.matches) return;
  dialog.animate([
    { transform: phoneScreen.matches ? 'translateX(100%)' : 'scale(.98) translateY(8px)', opacity: phoneScreen.matches ? 1 : .45 },
    { transform: 'none', opacity: 1 }
  ], { duration: phoneScreen.matches ? 320 : 210, easing: 'cubic-bezier(.32,.72,0,1)' });
}

function closeSheet(dialog, afterClose) {
  if (dialog.dataset.closing || !dialog.open) return;
  const finish = () => {
    delete dialog.dataset.closing;
    dialog.close();
    afterClose?.();
  };
  if (reduced.matches) return finish();
  dialog.dataset.closing = 'true';
  const exit = dialog.animate([{ transform: 'none' }, {
    transform: phoneScreen.matches ? 'translateX(100%)' : 'translateY(6px) scale(.98)',
    opacity: phoneScreen.matches ? 1 : 0
  }], { duration: phoneScreen.matches ? 225 : 155, easing: 'cubic-bezier(.4,0,.7,.3)' });
  exit.onfinish = finish;
}

function strengths(item) {
  return '<h3>Преимущества</h3><ul>' +
    item.benefits.map(text => '<li>' + icon('check') + text + '</li>').join('') + '</ul>';
}

function specifications(item) {
  const specs = [
    ['Назначение', item.use], ['Основа', item.base], ['Финиш', item.finish],
    ['Расход', rateLabel(item)], ['Фасовки', item.packs.map(([size]) => number(size) + ' ' + item.unit).join(' · ')],
    ['Инструмент', item.tools], ['Влажное истирание', item.wash], ['Укрывистость', item.opacity]
  ].filter(([, value]) => value);
  return '<h3>Характеристики</h3><dl>' +
    specs.map(([key,value]) => '<div><dt>' + key + '</dt><dd>' + value + '</dd></div>').join('') + '</dl>';
}

function details(item, origin) {
  $('#detail-content').innerHTML = '<div class="detail-lead">' + packShot(item) + '<div><h2 id="detail-name">' +
    nameOf(item) + '</h2><p>' + item.description + '</p></div></div>' + strengths(item) + specifications(item) +
    '<div class="actions"><button class="primary" id="try-detail">Примерить</button><button class="secondary" id="calc-detail">' +
    icon('calc') + 'Расчёт</button></div>';
  $('#try-detail').onclick = () => {
    closeSheet($('#detail'), () => select(item, origin, true));
  };
  $('#calc-detail').onclick = () => {
    closeSheet($('#detail'), () => {
      select(item, origin);
      openCalc();
    });
  };
  openSheet('detail');
}

function openCalc() {
  const item = current();
  $('#calc-product').innerHTML = packShot(item) + '<div><strong>' + nameOf(item) +
    '</strong><p>' + tones[state.shade].label + ' · ' + rateLabel(item) + '</p></div>';
  $('#layer-field').hidden = item.type !== 'paint';
  updateQuote();
  openSheet('calculator');
}

// Evaluate whole packs with known prices. Each item has at most two priced sizes.
function choosePacks(item, amount) {
  const priced = item.packs.filter(([, cost]) => cost).sort(([a], [b]) => b - a);
  if (!priced.length) {
    // PremiumColor sizes are multiples of its smallest pack.
    const sizes = item.packs.map(([size]) => Math.round(size * 1000)).sort((a,b) => b - a);
    const smallest = sizes.at(-1);
    let remaining = Math.ceil(Math.round(amount * 1e8) / (smallest * 1e5)) * smallest;
    const packs = sizes.map(size => {
      const count = Math.floor(remaining / size);
      remaining -= count * size;
      return [count, size / 1000];
    }).filter(([count]) => count);
    return { packs, price: null };
  }
  const [[size, cost], smaller] = priced;
  const max = Math.ceil(Number((amount / size).toFixed(8)));
  let best = { packs: [[max, size]], price: cost ? max * cost : null };
  if (!smaller) return best;
  const [smallSize, smallCost] = smaller;
  for (let count = max - 1; count >= 0; count--) {
    const extra = Math.ceil(Number(((amount - size * count) / smallSize).toFixed(8)));
    const total = count * cost + extra * smallCost;
    if (total < best.price) best = { packs: [[count, size],[extra, smallSize]].filter(([n]) => n), price: total };
  }
  return best;
}

function updateQuote() {
  const item = current();
  const field = $('#area');
  const area = Number(field.value.trim().replace(',', '.'));
  const valid = Number.isFinite(area) && area >= .1 && area <= 10000;
  const paint = item.type === 'paint';
  mark('layers', String(layers));
  $('#want').disabled = !valid;
  $('#area-error').hidden = valid;
  field.setAttribute('aria-invalid', String(!valid));
  $('#output').hidden = !valid;
  $('#rate').hidden = !valid;
  quote = null;
  if (!valid) {
    $('#area-error').textContent = 'Введите площадь от 0,1 до 10 000 м².';
    return;
  }
  const amount = Number((area * item.rate.at(-1) * (paint ? layers : 1)).toFixed(8));
  const result = choosePacks(item, amount);
  const bundle = result.packs.map(([count,size]) => count + ' × ' + number(size) + ' ' + item.unit).join(' + ');
  const cost = result.price ? money(result.price) : 'По запросу';
  const volume = number(amount) + ' ' + item.unit;
  quote = [number(area) + ' м²', paint && 'слоёв ' + layers, volume, bundle, cost].filter(Boolean).join(' · ');
  $('#output').innerHTML = '<p>Расход <b>' + volume + '</b></p><p>Упаковки <b>' + bundle + '</b></p>' +
    '<p>Ориентировочно <strong>' + cost + '</strong></p>';
  $('#rate').textContent = (item.rate.length > 1 ? 'Расход взят по верхней границе. ' : '') +
    (result.price && item.packs.some(([, price]) => !price) ? 'Учтены фасовки с известной ценой. ' : '') +
    'Колеровку, подготовку стен и работу рассчитаем отдельно.';
}

const selectionKey = () => [current().id, state.shade, state.room, state.light].join('/');
function refreshSaved() {
  const saved = shortlist.some(entry => entry.key === selectionKey());
  $('#count').textContent = shortlist.length;
  $('#save').setAttribute('aria-pressed', String(saved));
  $('#save span').textContent = saved ? 'Сохранено' : 'Сохранить';
}
function save(withQuote) {
  const key = selectionKey();
  const other = shortlist.filter(item => item.key !== key);
  if (withQuote || other.length === shortlist.length) {
    other.unshift({ ...state, key, product: current().id, quote: withQuote ? quote : '' });
  }
  shortlist = other;
  refreshSaved();
  if (animate()) $('#count').animate([{ transform: 'scale(1.23)' }, { transform: 'none' }], { duration: 240 });
}

function renderSaved() {
  $('#saved-items').innerHTML = shortlist.map((entry,i) =>
    '<div class="saved-row"><button data-recall="' + i + '">' + packShot(products[entry.product]) +
    '<span><b>' + nameOf(products[entry.product]) + '</b>' + tones[entry.shade].label + ' · ' + ROOM_SCENES[entry.room].label +
    ', ' + lighting(entry.light) + '<small>' + entry.quote + '</small></span></button><button class="round" data-remove="' +
    i + '" aria-label="Убрать ' + nameOf(products[entry.product]) + '">' + icon('close') + '</button></div>'
  ).join('') || '<p>Сохраните понравившийся вариант в примерочной. Здесь можно будет сравнить покрытия и скачать расчёт.</p><button class="primary" id="back">К примерочной</button>';
  $('#export').hidden = !shortlist.length;
  $('#status').textContent = '';
  $('#draft').hidden = true;
  const text = shortlist.map(entry => [
    nameOf(products[entry.product]), tones[entry.shade].label,
    ROOM_SCENES[entry.room].label + ', ' + lighting(entry.light), entry.quote
  ].filter(Boolean).join('\n')).join('\n\n');
  $('#draft').value = 'Ceresit Shop · Моя подборка\n\n' + text;
  if (download) URL.revokeObjectURL(download);
  download = URL.createObjectURL(new Blob([$('#draft').value], { type: 'text/plain;charset=utf-8' }));
  $('#download').href = download;
}

$('#rooms').innerHTML = Object.entries(ROOM_SCENES).map(([id, room]) =>
  '<button data-room="' + id + '"><canvas aria-hidden="true" data-thumb="' + id + '" width="216" height="144"></canvas>' + room.label + '</button>'
).join('');
$('#effects').innerHTML = DECOR_EFFECTS.map(key => {
  const surface = SURFACES[key];
  return '<button data-effect="' + key + '"><canvas width="360" height="150" aria-hidden="true"></canvas>' + surface.name + '</button>';
}).join('');
for (const el of all('[data-effect]')) {
  const key = el.dataset.effect;
  const ctx = el.querySelector('canvas').getContext('2d');
  ctx.fillStyle = SURFACES[key].tint;
  ctx.fillRect(0,0,360,150);
  loadPhoto('chip-' + key).then(image => ctx.drawImage(image, 0, 0)).catch(() => {
    el.querySelector('canvas').hidden = true;
  });
}
$('#shades').innerHTML = PALETTE.map(tone =>
  '<button data-shade="' + tone.id + '" aria-label="' + tone.label + '" title="' + tone.label +
  '" style="--color:' + tone.color + '">' + icon('check') + '</button>'
).join('');

document.addEventListener('keydown', event => {
  keyboard = true;
  if (event.key === 'Escape' && $('#scene').classList.contains('expanded')) toggleExpand();
});
document.addEventListener('pointerdown', () => { keyboard = false; });
function toggleExpand() {
  const expanded = $('#scene').classList.toggle('expanded');
  if (expanded) preview();
  $('#expand').innerHTML = icon(expanded ? 'close' : 'expand');
  $('#expand').title = expanded ? 'Свернуть интерьер' : 'Развернуть интерьер';
  $('#expand').setAttribute('aria-label', $('#expand').title);
  for (const el of all('header, footer, .intro, #studio-heading, .rooms, .tools, #materials, #consult, .note')) el.inert = expanded;
}
$('#expand').onclick = toggleExpand;
$('#zoom').onclick = () => {
  const zoom = $('#scene').classList.toggle('zoomed');
  if (zoom) preview();
  $('#zoom').setAttribute('aria-pressed', String(zoom));
  $('#zoom span').textContent = zoom ? 'Вся комната' : 'Вблизи';
};
for (const key of ['light','room','shade']) {
  for (const el of all('[data-' + key + ']')) el.onclick = () => {
    state[key] = el.dataset[key];
    preview();
  };
}
for (const el of all('[data-mode]')) el.onclick = () => select(products[selected[el.dataset.mode]], el.dataset.mode);
for (const el of all('[data-effect]')) el.onclick = () => select(products[SURFACES[el.dataset.effect].product], 'decor');
$('#choices').onclick = event => {
  const button = event.target.closest('[data-choice]');
  if (button) select(products[button.dataset.choice], state.mode);
};
$('#compare').onclick = () => {
  const compare = $('#original').hidden;
  $('#compare').setAttribute('aria-pressed', String(compare));
  $('#compare span').textContent = compare ? 'Готово' : 'Сравнить';
  $('#original').hidden = !compare;
  $('.comparison').hidden = !compare;
  $('#split').value = 50;
  $('#scene').style.setProperty('--split', '50%');
  if (keyboard && compare) $('#split').focus();
};
$('#split').oninput = event => $('#scene').style.setProperty('--split', event.target.value + '%');
$('#retry').onclick = preview;
$('#estimate').onclick = openCalc;
for (const button of all('[data-layers]')) button.onclick = () => {
  layers = Number(button.dataset.layers);
  updateQuote();
};
for (const button of all('[data-step]')) button.onclick = () => {
  const field = $('#area');
  const value = Number(field.value.replace(',', '.')) || 0;
  field.value = number(Math.min(10000, Math.max(.1, value + Number(button.dataset.step)))).replace(/\s/g,'');
  updateQuote();
};
$('#calc-form').oninput = updateQuote;
$('#calc-form').onsubmit = event => event.preventDefault();
$('#save').onclick = () => save(false);
$('#collection').onclick = () => { renderSaved(); openSheet('saved'); };
$('#want').onclick = () => {
  if (!quote) return;
  save(true);
  closeSheet(calculator, () => {
    renderSaved();
    openSheet('saved');
  });
};
$('#copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('#draft').value);
    $('#status').textContent = 'Подборка скопирована';
  } catch {
    $('#draft').hidden = false;
    $('#draft').select();
    $('#status').textContent = 'Выделенный текст можно скопировать вручную.';
  }
};
for (const button of all('[data-filter]')) button.onclick = () => {
  if (button.dataset.filter === category) return;
  category = button.dataset.filter;
  renderCatalog();
  if (animate()) $('#catalog').animate([{ opacity: .2, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 250, easing: 'ease-out' });
};
document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const data = button.dataset;
  if (data.detail) details(products[data.detail], state.mode);
  if (data.info) toggleMaterial(button);
  if (data.request !== undefined) openRequest();
  if (data.doc) openSheet(data.doc);
  if (data.try) select(products[data.try], category, true);
  if (data.close !== undefined) closeSheet(button.closest('dialog'));
  if (data.remove !== undefined) {
    shortlist.splice(Number(data.remove), 1);
    refreshSaved();
    renderSaved();
  }
  if (data.recall !== undefined) {
    const entry = shortlist[data.recall];
    closeSheet($('#saved'), () => {
      state.shade = entry.shade;
      state.room = entry.room;
      state.light = entry.light;
      select(products[entry.product], entry.mode, true);
    });
  }
  if (button.id === 'back') {
    closeSheet($('#saved'), () => $('#studio').scrollIntoView());
  }
});
for (const dialog of all('dialog')) {
  dialog.oncancel = event => {
    event.preventDefault();
    closeSheet(dialog);
  };
  dialog.onclick = event => {
    if (event.target === dialog) closeSheet(dialog);
  };
}
const requestForm = $('#request-form');
const fields = requestForm.elements;
const submit = requestForm.querySelector('[type=submit]');
const requestStatus = $('#request-status');
let requestItems = [];
let requestId;
for (const note of all('.local-only')) note.hidden = !localPreview;

function openRequest(fromSaved = $('#saved').open) {
  if ($('#saved').open) return closeSheet($('#saved'), () => openRequest(true));
  if (submit.disabled) return openSheet('request');
  const active = { ...state, product: current().id, key: selectionKey(), quote: '' };
  const list = fromSaved || shortlist.some(item => item.key === active.key) ? shortlist : [active, ...shortlist];
  requestItems = list.map(entry => [
    nameOf(products[entry.product]), tones[entry.shade].label, ROOM_SCENES[entry.room].label,
    lighting(entry.light), entry.quote
  ].filter(Boolean).join(' · '));
  if (pagesVersion) {
    const subject = 'Консультация по покрытиям Ceresit Shop';
    const intro = 'Здравствуйте! Хочу уточнить наличие, стоимость и колеровку этих покрытий.';
    const entries = [];
    for (const item of requestItems) {
      const body = [intro, ...entries, item].join('\n\n');
      if (encodeURIComponent(body).length > 1550) break;
      entries.push(item);
    }
    const rest = entries.length < requestItems.length ? '\n\nОстальные позиции добавлю из подборки.' : '';
    const body = [intro, ...entries].join('\n\n') + rest;
    $('#request-email').href = 'mailto:podolsk@ceresitshop.ru?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    requestForm.hidden = true;
    $('#request-contact').hidden = false;
    openSheet('request');
    return;
  }
  $('#request-products').innerHTML = list.map(entry =>
    '<div>' + packShot(products[entry.product]) + '<p><b>' + nameOf(products[entry.product]) +
    '</b>' + tones[entry.shade].label + ' · ' + ROOM_SCENES[entry.room].label + ', ' + lighting(entry.light) +
    (entry.quote ? '<br>' + entry.quote : '') + '</p></div>').join('');
  requestStatus.textContent = '';
  $('#request-contact').hidden = true;
  requestForm.hidden = false;
  fields.privacy.checked = fields.consent.checked = false;
  for (const error of all('#request-form .error')) error.hidden = true;
  for (const field of requestForm.querySelectorAll('input')) field.removeAttribute('aria-invalid');
  requestId = crypto.randomUUID();
  openSheet('request');
}

requestForm.oninput = ({target}) => {
  requestId = crypto.randomUUID();
  target.removeAttribute('aria-invalid');
  const box = target.type === 'checkbox';
  const error = document.getElementById((box ? 'agreements' : target.name) + '-error');
  if (error && (!box || (fields.privacy.checked && fields.consent.checked))) error.hidden = true;
  requestStatus.textContent = '';
};
const normalizePhone = value => {
  const digits = value.replace(/\D/g,'');
  return /^[78]?\d{10}$/.test(digits) && !/[^0-9+()\s-]/.test(value) ? '+7' + digits.slice(-10) : '';
};
fields.phone.onblur = () => {
  const normalized = normalizePhone(fields.phone.value);
  if (normalized) fields.phone.value = normalized.replace(/(\+7)(\d{3})(\d{3})(\d{2})(\d{2})/, '$1 ($2) $3-$4-$5');
};
requestForm.onsubmit = async event => {
  event.preventDefault();
  if (submit.disabled) return;
  const data = Object.fromEntries(new FormData(requestForm));
  data.phone = normalizePhone(data.phone);
  data.privacy = fields.privacy.checked;
  data.consent = fields.consent.checked;
  data.documentVersion = '2026-12-18';
  function invalid(key,message,group=key) {
    fields[key].setAttribute('aria-invalid','true');
    const error = $('#' + group + '-error');
    error.hidden = false;
    error.textContent = message;
  }
  if (!data.name.trim()) invalid('name','Укажите, как к вам обращаться.');
  if (!data.phone) invalid('phone','Введите номер полностью, например +7 (900) 123-45-67.');
  for (const key of ['privacy','consent']) {
    if (!data[key]) invalid(key,'Для отправки заявки нужны обе отметки.','agreements');
  }
  const first = requestForm.querySelector('[aria-invalid=true]');
  if (first) return first.focus();
  const id = requestId;
  for (const field of fields) field.disabled = true;
  requestStatus.textContent = 'Сохраняем заявку…';
  try {
    const response = await fetch('/requests', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, id, items: requestItems }),
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok || (await response.json()).id !== id) throw new Error('Request failed');
    requestForm.hidden = true;
    requestForm.reset();
    requestStatus.textContent = localPreview
      ? 'Тестовая заявка сохранена на этом компьютере. Передача менеджеру отключена.'
      : 'Заявка сохранена. Спасибо за обращение!';
  } catch {
    requestStatus.textContent = location.protocol === 'file:'
      ? 'Для тестовой отправки откройте примерочную через локальный сервер.'
      : 'Не удалось сохранить заявку. Проверьте соединение и попробуйте ещё раз.';
  } finally {
    for (const field of fields) field.disabled = false;
  }
};

showMaterial();
renderCatalog();

if ('IntersectionObserver' in window && !reduced.matches) {
  const enterObserver = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      if (!keyboard && !entry.target.matches(':focus-within')) entry.target.classList.add('entered');
    }
  }, { rootMargin: '0px 0px -20px 0px' });
  for (const block of all('[data-enter]')) enterObserver.observe(block);
  document.addEventListener('focusin', event => event.target.closest('.entered')?.classList.remove('entered'));
}


