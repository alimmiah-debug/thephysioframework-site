/* =========================================================
   The Physio Framework — form-facade.js
   Click-to-load facade for the GoHighLevel audit request form.
   Nothing from GoHighLevel loads until the visitor asks for it:
   - the "Show the audit request form" button,
   - a same-page link to #book (e.g. "Book a free clinic audit"),
   - a visit to, or hash change to, #book.
   Self-hosted, no third-party code in this file.
   ========================================================= */
(function () {
  'use strict';

  var FORM_ID = '2dSzlgaCX0Ii5nRp2kTX';
  var FORM_URL = 'https://api.leadconnectorhq.com/widget/form/' + FORM_ID;
  var EMBED_URL = 'https://link.msgsndr.com/js/form_embed.js';
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var loaded = false;

  var frame = document.querySelector('#book .ghl-form__frame');
  var facade = document.getElementById('audit-form-facade');
  var button = document.getElementById('audit-form-load');
  if (!frame || !facade) return;

  // True when nothing else on the page has focus (focus is on <body>).
  function focusIsFree() {
    var el = document.activeElement;
    return !el || el === document.body || el === document.documentElement;
  }

  function loadForm(focusDelay, fromButton) {
    if (loaded) return;
    loaded = true;

    // Build the iframe with its src set before it goes into the page.
    var iframe = document.createElement('iframe');
    iframe.src = FORM_URL;
    var attrs = {
      'style': 'width:100%;height:100%;border:none;border-radius:12px',
      'id': 'inline-' + FORM_ID,
      'data-layout': "{'id':'INLINE'}",
      'data-trigger-type': 'alwaysShow',
      'data-trigger-value': '',
      'data-activation-type': 'alwaysActivated',
      'data-activation-value': '',
      'data-deactivation-type': 'neverDeactivate',
      'data-deactivation-value': '',
      'data-form-name': 'PF - Free clinic audit request',
      'data-height': '1100',
      'data-layout-iframe-id': 'inline-' + FORM_ID,
      'data-form-id': FORM_ID,
      'title': 'Free clinic audit request form',
      'tabindex': '-1'
    };
    for (var k in attrs) {
      if (Object.prototype.hasOwnProperty.call(attrs, k)) iframe.setAttribute(k, attrs[k]);
    }

    // Keep the fallback link visible, under the form, in case the embed fails.
    var fallback = document.getElementById('audit-form-fallback');
    if (fallback) {
      var first = fallback.firstChild;
      if (first && first.nodeType === 3 && /^\s*Or /.test(first.nodeValue)) {
        first.nodeValue = 'If the form does not load, ';
      }
      frame.parentNode.insertBefore(fallback, frame.nextSibling);
    }

    if (facade.parentNode) facade.parentNode.removeChild(facade);
    frame.appendChild(iframe);

    // GoHighLevel's resize script, loaded only now.
    var s = document.createElement('script');
    s.src = EMBED_URL;
    frame.appendChild(s);

    // Move keyboard focus to the form without a scroll jump,
    // but never take focus away from something else that has it.
    function focusFrame() {
      if (document.activeElement === iframe || !focusIsFree()) return;
      try { iframe.focus({ preventScroll: true }); } catch (e) { /* older browsers */ }
    }

    setTimeout(focusFrame, typeof focusDelay === 'number' ? focusDelay : 0);

    // After the button, put focus back on the form once it has loaded,
    // because the iframe drops focus while its page loads.
    if (fromButton) {
      iframe.addEventListener('load', function () { setTimeout(focusFrame, 0); });
      setTimeout(focusFrame, 2500);
    }
  }

  // 1. The facade button (click, Enter or Space).
  if (button) button.addEventListener('click', function () { loadForm(0, true); });

  // 2. Any link on this page that points to the form on this same page (#book),
  //    such as the "Book a free clinic audit" buttons and footer link.
  function samePage(a) {
    function norm(p) { return (p || '/').replace(/index\.html$/, ''); }
    return a.hash === '#book' &&
      a.host === window.location.host &&
      norm(a.pathname) === norm(window.location.pathname);
  }
  document.addEventListener('click', function (e) {
    if (loaded) return;
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a || !samePage(a)) return;
    // motion.js scrolls to #book and focuses the section after its smooth scroll,
    // so focus the form just after that.
    loadForm(reduce ? 60 : 760);
  }, true);

  // 3. A direct visit to /#book, and later hash changes to #book.
  if (window.location.hash === '#book') loadForm(0);
  window.addEventListener('hashchange', function () {
    if (window.location.hash === '#book') loadForm(0);
  });
})();
