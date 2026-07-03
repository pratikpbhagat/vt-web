/* Fleet detail page interactivity: elevation blueprint, availability calendar, add-ons, sticky bar. */
(function () {
  var Fernweh = window.Fernweh;
  Fernweh.attachReveal();

  var vanType = document.body.getAttribute('data-van') || 'atlas';
  var basePrice = parseInt(document.body.getAttribute('data-base-price'), 10) || 12200;
  var addonState = { bike: 0, kitchen: 0, bedding: 0 };
  var addonPrices = { bike: 450, kitchen: 300, bedding: 250 };
  var booked = {};
  ['2026-6-6', '2026-6-7', '2026-6-8', '2026-6-14', '2026-6-15', '2026-6-21', '2026-6-22', '2026-6-23', '2026-7-2', '2026-7-3']
    .forEach(function (k) { booked[k] = true; });

  /* elevation blueprint canvas: each van gets its own silhouette + proportions */
  var ELEVATIONS = {
    scout: { halfWidth: 95, rearTop: -46, roofY: -64, wheelR: 14, wheelX: 58, pillars: [-15], popTop: false, roofTicks: null },
    longhaul: { halfWidth: 135, rearTop: -54, roofY: -80, wheelR: 17, wheelX: 96, pillars: [-75, 5], popTop: false, roofTicks: { from: -70, to: 30, step: 40 } },
    atlas: { halfWidth: 130, rearTop: -52, roofY: -78, wheelR: 18, wheelX: 88, pillars: [-60, -30], popTop: true, popPeakY: -104, roofTicks: { from: -70, to: 10, step: 20 } }
  };

  var elCanvas = document.getElementById('elevationCanvas');
  function drawElevation() {
    var geo = ELEVATIONS[vanType] || ELEVATIONS.atlas;
    var c = elCanvas.getContext('2d');
    var w = elCanvas.clientWidth, h = elCanvas.clientHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    elCanvas.width = w * dpr; elCanvas.height = h * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    c.strokeStyle = '#20242A';
    c.lineWidth = 2;
    var groundY = h * 0.74;
    var hw = geo.halfWidth;
    var cx = w / 2, s = Math.min(w * 0.72, hw * 4) / (hw * 2);
    var slopeIn = hw * 0.2;

    c.save(); c.translate(cx, groundY); c.scale(s, s);
    /* body: rear box, roofline, front cab slope */
    c.beginPath();
    c.moveTo(-hw, 0); c.lineTo(-hw, geo.rearTop); c.lineTo(-hw + slopeIn, geo.roofY);
    c.lineTo(hw - slopeIn * 1.3, geo.roofY);
    c.lineTo(hw, geo.rearTop * 0.94); c.lineTo(hw, 0);
    c.stroke();

    if (geo.popTop) {
      c.beginPath();
      c.moveTo(-hw + slopeIn, geo.roofY); c.lineTo(-hw + slopeIn + 16, geo.popPeakY);
      c.lineTo(hw - slopeIn * 1.3 - 76, geo.popPeakY); c.lineTo(hw - slopeIn * 1.3, geo.roofY);
      c.stroke();
    }
    if (geo.roofTicks) {
      c.beginPath();
      var tickTopY = geo.popTop ? geo.popPeakY : geo.roofY;
      for (var i = geo.roofTicks.from; i < geo.roofTicks.to; i += geo.roofTicks.step) {
        c.moveTo(i, tickTopY); c.lineTo(i, tickTopY + 8);
      }
      c.stroke();
    }
    c.beginPath(); c.arc(-geo.wheelX, 0, geo.wheelR, 0, Math.PI * 2); c.arc(geo.wheelX, 0, geo.wheelR, 0, Math.PI * 2); c.stroke();
    c.beginPath();
    geo.pillars.forEach(function (px) { c.moveTo(px, geo.roofY); c.lineTo(px, geo.rearTop); });
    c.stroke();
    c.restore();

    c.strokeStyle = 'rgba(43,110,100,.7)'; c.lineWidth = 1;
    var lx1 = cx - hw * s, lx2 = cx + hw * s, ly = groundY + 34;
    c.beginPath(); c.moveTo(lx1, ly - 5); c.lineTo(lx1, ly + 5); c.moveTo(lx1, ly); c.lineTo(lx2, ly); c.moveTo(lx2, ly - 5); c.lineTo(lx2, ly + 5); c.stroke();
    var overallHeight = geo.popTop ? -geo.popPeakY : -geo.roofY;
    var topY = groundY - overallHeight * s, rx = w - 26;
    c.beginPath(); c.moveTo(rx - 5, topY); c.lineTo(rx + 5, topY); c.moveTo(rx, topY); c.lineTo(rx, groundY); c.moveTo(rx - 5, groundY); c.lineTo(rx + 5, groundY); c.stroke();

    document.getElementById('dimLength').style.bottom = (h - ly - 8) + 'px';
    document.getElementById('dimHeight').style.top = ((topY + groundY) / 2 - 8) + 'px';
  }
  drawElevation();
  window.addEventListener('resize', drawElevation);

  /* similar-van icons */
  document.querySelectorAll('.van-canvas').forEach(function (cv) {
    Fernweh.drawVanIcon(cv, cv.getAttribute('data-van'));
  });
  window.addEventListener('resize', function () {
    document.querySelectorAll('.van-canvas').forEach(function (cv) {
      Fernweh.drawVanIcon(cv, cv.getAttribute('data-van'));
    });
  });

  /* availability calendar + trip readout + sticky bar */
  var tripDates = document.getElementById('tripDates');
  var tripNights = document.getElementById('tripNights');
  var tripAddons = document.getElementById('tripAddons');
  var tripTotal = document.getElementById('tripTotal');
  var sbDates = document.getElementById('sbDates');
  var sbTotal = document.getElementById('sbTotal');

  function updateReadout(sel) {
    var addonNightly = addonState.bike * addonPrices.bike + addonState.kitchen * addonPrices.kitchen + addonState.bedding * addonPrices.bedding;
    if (sel.start && !sel.end) {
      tripDates.textContent = Fernweh.formatDate(sel.start) + ' → select end date';
      tripNights.textContent = '—';
      tripAddons.textContent = Fernweh.inr(addonNightly) + ' / night';
      tripTotal.textContent = '₹0';
      sbDates.textContent = Fernweh.formatDate(sel.start) + ' → ?';
      sbTotal.textContent = '₹0';
    } else if (sel.start && sel.end) {
      var total = sel.nights * basePrice + sel.nights * addonNightly;
      tripDates.textContent = Fernweh.formatDate(sel.start) + ' → ' + Fernweh.formatDate(sel.end);
      tripNights.textContent = sel.nights;
      tripAddons.textContent = Fernweh.inr(sel.nights * addonNightly);
      tripTotal.textContent = Fernweh.inr(total);
      sbDates.textContent = Fernweh.formatDate(sel.start) + ' → ' + Fernweh.formatDate(sel.end) + ' · ' + sel.nights + ' nights';
      sbTotal.textContent = Fernweh.inr(total);
    } else {
      tripDates.textContent = 'Select a start date';
      tripNights.textContent = '—';
      tripAddons.textContent = '₹0';
      tripTotal.textContent = '₹0';
      sbDates.textContent = 'Select your dates';
      sbTotal.textContent = '₹0';
    }
  }

  var lastSelection = { start: null, end: null, nights: 0 };
  var calendar = Fernweh.createCalendar({
    container: document.getElementById('calHost'),
    year: 2026, month: 6,
    bookedDates: booked,
    footer: 'legend',
    onChange: function (sel) { lastSelection = sel; updateReadout(sel); }
  });
  updateReadout(lastSelection);

  /* add-on steppers */
  document.querySelectorAll('.qty-stepper').forEach(function (stepper) {
    var addon = stepper.getAttribute('data-addon');
    var valEl = stepper.querySelector('.qty-val');
    var minus = stepper.querySelector('.qminus');
    var plus = stepper.querySelector('.qplus');
    function sync() {
      valEl.textContent = addonState[addon];
      minus.disabled = addonState[addon] <= 0;
      plus.disabled = addonState[addon] >= 2;
      updateReadout(lastSelection);
    }
    minus.addEventListener('click', function () { addonState[addon] = Math.max(0, addonState[addon] - 1); sync(); });
    plus.addEventListener('click', function () { addonState[addon] = Math.min(2, addonState[addon] + 1); sync(); });
    sync();
  });

  /* sticky bar visibility */
  var header = document.querySelector('.van-header');
  var bar = document.getElementById('stickyBar');
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      bar.classList.toggle('show', !entries[0].isIntersecting);
    }, { threshold: 0 }).observe(header);
  } else { bar.classList.add('show'); }
})();
