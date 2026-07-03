/* Home page interactivity: hero contour animation, count-up gauges, nav shadow, fleet icons. */
(function () {
  var reduce = window.Fernweh.reduceMotion;
  window.Fernweh.attachReveal();

  /* count-up gauges */
  var counts = document.querySelectorAll('.count');
  var counted = false;
  function runCounts() {
    if (counted) return;
    counted = true;
    counts.forEach(function (el) {
      var target = parseInt(el.getAttribute('data-target'), 10);
      if (reduce) { el.textContent = target; return; }
      var start = null, dur = 1200;
      function step(ts) {
        if (!start) start = ts;
        var p = Math.min((ts - start) / dur, 1);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(eased * target);
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }
  setTimeout(runCounts, 250);

  /* nav shadow on scroll */
  var nav = document.querySelector('.nav');
  window.addEventListener('scroll', function () {
    nav.style.boxShadow = window.scrollY > 24 ? '0 1px 0 rgba(0,0,0,0.04)' : 'none';
  }, { passive: true });

  /* hero canvas: topographic contour lines + van/tent silhouette */
  var heroCanvas = document.getElementById('heroCanvas');
  var ctx = heroCanvas.getContext('2d');
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var heroSection = document.querySelector('.hero');
  var visible = true;

  function resize() {
    var w = heroSection.clientWidth, h = heroSection.clientHeight;
    heroCanvas.width = w * dpr; heroCanvas.height = h * dpr;
    heroCanvas.style.width = w + 'px'; heroCanvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function contourLine(w, h, baseY, amp, freq, phase, color) {
    ctx.beginPath();
    for (var x = 0; x <= w; x += 8) {
      var y = baseY + Math.sin((x * freq) + phase) * amp + Math.sin((x * freq * 2.3) + phase * 1.7) * (amp * 0.35);
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function vanSilhouette(w, h, groundY) {
    var cx = w * 0.82;
    var scale = Math.min(w, h) * 0.00042 + 0.34;
    ctx.save();
    ctx.translate(cx, groundY);
    ctx.scale(scale, scale);
    ctx.strokeStyle = 'rgba(241,242,236,0.55)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-120, 0); ctx.lineTo(-120, -58); ctx.lineTo(-92, -58); ctx.lineTo(-70, -88);
    ctx.lineTo(30, -88); ctx.lineTo(60, -58); ctx.lineTo(120, -58); ctx.lineTo(120, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-70, -88); ctx.lineTo(-55, -112); ctx.lineTo(20, -112); ctx.lineTo(30, -88);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-80, 0, 16, 0, Math.PI * 2);
    ctx.moveTo(96, 0);
    ctx.arc(80, 0, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  var t = 0;
  function draw() {
    var w = heroSection.clientWidth, h = heroSection.clientHeight;
    ctx.clearRect(0, 0, w, h);
    var horizon = h * 0.72;
    contourLine(w, h, horizon - 60, 14, 0.006, t, 'rgba(43,110,100,0.55)');
    contourLine(w, h, horizon - 30, 10, 0.008, t * 1.3, 'rgba(43,110,100,0.4)');
    contourLine(w, h, horizon, 7, 0.01, t * 0.8, 'rgba(43,110,100,0.3)');
    vanSilhouette(w, h, horizon + 4);
  }

  function loop() {
    if (visible && !reduce) {
      t += 0.004;
      draw();
      requestAnimationFrame(loop);
    }
  }

  window.addEventListener('resize', resize);
  resize();
  if (!reduce) requestAnimationFrame(loop);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible && !reduce) requestAnimationFrame(loop);
    }, { threshold: 0 }).observe(heroSection);
  }

  /* fleet card icons */
  document.querySelectorAll('.van-canvas').forEach(function (cv) {
    window.Fernweh.drawVanIcon(cv, cv.getAttribute('data-van'));
  });
  window.addEventListener('resize', function () {
    document.querySelectorAll('.van-canvas').forEach(function (cv) {
      window.Fernweh.drawVanIcon(cv, cv.getAttribute('data-van'));
    });
  });
})();
