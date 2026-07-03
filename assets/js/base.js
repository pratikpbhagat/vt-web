/* Fernweh shared helpers: reduced-motion flag, scroll-reveal, van icon canvas, date-range calendar.
   Loaded before any page-specific script; exposes everything on window.Fernweh. */
(function () {
  var Fernweh = {};
  Fernweh.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- scroll reveal ---- */
  Fernweh.attachReveal = function (root) {
    var els = (root || document).querySelectorAll('.reveal');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            io.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12 });
      els.forEach(function (el) { io.observe(el); });
    } else {
      els.forEach(function (el) { el.classList.add('in'); });
    }
  };

  /* ---- shared line-art van icon, used on fleet cards and the booking sidebar ---- */
  Fernweh.drawVanIcon = function (canvas, type) {
    var c = canvas.getContext('2d');
    var w = canvas.clientWidth, h = canvas.clientHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr; canvas.height = h * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    var groundY = h * 0.78;
    c.strokeStyle = 'rgba(32,36,42,.15)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(0, groundY); c.lineTo(w, groundY); c.stroke();

    c.strokeStyle = '#2B6E64';
    var cx = w * 0.5, s = w * 0.0026;
    c.save(); c.translate(cx, groundY); c.scale(s, s); c.lineWidth = 1.6 / s;

    if (type === 'scout') {
      c.beginPath();
      c.moveTo(-95, 0); c.lineTo(-95, -46); c.lineTo(-70, -70); c.lineTo(70, -70);
      c.lineTo(95, -46); c.lineTo(95, 0); c.stroke();
      c.beginPath(); c.arc(-60, 0, 14, 0, 7); c.arc(60, 0, 14, 0, 7); c.stroke();
    } else if (type === 'longhaul') {
      c.beginPath();
      c.moveTo(-125, 0); c.lineTo(-125, -50); c.lineTo(-100, -74); c.lineTo(100, -74);
      c.lineTo(125, -50); c.lineTo(125, 0); c.stroke();
      c.beginPath(); c.arc(-85, 0, 14, 0, 7); c.arc(85, 0, 14, 0, 7); c.stroke();
      c.beginPath(); c.moveTo(-20, -74); c.lineTo(-20, 0); c.stroke();
    } else {
      /* atlas */
      c.beginPath();
      c.moveTo(-125, 0); c.lineTo(-125, -50); c.lineTo(-100, -74); c.lineTo(90, -74);
      c.lineTo(125, -50); c.lineTo(125, 0); c.stroke();
      c.beginPath(); c.arc(-85, 0, 14, 0, 7); c.arc(85, 0, 14, 0, 7); c.stroke();
      c.beginPath();
      c.moveTo(-95, -74); c.lineTo(85, -74); c.stroke();
      for (var i = -85; i < 80; i += 22) { c.moveTo(i, -82); c.lineTo(i, -74); c.stroke(); }
    }
    c.restore();
  };

  Fernweh.formatDate = function (d) {
    if (!d) return '';
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return d.d + ' ' + months[d.m] + ' ' + d.y;
  };
  Fernweh.inr = function (n) { return '₹' + Math.round(n).toLocaleString('en-IN'); };

  /* ---- reusable date-range calendar ----
     opts: { container, year, month, bookedDates: Set('y-m-d'), footer: 'legend'|'hint', onChange(state) } */
  Fernweh.createCalendar = function (opts) {
    var view = { year: opts.year, month: opts.month };
    var booked = opts.bookedDates || {};
    var start = null, end = null;

    var wrap = document.createElement('div');
    wrap.className = 'cal-card';
    wrap.innerHTML =
      '<div class="cal-head">' +
        '<div class="cal-nav"><button type="button" class="cal-prev" aria-label="Previous month"><span class="chev chev-l"></span></button>' +
        '<button type="button" class="cal-next" aria-label="Next month"><span class="chev chev-r"></span></button></div>' +
        '<div class="cal-month tnum cal-month-label"></div><div style="width:68px"></div>' +
      '</div>' +
      '<div class="cal-grid cal-dow-row"></div>' +
      '<div class="cal-grid cal-days"></div>' +
      (opts.footer === 'legend'
        ? '<div class="cal-legend">' +
            '<span class="lg-item"><span class="lg-swatch"></span>Available</span>' +
            '<span class="lg-item"><span class="lg-swatch booked"></span>Booked</span>' +
            '<span class="lg-item"><span class="lg-swatch selected"></span>Your dates</span>' +
          '</div>'
        : '<div class="cal-hint">Selected: <strong class="cal-hint-text">no dates yet</strong></div>');
    opts.container.appendChild(wrap);

    var dowRow = wrap.querySelector('.cal-dow-row');
    ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'].forEach(function (d) {
      var e = document.createElement('div'); e.className = 'cal-dow'; e.textContent = d; dowRow.appendChild(e);
    });

    function key(y, m, d) { return y + '-' + m + '-' + d; }
    function nights() {
      if (!start || !end) return 0;
      var t0 = new Date(start.y, start.m, start.d).getTime();
      var t1 = new Date(end.y, end.m, end.d).getTime();
      return Math.round((t1 - t0) / 86400000);
    }
    function emit() {
      if (opts.onChange) opts.onChange({ start: start, end: end, nights: nights() });
    }

    function renderDays() {
      wrap.querySelector('.cal-month-label').textContent =
        new Date(view.year, view.month, 1).toLocaleString('en-US', { month: 'long' }).toUpperCase() + ' ' + view.year;
      var grid = wrap.querySelector('.cal-days');
      grid.innerHTML = '';
      var firstDow = new Date(view.year, view.month, 1).getDay();
      var daysInMonth = new Date(view.year, view.month + 1, 0).getDate();
      for (var i = 0; i < firstDow; i++) {
        var empty = document.createElement('div'); empty.className = 'cal-cell empty'; grid.appendChild(empty);
      }
      for (var d = 1; d <= daysInMonth; d++) {
        var k = key(view.year, view.month, d);
        var isBooked = !!booked[k];
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cal-cell ' + (isBooked ? 'booked' : 'avail');
        btn.textContent = d;
        if (isBooked) {
          btn.disabled = true;
          btn.setAttribute('aria-label', 'Booked, unavailable');
        } else {
          btn.setAttribute('aria-label', 'Available');
          btn.addEventListener('click', (function (dd) { return function () { pick(view.year, view.month, dd); }; })(d));
        }
        var thisTime = new Date(view.year, view.month, d).getTime();
        if (start && thisTime === new Date(start.y, start.m, start.d).getTime()) btn.classList.add('instart');
        if (end && thisTime === new Date(end.y, end.m, end.d).getTime()) btn.classList.add('inend');
        if (start && end) {
          var t0 = new Date(start.y, start.m, start.d).getTime(), t1 = new Date(end.y, end.m, end.d).getTime();
          if (thisTime > t0 && thisTime < t1) btn.classList.add('inrange');
        }
        grid.appendChild(btn);
      }
      var hint = wrap.querySelector('.cal-hint-text');
      if (hint) {
        if (start && end) hint.textContent = Fernweh.formatDate(start) + ' → ' + Fernweh.formatDate(end) + ' (' + nights() + ' nights)';
        else if (start) hint.textContent = Fernweh.formatDate(start) + ' → choose an end date';
        else hint.textContent = 'no dates yet';
      }
    }

    function pick(y, m, d) {
      if (!start || (start && end)) {
        start = { y: y, m: m, d: d }; end = null;
      } else {
        var t0 = new Date(start.y, start.m, start.d).getTime(), t1 = new Date(y, m, d).getTime();
        if (t1 < t0) { end = start; start = { y: y, m: m, d: d }; }
        else { end = { y: y, m: m, d: d }; }
      }
      renderDays();
      emit();
    }

    wrap.querySelector('.cal-prev').addEventListener('click', function () {
      view.month--; if (view.month < 0) { view.month = 11; view.year--; } renderDays();
    });
    wrap.querySelector('.cal-next').addEventListener('click', function () {
      view.month++; if (view.month > 11) { view.month = 0; view.year++; } renderDays();
    });
    renderDays();

    return {
      getStart: function () { return start; },
      getEnd: function () { return end; },
      getNights: nights
    };
  };

  window.Fernweh = Fernweh;
})();
