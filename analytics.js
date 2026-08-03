(function () {
  "use strict";

  var PROJECT_ID = "achados3d-metricas-bruno";
  var DATABASE_ROOT = "projects/" + PROJECT_ID + "/databases/(default)/documents/";
  var EVENTS_URL = "/api/pace-events/";
  var COMMIT_URL = "/api/pace-commit";
  var SESSION_KEY = "pace_analytics_session";
  var LAST_ACTIVITY_KEY = "pace_analytics_last_activity";
  // Versioned so a failed click saved by the previous implementation can retry.
  var CLICKED_KEY = "pace_analytics_clicked_v2";
  var EXCLUDED_KEY = "pace_analytics_excluded";
  var SESSION_WINDOW_MS = 30 * 60 * 1000;

  function cookieGet(key) {
    var prefix = encodeURIComponent(key) + "=";
    var values = String(document.cookie || "").split(";");
    for (var index = 0; index < values.length; index += 1) {
      var value = values[index].trim();
      if (value.indexOf(prefix) === 0) {
        try { return decodeURIComponent(value.slice(prefix.length)); } catch (_) { return null; }
      }
    }
    return null;
  }

  function cookieSet(key, value) {
    var maxAge = key === EXCLUDED_KEY ? 365 * 24 * 60 * 60 : Math.round(SESSION_WINDOW_MS / 1000);
    var secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = encodeURIComponent(key) + "=" + encodeURIComponent(value) +
      "; Path=/; Max-Age=" + maxAge + "; SameSite=Lax" + secure;
  }

  function randomId() {
    if (window.crypto && window.crypto.getRandomValues) {
      var values = new Uint32Array(4);
      window.crypto.getRandomValues(values);
      return Array.prototype.map.call(values, function (value) {
        return value.toString(16).padStart(8, "0");
      }).join("");
    }
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 18);
  }

  function storageGet(key) {
    try {
      var value = window.localStorage.getItem(key);
      if (value !== null) return value;
    } catch (_) { /* use the first-party cookie fallback */ }
    return cookieGet(key);
  }

  function storageSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (_) { /* no-op */ }
    cookieSet(key, value);
  }

  function clean(value, limit) {
    return String(value || "").replace(/[\u0000-\u001f\u007f]/g, "").slice(0, limit);
  }

  function saoPauloDay() {
    try {
      var parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Sao_Paulo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).formatToParts(new Date());
      var date = {};
      parts.forEach(function (part) { date[part.type] = part.value; });
      return date.year + "-" + date.month + "-" + date.day;
    } catch (_) {
      return new Date().toISOString().slice(0, 10);
    }
  }

  function referrerHost() {
    if (!document.referrer) return "";
    try { return new URL(document.referrer).hostname; } catch (_) { return ""; }
  }

  function isAutomatedVisit() {
    var userAgent = String(window.navigator && window.navigator.userAgent || "");
    return window.navigator && window.navigator.webdriver === true ||
      /(?:bot|crawler|spider|headlesschrome|lighthouse|pagespeed|netlify)/i.test(userAgent);
  }

  if (isAutomatedVisit()) return;
  var excludeVisit = storageGet(EXCLUDED_KEY) === "1";

  var now = Date.now();
  var sessionId = storageGet(SESSION_KEY);
  var lastActivity = Number(storageGet(LAST_ACTIVITY_KEY));
  var isNewSession = !sessionId || !/^[A-Za-z0-9_-]{16,64}$/.test(sessionId) ||
    !Number.isFinite(lastActivity) || now - lastActivity > SESSION_WINDOW_MS || now < lastActivity;
  if (isNewSession) {
    sessionId = randomId();
  }
  // Refresh both copies so a normal reload remains in the same 30-minute session,
  // even when the browser has disabled localStorage.
  storageSet(SESSION_KEY, sessionId);
  storageSet(LAST_ACTIVITY_KEY, String(now));

  var search = new URLSearchParams(window.location.search);
  var day = saoPauloDay();

  function eventFields(eventType, ctaId, groupId, createdAt) {
    return {
      eventType: { stringValue: eventType },
      dayType: { stringValue: day + ":" + eventType },
      ctaId: { stringValue: clean(ctaId, 30) },
      groupId: { stringValue: clean(groupId, 64) },
      path: { stringValue: clean(window.location.pathname, 120) },
      sessionId: { stringValue: sessionId },
      source: { stringValue: clean(search.get("utm_source"), 100) },
      medium: { stringValue: clean(search.get("utm_medium"), 100) },
      campaign: { stringValue: clean(search.get("utm_campaign"), 100) },
      referrerHost: { stringValue: clean(referrerHost(), 160) },
      screen: { stringValue: clean(window.screen.width + "x" + window.screen.height, 30) },
      createdAt: { timestampValue: createdAt || new Date().toISOString() }
    };
  }

  function sendEvent(eventType, ctaId, groupId) {
    var eventSuffix = eventType === "session_start" ? "session" : eventType === "page_view" ? "view" : "click";
    var documentId = sessionId + "_" + eventSuffix;
    var body = { fields: eventFields(eventType, ctaId, groupId) };

    return fetch(EVENTS_URL + encodeURIComponent(documentId), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      keepalive: true,
      mode: "cors",
      credentials: "omit"
    }).then(function (response) {
      // A conflict means this deterministic event was already recorded.
      if (!response.ok && response.status !== 409) throw new Error("HTTP " + response.status);
      return response;
    });
  }

  function sendCountedClick(ctaId, groupId) {
    var eventId = sessionId + "_click";
    var eventName = DATABASE_ROOT + "paceEvents/" + eventId;
    var counterName = DATABASE_ROOT + "paceRoutingCounters/" + groupId;
    var body = {
      writes: [
        {
          update: { name: eventName, fields: eventFields("cta_click", ctaId, groupId) },
          currentDocument: { exists: false }
        },
        {
          update: {
            name: counterName,
            fields: { lastEventId: { stringValue: eventId } }
          },
          updateMask: { fieldPaths: ["lastEventId"] },
          updateTransforms: [
            { fieldPath: "clicks", increment: { integerValue: "1" } },
            { fieldPath: "updatedAt", setToServerValue: "REQUEST_TIME" }
          ],
          currentDocument: { exists: true }
        }
      ]
    };

    return fetch(COMMIT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      keepalive: true,
      mode: "cors",
      credentials: "omit"
    }).then(function (response) {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response;
    }).catch(function () {
      // Preserve the click metric if the automatic counter is temporarily unavailable.
      return sendEvent("cta_click", ctaId, groupId);
    });
  }

  if (isNewSession && !excludeVisit) {
    sendEvent("session_start", "", "").catch(function () { /* no-op */ });
    sendEvent("page_view", "", "").catch(function () { /* no-op */ });
  }

  var buttons = document.querySelectorAll("[data-whatsapp-cta]");
  buttons.forEach(function (button) {
    button.addEventListener("click", function () {
      if (button.getAttribute("aria-disabled") === "true" || storageGet(CLICKED_KEY) === sessionId) return;
      var groupId = button.dataset.groupId || "pace-grupo-1";
      var request = button.dataset.autoCounter === "1"
        ? sendCountedClick(button.id, groupId)
        : sendEvent("cta_click", button.id, groupId);

      // Only suppress another click after Firestore confirms this one.
      return request.then(function () {
        storageSet(CLICKED_KEY, sessionId);
      }).catch(function () { /* retry on the next click */ });
    });
  });
})();
