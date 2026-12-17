// injected into the Discord app page before content.js:
// provides chrome.runtime.sendMessage / chrome.storage backed by the Node bridge
(function () {
  var pending = {};
  var seq = 0;

  window.__dtReply = function (id, json) {
    var cb = pending[String(id)];
    if (!cb) return;
    delete pending[String(id)];
    var resp;
    try { resp = JSON.parse(json); } catch (e) { resp = undefined; }
    try { cb(resp); } catch (e) {}
  };

  function call(cmd, msg, cb) {
    var id = String(++seq);
    var timer = setTimeout(function () {
      if (!pending[id]) return;
      delete pending[id];
      if (cb) cb(undefined);
    }, 40000);
    pending[id] = function (resp) { clearTimeout(timer); if (cb) cb(resp); };
    try {
      window.__dtBridge(JSON.stringify({ id: id, cmd: cmd, msg: msg }));
    } catch (e) {
      delete pending[id];
      clearTimeout(timer);
      if (cb) cb(undefined);
    }
  }

  var changeListeners = [];
  var c = window.chrome;
  if (!c) { c = {}; window.chrome = c; }

  c.runtime = {
    lastError: undefined,
    sendMessage: function (msg, cb) { call('message', msg, cb); }
  };
  c.storage = {
    local: {
      get: function (defaults, cb) {
        call('storage.get', { defaults: defaults }, function (resp) {
          if (cb) cb(resp && resp.items ? resp.items : (defaults || {}));
        });
      },
      set: function (obj, cb) {
        call('storage.set', { items: obj }, function () { if (cb) cb(); });
      }
    },
    onChanged: {
      addListener: function (fn) { changeListeners.push(fn); }
    }
  };

  window.__dtDispatchChanged = function (changes) {
    for (var i = 0; i < changeListeners.length; i++) {
      try { changeListeners[i](changes); } catch (e) {}
    }
  };

  window.__dtSettingsUrl = '__DT_SETTINGS_URL__';
})();
