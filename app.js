(function () {
  "use strict";

  var WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
  var TAB_KEY = "daily-articles-tab";
  var LEVEL_KEY = "daily-articles-level";
  var TABS = ["article", "reddit"];
  var SWIPE_LOCK = 10;
  var SWIPE_COMMIT_RATIO = 0.22;
  var SWIPE_COMMIT_MIN = 56;
  var SWIPE_FLICK = 0.45;

  var state = {
    site: {},
    articles: [],
    reddit: [],
    tab: "article",
    current: { article: null, reddit: null },
    view: { article: "today", reddit: "today" },
    filter: { article: "", reddit: "" },
    level: "b1",
    swipe: null,
    ignoreClick: false
  };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function parseDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (!m) return null;
    return { y: +m[1], mo: +m[2], d: +m[3] };
  }

  function formatDate(iso, withYear) {
    var p = parseDate(iso);
    if (!p) return esc(iso);
    var wd = WEEKDAYS[new Date(Date.UTC(p.y, p.mo - 1, p.d)).getUTCDay()];
    return (withYear === false ? "" : p.y + "년 ") + p.mo + "월 " + p.d + "일 (" + wd + ")";
  }

  function formatMonth(iso) {
    var p = parseDate(iso);
    if (!p) return esc(iso);
    return p.y + "년 " + p.mo + "월";
  }

  function monthKey(iso) {
    var p = parseDate(iso);
    return p ? p.y + "-" + String(p.mo).padStart(2, "0") : iso;
  }

  // Newest date first. Within the same date, keep the order in articles.json.
  function sortArticles(list) {
    return list
      .map(function (a, i) { return { a: a, i: i }; })
      .sort(function (x, y) {
        if (x.a.date !== y.a.date) return x.a.date < y.a.date ? 1 : -1;
        return x.i - y.i;
      })
      .map(function (x) { return x.a; });
  }

  function isReddit(a) {
    if (!a) return false;
    if (a.type === "reddit") return true;
    if (a.type === "article") return false;
    if (String(a.id || "").indexOf("reddit-") === 0) return true;
    return (a.topics || []).indexOf("레딧") !== -1;
  }

  function itemType(a) {
    return isReddit(a) ? "reddit" : "article";
  }

  function subredditOf(a) {
    if (!a) return "";
    if (a.subreddit) return String(a.subreddit).replace(/^r\//i, "");
    var m = /reddit\.com\/r\/([^/?#]+)/i.exec(a.url || "");
    return m ? m[1] : "";
  }

  function displayTopics(a) {
    return (a.topics || []).filter(function (t) {
      return !(isReddit(a) && t === "레딧");
    });
  }

  function chips(a) {
    var out = [];
    var sub = isReddit(a) ? subredditOf(a) : "";
    if (sub) out.push('<span class="chip chip-sub">r/' + esc(sub) + "</span>");
    displayTopics(a).forEach(function (t) {
      out.push('<span class="chip">' + esc(t) + "</span>");
    });
    if (a.difficulty) {
      out.push('<span class="chip diff-' + esc(a.difficulty) + '">난이도 ' + esc(a.difficulty) + "</span>");
    }
    return out.join("");
  }

  function previewKo(text) {
    var s = String(text || "").replace(/\s+/g, " ").trim();
    if (!s) return "";
    var cut = s.search(/[.!?。]/);
    if (cut >= 12 && cut < 90) s = s.slice(0, cut + 1);
    if (s.length > 92) s = s.slice(0, 90).replace(/\s+\S*$/, "") + "…";
    return s;
  }

  function itemUrl(id, tab) {
    var q = [];
    if (id) q.push("id=" + encodeURIComponent(id));
    if (tab === "reddit") q.push("tab=reddit");
    q.push("view=past");
    return "./?" + q.join("&");
  }

  function tabUrl(tab, view) {
    var q = [];
    if (tab === "reddit") q.push("tab=reddit");
    if (view === "past") q.push("view=past");
    return "./" + (q.length ? "?" + q.join("&") : "");
  }

  function labels(tab) {
    if (tab === "reddit") {
      return {
        today: "오늘의 레딧",
        past: "지난 레딧",
        other: "다른 레딧",
        latestLink: "← 지난 글",
        source: "레딧에서 보기 ↗",
        emptyPast: "아직 지난 레딧 글이 없어요.",
        emptyAll: "아직 올라온 레딧 글이 없어요.",
        countUnit: "편"
      };
    }
    return {
      today: "오늘의 아티클",
      past: "지난 아티클",
      other: "다른 아티클",
      latestLink: "← 지난 글",
      source: "원문 보기 ↗",
      emptyPast: "아직 지난 아티클이 없어요.",
      emptyAll: "아직 올라온 아티클이 없어요.",
      countUnit: "편"
    };
  }

  function listFor(tab) {
    return tab === "reddit" ? state.reddit : state.articles;
  }

  function findById(id) {
    var all = state.articles.concat(state.reddit);
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === id) return all[i];
    }
    return null;
  }

  function hasB2(a) {
    return !!(a && a.b2_summary && a.b2_summary.length);
  }

  function readStoredLevel() {
    try {
      var v = localStorage.getItem(LEVEL_KEY);
      return v === "b1" || v === "b2" || v === "original" ? v : "b1";
    } catch (e) {
      return "b1";
    }
  }

  function storeLevel(level) {
    try { localStorage.setItem(LEVEL_KEY, level); } catch (e) {}
  }

  function resolvedLevel(a) {
    if (state.level === "original") return "original";
    if (state.level === "b2" && hasB2(a)) return "b2";
    return "b1";
  }

  function paragraphs(list) {
    return (list || []).map(function (p) {
      return "<p>" + esc(p) + "</p>";
    }).join("");
  }

  function renderLevelSwitch(a) {
    var level = resolvedLevel(a);
    var b2Btn = hasB2(a)
      ? '<button type="button" class="level-btn' + (level === "b2" ? " is-active" : "") + '" data-level="b2" aria-pressed="' + (level === "b2" ? "true" : "false") + '">보통 (B2)</button>'
      : "";
    return (
      '<div class="level-switch" role="group" aria-label="요약 수준">' +
        '<button type="button" class="level-btn' + (level === "b1" ? " is-active" : "") + '" data-level="b1" aria-pressed="' + (level === "b1" ? "true" : "false") + '">쉬움 (B1)</button>' +
        b2Btn +
        '<button type="button" class="level-btn' + (level === "original" ? " is-active" : "") + '" data-level="original" aria-pressed="' + (level === "original" ? "true" : "false") + '">원문</button>' +
      "</div>"
    );
  }

  function renderSummaryBlock(a, tab) {
    var copy = labels(tab);
    var level = resolvedLevel(a);
    var title = level === "b2"
      ? '보통 영어 요약 <span class="en" lang="en">B2 summary</span>'
      : '쉬운 영어 요약 <span class="en" lang="en">B1 summary</span>';
    var body;
    if (level === "original") {
      var sourceLabel = tab === "reddit" ? "레딧에서 원문 열기 ↗" : "원문 열기 ↗";
      body =
        '<div class="original-panel">' +
          '<p class="original-note">원문 전체는 저작권 때문에 이 사이트에 싣지 않아요. 아래 버튼으로 원문을 열어 읽어 보세요.</p>' +
          '<a class="original-link original-link-lg" href="' + esc(a.url) + '" target="_blank" rel="noopener noreferrer">' + sourceLabel + "</a>" +
        "</div>";
      title = '원문 <span class="en" lang="en">Original</span>';
    } else {
      body = '<div class="summary" lang="en">' + paragraphs(level === "b2" ? a.b2_summary : a.easy_summary) + "</div>";
    }
    return (
      '<section class="section">' +
        renderLevelSwitch(a) +
        '<h2 class="section-title">' + title + "</h2>" +
        body +
      "</section>"
    );
  }

  function renderFeatured(a, tab, isLatest) {
    var copy = labels(tab);

    var expressions = (a.expressions || []).map(function (e) {
      return '<li><span class="en">' + esc(e.en) + '</span><span class="ko">' + esc(e.ko) + "</span></li>";
    }).join("");

    var back = isLatest ? "" : '<a class="back-link" href="' + tabUrl(tab, "past") + '">' + copy.latestLink + "</a>";

    return (
      back +
      '<article class="article-card" id="top-' + tab + '">' +
        '<div class="kicker-row">' +
          '<span class="kicker' + (isLatest ? " is-today" : "") + '">' +
            (isLatest ? copy.today : copy.past) +
          "</span>" +
        "</div>" +
        '<h1 class="title" lang="en">' + esc(a.title) + "</h1>" +
        '<div class="meta">' +
          '<span class="date">' + formatDate(a.date) + "</span>" +
          '<div class="chips">' + chips(a) + "</div>" +
        "</div>" +
        '<a class="original-link" href="' + esc(a.url) + '" target="_blank" rel="noopener noreferrer">' + copy.source + "</a>" +

        renderSummaryBlock(a, tab) +

        (expressions
          ? '<section class="section">' +
              '<h2 class="section-title">핵심 표현</h2>' +
              '<ul class="expressions">' + expressions + "</ul>" +
            "</section>"
          : "") +

        (a.korean_summary
          ? '<section class="section">' +
              '<details class="ko-summary">' +
                '<summary><span>한국어 요약 보기</span><span class="chev-toggle" aria-hidden="true">⌄</span></summary>' +
                '<div class="ko-body">' + esc(a.korean_summary) + "</div>" +
              "</details>" +
            "</section>"
          : "") +
      "</article>"
    );
  }

  function uniqueTopics(list) {
    var seen = {};
    var out = [];
    list.forEach(function (a) {
      displayTopics(a).forEach(function (t) {
        if (!seen[t]) {
          seen[t] = true;
          out.push(t);
        }
      });
    });
    return out;
  }

  function renderFilters(tab, list) {
    var topics = uniqueTopics(list);
    if (topics.length < 2) return "";
    var active = state.filter[tab] || "";
    var chipsHtml = ['<button type="button" class="filter-chip' + (!active ? " is-active" : "") + '" data-filter="" data-tab="' + tab + '">전체</button>']
      .concat(topics.map(function (t) {
        return '<button type="button" class="filter-chip' + (active === t ? " is-active" : "") + '" data-filter="' + esc(t) + '" data-tab="' + tab + '">' + esc(t) + "</button>";
      }))
      .join("");
    return '<div class="filter-row" data-hscroll="1">' + chipsHtml + "</div>";
  }

  function renderList(tab, latestId) {
    var copy = labels(tab);
    var all = listFor(tab);
    var past = all.filter(function (a) { return a.id !== latestId; });
    var filter = state.filter[tab] || "";
    var visible = filter
      ? past.filter(function (a) { return displayTopics(a).indexOf(filter) !== -1; })
      : past;

    var months = [];
    var byMonth = {};
    visible.forEach(function (a) {
      var mk = monthKey(a.date);
      if (!byMonth[mk]) {
        byMonth[mk] = { dates: [], byDate: {} };
        months.push(mk);
      }
      if (!byMonth[mk].byDate[a.date]) {
        byMonth[mk].byDate[a.date] = [];
        byMonth[mk].dates.push(a.date);
      }
      byMonth[mk].byDate[a.date].push(a);
    });

    var body;
    if (!past.length) {
      body = '<div class="empty">' + copy.emptyPast + "</div>";
    } else if (!visible.length) {
      body = '<div class="empty">이 주제에 맞는 지난 글이 없어요.</div>';
    } else {
      body = months.map(function (mk) {
        var group = byMonth[mk];
        var firstDate = group.dates[0];
        var dateBlocks = group.dates.map(function (date) {
          var items = group.byDate[date].map(function (a) {
            var badges = a.id === latestId ? '<span class="chip badge-today">최신</span>' : "";
            var preview = previewKo(a.korean_summary);
            return (
              "<li>" +
                '<a class="past-item" href="' + itemUrl(a.id, tab) + '">' +
                  '<div class="past-text">' +
                    '<p class="past-title" lang="en">' + esc(a.title) + "</p>" +
                    (preview ? '<p class="past-preview">' + esc(preview) + "</p>" : "") +
                    '<div class="past-meta">' + badges + chips(a) + "</div>" +
                  "</div>" +
                  '<span class="chev" aria-hidden="true">›</span>' +
                "</a>" +
              "</li>"
            );
          }).join("");
          return (
            '<div class="date-group">' +
              "<h3>" + formatDate(date) + "</h3>" +
              '<ul class="past-list">' + items + "</ul>" +
            "</div>"
          );
        }).join("");
        return (
          '<section class="month-group">' +
            '<h2 class="month-head">' + formatMonth(firstDate) + "</h2>" +
            dateBlocks +
          "</section>"
        );
      }).join("");
    }

    return (
      '<section class="list-section" id="past-' + tab + '">' +
        '<div class="list-head">' +
          "<h2>" + copy.past + "</h2>" +
          '<span class="count">' + visible.length + copy.countUnit +
            (filter && past.length !== visible.length ? " / " + past.length + copy.countUnit : "") +
          "</span>" +
        "</div>" +
        renderFilters(tab, past) +
        body +
      "</section>"
    );
  }

  function renderPane(tab) {
    var copy = labels(tab);
    var all = listFor(tab);
    if (!all.length) {
      return '<div class="empty">' + copy.emptyAll + "</div>";
    }
    var latest = all[0];
    var current = findById(state.current[tab]) || latest;
    if (itemType(current) !== tab) current = latest;
    var isLatest = current.id === latest.id;
    if (!isLatest) return renderFeatured(current, tab, false);
    if (state.view[tab] === "past") return renderList(tab, latest.id);
    return renderFeatured(latest, tab, true);
  }

  function getRequestedId() {
    var params = new URLSearchParams(location.search);
    if (params.get("id")) return params.get("id");
    if (location.hash.length > 1) {
      try { return decodeURIComponent(location.hash.slice(1)); } catch (e) { return location.hash.slice(1); }
    }
    return null;
  }

  function readStoredTab() {
    try {
      var v = localStorage.getItem(TAB_KEY);
      return v === "reddit" || v === "article" ? v : null;
    } catch (e) {
      return null;
    }
  }

  function storeTab(tab) {
    try { localStorage.setItem(TAB_KEY, tab); } catch (e) {}
  }

  function resolveInitialTab() {
    var params = new URLSearchParams(location.search);
    var reqId = getRequestedId();
    if (reqId) {
      var found = findById(reqId);
      if (found) return itemType(found);
    }
    var q = params.get("tab");
    if (q === "reddit" || q === "article") return q;
    return readStoredTab() || "article";
  }

  function currentItem(tab) {
    var all = listFor(tab);
    if (!all.length) return null;
    return findById(state.current[tab]) || all[0];
  }

  function viewingPastItem(tab) {
    var item = currentItem(tab);
    var latest = listFor(tab)[0];
    return !!(item && latest && item.id !== latest.id);
  }

  function writeUrl(replace) {
    var tab = state.tab;
    var item = currentItem(tab);
    var latest = listFor(tab)[0];
    var id = item && latest && item.id !== latest.id ? item.id : null;
    var view = id || state.view[tab] === "past" ? "past" : "today";
    var next = id ? itemUrl(id, tab) : tabUrl(tab, view);
    var url = new URL(next, location.href);
    var method = replace ? "replaceState" : "pushState";
    history[method]({ tab: tab, id: id, view: view }, "", url.pathname + url.search);
  }

  function updateViewBar() {
    var tab = state.tab;
    var all = listFor(tab);
    var pastCount = Math.max(0, all.length - (all.length ? 1 : 0));
    var onPast = state.view[tab] === "past" || viewingPastItem(tab);
    var todayBtn = document.querySelector('.view-btn[data-view="today"]');
    var pastBtn = document.querySelector('.view-btn[data-view="past"]');
    var count = document.getElementById("past-count");
    if (todayBtn) {
      todayBtn.classList.toggle("is-active", !onPast);
      todayBtn.setAttribute("aria-selected", onPast ? "false" : "true");
    }
    if (pastBtn) {
      pastBtn.classList.toggle("is-active", onPast);
      pastBtn.setAttribute("aria-selected", onPast ? "true" : "false");
    }
    if (count) count.textContent = pastCount + "편";
  }

  function updateChromeHeight() {
    var chrome = document.querySelector(".site-chrome");
    if (!chrome) return;
    document.documentElement.style.setProperty("--chrome-h", chrome.offsetHeight + "px");
  }

  function setIndicator(progress) {
    var indicator = document.querySelector(".tab-indicator");
    if (!indicator) return;
    var p = Math.max(0, Math.min(1, progress));
    indicator.style.transform = "translateX(" + (p * 100) + "%)";
  }

  function applyTabUi(tab, progress) {
    state.tab = tab;
    TABS.forEach(function (name) {
      var btn = document.getElementById("tab-" + name);
      var pane = document.getElementById("pane-" + name);
      var on = name === tab;
      if (btn) {
        btn.classList.toggle("is-active", on);
        btn.setAttribute("aria-selected", on ? "true" : "false");
        btn.tabIndex = on ? 0 : -1;
      }
      if (pane) pane.setAttribute("aria-hidden", on ? "false" : "true");
    });
    if (typeof progress !== "number") progress = tab === "reddit" ? 1 : 0;
    setIndicator(progress);
    storeTab(tab);
    updateViewBar();
  }

  function setTrack(offsetPx, animate) {
    var track = document.getElementById("pager-track");
    var pager = document.getElementById("pager");
    if (!track || !pager) return;
    track.classList.toggle("is-animating", !!animate);
    track.style.transform = "translate3d(" + offsetPx + "px,0,0)";
  }

  function tabOffset(tab) {
    var pager = document.getElementById("pager");
    var w = pager ? pager.clientWidth : window.innerWidth;
    return tab === "reddit" ? -w : 0;
  }

  function goToTab(tab, opts) {
    opts = opts || {};
    if (TABS.indexOf(tab) === -1) tab = "article";
    var changed = tab !== state.tab;
    applyTabUi(tab);
    setTrack(tabOffset(tab), opts.animate !== false);
    if (changed && opts.updateUrl !== false) writeUrl(!!opts.replaceUrl);
    if (changed && opts.scrollTop !== false) {
      window.scrollTo(0, 0);
    }
    updateTitle();
  }

  function updateTitle() {
    var siteTitle = state.site.title || "오늘의 영어 아티클";
    if (state.view[state.tab] === "past" && !viewingPastItem(state.tab)) {
      document.title = (state.tab === "reddit" ? "지난 레딧" : "지난 아티클") + " · " + siteTitle;
      return;
    }
    var item = currentItem(state.tab);
    document.title = item ? item.title + " · " + siteTitle : siteTitle;
  }

  function renderAll() {
    var main = document.getElementById("main");
    main.innerHTML =
      '<div class="pager" id="pager">' +
        '<div class="pager-track" id="pager-track">' +
          '<div class="pager-pane" id="pane-article" role="tabpanel" aria-labelledby="tab-article">' +
            renderPane("article") +
          "</div>" +
          '<div class="pager-pane" id="pane-reddit" role="tabpanel" aria-labelledby="tab-reddit">' +
            renderPane("reddit") +
          "</div>" +
        "</div>" +
      "</div>";
    applyTabUi(state.tab);
    setTrack(tabOffset(state.tab), false);
    updateTitle();
    updateChromeHeight();
    updateViewBar();
    bindPager();
  }

  function rerenderPane(tab) {
    var pane = document.getElementById("pane-" + tab);
    if (!pane) return;
    pane.innerHTML = renderPane(tab);
  }

  function isHorizScroller(el) {
    while (el && el !== document.body) {
      if (el.getAttribute && el.getAttribute("data-hscroll") === "1") return true;
      el = el.parentElement;
    }
    return false;
  }

  function hasTextSelection() {
    var sel = window.getSelection && window.getSelection();
    return !!(sel && String(sel).length);
  }

  function bindPager() {
    var pager = document.getElementById("pager");
    if (!pager || pager.getAttribute("data-bound") === "1") return;
    pager.setAttribute("data-bound", "1");

    pager.addEventListener("touchstart", onTouchStart, { passive: true });
    pager.addEventListener("touchmove", onTouchMove, { passive: false });
    pager.addEventListener("touchend", onTouchEnd, { passive: true });
    pager.addEventListener("touchcancel", onTouchEnd, { passive: true });
  }

  function onTouchStart(e) {
    if (e.touches.length !== 1) return;
    if (hasTextSelection()) return;
    if (isHorizScroller(e.target)) return;
    var t = e.touches[0];
    state.swipe = {
      startX: t.clientX,
      startY: t.clientY,
      lastX: t.clientX,
      lastT: Date.now(),
      dx: 0,
      vx: 0,
      locked: null,
      width: (document.getElementById("pager") || {}).clientWidth || window.innerWidth
    };
  }

  function onTouchMove(e) {
    var s = state.swipe;
    if (!s || e.touches.length !== 1) return;
    var t = e.touches[0];
    var dx = t.clientX - s.startX;
    var dy = t.clientY - s.startY;

    if (!s.locked) {
      if (Math.abs(dx) < SWIPE_LOCK && Math.abs(dy) < SWIPE_LOCK) return;
      if (Math.abs(dy) >= Math.abs(dx)) {
        s.locked = "v";
        state.swipe = null;
        return;
      }
      if (hasTextSelection()) {
        s.locked = "v";
        state.swipe = null;
        return;
      }
      s.locked = "h";
      var pager = document.getElementById("pager");
      if (pager) pager.classList.add("is-swiping");
      var hidden = document.querySelector('.pager-pane[aria-hidden="true"]');
      if (hidden) hidden.removeAttribute("aria-hidden");
    }
    if (s.locked !== "h") return;

    e.preventDefault();
    var now = Date.now();
    var dt = Math.max(1, now - s.lastT);
    s.vx = (t.clientX - s.lastX) / dt;
    s.lastX = t.clientX;
    s.lastT = now;
    s.dx = dx;

    var base = tabOffset(state.tab);
    var next = base + dx;
    var min = -s.width;
    var max = 0;
    if (next > max) next = max + (next - max) * 0.28;
    if (next < min) next = min + (next - min) * 0.28;
    setTrack(next, false);
    setIndicator((-next) / s.width);
    var tabList = document.querySelector(".tab-list");
    if (tabList) tabList.classList.add("is-swiping");
  }

  function onTouchEnd() {
    var s = state.swipe;
    state.swipe = null;
    var pager = document.getElementById("pager");
    if (pager) pager.classList.remove("is-swiping");
    var tabList = document.querySelector(".tab-list");
    if (tabList) tabList.classList.remove("is-swiping");
    if (!s || s.locked !== "h") {
      applyTabUi(state.tab);
      setTrack(tabOffset(state.tab), true);
      setIndicator(state.tab === "reddit" ? 1 : 0);
      return;
    }

    state.ignoreClick = true;
    setTimeout(function () { state.ignoreClick = false; }, 350);

    var threshold = Math.max(SWIPE_COMMIT_MIN, s.width * SWIPE_COMMIT_RATIO);
    var next = state.tab;
    if (state.tab === "article" && (s.dx <= -threshold || s.vx <= -SWIPE_FLICK)) next = "reddit";
    if (state.tab === "reddit" && (s.dx >= threshold || s.vx >= SWIPE_FLICK)) next = "article";
    goToTab(next, { animate: true, replaceUrl: false, scrollTop: next !== state.tab });
  }

  function onTabClick(e) {
    var btn = e.target.closest("[data-tab]");
    if (!btn || !btn.classList.contains("tab")) return;
    var next = btn.getAttribute("data-tab");
    if (next !== state.tab && viewingPastItem(state.tab)) {
      var latest = listFor(state.tab)[0];
      if (latest) state.current[state.tab] = latest.id;
    }
    goToTab(next, { animate: true });
  }

  function onFilterClick(e) {
    var btn = e.target.closest(".filter-chip");
    if (!btn) return;
    var tab = btn.getAttribute("data-tab");
    state.filter[tab] = btn.getAttribute("data-filter") || "";
    rerenderPane(tab);
  }

  function onDocClick(e) {
    if (state.ignoreClick) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  function applyLocation() {
    var params = new URLSearchParams(location.search);
    var reqId = getRequestedId();
    state.current.article = state.articles[0] ? state.articles[0].id : null;
    state.current.reddit = state.reddit[0] ? state.reddit[0].id : null;
    state.view.article = "today";
    state.view.reddit = "today";
    if (reqId) {
      var found = findById(reqId);
      if (found) {
        var foundTab = itemType(found);
        state.current[foundTab] = found.id;
        var latest = listFor(foundTab)[0];
        if (!latest || found.id !== latest.id) state.view[foundTab] = "past";
      }
    }
    state.tab = resolveInitialTab();
    if (params.get("view") === "past") state.view[state.tab] = "past";
    state.level = readStoredLevel();
  }

  function goToView(view, opts) {
    opts = opts || {};
    var tab = state.tab;
    var latest = listFor(tab)[0];
    var nextView = view === "past" ? "past" : "today";
    var already = state.view[tab] === nextView && !viewingPastItem(tab);
    state.view[tab] = nextView;
    if (latest) state.current[tab] = latest.id;
    renderAll();
    if (!already && opts.updateUrl !== false) writeUrl(!!opts.replaceUrl);
    window.scrollTo(0, 0);
  }

  function openItem(id, opts) {
    opts = opts || {};
    var found = findById(id);
    if (!found) return;
    var tab = itemType(found);
    var latest = listFor(tab)[0];
    state.tab = tab;
    state.current[tab] = found.id;
    state.view[tab] = latest && found.id !== latest.id ? "past" : "today";
    renderAll();
    if (opts.updateUrl !== false) writeUrl(!!opts.replaceUrl);
    window.scrollTo(0, 0);
  }

  function render(data) {
    state.site = data.site || {};
    if (state.site.title) {
      document.getElementById("site-title").textContent = state.site.title;
    }
    var all = sortArticles(data.articles || []);
    state.articles = all.filter(function (a) { return !isReddit(a); });
    state.reddit = all.filter(isReddit);
    applyLocation();
    if (!state.articles.length && !state.reddit.length) {
      document.getElementById("main").innerHTML = '<div class="empty">아직 올라온 아티클이 없어요.</div>';
      return;
    }
    renderAll();
    writeUrl(true);
  }

  document.querySelector(".tab-list").addEventListener("click", onTabClick);
  document.querySelector(".view-bar").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-view]");
    if (!btn) return;
    goToView(btn.getAttribute("data-view"));
  });
  document.getElementById("main").addEventListener("click", function (e) {
    onFilterClick(e);
    var past = e.target.closest(".past-item");
    if (past) {
      e.preventDefault();
      var href = past.getAttribute("href") || "";
      var id = new URL(href, location.href).searchParams.get("id");
      if (id) openItem(id);
      return;
    }
    var back = e.target.closest(".back-link");
    if (back) {
      e.preventDefault();
      goToView("past");
      return;
    }
    var levelBtn = e.target.closest("[data-level]");
    if (levelBtn) {
      var next = levelBtn.getAttribute("data-level");
      if (next === "b1" || next === "b2" || next === "original") {
        state.level = next;
        storeLevel(next);
        rerenderPane("article");
        rerenderPane("reddit");
      }
    }
  });
  document.addEventListener("click", onDocClick, true);
  document.querySelector(".tab-list").addEventListener("keydown", function (e) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    goToTab(e.key === "ArrowRight" ? "reddit" : "article", { animate: true });
    var btn = document.getElementById("tab-" + state.tab);
    if (btn) btn.focus();
  });

  window.addEventListener("popstate", function () {
    applyLocation();
    renderAll();
  });
  window.addEventListener("resize", function () {
    setTrack(tabOffset(state.tab), false);
    updateChromeHeight();
  });

  fetch("articles.json", { cache: "no-cache" })
    .then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    })
    .then(render)
    .catch(function (err) {
      document.getElementById("main").innerHTML =
        '<div class="empty">아티클을 불러오지 못했어요.<br><small>' + esc(err.message) + "</small></div>";
    });
})();
