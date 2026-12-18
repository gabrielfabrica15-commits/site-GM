(function (global) {
  'use strict';

  const STORAGE_KEY = 'fabrica_atribuicao_v1';
  const SESSION_KEY = 'fabrica_sessao_v1';
  const DEFAULT_TTL_DAYS = 30;
  const UTM_FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  const CLICK_FIELDS = ['gclid', 'gbraid', 'wbraid', 'fbclid', 'ttclid', 'msclkid'];

  function clean(value, limit) {
    return String(value == null ? '' : value).trim().slice(0, limit || 500);
  }

  function uuid(prefix) {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') {
      return (prefix || '') + global.crypto.randomUUID();
    }
    return (prefix || '') + Date.now() + '-' + Math.random().toString(16).slice(2);
  }

  function safeUrl(value) {
    try { return new URL(value); } catch (_) { return null; }
  }

  function readParams(url) {
    const parsed = safeUrl(url || global.location.href);
    const out = {};
    UTM_FIELDS.concat(CLICK_FIELDS).forEach(function (key) {
      out[key] = parsed ? clean(parsed.searchParams.get(key), 250) : '';
    });
    return out;
  }

  function classify(referrer, params) {
    if (params.utm_source) return { source: params.utm_source, medium: params.utm_medium || 'campaign' };
    const ref = safeUrl(referrer);
    if (!ref) return { source: 'direct', medium: 'none' };
    const host = ref.hostname.toLowerCase();
    if (/google\./.test(host)) return { source: 'google', medium: 'organic' };
    if (/bing\./.test(host)) return { source: 'bing', medium: 'organic' };
    if (/instagram\./.test(host)) return { source: 'instagram', medium: 'referral' };
    if (/facebook\.|fb\./.test(host)) return { source: 'facebook', medium: 'referral' };
    if (/whatsapp\.|wa\.me/.test(host)) return { source: 'whatsapp', medium: 'referral' };
    return { source: host.replace(/^www\./, ''), medium: 'referral' };
  }

  function storageGet(storage, key) {
    try { return JSON.parse(storage.getItem(key) || 'null'); } catch (_) { return null; }
  }

  function storageSet(storage, key, value) {
    try { storage.setItem(key, JSON.stringify(value)); return true; } catch (_) { return false; }
  }

  function createTracker(options) {
    options = options || {};
    const local = options.localStorage || global.localStorage;
    const session = options.sessionStorage || global.sessionStorage;
    const ttlMs = (options.ttlDays || DEFAULT_TTL_DAYS) * 86400000;

    function sessionId() {
      let id;
      try { id = session.getItem(SESSION_KEY); } catch (_) {}
      if (!id) {
        id = uuid('sess_');
        try { session.setItem(SESSION_KEY, id); } catch (_) {}
      }
      return id;
    }

    function capture() {
      const pageUrl = clean(global.location.href, 1000);
      const referrer = clean(global.document.referrer, 1000);
      const params = readParams(pageUrl);
      const classified = classify(referrer, params);
      const timestamp = new Date().toISOString();
      const touch = Object.assign({
        source: clean(params.utm_source || classified.source, 250),
        medium: clean(params.utm_medium || classified.medium, 250),
        campaign: clean(params.utm_campaign, 250),
        content: clean(params.utm_content, 250),
        term: clean(params.utm_term, 250),
        page_url: pageUrl,
        referrer: referrer,
        captured_at: timestamp
      }, CLICK_FIELDS.reduce(function (acc, key) {
        acc[key] = clean(params[key], 250);
        return acc;
      }, {}));

      let saved = storageGet(local, STORAGE_KEY);
      if (!saved || !saved.first || Date.now() - Date.parse(saved.first.captured_at || 0) > ttlMs) {
        saved = { first: touch, last: touch, expires_at: Date.now() + ttlMs };
      } else {
        saved.last = touch;
        saved.expires_at = Date.now() + ttlMs;
      }
      storageSet(local, STORAGE_KEY, saved);
      return saved;
    }

    function snapshot(extra) {
      const attribution = storageGet(local, STORAGE_KEY) || capture();
      const width = Number(global.screen && global.screen.width) || 0;
      return Object.assign({
        session_id: sessionId(),
        landing_page: clean(attribution.first.page_url, 1000),
        conversion_page: clean(global.location.href, 1000),
        referrer: clean(attribution.last.referrer, 1000),
        first_source: attribution.first.source,
        first_medium: attribution.first.medium,
        first_campaign: attribution.first.campaign,
        first_captured_at: attribution.first.captured_at,
        last_source: attribution.last.source,
        last_medium: attribution.last.medium,
        last_campaign: attribution.last.campaign,
        utm_content: attribution.last.content,
        utm_term: attribution.last.term,
        gclid: attribution.last.gclid,
        gbraid: attribution.last.gbraid,
        wbraid: attribution.last.wbraid,
        fbclid: attribution.last.fbclid,
        ttclid: attribution.last.ttclid,
        msclkid: attribution.last.msclkid,
        device_type: width && width < 768 ? 'mobile' : width < 1100 ? 'tablet' : 'desktop'
      }, extra || {});
    }

    function event(name, properties) {
      const payload = Object.assign({
        event: clean(name, 80),
        event_id: uuid('evt_'),
        event_at: new Date().toISOString()
      }, snapshot(), properties || {});
      ['nome', 'telefone', 'email', 'cpf', 'endereco', 'logradouro'].forEach(function (key) { delete payload[key]; });
      if (Array.isArray(global.dataLayer)) global.dataLayer.push(payload);
      return payload;
    }

    capture();
    return {
      capture: capture,
      snapshot: snapshot,
      event: event,
      newRequestId: function () { return uuid('lead_'); }
    };
  }

  global.FabricaTracking = { create: createTracker, classify: classify, readParams: readParams };
})(typeof window !== 'undefined' ? window : globalThis);
