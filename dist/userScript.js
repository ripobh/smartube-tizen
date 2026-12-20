/*! Smartube v1.1.0 - YouTube TV sem anuncios e sem Shorts, com SponsorBlock, velocidade e timer de desligar, para TVs Samsung (Tizen) via TizenBrew. | Gerado por scripts/build.js, n\u00e3o edite. */
(function () {
var __defs = {}, __cache = {};
function __require(id) {
  if (__cache[id]) return __cache[id].exports;
  var module = __cache[id] = { exports: {} };
  __defs[id].call(module.exports, module, module.exports, __require);
  return module.exports;
}
__defs["settings"] = function (module, exports, require) {
/*
 * Configura\u00e7\u00f5es do Smartube, persistidas no localStorage do youtube.com.
 * ES5 puro (roda no Chromium antigo das TVs Tizen).
 */
'use strict';

var PREFIX = 'smartube.';
var DEFAULTS = {
  ads: true,
  shorts: true,
  speed: 1,
  // SponsorBlock: chave mestre + uma chave por categoria
  sb: true,
  'sb.sponsor': true,
  'sb.selfpromo': true,
  'sb.interaction': true,
  'sb.intro': false,
  'sb.outro': false,
  'sb.preview': false,
  'sb.music_offtopic': false,
  'sb.filler': false
};

function getStorage(win) {
  try {
    return win && win.localStorage ? win.localStorage : null;
  } catch (e) {
    return null; // acesso ao localStorage pode lan\u00e7ar exce\u00e7\u00e3o
  }
}

function createSettings(win) {
  var storage = getStorage(win);

  function get(key) {
    var def = DEFAULTS[key];
    if (!storage) return def;
    try {
      var raw = storage.getItem(PREFIX + key);
      if (raw === null || raw === undefined) return def;
      var val = JSON.parse(raw);
      return typeof val === typeof def ? val : def;
    } catch (e) {
      return def;
    }
  }

  function set(key, val) {
    if (!storage) return;
    try {
      storage.setItem(PREFIX + key, JSON.stringify(val));
    } catch (e) { /* armazenamento cheio/bloqueado: ignora */ }
  }

  return { get: get, set: set };
}

module.exports = { createSettings: createSettings, DEFAULTS: DEFAULTS, PREFIX: PREFIX };
};
__defs["prune"] = function (module, exports, require) {
/*
 * L\u00f3gica "json-prune": remove an\u00fancios e Shorts dos dados JSON do YouTube
 * antes que a p\u00e1gina os use. Portada/melhorada de js/adblock.js.
 *
 * Desempenho: needsWork() faz uma verifica\u00e7\u00e3o barata (indexOf) no texto
 * bruto antes de percorrer o objeto, para n\u00e3o pesar na CPU da TV.
 */
'use strict';

// Chaves de objeto que carregam an\u00fancios (respostas do player / navega\u00e7\u00e3o).
var AD_KEYS = [
  'adPlacements',
  'playerAds',
  'adSlots',
  'adBreakHeartbeatParams',
  'adBreakParams'
];

// Itens de lista que s\u00e3o an\u00fancios inteiros (removidos do array).
var AD_ITEM_KEYS = [
  'adSlotRenderer',
  'promotedSparklesWebRenderer',
  'displayAdRenderer',
  'promotedVideoRenderer',
  'compactPromotedVideoRenderer'
];

// Itens de lista que s\u00e3o Shorts.
var SHORTS_KEYS = [
  'reelShelfRenderer',
  'reelItemRenderer',
  'shortsLockupViewModel',
  'shortsLockupViewModelV2'
];

// Marcadores extras que indicam Shorts na interface de TV (tileRenderer).
var SHORTS_MARKERS = ['reelWatchEndpoint', 'TILE_CONTENT_TYPE_SHORTS'];

var MAX_DEPTH = 40;

function hasAnyKey(obj, keys) {
  for (var i = 0; i < keys.length; i++) {
    if (obj[keys[i]]) return true;
  }
  return false;
}

function isShortsTile(item) {
  var tile = item.tileRenderer;
  if (!tile || typeof tile !== 'object') return false;
  if (tile.contentType === 'TILE_CONTENT_TYPE_SHORTS') return true;
  var cmd = tile.onSelectCommand;
  return !!(cmd && typeof cmd === 'object' && cmd.reelWatchEndpoint);
}

// Retorna a lista de itens de uma prateleira (TV ou web), se existir.
function shelfItems(item) {
  var shelf = item.shelfRenderer || item.richShelfRenderer;
  if (!shelf || typeof shelf !== 'object') return null;
  var c = shelf.content;
  if (c && typeof c === 'object') {
    if (c.horizontalListRenderer && Array.isArray(c.horizontalListRenderer.items)) return c.horizontalListRenderer.items;
    if (c.gridRenderer && Array.isArray(c.gridRenderer.items)) return c.gridRenderer.items;
  }
  if (Array.isArray(shelf.contents)) return shelf.contents;
  return null;
}

function createPruner(options) {
  var blockAds = !!(options && options.blockAds);
  var hideShorts = !!(options && options.hideShorts);

  var markers = [];
  if (blockAds) markers = markers.concat(AD_KEYS, AD_ITEM_KEYS);
  if (hideShorts) markers = markers.concat(SHORTS_KEYS, SHORTS_MARKERS);

  function needsWork(text) {
    if (typeof text !== 'string') return false;
    for (var i = 0; i < markers.length; i++) {
      if (text.indexOf(markers[i]) !== -1) return true;
    }
    return false;
  }

  function isShorts(item) {
    return hasAnyKey(item, SHORTS_KEYS) || isShortsTile(item);
  }

  // Remove do array itens indesejados; true se o item deve sair.
  function shouldDrop(item) {
    if (!item || typeof item !== 'object') return false;
    if (blockAds && hasAnyKey(item, AD_ITEM_KEYS)) return true;
    if (hideShorts && isShorts(item)) return true;
    return false;
  }

  function walk(node, depth) {
    if (!node || typeof node !== 'object' || depth > MAX_DEPTH) return;

    if (Array.isArray(node)) {
      for (var i = node.length - 1; i >= 0; i--) {
        var item = node[i];
        if (shouldDrop(item)) {
          node.splice(i, 1);
          continue;
        }
        if (!item || typeof item !== 'object') continue;
        var items = hideShorts ? shelfItems(item) : null;
        var hadItems = !!(items && items.length);
        walk(item, depth + 1);
        // Prateleira que ficou vazia (s\u00f3 tinha Shorts): remove tamb\u00e9m.
        if (hadItems && items.length === 0) node.splice(i, 1);
      }
      return;
    }

    if (blockAds) {
      for (var k = 0; k < AD_KEYS.length; k++) {
        if (AD_KEYS[k] in node) delete node[AD_KEYS[k]];
      }
    }
    for (var key in node) {
      if (Object.prototype.hasOwnProperty.call(node, key)) walk(node[key], depth + 1);
    }
  }

  function prune(obj) {
    if (!blockAds && !hideShorts) return obj;
    try { walk(obj, 0); } catch (e) { /* nunca quebrar a p\u00e1gina */ }
    return obj;
  }

  return {
    enabled: blockAds || hideShorts,
    needsWork: needsWork,
    prune: prune
  };
}

module.exports = {
  createPruner: createPruner,
  AD_KEYS: AD_KEYS,
  AD_ITEM_KEYS: AD_ITEM_KEYS,
  SHORTS_KEYS: SHORTS_KEYS
};
};
__defs["hooks"] = function (module, exports, require) {
/*
 * Ganchos instalados no in\u00edcio do documento (document start):
 * JSON.parse, Response.prototype.json e ytInitialPlayerResponse/ytInitialData.
 */
'use strict';

function installHooks(win, pruner) {
  if (!pruner || !pruner.enabled || win.__smartubeHooks) return false;
  win.__smartubeHooks = true;

  // 1) JSON.parse: s\u00f3 percorre o objeto se o texto contiver algum marcador.
  var J = win.JSON;
  var origParse = J.parse;
  J.parse = function (text) {
    var result = origParse.apply(this, arguments);
    try {
      if (pruner.needsWork(text)) pruner.prune(result);
    } catch (e) { /* ignora */ }
    return result;
  };

  // 2) fetch().json(): l\u00ea como texto e passa pelo JSON.parse acima
  //    (assim reaproveita a verifica\u00e7\u00e3o barata em vez de percorrer tudo).
  var R = win.Response;
  if (R && R.prototype && typeof R.prototype.json === 'function' && typeof R.prototype.text === 'function') {
    R.prototype.json = function () {
      return this.text().then(function (t) { return J.parse(t); });
    };
  }

  // 3) Dados iniciais embutidos no HTML.
  var names = ['ytInitialPlayerResponse', 'ytInitialData'];
  for (var i = 0; i < names.length; i++) {
    (function (name) {
      var value;
      try {
        if (name in win) value = pruner.prune(win[name]);
        Object.defineProperty(win, name, {
          configurable: true,
          enumerable: true,
          get: function () { return value; },
          set: function (v) { value = pruner.prune(v); }
        });
      } catch (e) { /* propriedade n\u00e3o configur\u00e1vel: ignora */ }
    })(names[i]);
  }
  return true;
}

module.exports = { installHooks: installHooks };
};
__defs["playback"] = function (module, exports, require) {
/*
 * Loop de reprodu\u00e7\u00e3o (1x por segundo): pula an\u00fancios que escaparem do
 * json-prune e mant\u00e9m a velocidade de reprodu\u00e7\u00e3o escolhida.
 */
'use strict';

var SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

var SKIP_SELECTORS = [
  'ytlr-skip-button-renderer',
  'ytlr-skip-ad-renderer',
  '.ytlr-skip-ad-button',
  '[class*="skip-ad"] button',
  '.ytp-ad-skip-button',
  '.ytp-ad-skip-button-modern',
  '.ytp-skip-ad-button',
  '.ytp-ad-overlay-close-button'
];

var AD_BADGE_SELECTOR = 'ytlr-ad-badge-renderer, .ytlr-ad-info-renderer, ytlr-ad-preview-renderer';

function createPlayback(win, settings) {
  var doc = win.document;
  var muted = false;
  var interval = null;
  var blockAds = settings.get('ads');

  function video() { return doc.querySelector('video'); }

  function adShowing() {
    var player = doc.querySelector('.html5-video-player');
    if (player && player.classList && player.classList.contains('ad-showing')) return true;
    return !!doc.querySelector(AD_BADGE_SELECTOR);
  }

  function skipAds() {
    for (var i = 0; i < SKIP_SELECTORS.length; i++) {
      var b = doc.querySelector(SKIP_SELECTORS[i]);
      if (b && typeof b.click === 'function') b.click();
    }
    var v = video();
    var ad = adShowing();
    if (ad && v && isFinite(v.duration) && v.duration > 0) {
      v.muted = true;
      muted = true;
      v.currentTime = v.duration; // avan\u00e7a at\u00e9 o fim do an\u00fancio
    } else if (!ad && muted && v) {
      v.muted = false;
      muted = false;
    }
    var overlays = doc.querySelectorAll('.ytp-ad-overlay-container');
    for (var j = 0; j < overlays.length; j++) overlays[j].style.display = 'none';
    return ad;
  }

  function applySpeed() {
    var v = video();
    if (!v || adShowing()) return;
    var s = settings.get('speed');
    if (v.playbackRate !== s) v.playbackRate = s;
  }

  function tick() {
    try {
      if (blockAds) skipAds();
      applySpeed();
    } catch (e) { /* nunca quebrar a p\u00e1gina */ }
  }

  function start() {
    if (interval) return;
    tick();
    interval = win.setInterval(tick, 1000);
  }

  function stop() {
    if (interval) win.clearInterval(interval);
    interval = null;
  }

  function cycleSpeed() {
    var i = SPEEDS.indexOf(settings.get('speed'));
    var next = SPEEDS[(i + 1) % SPEEDS.length];
    if (i === -1) next = 1;
    settings.set('speed', next);
    applySpeed();
    return next;
  }

  function pause() {
    var v = video();
    if (v && typeof v.pause === 'function') v.pause();
    return !!v;
  }

  return { tick: tick, start: start, stop: stop, cycleSpeed: cycleSpeed, pause: pause, adShowing: adShowing };
}

module.exports = { createPlayback: createPlayback, SPEEDS: SPEEDS };
};
__defs["timer"] = function (module, exports, require) {
/*
 * Timer de desligar: pausa o v\u00eddeo depois de N minutos.
 */
'use strict';

var TIMERS = [0, 15, 30, 45, 60, 90, 120]; // minutos (0 = desligado)

function createSleepTimer(win, onFire) {
  var idx = 0;
  var handle = null;
  var endsAt = 0;

  function clear() {
    if (handle) win.clearTimeout(handle);
    handle = null;
    endsAt = 0;
  }

  function cycle() {
    idx = (idx + 1) % TIMERS.length;
    clear();
    var mins = TIMERS[idx];
    if (mins > 0) {
      endsAt = Date.now() + mins * 60000;
      handle = win.setTimeout(function () {
        handle = null;
        endsAt = 0;
        idx = 0;
        onFire();
      }, mins * 60000);
    }
    return mins;
  }

  function remainingMinutes() {
    if (!endsAt) return 0;
    return Math.max(1, Math.ceil((endsAt - Date.now()) / 60000));
  }

  function label() {
    return endsAt ? remainingMinutes() + ' min' : 'Desligado';
  }

  return { cycle: cycle, clear: clear, remainingMinutes: remainingMinutes, label: label, active: function () { return !!endsAt; } };
}

module.exports = { createSleepTimer: createSleepTimer, TIMERS: TIMERS };
};
__defs["style"] = function (module, exports, require) {
/*
 * Estilo do menu do Smartube (mesma identidade do css/style.css original:
 * escuro, destaque vermelho, painel lateral esquerdo, foco grande).
 * Tudo prefixado com #smartube-* para n\u00e3o colidir com o YouTube.
 */
'use strict';

module.exports = [
  '#smartube-overlay{position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.6);z-index:2147483646;',
  'display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-align:center;-webkit-align-items:center;align-items:center;',
  'font-family:Roboto,Arial,sans-serif;}',
  '#smartube-overlay.st-hidden{display:none;}',
  '#smartube-overlay .st-panel{box-sizing:border-box;background:#1c1c1c;width:520px;height:100%;padding:48px 32px;',
  'border-right:3px solid #ff0000;overflow:hidden;}',
  '#smartube-overlay .st-title{color:#fff;font-size:40px;font-weight:bold;margin:0 0 28px;}',
  '#smartube-overlay .st-title span{color:#ff0000;}',
  '#smartube-overlay .st-item{box-sizing:border-box;background:#262626;color:#eee;border:3px solid transparent;',
  'border-radius:12px;padding:16px 22px;margin:0 0 10px;font-size:24px;line-height:1.2;}',
  '#smartube-overlay .st-item b{color:#ff5555;}',
  '#smartube-overlay .st-item.st-focused{border-color:#ff0000;background:#3a1414;color:#fff;',
  '-webkit-transform:scale(1.03);transform:scale(1.03);}',
  '#smartube-overlay .st-hint{color:#999;font-size:20px;margin-top:24px;}',
  '#smartube-toast{position:fixed;bottom:48px;left:50%;-webkit-transform:translateX(-50%);transform:translateX(-50%);',
  'background:rgba(20,20,20,.95);color:#fff;border:2px solid #ff0000;padding:16px 30px;border-radius:28px;',
  'font-size:26px;font-family:Roboto,Arial,sans-serif;z-index:2147483647;white-space:nowrap;}',
  '#smartube-toast.st-hidden{display:none;}'
].join('');
};
__defs["keys"] = function (module, exports, require) {
/*
 * C\u00f3digos de tecla do controle remoto Samsung (Tizen) + teclado do emulador.
 * Os c\u00f3digos podem variar conforme o modelo da TV.
 */
'use strict';

var KEYS = {
  LEFT: 37,
  UP: 38,
  RIGHT: 39,
  DOWN: 40,
  ENTER: 13,
  BACK: 10009, // VOLTAR (Tizen)
  ESC: 27,     // Escape (emulador / navegador)
  RED: 403,    // ColorF0Red
  GREEN: 404,  // ColorF1Green
  YELLOW: 405, // ColorF2Yellow
  BLUE: 406    // ColorF3Blue
};

function keyCodeOf(e) {
  return e.keyCode || e.which || 0;
}

// Tecla que abre/fecha o menu do Smartube: amarela (principal) ou vermelha (alternativa).
function isMenuTrigger(e) {
  var c = keyCodeOf(e);
  return c === KEYS.YELLOW || c === KEYS.RED || e.key === 'ColorF2Yellow' || e.key === 'ColorF0Red';
}

function isBack(e) {
  var c = keyCodeOf(e);
  return c === KEYS.BACK || c === KEYS.ESC || e.key === 'XF86Back' || e.key === 'Escape';
}

module.exports = { KEYS: KEYS, keyCodeOf: keyCodeOf, isMenuTrigger: isMenuTrigger, isBack: isBack };
};
__defs["ui"] = function (module, exports, require) {
/*
 * Menu sobreposto + toast, injetados no DOM da p\u00e1gina do YouTube TV.
 * Usa apenas createElement/textContent (o youtube.com aplica Trusted Types,
 * ent\u00e3o innerHTML lan\u00e7aria exce\u00e7\u00e3o).
 */
'use strict';

var CSS = require("style");
var keys = require("keys");
var KEYS = keys.KEYS;

function el(doc, tag, cls, text) {
  var n = doc.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
}

function hasClass(node, cls) {
  return (' ' + node.className + ' ').indexOf(' ' + cls + ' ') !== -1;
}

function setClass(node, cls, on) {
  var has = hasClass(node, cls);
  if (on && !has) node.className = (node.className + ' ' + cls).replace(/^\s+/, '');
  if (!on && has) node.className = (' ' + node.className + ' ').replace(' ' + cls + ' ', ' ').replace(/^\s+|\s+$/g, '');
}

/*
 * items: [{ id, text, value: function() -> string|null, action: function(), page: 'nome' }]
 * pages (opcional): { nome: { title: 'texto', items: [...] } } - submenus.
 * Um item com "page" abre o submenu; dentro dele VOLTAR retorna ao menu principal.
 */
function createUI(win, items, pages) {
  var doc = win.document;
  var built = false;
  var overlay, toastEl, titleEl, listEl, itemEls = [];
  var focus = 0;
  var open = false;
  var toastTimer = null;
  var page = 'main';
  var returnFocus = 0;
  pages = pages || {};

  function currentItems() {
    return page === 'main' ? items : pages[page].items;
  }

  function build() {
    if (built) return true;
    var root = doc.body || doc.documentElement;
    if (!root || !doc.body) return false; // ainda no document start, sem <body>

    var style = el(doc, 'style');
    style.id = 'smartube-style';
    style.textContent = CSS;
    (doc.head || root).appendChild(style);

    overlay = el(doc, 'div', 'st-hidden');
    overlay.id = 'smartube-overlay';
    var panel = el(doc, 'div', 'st-panel');
    titleEl = el(doc, 'div', 'st-title');
    panel.appendChild(titleEl);
    listEl = el(doc, 'div', 'st-list');
    panel.appendChild(listEl);
    panel.appendChild(el(doc, 'div', 'st-hint', '\u25B2\u25BC navegar \u00B7 OK selecionar \u00B7 VOLTAR fechar'));
    overlay.appendChild(panel);
    doc.body.appendChild(overlay);

    toastEl = el(doc, 'div', 'st-hidden');
    toastEl.id = 'smartube-toast';
    doc.body.appendChild(toastEl);

    built = true;
    buildPage();
    return true;
  }

  // (Re)cria t\u00edtulo e itens da p\u00e1gina atual.
  function buildPage() {
    while (titleEl.firstChild) titleEl.removeChild(titleEl.firstChild);
    if (page === 'main') {
      titleEl.appendChild(doc.createTextNode('Smart'));
      titleEl.appendChild(el(doc, 'span', null, 'ube'));
    } else {
      titleEl.appendChild(doc.createTextNode(pages[page].title));
    }
    while (listEl.firstChild) listEl.removeChild(listEl.firstChild);
    itemEls = [];
    var list = currentItems();
    for (var i = 0; i < list.length; i++) {
      var it = el(doc, 'div', 'st-item');
      it.setAttribute('data-id', list[i].id);
      itemEls.push(it);
      listEl.appendChild(it);
    }
  }

  function render() {
    if (!built) return;
    var list = currentItems();
    for (var i = 0; i < list.length; i++) {
      var node = itemEls[i];
      while (node.firstChild) node.removeChild(node.firstChild);
      var v = list[i].value ? list[i].value() : null;
      node.appendChild(doc.createTextNode(list[i].text + (v !== null && v !== undefined ? ': ' : '')));
      if (v !== null && v !== undefined) node.appendChild(el(doc, 'b', null, String(v)));
      setClass(node, 'st-focused', i === focus);
    }
  }

  function goTo(name) {
    if (name !== 'main' && !pages[name]) return;
    if (name !== 'main' && page === 'main') returnFocus = focus;
    focus = name === 'main' ? returnFocus : 0;
    page = name;
    if (built) { buildPage(); render(); }
  }

  function openMenu() {
    if (!build()) return false;
    open = true;
    if (page !== 'main') { page = 'main'; buildPage(); }
    focus = 0;
    setClass(overlay, 'st-hidden', false);
    render();
    return true;
  }

  function closeMenu() {
    open = false;
    if (overlay) setClass(overlay, 'st-hidden', true);
  }

  function move(delta) {
    var n = currentItems().length;
    focus = (focus + delta + n) % n;
    render();
  }

  function activate() {
    var item = currentItems()[focus];
    if (!item) return;
    if (item.page) { goTo(item.page); return; }
    if (item.action) item.action();
    if (open) render();
  }

  // Trata uma tecla com o menu aberto. Retorna true (tecla sempre consumida).
  function handleKey(e) {
    var c = keys.keyCodeOf(e);
    if (keys.isBack(e)) {
      if (page !== 'main') goTo('main');
      else closeMenu();
    } else if (keys.isMenuTrigger(e)) closeMenu();
    else if (c === KEYS.UP) move(-1);
    else if (c === KEYS.DOWN) move(1);
    else if (c === KEYS.ENTER || c === KEYS.RIGHT) activate();
    else if (c === KEYS.LEFT && page !== 'main') goTo('main');
    return true;
  }

  function toast(msg) {
    if (!build()) return;
    toastEl.textContent = msg;
    setClass(toastEl, 'st-hidden', false);
    if (toastTimer) win.clearTimeout(toastTimer);
    toastTimer = win.setTimeout(function () { setClass(toastEl, 'st-hidden', true); }, 3000);
  }

  return {
    build: build,
    open: openMenu,
    close: closeMenu,
    isOpen: function () { return open; },
    focusIndex: function () { return focus; },
    page: function () { return page; },
    goTo: goTo,
    handleKey: handleKey,
    render: render,
    toast: toast
  };
}

module.exports = { createUI: createUI };
};
__defs["sha256"] = function (module, exports, require) {
/*
 * SHA-256 (hex) em ES5 puro, para o hash-prefix do SponsorBlock.
 * Tenta crypto.subtle (quando dispon\u00edvel em contexto seguro) e cai na
 * implementa\u00e7\u00e3o JS abaixo se ele n\u00e3o existir ou falhar.
 */
'use strict';

var K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
];

// Converte string em bytes UTF-8.
function utf8Bytes(str) {
  var out = [];
  for (var i = 0; i < str.length; i++) {
    var c = str.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
      var d = str.charCodeAt(i + 1);
      if (d >= 0xdc00 && d <= 0xdfff) { c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00); i++; }
    }
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return out;
}

function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }

