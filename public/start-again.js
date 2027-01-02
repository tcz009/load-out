/* Loaded before the game, and needs none of it. If one of the game's files is lost on the way (a phone on the Tube), the
 * browser never runs the game and never asks again: the van was packed for ever. Here the page is opened again by itself,
 * twice, and after that there is a button. No save is touched. */
(function () {
  'use strict';
  var KEY = 'loadout.start-again', TRIES = 2, over = false;
  function tries() { try { return Number(sessionStorage.getItem(KEY)) || 0; } catch (e) { return TRIES; } }
  function keep(n) { try { sessionStorage.setItem(KEY, String(n)); } catch (e) { /* no storage: the button still works */ } }
  function say(words, button) {
    var line = document.querySelector('#boot-screen p'); if (!line) return;
    line.setAttribute('role', 'status'); line.textContent = words;
    if (!button || document.getElementById('start-again')) return;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'start-again'; b.textContent = 'Try again';
    b.addEventListener('click', function () { keep(0); location.reload(); }); line.after(b);
  }
  // A module that cannot be had, or anything it needs, is told to its own script tag and to nobody else.
  window.addEventListener('error', function (event) {
    var from = event.target;
    if (over || window.__loadoutReady !== undefined || !(from instanceof HTMLScriptElement) || from.type !== 'module') return;
    over = true; var n = tries();
    if (n >= TRIES) { say('Some of the kit got lost on the way. Check your signal and try again.', true); return; }
    keep(n + 1); say('Dropped a case. Going back for it…', false);
    setTimeout(function () { location.reload(); }, 800 * (n + 1));
  }, true);
  // Nothing lost, only very slow: it goes on loading, with a way out.
  setTimeout(function () { if (!over && window.__loadoutReady === undefined) say('Still packing the van. Slow signal?', true); }, 30000);
})();
