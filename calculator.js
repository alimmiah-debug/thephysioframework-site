/* =========================================================
   The Physio Framework — cost calculator
   Runs only in the browser. No storage, no network calls.
   ========================================================= */
(function () {
  'use strict';

  var form = document.getElementById('calc-form');
  if (!form) return;

  var MAX = 100000;
  var WEEKS_PER_YEAR = 52;
  var DEFAULT_RATE = '50';

  var fields = {
    missed: { input: document.getElementById('calc-missed'), max: MAX, isRate: false },
    rate:   { input: document.getElementById('calc-rate'),   max: 100, isRate: true },
    noshow: { input: document.getElementById('calc-noshow'), max: MAX, isRate: false },
    value:  { input: document.getElementById('calc-value'),  max: MAX, isRate: false }
  };

  var out = {
    missedM: document.getElementById('calc-out-missed-m'),
    missedY: document.getElementById('calc-out-missed-y'),
    noshowM: document.getElementById('calc-out-noshow-m'),
    noshowY: document.getElementById('calc-out-noshow-y'),
    totalM:  document.getElementById('calc-out-total-m'),
    totalY:  document.getElementById('calc-out-total-y')
  };

  var gbpWhole = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: 0, maximumFractionDigits: 0 });
  var gbpPence = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function money(n) {
    var pence = Math.round(n * 100);
    return pence % 100 === 0 ? gbpWhole.format(pence / 100) : gbpPence.format(pence / 100);
  }

  function hintFor(input) {
    return document.getElementById(input.id + '-hint');
  }

  function setHint(input, msg) {
    var el = hintFor(input);
    if (el) el.textContent = msg;
    if (msg) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }

  // Read one field. Returns a safe number and shows a hint if needed.
  function read(f) {
    var input = f.input;
    var raw = input.value.trim();

    if (input.validity && input.validity.badInput) {
      setHint(input, 'Please enter a number. Counted as 0 for now.');
      return 0;
    }
    if (raw === '') {
      setHint(input, f.isRate ? 'Left blank, so counted as 0%.' : '');
      return 0;
    }

    var n = Number(raw);
    if (!isFinite(n)) {
      setHint(input, 'Please enter a number. Counted as 0 for now.');
      return 0;
    }
    if (n < 0) {
      setHint(input, 'Please enter 0 or more.');
      return 0;
    }
    if (n > f.max) {
      setHint(input, f.isRate ? 'Capped at 100%.' : 'Capped at 100,000.');
      return f.max;
    }

    setHint(input, '');
    return n;
  }

  function calculate() {
    var missed = read(fields.missed);
    var rate = read(fields.rate);
    var noshow = read(fields.noshow);
    var value = read(fields.value);

    var missedWeekly = missed * (rate / 100) * value;
    var noshowWeekly = noshow * value;
    var totalWeekly = missedWeekly + noshowWeekly;

    function monthly(w) { return w * WEEKS_PER_YEAR / 12; }
    function yearly(w) { return w * WEEKS_PER_YEAR; }

    out.missedM.textContent = money(monthly(missedWeekly));
    out.missedY.textContent = money(yearly(missedWeekly));
    out.noshowM.textContent = money(monthly(noshowWeekly));
    out.noshowY.textContent = money(yearly(noshowWeekly));
    out.totalM.textContent = money(monthly(totalWeekly));
    out.totalY.textContent = money(yearly(totalWeekly));
  }

  function clearAll() {
    fields.missed.input.value = '';
    fields.rate.input.value = DEFAULT_RATE;
    fields.noshow.input.value = '';
    fields.value.input.value = '';
    calculate();
  }

  // The form never goes anywhere.
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  form.addEventListener('input', calculate);
  form.addEventListener('change', calculate);

  var clearBtn = document.getElementById('calc-clear');
  if (clearBtn) clearBtn.addEventListener('click', clearAll);

  calculate();
})();
