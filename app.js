(function () {
  "use strict";

  var WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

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

  // Newest date first. Within the same date, keep the order in articles.json
  // (the first entry of that date is shown first).
  function sortArticles(list) {
    return list
      .map(function (a, i) { return { a: a, i: i }; })
      .sort(function (x, y) {
        if (x.a.date !== y.a.date) return x.a.date < y.a.date ? 1 : -1;
        return x.i - y.i;
      })
      .map(function (x) { return x.a; });
  }

  function chips(a) {
    var out = (a.topics || []).map(function (t) {
      return '<span class="chip">' + esc(t) + "</span>";
    });
    if (a.difficulty) {
      out.push('<span class="chip diff-' + esc(a.difficulty) + '">난이도 ' + esc(a.difficulty) + "</span>");
    }
    return out.join("");
  }

  function articleUrl(id) {
    return "./?id=" + encodeURIComponent(id);
  }

  function renderFeatured(a, isLatest) {
    var summary = (a.easy_summary || []).map(function (p) {
      return "<p>" + esc(p) + "</p>";
    }).join("");

    var expressions = (a.expressions || []).map(function (e) {
      return '<li><span class="en">' + esc(e.en) + '</span><span class="ko">' + esc(e.ko) + "</span></li>";
    }).join("");

    var back = isLatest ? "" : '<a class="back-link" href="./">← 최신 아티클로</a>';

    return (
      back +
      '<article class="article-card" id="top">' +
        '<div class="kicker-row">' +
          '<span class="kicker' + (isLatest ? " is-today" : "") + '">' +
            (isLatest ? "오늘의 아티클" : "지난 아티클") +
          "</span>" +
        "</div>" +
        '<h1 class="title" lang="en">' + esc(a.title) + "</h1>" +
        '<div class="meta">' +
          '<span class="date">' + formatDate(a.date) + "</span>" +
          '<div class="chips">' + chips(a) + "</div>" +
        "</div>" +
        '<a class="original-link" href="' + esc(a.url) + '" target="_blank" rel="noopener noreferrer">원문 보기 ↗</a>' +

        '<section class="section">' +
          '<h2 class="section-title">쉬운 영어 요약 <span class="en" lang="en">Easy English summary</span></h2>' +
          '<div class="summary" lang="en">' + summary + "</div>" +
        "</section>" +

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

  function renderList(all, currentId, latestId) {
    var past = all.filter(function (a) { return a.id !== currentId; });
    var isLatestView = currentId === latestId;
    var groups = [];
    var byDate = {};
    past.forEach(function (a) {
      if (!byDate[a.date]) {
        byDate[a.date] = [];
        groups.push(a.date);
      }
      byDate[a.date].push(a);
    });

    var body;
    if (!past.length) {
      body = '<div class="empty">아직 지난 아티클이 없어요.</div>';
    } else {
      body = groups.map(function (date) {
        var items = byDate[date].map(function (a) {
          var badges = a.id === latestId ? '<span class="chip badge-today">최신</span>' : "";
          return (
            "<li>" +
              '<a class="past-item" href="' + articleUrl(a.id) + '">' +
                '<div class="past-text">' +
                  '<p class="past-title" lang="en">' + esc(a.title) + "</p>" +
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
    }

    return (
      '<section class="list-section" id="past">' +
        '<div class="list-head">' +
          "<h2>" + (isLatestView ? "지난 아티클" : "다른 아티클") + "</h2>" +
          '<span class="count">' + past.length + "편</span>" +
        "</div>" +
        body +
      "</section>"
    );
  }

  function getRequestedId() {
    var params = new URLSearchParams(location.search);
    if (params.get("id")) return params.get("id");
    if (location.hash.length > 1) {
      try { return decodeURIComponent(location.hash.slice(1)); } catch (e) { return location.hash.slice(1); }
    }
    return null;
  }

  function render(data) {
    var main = document.getElementById("main");
    var site = data.site || {};
    if (site.title) {
      document.getElementById("site-title").textContent = site.title;
    }
    var all = sortArticles(data.articles || []);
    if (!all.length) {
      main.innerHTML = '<div class="empty">아직 올라온 아티클이 없어요.</div>';
      return;
    }
    var latest = all[0];
    var reqId = getRequestedId();
    var current = latest;
    if (reqId) {
      var found = all.filter(function (a) { return a.id === reqId; })[0];
      if (found) current = found;
    }
    var isLatest = current.id === latest.id;
    document.title = current.title + " · " + (site.title || "오늘의 영어 아티클");
    main.innerHTML = renderFeatured(current, isLatest) + renderList(all, current.id, latest.id);
  }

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
