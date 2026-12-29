/* TMR_AFFILIATES_20261229: capture ?aff=CODE affiliate links via first-party server cookie (60 days).
   Never reads or modifies ?ref= (which belongs exclusively to member invites). */
(function () {
  'use strict';
  try {
    var code = new URLSearchParams(location.search).get('aff');
    if (!code || !/^[A-Za-z0-9_-]{3,32}$/.test(code.trim())) return;
    var api = (window.CONFIG && window.CONFIG.api && window.CONFIG.api.baseUrl)
      ? window.CONFIG.api.baseUrl.replace(/\/api\/?$/, '')
      : (/^(www\.)?trustmyrecord\.com$/.test(location.hostname) ? 'https://api.trustmyrecord.com' : '');
    fetch(api + '/api/affiliates/click', {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ aff: code.trim(), landing: (location.pathname + location.search).slice(0, 250) })
    }).catch(function () {});
  } catch (_) {}
})();
