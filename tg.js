// Telegram ichida ochilganda ishlaydi: to'liq ekran, titrash, "orqaga" tugmasi, ekranga ikonka.
(function () {
  if (!/tgWebApp/.test(location.hash) && !window.TelegramWebviewProxy) return;
  try { Object.defineProperty(navigator, 'standalone', { value: true, configurable: true }); } catch (e) {} // Safari qadamlari chiqmasin
  var s = document.createElement('script');
  s.src = 'https://telegram.org/js/telegram-web-app.js';
  s.onload = function () { var t = window.Telegram && Telegram.WebApp; if (t && t.initData !== undefined) begin(t); };
  document.head.appendChild(s);

  function begin(t) {
    var can = function (v) { return t.isVersionAtLeast(v); }, $ = function (i) { return document.getElementById(i); }, phone = /^(ios|android)/.test(t.platform);
    var quiet = function (f) { try { f(); } catch (e) {} };
    quiet(function () { t.ready(); t.expand(); });
    if (can('6.1')) quiet(function () { t.setHeaderColor('#c9f2d6'); t.setBackgroundColor('#dcf8e5'); });
    if (can('7.7')) quiet(function () { t.disableVerticalSwipes(); });
    if (can('8.0') && phone) quiet(function () { t.requestFullscreen(); });
    if (can('6.1')) quiet(function () { Object.defineProperty(navigator, 'vibrate', { configurable: true, value: function () { t.HapticFeedback.impactOccurred('medium'); return true; } }); });

    function edges() { // Telegram tugmalari o'yin tugmalarini to'smasin
      var a = t.safeAreaInset || {}, b = t.contentSafeAreaInset || {}, r = document.documentElement.style;
      r.setProperty('--t', (a.top || 0) + (b.top || 0) + 'px'); r.setProperty('--b', (a.bottom || 0) + (b.bottom || 0) + 'px');
      dispatchEvent(new Event('resize'));
    }
    ['safeAreaChanged', 'contentSafeAreaChanged', 'fullscreenChanged', 'viewportChanged'].forEach(function (e) { t.onEvent(e, edges); });

    var wait = setInterval(function () {
      if (!window.gayka) return;
      clearInterval(wait); edges();
      if (can('6.1')) {
        t.BackButton.onClick(function () { window.gaykaBack && gaykaBack(); });
        setInterval(function () { var home = !$('home').hidden && !document.querySelector('.page:not([hidden])'); if (home === t.BackButton.isVisible) home ? t.BackButton.hide() : t.BackButton.show(); }, 400);
      }
      if (can('8.0') && phone) {
        var b = document.createElement('button'); b.className = 'wide'; b.id = 'bIcon'; b.innerHTML = "Ekranga ikonka qo'shish <em>Qo'shish</em>";
        b.onclick = function () { t.addToHomeScreen(); };
        t.onEvent('homeScreenAdded', function () { b.hidden = true; });
        t.checkHomeScreenStatus(function (st) { if (st !== 'unsupported' && st !== 'added') $('opts').prepend(b); });
      }
    }, 100);
  }
})();
