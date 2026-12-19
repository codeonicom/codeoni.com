// Runs in the <head>, before the page is drawn, so a visitor who chose the
// light theme or another accent colour never sees a flash of the default look.
// A visitor who has not chosen gets the theme their device is set to.
// theme-controls.js saves these choices and handles the buttons.
(function () {
  var root = document.documentElement;
  try {
    var theme = localStorage.getItem('codeoni-theme');
    if (theme !== 'light' && theme !== 'dark') {
      theme = window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    }
    root.setAttribute('data-theme', theme);

    var accent = localStorage.getItem('codeoni-scheme');
    if (accent === 'sakura' || accent === 'twilight') root.setAttribute('data-scheme', accent);
  } catch (error) {
    // Storage is blocked in this browser. The default look stays.
  }
})();
