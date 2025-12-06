/**
 * Theme initialization script for Options page
 * Runs before Angular to prevent theme flash
 * Extracted from inline script for CSP compliance
 */
(function() {
  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
      chrome.storage.sync.get(['seryon-theme'], function(result) {
        var pref = result['seryon-theme'] || 'system';
        var theme = 'lemonade-dark'; // default

        if (pref === 'light') {
          theme = 'lemonade-light';
        } else if (pref === 'dark') {
          theme = 'lemonade-dark';
        } else if (pref === 'system') {
          // Check system preference
          var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
          theme = prefersDark ? 'lemonade-dark' : 'lemonade-light';
        }

        document.documentElement.setAttribute('data-theme', theme);
        if (document.body) {
          document.body.setAttribute('data-theme', theme);
        }
      });
    } else {
      // Non-extension context: check system preference
      var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      var theme = prefersDark ? 'lemonade-dark' : 'lemonade-light';
      document.documentElement.setAttribute('data-theme', theme);
    }
  } catch (e) {
    // Fallback to default theme
  }
})();