function toHex(words) {
  var s = '';
  for (var i = 0; i < words.length; i++) s += ('00000000' + (words[i] >>> 0).toString(16)).slice(-8);
  return s;
}

function sha256HexSync(str) {
  var bytes = utf8Bytes(String(str));
  var bitLen = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  // comprimento em 64 bits big-endian (parte alta s\u00f3 importa para > 512 MB)
  var hi = Math.floor(bitLen / 0x100000000);
  bytes.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255);
  bytes.push((bitLen >>> 24) & 255, (bitLen >>> 16) & 255, (bitLen >>> 8) & 255, bitLen & 255);

  var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  var W = new Array(64);
  for (var off = 0; off < bytes.length; off += 64) {
    var t;
    for (t = 0; t < 16; t++) {
      var j = off + t * 4;
      W[t] = (bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3];
    }
    for (t = 16; t < 64; t++) {
      var s0 = rotr(W[t - 15], 7) ^ rotr(W[t - 15], 18) ^ (W[t - 15] >>> 3);
      var s1 = rotr(W[t - 2], 17) ^ rotr(W[t - 2], 19) ^ (W[t - 2] >>> 10);
      W[t] = (W[t - 16] + s0 + W[t - 7] + s1) | 0;
    }
    var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (t = 0; t < 64; t++) {
      var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      var ch = (e & f) ^ (~e & g);
      var t1 = (h + S1 + ch + K[t] + W[t]) | 0;
      var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      var maj = (a & b) ^ (a & c) ^ (b & c);
      var t2 = (S0 + maj) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0;
      d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return toHex(H);
}

// Vers\u00e3o ass\u00edncrona: callback(hex). Nunca lan\u00e7a exce\u00e7\u00e3o.
function sha256Hex(win, str, callback) {
  var done = false;
  function finish(hex) { if (!done) { done = true; callback(hex); } }
  function fallback() { finish(sha256HexSync(str)); }
  try {
    var subtle = win && win.crypto && win.crypto.subtle;
    var U8 = win && win.Uint8Array;
    if (!subtle || typeof subtle.digest !== 'function' || !U8) return fallback();
    var data = new U8(utf8Bytes(String(str)));
    var p = subtle.digest('SHA-256', data);
    if (!p || typeof p.then !== 'function') return fallback();
    p.then(function (buf) {
      var arr = new U8(buf);
      var hex = '';
      for (var i = 0; i < arr.length; i++) hex += ('0' + arr[i].toString(16)).slice(-2);
      finish(hex);
    }, fallback);
  } catch (e) {
    fallback();
  }
}

module.exports = { sha256Hex: sha256Hex, sha256HexSync: sha256HexSync };
};
__defs["videoid"] = function (module, exports, require) {
/*
 * Descobre o ID do v\u00eddeo atual no YouTube TV.
 * URL t\u00edpica: https://www.youtube.com/tv#/watch?v=XXXXXXXXXXX&resume
 */
'use strict';

var ID_RE = /^[A-Za-z0-9_-]{11}$/;

function isValidId(id) {
  return typeof id === 'string' && ID_RE.test(id);
}

// Procura "v=<id>" na URL inteira (query ou hash). Retorna null se n\u00e3o houver.
function parseVideoId(url) {
  if (typeof url !== 'string') return null;
  var m = /[?&#/]v=([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/.exec(url);
  if (m) return m[1];
  m = /\/(?:watch|shorts|embed)\/([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/.exec(url);
  return m ? m[1] : null;
}

// URL primeiro; depois os dados do player (getVideoData), se existir.
function currentVideoId(win) {
  var id = null;
  try { id = parseVideoId(String(win.location.href)); } catch (e) { id = null; }
  if (id) return id;
  try {
    var player = win.document.querySelector('.html5-video-player');
    if (player && typeof player.getVideoData === 'function') {
      var data = player.getVideoData();
      if (data && isValidId(data.video_id)) return data.video_id;
    }
  } catch (e2) { /* ignora */ }
  return null;
}

module.exports = { parseVideoId: parseVideoId, currentVideoId: currentVideoId, isValidId: isValidId };
};
__defs["sponsorblock"] = function (module, exports, require) {
/*
 * SponsorBlock (https://sponsor.ajay.app) - pula trechos marcados pela
 * comunidade. Usa o endpoint com prefixo do hash (privacidade):
 *   GET /api/skipSegments/<4 primeiros hex de sha256(videoId)>
 * e filtra localmente pelo videoID.
 */
'use strict';

var sha256Hex = require("sha256").sha256Hex;
var currentVideoId = require("videoid").currentVideoId;

var API = 'https://sponsor.ajay.app/api/skipSegments/';

// Ordem do submenu. "toast" \u00e9 a mensagem exibida ao pular.
var CATEGORIES = [
  { id: 'sponsor', name: 'Patroc\u00EDnio', toast: 'Patroc\u00EDnio pulado', def: true },
  { id: 'selfpromo', name: 'Autopromo\u00E7\u00E3o', toast: 'Autopromo\u00E7\u00E3o pulada', def: true },
  { id: 'interaction', name: 'Lembrete de intera\u00E7\u00E3o', toast: 'Lembrete de intera\u00E7\u00E3o pulado', def: true },
  { id: 'intro', name: 'Introdu\u00E7\u00E3o / vinheta', toast: 'Introdu\u00E7\u00E3o pulada', def: false },
  { id: 'outro', name: 'Encerramento / cr\u00E9ditos', toast: 'Encerramento pulado', def: false },
  { id: 'preview', name: 'Pr\u00E9via / recapitula\u00E7\u00E3o', toast: 'Pr\u00E9via pulada', def: false },
  { id: 'music_offtopic', name: 'M\u00FAsica: trecho sem m\u00FAsica', toast: 'Trecho sem m\u00FAsica pulado', def: false },
  { id: 'filler', name: 'Enrola\u00E7\u00E3o / tangente', toast: 'Enrola\u00E7\u00E3o pulada', def: false }
];

var CATEGORY_IDS = [];
var CATEGORY_BY_ID = {};
for (var ci = 0; ci < CATEGORIES.length; ci++) {
  CATEGORY_IDS.push(CATEGORIES[ci].id);
  CATEGORY_BY_ID[CATEGORIES[ci].id] = CATEGORIES[ci];
}

function categoryKey(id) { return 'sb.' + id; }

// Monta a URL (pede todas as categorias suportadas; o filtro do usu\u00e1rio \u00e9 local,
// assim mudar categorias no menu n\u00e3o exige nova requisi\u00e7\u00e3o).
function buildUrl(prefix) {
  return API + prefix +
    '?categories=' + encodeURIComponent(JSON.stringify(CATEGORY_IDS)) +
    '&actionTypes=' + encodeURIComponent(JSON.stringify(['skip']));
}

/*
 * response: array [{ videoID, segments: [{ segment:[s,e], UUID, category, actionType }] }]
 * Retorna s\u00f3 segmentos "skip" do v\u00eddeo pedido, em categorias conhecidas,
 * ordenados por in\u00edcio. Ignora poi_highlight, "full", "mute" etc.
 */
function filterSegments(response, videoId, enabled) {
  var out = [];
  if (!response || typeof response.length !== 'number') return out;
  for (var i = 0; i < response.length; i++) {
    var entry = response[i];
    if (!entry || entry.videoID !== videoId || !entry.segments || typeof entry.segments.length !== 'number') continue;
    for (var j = 0; j < entry.segments.length; j++) {
      var s = entry.segments[j];
      if (!s || !s.segment || s.segment.length < 2) continue;
      var actionType = s.actionType || 'skip';
      if (actionType !== 'skip') continue;
      if (!CATEGORY_BY_ID[s.category]) continue; // inclui poi_highlight
      if (enabled && !enabled[s.category]) continue;
      var start = +s.segment[0], end = +s.segment[1];
      if (!isFinite(start) || !isFinite(end) || end - start < 0.5) continue;
      out.push({ start: start, end: end, category: s.category, UUID: s.UUID || (s.category + ':' + start) });
    }
  }
  out.sort(function (a, b) { return a.start - b.start; });
  return out;
}

// GET JSON silencioso (fetch ou XHR). callback(err, data).
function getJson(win, url, callback) {
  var called = false;
  function cb(err, data) { if (!called) { called = true; callback(err, data); } }
  try {
    if (typeof win.fetch === 'function') {
      win.fetch(url, { credentials: 'omit' }).then(function (res) {
        if (res.status === 404) return cb(null, []); // nenhum segmento
        if (!res.ok) return cb(new Error('HTTP ' + res.status));
        return res.text().then(function (t) { cb(null, JSON.parse(t)); });
      }).then(null, function (e) { cb(e || new Error('rede')); });
      return;
    }
    var xhr = new win.XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      if (xhr.status === 404) return cb(null, []);
      if (xhr.status < 200 || xhr.status >= 300) return cb(new Error('HTTP ' + xhr.status));
      try { cb(null, JSON.parse(xhr.responseText)); } catch (e) { cb(e); }
    };
    xhr.send();
  } catch (e) {
    cb(e);
  }
}

/*
 * deps: { isAd: function() -> bool, toast: function(msg) }
 */
function createSponsorBlock(win, settings, deps) {
  var doc = win.document;
  var cache = {};        // videoId -> resposta bruta filtrada pelo videoId (todas as categorias)
  var pending = {};      // videoId -> true enquanto busca
  var failedAt = {};     // videoId -> horario da ultima falha (nova tentativa apos RETRY_MS)
  var RETRY_MS = 60000;
  var videoId = null;
  var skipped = {};      // UUID -> true (cada trecho s\u00f3 \u00e9 pulado uma vez por v\u00eddeo)
  var boundVideo = null;

  function enabledMap() {
    var map = {};
    for (var i = 0; i < CATEGORY_IDS.length; i++) map[CATEGORY_IDS[i]] = !!settings.get(categoryKey(CATEGORY_IDS[i]));
    return map;
  }

  function fetchSegments(id) {
    if (cache[id] || pending[id]) return;
    if (failedAt[id] && Date.now() - failedAt[id] < RETRY_MS) return;
    pending[id] = true;
    sha256Hex(win, id, function (hex) {
      getJson(win, buildUrl(hex.slice(0, 4)), function (err, data) {
        delete pending[id];
        if (err) { failedAt[id] = Date.now(); return; } // erro de rede: silencioso
        cache[id] = filterSegments(data, id, null);
        check();
      });
    });
  }

  function segments() {
    var all = videoId && cache[videoId];
    if (!all) return [];
    var en = enabledMap();
    var out = [];
    for (var i = 0; i < all.length; i++) if (en[all[i].category]) out.push(all[i]);
    return out;
  }

  // Detecta troca de v\u00eddeo.
  function updateVideo() {
    var id = currentVideoId(win);
    if (id !== videoId) {
      videoId = id;
      skipped = {};
    }
    if (videoId && settings.get('sb')) fetchSegments(videoId);
  }

  function bindVideo() {
    var v = doc.querySelector('video');
    if (v && v !== boundVideo) {
      boundVideo = v;
      v.addEventListener('timeupdate', check);
    }
    return v;
  }

  // Verifica o tempo atual e pula o trecho, se for o caso.
  function check() {
    try {
      if (!settings.get('sb') || !videoId) return false;
      if (deps && deps.isAd && deps.isAd()) return false;
      var v = boundVideo || doc.querySelector('video');
      if (!v) return false;
      var t = v.currentTime;
      if (!isFinite(t)) return false;
      var segs = segments();
      for (var i = 0; i < segs.length; i++) {
        var s = segs[i];
        if (skipped[s.UUID]) continue;
        // margem de 0,3 s no fim para n\u00e3o pular um trecho que j\u00e1 acabou
        if (t >= s.start && t < s.end - 0.3) {
          skipped[s.UUID] = true;
          var target = s.end;
          if (isFinite(v.duration) && v.duration > 0 && target > v.duration) target = v.duration;
          v.currentTime = target;
          if (deps && deps.toast) deps.toast(CATEGORY_BY_ID[s.category].toast);
          return true;
        }
      }
    } catch (e) { /* nunca quebrar a p\u00e1gina */ }
    return false;
  }

  function tick() {
    updateVideo();
    bindVideo();
    return check();
  }

  function onNavigate() { try { updateVideo(); } catch (e) { /* ignora */ } }
  win.addEventListener('hashchange', onNavigate);
  win.addEventListener('popstate', onNavigate);

  return {
    tick: tick,
    check: check,
    videoId: function () { return videoId; },
    segments: segments,
    isCached: function (id) { return !!cache[id]; }
  };
}

module.exports = {
  createSponsorBlock: createSponsorBlock,
  filterSegments: filterSegments,
  buildUrl: buildUrl,
  CATEGORIES: CATEGORIES,
  CATEGORY_IDS: CATEGORY_IDS,
  categoryKey: categoryKey,
  API: API
};
};
__defs["main"] = function (module, exports, require) {
/*
 * Smartube para TizenBrew - inicializa\u00e7\u00e3o dentro da p\u00e1gina do YouTube TV.
 */
'use strict';

var createSettings = require("settings").createSettings;
var createPruner = require("prune").createPruner;
var installHooks = require("hooks").installHooks;
var createPlayback = require("playback").createPlayback;
var createSleepTimer = require("timer").createSleepTimer;
var createUI = require("ui").createUI;
var sb = require("sponsorblock");
var keys = require("keys");

function onOff(v) { return v ? 'Ativado' : 'Desativado'; }

function start(win) {
  if (!win || win.__smartube) return win && win.__smartube;
  // S\u00f3 na janela principal do YouTube (n\u00e3o em iframes nem outras p\u00e1ginas).
  try {
    if (win.top !== win) return null;
  } catch (e) { return null; }
  var host = (win.location && win.location.hostname) || '';
  if (host && !/(^|\.)youtube\.com$/.test(host)) return null;

  var settings = createSettings(win);

  // 1) Document start: ganchos de json-prune (lidos uma vez; mudar exige recarregar).
  var pruner = createPruner({ blockAds: settings.get('ads'), hideShorts: settings.get('shorts') });
  installHooks(win, pruner);

  var playback = createPlayback(win, settings);
  var ui;
  var timer = createSleepTimer(win, function () {
    playback.pause();
    ui.toast('V\u00EDdeo pausado pelo timer');
    ui.render();
  });

  function toggle(key, name) {
    var v = !settings.get(key);
    settings.set(key, v);
    ui.toast(name + ': ' + onOff(v).toLowerCase() + ' \u2014 recarregue o YouTube para aplicar');
  }

  var items = [
    { id: 'ads', text: 'Bloquear an\u00FAncios', value: function () { return onOff(settings.get('ads')); },
      action: function () { toggle('ads', 'Bloqueio de an\u00FAncios'); } },
    { id: 'shorts', text: 'Ocultar Shorts', value: function () { return onOff(settings.get('shorts')); },
      action: function () { toggle('shorts', 'Ocultar Shorts'); } },
    { id: 'speed', text: 'Velocidade', value: function () { return settings.get('speed') + 'x'; },
      action: function () { ui.toast('Velocidade: ' + playback.cycleSpeed() + 'x'); } },
    { id: 'timer', text: 'Timer de desligar', value: function () { return timer.label(); },
      action: function () {
        var m = timer.cycle();
        ui.toast(m ? 'Timer: o v\u00EDdeo ser\u00E1 pausado em ' + m + ' min' : 'Timer desligado');
      } },
    { id: 'sb', text: 'SponsorBlock', value: function () { return onOff(settings.get('sb')); },
      action: function () {
        var v = !settings.get('sb');
        settings.set('sb', v);
        if (v) sponsor.tick();
        ui.toast('SponsorBlock: ' + onOff(v).toLowerCase());
      } },
    { id: 'sbcats', text: 'Categorias do SponsorBlock', value: null, page: 'sb' },
    { id: 'reload', text: 'Recarregar YouTube', value: null,
      action: function () { try { win.location.reload(); } catch (e) { /* ignora */ } } },
    { id: 'close', text: 'Fechar menu', value: null, action: function () { ui.close(); } }
  ];
  var sbItems = [];
  for (var c = 0; c < sb.CATEGORIES.length; c++) {
    (function (cat) {
      var key = sb.categoryKey(cat.id);
      sbItems.push({ id: 'sb-' + cat.id, text: cat.name, value: function () { return onOff(settings.get(key)); },
        action: function () { settings.set(key, !settings.get(key)); } });
    })(sb.CATEGORIES[c]);
  }
  sbItems.push({ id: 'sb-back', text: 'Voltar', value: null, page: 'main' });

  ui = createUI(win, items, { sb: { title: 'SponsorBlock', items: sbItems } });

  var sponsor = sb.createSponsorBlock(win, settings, {
    isAd: function () { return playback.adShowing(); },
    toast: function (msg) { ui.toast(msg); }
  });

  // 2) Teclas: listener em captura na window, registrado no document start,
  //    para rodar antes do YouTube. S\u00f3 consome teclas quando o menu est\u00e1
  //    aberto ou quando \u00e9 a tecla do menu; VOLTAR normal fica com o YouTube.
  var swallowUp = {};
  function swallow(e) {
    if (e.preventDefault) e.preventDefault();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    if (e.stopPropagation) e.stopPropagation();
  }
  function onKeyDown(e) {
    var code = keys.keyCodeOf(e);
    if (ui.isOpen()) {
      swallow(e);
      swallowUp[code] = true;
      ui.handleKey(e);
      return;
    }
    if (keys.isMenuTrigger(e)) {
      swallow(e);
      swallowUp[code] = true;
      ui.open();
    }
  }
  function onKeyOther(e) {
    var code = keys.keyCodeOf(e);
    if (e.type === 'keyup' && swallowUp[code]) {
      delete swallowUp[code];
      swallow(e);
      return;
    }
    if (ui.isOpen()) swallow(e);
  }
  win.addEventListener('keydown', onKeyDown, true);
  win.addEventListener('keyup', onKeyOther, true);
  win.addEventListener('keypress', onKeyOther, true);

  // 3) Quando o DOM estiver pronto: cria o menu e inicia o loop de reprodu\u00e7\u00e3o.
  function onReady() {
    ui.build();
    playback.start();
    sponsor.tick();
    win.setInterval(function () { try { sponsor.tick(); } catch (e) { /* ignora */ } }, 1000);
  }
  if (win.document.readyState === 'loading') win.document.addEventListener('DOMContentLoaded', onReady);
  else onReady();

  var api = { settings: settings, sponsor: sponsor, pruner: pruner, playback: playback, timer: timer, ui: ui, version: '1.1.0' };
  win.__smartube = api;
  return api;
}

module.exports = { start: start };
};
__defs["index"] = function (module, exports, require) {
/* Ponto de entrada do userscript (injetado pelo TizenBrew no youtube.com/tv). */
'use strict';

try {
  require("main").start(window);
} catch (e) {
  if (window.console && console.error) console.error('[Smartube]', e);
}
};
__require("index");
})();
