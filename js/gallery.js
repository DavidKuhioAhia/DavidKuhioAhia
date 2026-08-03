/*
 * gallery.js — saved designs.
 *
 * A design is its op list, not its pixels, so entries stay small and can be
 * reopened and kept working on. A JPEG thumbnail rides along for the strip.
 */
(function (global) {
  'use strict';

  var KEY = 'marbling.gallery.v1';
  var LIMIT = 40;

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function write(items) {
    localStorage.setItem(KEY, JSON.stringify(items));
  }

  var Gallery = {
    list: function () {
      return read().sort(function (a, b) { return b.savedAt - a.savedAt; });
    },

    get: function (id) {
      var items = read();
      for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i];
      return null;
    },

    save: function (entry) {
      var items = read();
      var existing = -1;
      for (var i = 0; i < items.length; i++) if (items[i].id === entry.id) existing = i;
      if (existing >= 0) items[existing] = entry; else items.unshift(entry);

      items.sort(function (a, b) { return b.savedAt - a.savedAt; });
      if (items.length > LIMIT) items = items.slice(0, LIMIT);

      try {
        write(items);
        return { ok: true };
      } catch (e) {
        // Quota. Shed the oldest entries and try again before giving up.
        while (items.length > 1) {
          items.pop();
          try { write(items); return { ok: true, trimmed: true }; } catch (e2) { /* keep shedding */ }
        }
        return { ok: false, error: 'Out of browser storage — download the design instead.' };
      }
    },

    remove: function (id) {
      write(read().filter(function (it) { return it.id !== id; }));
    },

    newId: function () {
      return 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }
  };

  global.Gallery = Gallery;
})(window);
