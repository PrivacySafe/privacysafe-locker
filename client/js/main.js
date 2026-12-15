/*
 * SPDX-FileCopyrightText: 2015 Andre Drapeau
 * SPDX-FileCopyrightText: 2015 Keith Morrow
 * SPDX-FileCopyrightText: 2024-2026 Ivy Cyber LLC
 * SPDX-License-Identifier: MIT AND AGPL-3.0-or-later
 */

(function(window) {
  "use strict";
  window.lockerApp = {}
}(window));


(function(lockerApp) {
  // Locker's pages and its server share one origin; there is no per-server client file.
  lockerApp.config = {server: ''}

  lockerApp.load = {
    loaded: 0,
    doneloaded: function() {
      this.loaded -= 1
      if (this.loaded <= 0) {
        this.cb()
      }
    },
    load: function(filename, test, onload) {
      if (test && test()) {
        return false
      }
      var head = document.getElementsByTagName('head')[0]
      var script = document.createElement('script')
      script.src = './' + filename
      script.async = true
      script.onload = onload
      head.appendChild(script)
      return true
    },
    needsome: function() {
      this.loaded += 1
      return this
    },
    done: function(callback) {
      this.loaded -= 1
      this.cb = callback
      return this
    },
    then: function(callback) {
      this.deferred.then(callback)
      return this
    },
    need: function(filename, test) {
      this.loaded += 1
      if(!this.load(filename, test, this.doneloaded.bind(this))) {
        this.loaded -= 1
      }
      return this
    }
  }

  lockerApp.modules = {
      modules: [],
      addmodule: function (module) {
          this.modules.unshift(module)
          lockerApp[module.name] = module
      },
      initmodule: function (module) {
          module.init()
      },
      setdefault: function (module) {
          this.default = module
      },
      init: function () {
          this.modules.forEach(this.initmodule.bind(this))
      }
  }


  lockerApp.modules.addmodule({
      name: 'route',
      init: function () {
          window.addEventListener('hashchange', this.hashchange.bind(this))
          this.hashchange()
      },
      setroute: function (module, routeroot, route) {
          view = $('.modulecontent.modulearea')
          var fresh = false   // tells the section whether it was just rendered for this route
          if (!this.currentmodule || this.currentmodule != module) {
              // TODO: better
              if (this.currentmodule) {
                  this.currentmodule.unrender()
              }
              this.currentmodule = module
              view.id = 'module_' + module.name
              module.render(view); fresh = true
          }
          module.initroute(route, routeroot, fresh)
          // After the first view, move focus to the new view's heading so keyboard and
          // screen reader users land at the start of the new content (Ivy Cyber, AGPL).
          if (this.routedOnce) {
              setTimeout(function () {
                  var h = view.find('h1, .dl-progress').filter(function () { return this.offsetParent !== null }).first()
                  if (h.length) { h.attr('tabindex', '-1'); h[0].focus({preventScroll: false}) }
              }, 50)
          }
          this.routedOnce = true
      },
      tryroute: function (route) {
          var isroot = route.startsWith('/')
          var normalroute = isroot ? route.substring(1) : route
          var route = normalroute.substr(normalroute.indexOf('/') + 1)
          var routeroot = normalroute.substr(0, normalroute.indexOf('/'))
          var chosenmodule
          if (!normalroute) {
              chosenmodule = lockerApp.modules.default
          } else {
              lockerApp.modules.modules.every(function (module) {
                  if (!module.route) {
                      return true
                  }
                  if (module.route(routeroot, route)) {
                      chosenmodule = module
                      return false
                  }
                  return true
              })
          }
          if (!chosenmodule) {
              chosenmodule = lockerApp.modules.default
          }
          setTimeout(this.setroute.bind(this, chosenmodule, routeroot, route), 0)
      },
      hashchange: function () {
          // Every navigation invalidates work still pending for the previous view (a short link
          // being resolved, a key being checked): a late answer is dropped, never acted on.
          lockerApp.navSeq = (lockerApp.navSeq || 0) + 1
          // Remember a short-link code (?s=) before the address bar is cleaned.
          var q = /[?&]s=([A-Za-z0-9_-]{16})(?:&|$)/.exec(window.location.search)
          // A short link with no key in it (/s/CODE, which the server turns into /?s=CODE): ask
          // for the key. Nothing is asked of the server until the key is given.
          if (q && !window.location.hash && !lockerApp.currentSeed) {
              try { history.replaceState(null, '', window.location.pathname + '#@' + q[1]) } catch (_) {}
              this.tryroute('@' + q[1]); return
          }
          // An empty hash after the key was cleared from the address bar: stay put.
          if (!window.location.hash && lockerApp.currentSeed && this.currentmodule === lockerApp.download) return
          // A setup link (#invite=...): keep the invitation in memory, clear it from the address bar
          // and history at once, and go home; the access screen offers it, and only a deliberate
          // press redeems it (opening or previewing the link never does). Fragments never reach servers.
          var inv = /^#invite=([A-Za-z0-9_-]{43}|[A-Za-z2-7-]{20,40})$/.exec(window.location.hash)
          if (inv) { lockerApp.pendingInvite = inv[1]; try { history.replaceState(null, '', window.location.pathname + window.location.search) } catch (_) {} this.tryroute(''); return }
          this.tryroute(window.location.hash.substring(1))
      }
  })
}(window.lockerApp));


// Public market prices for Crypto & Payments (AUD-082). One common policy for every
// page, whatever the visitor does: fetch the shared file at start, then every 60
// seconds while the page is visible; pause while hidden; on return, one fetch if
// due (no catch-up). Requests coalesce, send no cookies or referrer, and revalidate
// with the shared ETag. Payment code only reads the snapshot and never fetches. If
// the server has no price file (404), polling stops for everyone.
lockerApp.market = (function () {
  var URL = './public-data/market-prices.json', EVERY = 60000
  var text = null, at = 0, inflight = null, timer = null, off = false
  function fetchNow() {
    if (inflight || off || !window.fetch) return inflight || Promise.resolve()
    inflight = window.fetch(URL, {credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-cache'})
      .then(function (r) { if (r.status === 404) { off = true; return null } if (!r.ok) return null; return r.text() })
      .then(function (t) { if (typeof t === 'string' && t.length <= 65536) text = t }, function () {})
      .then(function () { inflight = null; at = Date.now() })
    return inflight
  }
  function schedule(wait) { clearTimeout(timer); timer = null; if (off || document.visibilityState === 'hidden') return; timer = setTimeout(tick, wait) }
  function tick() { fetchNow().then(function () { schedule(EVERY) }) }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { clearTimeout(timer); timer = null; return }
    var due = EVERY - (Date.now() - at)
    if (due <= 0) tick(); else schedule(due)
  })
  tick()
  return {
    // The latest shared file text, or null. Never starts a request.
    snapshot: function () { return text },
    // Resolves when the common request already in flight (at start) settles.
    settled: function () { return inflight || Promise.resolve() },
    interval: EVERY
  }
}());

(function () {
lockerApp.load.needsome().need('js/shims.js').need('deps/zepto.min.js').done(function() {
    lockerApp.load.needsome().need('js/home.js', function() {return lockerApp.home}).done(function() {
      lockerApp.modules.init()
    })
})
}(lockerApp))
