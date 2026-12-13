/* Altair website languages: English (the page text), Spanish and German.
   Each block of text (a paragraph, heading, list item, button...) is looked up whole,
   links and bold included, in js/lang/<code>.json. Missing text stays in English. */
(function () {
  var LANGS = [['en', 'English'], ['es', 'Español'], ['de', 'Deutsch']];
  var KEY = 'altair.lang';
  var codes = LANGS.map(function (l) { return l[0]; });
  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  var lang = saved || (navigator.language || 'en').slice(0, 2).toLowerCase();
  if (codes.indexOf(lang) < 0) lang = 'en';
  var root = document.documentElement;
  root.lang = lang;

  var INLINE = { A: 1, STRONG: 1, B: 1, EM: 1, I: 1, CODE: 1, SPAN: 1, BR: 1, SMALL: 1, KBD: 1, ABBR: 1, MARK: 1, SUP: 1, SUB: 1, U: 1, S: 1 };
  var SKIP = { SCRIPT: 1, STYLE: 1, SVG: 1, PRE: 1, NOSCRIPT: 1, TEXTAREA: 1 };
  var ATTRS = ['alt', 'title', 'placeholder', 'aria-label'];
  var LETTERS = /[A-Za-z]{2}/;
  function norm(s) { return s.replace(/\s+/g, ' ').trim(); }

  // A unit is an element whose children are only text and inline tags.
  function isUnit(el) {
    if (!LETTERS.test(el.textContent)) return false;
    for (var c = el.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 1 && (!INLINE[c.tagName] || !isUnitInner(c))) return false;
    }
    return true;
  }
  function isUnitInner(el) {
    for (var c = el.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 1 && (!INLINE[c.tagName] || !isUnitInner(c))) return false;
    }
    return true;
  }

  // Swap only the text when the tags are unchanged, so listeners on links survive.
  function shape(node) {
    var out = [];
    (function rec(n) { for (var c = n.firstChild; c; c = c.nextSibling) { if (c.nodeType === 1) { out.push(c.tagName); rec(c); out.push('/'); } } })(node);
    return out.join(',');
  }
  function texts(node) {
    var out = [], w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) out.push(w.currentNode);
    return out;
  }
  function setHTML(el, html) {
    var tpl = document.createElement('template');
    tpl.innerHTML = html;
    var from = texts(tpl.content), to = texts(el);
    if (shape(tpl.content) === shape(el) && from.length === to.length) {
      for (var i = 0; i < to.length; i++) to[i].nodeValue = from[i].nodeValue;
    } else {
      el.innerHTML = html;
    }
  }

  // Calls fn(key, apply) for every piece of text on the page.
  function walk(fn) {
    var t = document.querySelector('title');
    if (t) fn(norm(t.textContent), function (v) { t.textContent = v; });
    document.querySelectorAll('meta[name="description"], meta[property="og:title"], meta[property="og:description"]').forEach(function (m) {
      fn(norm(m.content), function (v) { m.content = v; });
    });
    (function visit(el) {
      if (SKIP[el.tagName] || el.hasAttribute('data-no-i18n')) return;
      ATTRS.forEach(function (a) {
        var v = el.getAttribute(a);
        if (v && LETTERS.test(v)) fn(norm(v), function (x) { el.setAttribute(a, x); });
      });
      if (el !== document.body && isUnit(el)) {
        fn(norm(el.innerHTML), function (v) { setHTML(el, v); });
        el.querySelectorAll('[alt],[title],[aria-label]').forEach(function (k) { visit(k); });
        return;
      }
      for (var c = el.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3 && LETTERS.test(c.nodeValue)) {
          (function (node) {
            var lead = node.nodeValue.match(/^\s*/)[0], tail = node.nodeValue.match(/\s*$/)[0];
            fn(norm(node.nodeValue), function (v) { node.nodeValue = lead + v + tail; });
          })(c);
        } else if (c.nodeType === 1) visit(c);
      }
    })(document.body);
  }

  function addPill() {
    var nav = document.getElementById('navbar');
    var pill = document.createElement('div');
    pill.className = 'lang-pill';
    pill.setAttribute('role', 'group');
    pill.setAttribute('aria-label', 'Language');
    pill.setAttribute('data-no-i18n', '');
    LANGS.forEach(function (l) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = l[0].toUpperCase();
      b.title = l[1];
      b.lang = l[0];
      b.setAttribute('aria-pressed', String(l[0] === lang));
      b.addEventListener('click', function () {
        try { localStorage.setItem(KEY, l[0]); } catch (e) {}
        location.reload();
      });
      pill.appendChild(b);
    });
    if (nav) nav.insertBefore(pill, document.getElementById('mobile-toggle'));
    else { pill.classList.add('lang-pill-float'); document.body.appendChild(pill); }
  }

  window.altairI18n = { lang: lang, keys: function () { var k = []; walk(function (key) { if (k.indexOf(key) < 0) k.push(key); }); return k; } };

  var dict = null, ready = false;
  function apply() {
    if (!ready) return;
    if (dict) walk(function (key, set) { if (Object.prototype.hasOwnProperty.call(dict, key)) set(dict[key]); });
    addPill();
    root.classList.remove('i18n-pending');
  }
  if (lang !== 'en') {
    root.classList.add('i18n-pending');
    setTimeout(function () { root.classList.remove('i18n-pending'); }, 2500);
    var base = (document.currentScript && document.currentScript.src) || 'js/i18n.js';
    fetch(base.replace(/i18n\.js.*$/, 'lang/' + lang + '.json'))
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; })
      .then(function (d) { dict = d; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { ready = true; apply(); }); else { ready = true; apply(); } });
  } else {
    document.addEventListener('DOMContentLoaded', function () { ready = true; apply(); });
  }
})();
