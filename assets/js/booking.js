/* Booking flow: 4-step wizard, live price sidebar, validation, confirmation state. */
(function () {
  var Fernweh = window.Fernweh;
  var reduce = Fernweh.reduceMotion;

  var VAN_CONFIGS = {
    scout: { name: 'The Scout', sub: '4x2 · Sleeps 2 · Compact', price: 6400, icon: 'scout' },
    longhaul: { name: 'The Longhaul', sub: '4x2 automatic · Sleeps 4 · Family build', price: 8900, icon: 'longhaul' },
    atlas: { name: 'The Atlas', sub: '4x4 · Sleeps 4 · 400W solar', price: 12200, icon: 'atlas' }
  };
  var requestedVan = new URLSearchParams(window.location.search).get('van');
  var van = VAN_CONFIGS[requestedVan] ? requestedVan : 'atlas';
  var vanConfig = VAN_CONFIGS[van];
  document.title = 'Reserve ' + vanConfig.name + ' — Fernweh';

  var STEP_LABELS = ['Dates & pickup', 'Configure', 'Your details', 'Review & pay'];
  var state = {
    step: 1,
    maxDone: 0,
    depot: null,
    start: null, end: null,
    insurance: 'standard',
    addons: { bike: 0, kitchen: 0, bedding: 0 },
    driverConfirmed: false,
    details: { name: '', email: '', phone: '', license: '' },
    payMethod: null,
    termsAccepted: false,
    confirmed: false,
    confirmCode: null
  };
  var basePrice = vanConfig.price;
  var addonPrices = { bike: 450, kitchen: 300, bedding: 250 };
  var booked = {};
  ['2026-6-6', '2026-6-7', '2026-6-8', '2026-6-14', '2026-6-15', '2026-6-21', '2026-6-22', '2026-6-23', '2026-7-2', '2026-7-3']
    .forEach(function (k) { booked[k] = true; });

  var railEl = document.getElementById('rail');
  var panelEl = document.getElementById('panel');

  function fmtDate(d) { return Fernweh.formatDate(d); }
  function inr(n) { return Fernweh.inr(n); }

  function nights() {
    if (!state.start || !state.end) return 0;
    var t0 = new Date(state.start.y, state.start.m, state.start.d).getTime();
    var t1 = new Date(state.end.y, state.end.m, state.end.d).getTime();
    return Math.round((t1 - t0) / 86400000);
  }
  function addonNightlyTotal() {
    return state.addons.bike * addonPrices.bike + state.addons.kitchen * addonPrices.kitchen + state.addons.bedding * addonPrices.bedding;
  }
  function insuranceNightly() { return state.insurance === 'zero' ? 500 : 0; }
  function pricing() {
    var n = nights();
    var van = n * basePrice;
    var addons = n * addonNightlyTotal();
    var insurance = n * insuranceNightly();
    var taxes = Math.round((van + addons + insurance) * 0.05);
    var total = van + addons + insurance + taxes;
    return { n: n, van: van, addons: addons, insurance: insurance, taxes: taxes, total: total };
  }

  function renderRail() {
    railEl.innerHTML = '';
    STEP_LABELS.forEach(function (label, i) {
      var n = i + 1;
      var btn = document.createElement('button');
      btn.className = 'rail-step' + (n === state.step ? ' active' : '') + (n <= state.maxDone ? ' done' : '');
      btn.type = 'button';
      var canJump = n <= state.maxDone;
      btn.disabled = !canJump || state.confirmed;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', n === state.step ? 'true' : 'false');
      btn.innerHTML = '<span class="rail-dot"></span><span class="rail-num tnum">STEP 0' + n + '</span><span class="rail-label">' + label + '</span>';
      if (canJump && !state.confirmed) btn.addEventListener('click', function () { state.step = n; render(); });
      railEl.appendChild(btn);
    });
  }

  function renderStep1() {
    panelEl.innerHTML =
      '<h2>When and where?</h2>' +
      '<p class="lead">Pick a depot to collect from, then your dates. Booked nights are already filtered out below.</p>' +
      '<fieldset><legend>Pickup depot</legend><div class="radio-cards" id="depotCards"></div></fieldset>' +
      '<fieldset><legend>Dates</legend><div id="calHost"></div></fieldset>' +
      '<div class="step-actions"><span></span><button class="btn-primary" id="toStep2">Continue</button></div>';

    var depots = [
      { id: 'blr', name: 'Bengaluru Depot', sub: 'Whitefield &middot; Open 6:00am–9:00pm' },
      { id: 'del', name: 'Delhi Depot', sub: 'Gurugram sector 18 &middot; Open 6:00am–9:00pm' },
      { id: 'mnl', name: 'Manali Depot', sub: 'Seasonal, Apr–Nov &middot; Open 7:00am–8:00pm' }
    ];
    var host = document.getElementById('depotCards');
    depots.forEach(function (dep) {
      var row = document.createElement('div'); row.className = 'radio-card';
      row.innerHTML = '<input type="radio" name="depot" id="dep-' + dep.id + '" value="' + dep.id + '" ' + (state.depot === dep.id ? 'checked' : '') + '>' +
        '<label for="dep-' + dep.id + '"><span class="rc-title">' + dep.name + '</span><span class="rc-sub">' + dep.sub + '</span></label>';
      host.appendChild(row);
      row.querySelector('input').addEventListener('change', function () { state.depot = dep.id; updateSidebar(); });
    });

    Fernweh.createCalendar({
      container: document.getElementById('calHost'),
      year: 2026, month: 6,
      bookedDates: booked,
      footer: 'hint',
      onChange: function (sel) { state.start = sel.start; state.end = sel.end; updateSidebar(); }
    });

    document.getElementById('toStep2').addEventListener('click', function () {
      if (!state.depot) { flash('Choose a pickup depot before continuing.'); return; }
      if (!state.start || !state.end) { flash('Select both a start and end date before continuing.'); return; }
      state.step = 2; state.maxDone = Math.max(state.maxDone, 1); render();
    });
  }

  function renderStep2() {
    panelEl.innerHTML =
      '<h2>Configure the build</h2>' +
      '<p class="lead">Cover and extras &mdash; priced per night, nothing bundled.</p>' +
      '<fieldset><legend>Insurance</legend><div class="radio-cards" id="insCards"></div></fieldset>' +
      '<fieldset><legend>Add-ons</legend><div id="addonHost"></div></fieldset>' +
      '<div class="checkline" id="driverLine">' +
        '<input type="checkbox" id="driverConfirm" ' + (state.driverConfirmed ? 'checked' : '') + '>' +
        '<div><label for="driverConfirm">I confirm the primary driver is 21 or older and has held a valid license for at least one year.</label>' +
        '<div class="err">This confirmation is required before you can continue.</div></div>' +
      '</div>' +
      '<div class="step-actions"><button class="btn-ghost" id="back1">Back</button><button class="btn-primary" id="toStep3">Continue</button></div>';

    var insOptions = [
      { id: 'standard', title: 'Standard cover', sub: 'Included &middot; ₹15,000 deductible', price: 'Included' },
      { id: 'zero', title: 'Zero-deductible cover', sub: 'No deductible if something goes wrong', price: '+₹500/night' }
    ];
    var insHost = document.getElementById('insCards');
    insOptions.forEach(function (opt) {
      var row = document.createElement('div'); row.className = 'radio-card';
      row.innerHTML = '<input type="radio" name="insurance" id="ins-' + opt.id + '" ' + (state.insurance === opt.id ? 'checked' : '') + '>' +
        '<label for="ins-' + opt.id + '"><span class="rc-title">' + opt.title + '<span class="rc-price">' + opt.price + '</span></span><span class="rc-sub">' + opt.sub + '</span></label>';
      insHost.appendChild(row);
      row.querySelector('input').addEventListener('change', function () { state.insurance = opt.id; updateSidebar(); });
    });

    var addonDefs = [
      { id: 'bike', name: 'Bike rack', desc: 'Fits two bikes, rear hitch mount.' },
      { id: 'kitchen', name: 'Extra camp kitchen', desc: 'Second stove, table, chairs.' },
      { id: 'bedding', name: 'Bedding for 2', desc: 'Made-up linen for the dinette berth.' }
    ];
    var addonHost = document.getElementById('addonHost');
    addonDefs.forEach(function (a) {
      var row = document.createElement('div'); row.className = 'addon-row';
      row.innerHTML =
        '<div class="addon-info"><div class="addon-name">' + a.name + '</div><div class="addon-desc">' + a.desc + '</div></div>' +
        '<div class="addon-price tnum">₹' + addonPrices[a.id] + '/night</div>' +
        '<div class="qty-stepper"><button type="button" class="qm" aria-label="Decrease ' + a.name + '">−</button>' +
        '<span class="qty-val tnum">' + state.addons[a.id] + '</span><button type="button" class="qp" aria-label="Increase ' + a.name + '">+</button></div>';
      addonHost.appendChild(row);
      var valEl = row.querySelector('.qty-val'), qm = row.querySelector('.qm'), qp = row.querySelector('.qp');
      function sync() { valEl.textContent = state.addons[a.id]; qm.disabled = state.addons[a.id] <= 0; qp.disabled = state.addons[a.id] >= 2; updateSidebar(); }
      qm.addEventListener('click', function () { state.addons[a.id] = Math.max(0, state.addons[a.id] - 1); sync(); });
      qp.addEventListener('click', function () { state.addons[a.id] = Math.min(2, state.addons[a.id] + 1); sync(); });
      sync();
    });

    document.getElementById('driverConfirm').addEventListener('change', function (e) { state.driverConfirmed = e.target.checked; });
    document.getElementById('back1').addEventListener('click', function () { state.step = 1; render(); });
    document.getElementById('toStep3').addEventListener('click', function () {
      if (!state.driverConfirmed) {
        document.getElementById('driverLine').classList.add('invalid');
        flash('Confirm the driver requirement before continuing.');
        return;
      }
      state.step = 3; state.maxDone = Math.max(state.maxDone, 2); render();
    });
  }

  function renderStep3() {
    panelEl.innerHTML =
      '<h2>Your details</h2>' +
      '<p class="lead">We use this for the handover confirmation and the rental agreement &mdash; not marketing.</p>' +
      '<div class="field-row">' +
        '<div class="field" id="f-name"><label for="in-name">Full name<span class="req">*</span></label>' +
          '<input id="in-name" type="text" value="' + state.details.name + '"><div class="err">Enter the name as it appears on your license.</div></div>' +
        '<div class="field" id="f-email"><label for="in-email">Email<span class="req">*</span></label>' +
          '<input id="in-email" type="email" value="' + state.details.email + '"><div class="err">Enter a valid email address.</div></div>' +
      '</div>' +
      '<div class="field-row">' +
        '<div class="field" id="f-phone"><label for="in-phone">Phone<span class="req">*</span></label>' +
          '<input id="in-phone" type="tel" value="' + state.details.phone + '"><div class="err">Enter a 10-digit phone number.</div></div>' +
        '<div class="field" id="f-license"><label for="in-license">Driving license number<span class="req">*</span></label>' +
          '<input id="in-license" type="text" value="' + state.details.license + '">' +
          '<div class="helper">As it appears on your license &mdash; verified at handover.</div>' +
          '<div class="err">Enter your license number.</div></div>' +
      '</div>' +
      '<div class="step-actions"><button class="btn-ghost" id="back2">Back</button><button class="btn-primary" id="toStep4">Continue</button></div>';

    function bindField(id, key) {
      document.getElementById(id).addEventListener('input', function (e) { state.details[key] = e.target.value; });
      document.getElementById(id).addEventListener('blur', function () { validateField(key); });
    }
    bindField('in-name', 'name'); bindField('in-email', 'email'); bindField('in-phone', 'phone'); bindField('in-license', 'license');

    function validateField(key) {
      var field = document.getElementById('f-' + key);
      var val = state.details[key];
      var valid = true;
      if (key === 'email') valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
      else if (key === 'phone') valid = /^\d{10}$/.test(val.replace(/\D/g, ''));
      else valid = val.trim().length > 0;
      field.classList.toggle('invalid', !valid);
      return valid;
    }

    document.getElementById('back2').addEventListener('click', function () { state.step = 2; render(); });
    document.getElementById('toStep4').addEventListener('click', function () {
      var order = ['name', 'email', 'phone', 'license'];
      var firstInvalid = null;
      order.forEach(function (key) {
        var ok = validateField(key);
        if (!ok && !firstInvalid) firstInvalid = 'in-' + key;
      });
      if (firstInvalid) { document.getElementById(firstInvalid).focus(); flash('Fix the highlighted fields before continuing.'); return; }
      state.step = 4; state.maxDone = Math.max(state.maxDone, 3); render();
    });
  }

  function renderStep4() {
    var p = pricing();
    panelEl.innerHTML =
      '<h2>Review &amp; pay</h2>' +
      '<p class="lead">Check the details below, then choose how you’d like to pay.</p>' +
      '<div class="review-block">' +
        '<div class="review-row"><span class="rr-label">Pickup</span><span class="rr-value">' + depotName(state.depot) + '</span><a class="rr-edit" data-jump="1">Edit</a></div>' +
        '<div class="review-row"><span class="rr-label">Dates</span><span class="rr-value">' + fmtDate(state.start) + ' → ' + fmtDate(state.end) + ' (' + p.n + ' nights)</span><a class="rr-edit" data-jump="1">Edit</a></div>' +
        '<div class="review-row"><span class="rr-label">Insurance</span><span class="rr-value">' + (state.insurance === 'zero' ? 'Zero-deductible' : 'Standard') + '</span><a class="rr-edit" data-jump="2">Edit</a></div>' +
        '<div class="review-row"><span class="rr-label">Add-ons</span><span class="rr-value">' + addonSummary() + '</span><a class="rr-edit" data-jump="2">Edit</a></div>' +
        '<div class="review-row"><span class="rr-label">Driver</span><span class="rr-value">' + (state.details.name || '—') + '</span><a class="rr-edit" data-jump="3">Edit</a></div>' +
      '</div>' +
      '<fieldset>' +
        '<legend>Payment method</legend>' +
        '<div class="radio-cards" id="payCards"></div>' +
        '<div class="pay-detail" id="cardDetail">' +
          '<div class="field-row">' +
            '<div class="field"><label for="cc-num">Card number</label><input id="cc-num" type="text" placeholder="4111 1111 1111 1111"></div>' +
            '<div class="field"><label for="cc-exp">Expiry</label><input id="cc-exp" type="text" placeholder="MM/YY"></div>' +
          '</div>' +
        '</div>' +
        '<div class="pay-detail" id="upiDetail">' +
          '<div class="field"><label for="upi-id">UPI ID</label><input id="upi-id" type="text" placeholder="yourname@bank"></div>' +
        '</div>' +
      '</fieldset>' +
      '<div class="checkline" id="termsLine">' +
        '<input type="checkbox" id="termsBox" ' + (state.termsAccepted ? 'checked' : '') + '>' +
        '<div><label for="termsBox">I agree to the rental terms, the fuel policy, and the roadside assistance conditions.</label>' +
        '<div class="err">You need to accept the terms before paying.</div></div>' +
      '</div>' +
      '<div class="step-actions"><button class="btn-ghost" id="back3">Back</button><button class="btn-primary" id="payBtn">Confirm &amp; pay ' + inr(p.total) + '</button></div>';

    document.querySelectorAll('.rr-edit').forEach(function (a) {
      a.addEventListener('click', function () { state.step = parseInt(a.getAttribute('data-jump'), 10); render(); });
    });

    var payOptions = [
      { id: 'card', title: 'Credit / debit card', sub: 'Visa, Mastercard, RuPay' },
      { id: 'upi', title: 'UPI', sub: 'Any UPI-linked bank app' }
    ];
    var payHost = document.getElementById('payCards');
    payOptions.forEach(function (opt) {
      var row = document.createElement('div'); row.className = 'radio-card';
      row.innerHTML = '<input type="radio" name="pay" id="pay-' + opt.id + '" ' + (state.payMethod === opt.id ? 'checked' : '') + '>' +
        '<label for="pay-' + opt.id + '"><span class="rc-title">' + opt.title + '</span><span class="rc-sub">' + opt.sub + '</span></label>';
      payHost.appendChild(row);
      row.querySelector('input').addEventListener('change', function () {
        state.payMethod = opt.id;
        document.getElementById('cardDetail').classList.toggle('show', opt.id === 'card');
        document.getElementById('upiDetail').classList.toggle('show', opt.id === 'upi');
      });
    });
    if (state.payMethod === 'card') document.getElementById('cardDetail').classList.add('show');
    if (state.payMethod === 'upi') document.getElementById('upiDetail').classList.add('show');

    document.getElementById('termsBox').addEventListener('change', function (e) { state.termsAccepted = e.target.checked; });
    document.getElementById('back3').addEventListener('click', function () { state.step = 3; render(); });
    document.getElementById('payBtn').addEventListener('click', function () {
      var ok = true;
      if (!state.payMethod) { flash('Choose a payment method.'); ok = false; }
      if (!state.termsAccepted) { document.getElementById('termsLine').classList.add('invalid'); ok = false; }
      if (!ok) return;
      state.confirmed = true;
      state.maxDone = 4;
      state.confirmCode = 'FW-2026-' + Math.floor(10000 + Math.random() * 89999);
      render();
    });
  }

  function renderConfirmation() {
    var p = pricing();
    document.getElementById('sidebar').style.display = 'none';
    document.querySelector('.layout').style.gridTemplateColumns = '1fr';
    panelEl.innerHTML =
      '<div class="confirm-panel">' +
        '<div class="stamp"><span>FERNWEH<br>CONFIRMED<br>2026</span></div>' +
        '<span class="eyebrow">Booking confirmed</span>' +
        '<div class="confirm-code tnum">' + state.confirmCode + '</div>' +
        '<div class="confirm-rows">' +
          '<div class="row"><span>Van</span><span>' + vanConfig.name + '</span></div>' +
          '<div class="row"><span>Pickup</span><span>' + depotName(state.depot) + '</span></div>' +
          '<div class="row"><span>Dates</span><span>' + fmtDate(state.start) + ' → ' + fmtDate(state.end) + ' (' + p.n + ' nights)</span></div>' +
          '<div class="row"><span>Total paid</span><span class="tnum">' + inr(p.total) + '</span></div>' +
        '</div>' +
        '<div class="next-steps">' +
          '<div class="ns"><span class="num tnum">01</span><p>A handover walkthrough video and checklist arrive by email today.</p></div>' +
          '<div class="ns"><span class="num tnum">02</span><p>Pickup instructions and depot contact details are sent the morning of collection.</p></div>' +
          '<div class="ns"><span class="num tnum">03</span><p>A roadside assistance card, valid for your whole trip, is already in the glovebox.</p></div>' +
        '</div>' +
        '<div class="confirm-actions">' +
          '<button class="btn-ghost" id="addCal">Add to calendar</button>' +
          '<a href="index.html" class="btn-primary" style="text-decoration:none; display:inline-flex; align-items:center;">Back to home</a>' +
        '</div>' +
      '</div>';
    var addCalBtn = document.getElementById('addCal');
    if (addCalBtn) addCalBtn.addEventListener('click', function () { addCalBtn.textContent = 'Added'; addCalBtn.disabled = true; });
  }

  function depotName(id) { return { blr: 'Bengaluru Depot', del: 'Delhi Depot', mnl: 'Manali Depot' }[id] || '—'; }
  function addonSummary() {
    var parts = [];
    if (state.addons.bike) parts.push(state.addons.bike + '× Bike rack');
    if (state.addons.kitchen) parts.push(state.addons.kitchen + '× Camp kitchen');
    if (state.addons.bedding) parts.push(state.addons.bedding + '× Bedding');
    return parts.length ? parts.join(', ') : 'None';
  }

  function flash(msg) {
    var live = document.getElementById('liveRegion');
    if (!live) {
      live = document.createElement('div'); live.id = 'liveRegion'; live.setAttribute('aria-live', 'polite'); live.className = 'sr-only';
      document.body.appendChild(live);
    }
    live.textContent = msg;
  }

  function updateSidebar() {
    var p = pricing();
    var rows = document.getElementById('sbRows');
    if (!rows) return;
    var items = [
      ['Pickup', state.depot ? depotName(state.depot) : 'Not selected'],
      ['Dates', (state.start && state.end) ? (fmtDate(state.start) + ' → ' + fmtDate(state.end)) : 'Not selected'],
      ['Nights', p.n || '—'],
      ['Van', inr(p.van)],
      ['Add-ons', inr(p.addons)],
      ['Insurance', inr(p.insurance)],
      ['Taxes & fees', inr(p.taxes)]
    ];
    rows.innerHTML = items.map(function (it) {
      return '<div class="sb-row"><span class="sbr-label">' + it[0] + '</span><span class="tnum">' + it[1] + '</span></div>';
    }).join('');
    document.getElementById('sbGrandTotal').textContent = inr(p.total);
  }

  document.getElementById('sbContinueBtn').addEventListener('click', function () {
    var id = state.step === 1 ? 'toStep2' : state.step === 2 ? 'toStep3' : state.step === 3 ? 'toStep4' : 'payBtn';
    var btn = document.getElementById(id);
    if (btn) btn.click();
  });

  function render() {
    renderRail();
    if (state.confirmed) { renderConfirmation(); return; }
    if (state.step === 1) renderStep1();
    else if (state.step === 2) renderStep2();
    else if (state.step === 3) renderStep3();
    else renderStep4();
    updateSidebar();
    var sbBtn = document.getElementById('sbContinueBtn');
    sbBtn.textContent = state.step === 4 ? 'Confirm & pay' : 'Continue';
    panelEl.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  document.querySelector('.sb-name').textContent = vanConfig.name;
  document.querySelector('.sb-sub').textContent = vanConfig.sub;
  Fernweh.drawVanIcon(document.getElementById('sbVanCanvas'), vanConfig.icon);
  window.addEventListener('resize', function () { Fernweh.drawVanIcon(document.getElementById('sbVanCanvas'), vanConfig.icon); });
  render();
})();
