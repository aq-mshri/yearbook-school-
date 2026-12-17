/* الكتاب السنوي — أرشيف المدارس
   موقع ثابت للقراءة فقط للزوار. المحتوى المشترك يعيش في data/schools.json
   داخل مستودع GitHub، ولا يُنشر أي تعديل إلا بـ Commit من حساب المالك.
   وضع المالك (#/owner) أداة مسودة محلية: يحرّر نسخة في متصفح المالك
   ويصدّرها JSON ليرفعها بنفسه إلى المستودع. */
(function () {
  "use strict";

  var STORAGE_KEY = "schoolYearbook.draft.v1";
  var OWNER_KEY = "schoolYearbook.ownerMode";
  var STAGES = ["ابتدائي", "متوسط", "ثانوي", "مجمع تعليمي", "روضة", "أخرى"];
  var SWATCHES = ["#173f35", "#7a3b1e", "#8a6d1f", "#274156", "#5b2a3c", "#33512e", "#6e2b1f", "#3d3a6e"];

  var state = {
    schools: [],
    loaded: false,
    owner: sessionStorage.getItem(OWNER_KEY) === "1",
    query: "",
    city: "",
    stage: "",
    sort: "name"
  };

  var app = document.getElementById("app");

  /* ---------- أدوات صغيرة ---------- */
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function uid(prefix) {
    return prefix + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function initial(name) {
    var t = String(name || "؟").trim();
    return t ? t.charAt(0) : "؟";
  }
  function safeColor(c) {
    return /^#[0-9a-fA-F]{6}$/.test(c || "") ? c : "#173f35";
  }
  function safeImg(src) {
    if (!src) return "";
    if (/^data:image\//.test(src)) return src;
    if (/^https?:\/\//.test(src)) return src;
    if (/^[a-zA-Z0-9._\-/]+$/.test(src) && src.indexOf("..") === -1) return src;
    return "";
  }
  function toast(msg, isError) {
    var box = document.getElementById("toasts");
    var el = document.createElement("div");
    el.className = "toast" + (isError ? " error" : "");
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () { el.remove(); }, 4200);
  }
  function findSchool(id) {
    return state.schools.filter(function (s) { return s.id === id; })[0] || null;
  }
  function normalizeSchool(raw) {
    var s = raw && typeof raw === "object" ? raw : {};
    function list(v) { return Array.isArray(v) ? v : []; }
    function entries(v, fields) {
      return list(v).map(function (e) {
        var o = { id: e && e.id ? String(e.id) : uid("e") };
        fields.forEach(function (f) { o[f] = e && e[f] != null ? String(e[f]) : ""; });
        return o;
      });
    }
    return {
      id: s.id ? String(s.id) : uid("school"),
      example: !!s.example,
      name: s.name ? String(s.name) : "مدرسة بلا اسم",
      city: s.city ? String(s.city) : "",
      stage: s.stage ? String(s.stage) : "",
      year: s.year ? String(s.year) : "",
      motto: s.motto ? String(s.motto) : "",
      principal: s.principal ? String(s.principal) : "",
      color: safeColor(s.color),
      cover: s.cover ? String(s.cover) : "",
      about: s.about ? String(s.about) : "",
      students: entries(s.students, ["name", "className", "quote", "photo"]),
      teachers: entries(s.teachers, ["name", "subject", "quote", "photo"]),
      activities: entries(s.activities, ["title", "date", "desc", "image"]),
      memories: entries(s.memories, ["title", "desc", "image"])
    };
  }
  function normalizeData(data) {
    var arr = Array.isArray(data) ? data : (data && Array.isArray(data.schools) ? data.schools : null);
    if (!arr) return null;
    return arr.map(normalizeSchool);
  }

  /* ---------- تحميل البيانات وحفظ المسودة ---------- */
  function saveDraft() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        version: 1, updatedAt: new Date().toISOString().slice(0, 10), schools: state.schools
      }));
    } catch (e) {
      toast("تعذّر الحفظ في المتصفح؛ قد تكون الصور كبيرة جدًا. صدّر نسخة JSON الآن.", true);
    }
  }
  function loadShared() {
    return fetch("data/schools.json", { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); })
      .then(function (data) {
        var schools = normalizeData(data);
        if (!schools) throw new Error("bad json");
        return schools;
      });
  }
  function init() {
    var draft = null;
    try { draft = localStorage.getItem(STORAGE_KEY); } catch (e) { /* تجاهل */ }
    if (draft) {
      try {
        var parsed = normalizeData(JSON.parse(draft));
        if (parsed) {
          state.schools = parsed;
          state.loaded = true;
          render();
          return;
        }
      } catch (e) { /* مسودة تالفة: نرجع للبيانات المشتركة */ }
    }
    loadShared().then(function (schools) {
      state.schools = schools;
      state.loaded = true;
      render();
    }).catch(function () {
      state.schools = [];
      state.loaded = true;
      render();
      toast("تعذّر تحميل data/schools.json. إن كنت تفتح الملف مباشرة من جهازك، شغّل خادمًا محليًا كما في README.", true);
    });
  }

  /* ---------- وضع المالك ---------- */
  function setOwner(on) {
    state.owner = on;
    try {
      if (on) sessionStorage.setItem(OWNER_KEY, "1");
      else sessionStorage.removeItem(OWNER_KEY);
    } catch (e) { /* تجاهل */ }
    document.getElementById("ownerActions").hidden = !on;
    document.getElementById("ownerBanner").hidden = !on;
  }

  /* ---------- التوجيه ---------- */
  function parseRoute() {
    var hash = location.hash.replace(/^#/, "") || "/";
    var parts = hash.split("/").filter(Boolean).map(decodeURIComponent);
    if (parts[0] === "owner") return { view: "owner" };
    if (parts[0] === "help") return { view: "help" };
    if (parts[0] === "school" && parts[1]) {
      return { view: "school", id: parts[1], tab: parts[2] || "overview" };
    }
    return { view: "home" };
  }
  function render() {
    if (!state.loaded) {
      app.innerHTML = '<div class="wrap" style="padding:4rem 0;text-align:center;color:var(--ink-faint)">جارٍ فتح الكتاب…</div>';
      return;
    }
    var route = parseRoute();
    if (route.view === "owner") {
      setOwner(true);
      history.replaceState(null, "", "#/");
      route = { view: "home" };
      toast("وضع المالك مفعّل: التعديلات مسودة محلية لا تُنشر إلا بـ Commit من حسابك في GitHub.");
    }
    document.querySelectorAll("[data-nav]").forEach(function (a) {
      var active = (route.view === "home" && a.dataset.nav === "home") ||
                   (route.view === "help" && a.dataset.nav === "help");
      if (active) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    updateFooter();
    if (route.view === "school") renderSchool(route.id, route.tab);
    else if (route.view === "help") renderHelp();
    else renderHome();
  }
  function updateFooter() {
    var el = document.getElementById("footerCount");
    if (el) el.textContent = state.schools.length + " مدرسة في الأرشيف";
  }

  /* ---------- الصفحة الرئيسية ---------- */
  function totals() {
    var t = { schools: state.schools.length, students: 0, teachers: 0, memories: 0 };
    state.schools.forEach(function (s) {
      t.students += s.students.length;
      t.teachers += s.teachers.length;
      t.memories += s.memories.length + s.activities.length;
    });
    return t;
  }
  function uniqueValues(key) {
    var seen = {};
    state.schools.forEach(function (s) { if (s[key]) seen[s[key]] = true; });
    return Object.keys(seen).sort(function (a, b) { return a.localeCompare(b, "ar"); });
  }
  function filteredSchools() {
    var q = state.query.trim();
    var list = state.schools.filter(function (s) {
      if (state.city && s.city !== state.city) return false;
      if (state.stage && s.stage !== state.stage) return false;
      if (q) {
        var hay = [s.name, s.city, s.stage, s.year, s.motto, s.principal].join(" ");
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    list.sort(function (a, b) {
      if (state.sort === "students") return b.students.length - a.students.length;
      if (state.sort === "year") return String(b.year).localeCompare(String(a.year), "ar");
      return a.name.localeCompare(b.name, "ar");
    });
    return list;
  }

  function schoolCard(s) {
    var cover = safeImg(s.cover);
    var tools = state.owner
      ? '<div class="card-foot">' +
          '<a class="btn btn-sm btn-ghost" href="#/school/' + encodeURIComponent(s.id) + '">فتح الصفحة</a>' +
          '<span class="spacer"></span>' +
          '<button class="text-btn" type="button" data-edit-school="' + esc(s.id) + '">تعديل</button>' +
          '<button class="text-btn danger" type="button" data-delete-school="' + esc(s.id) + '">حذف</button>' +
        "</div>"
      : "";
    return '' +
    '<article class="school-card" style="--school:' + safeColor(s.color) + '">' +
      '<a href="#/school/' + encodeURIComponent(s.id) + '" aria-label="صفحة ' + esc(s.name) + '">' +
        '<div class="cover">' +
          (cover ? '<img src="' + esc(cover) + '" alt="">' : "") +
          '<div class="cover-pattern"></div>' +
          (cover ? "" : '<span class="cover-initial" aria-hidden="true">' + esc(initial(s.name.replace(/^مدارس?\s+/, ""))) + "</span>") +
          (s.example ? '<span class="badge-example">مثال قابل للحذف</span>' : "") +
          (s.year ? '<span class="cover-year">' + esc(s.year) + "</span>" : "") +
        "</div>" +
      "</a>" +
      '<div class="card-body">' +
        '<h3><a href="#/school/' + encodeURIComponent(s.id) + '">' + esc(s.name) + "</a></h3>" +
        '<div class="card-meta">' +
          (s.city ? '<span class="chip">' + esc(s.city) + "</span>" : "") +
          (s.stage ? '<span class="chip">المرحلة ' + esc(s.stage) + "</span>" : "") +
        "</div>" +
        (s.motto ? '<p class="card-motto">«' + esc(s.motto) + "»</p>" : "") +
        '<div class="card-counts">' +
          "<span><b>" + s.students.length + "</b> طالب</span>" +
          "<span><b>" + s.teachers.length + "</b> معلم</span>" +
          "<span><b>" + (s.activities.length + s.memories.length) + "</b> نشاط وذكرى</span>" +
        "</div>" +
      "</div>" + tools +
    "</article>";
  }

  function renderHome() {
    document.title = "الكتاب السنوي | أرشيف المدارس";
    var t = totals();
    var cities = uniqueValues("city");
    var stages = uniqueValues("stage");
    var list = filteredSchools();

    var grid;
    if (!state.schools.length) {
      grid = '<div class="empty"><div class="empty-mark" aria-hidden="true">✦</div>' +
        "<h3>الأرشيف فارغ بعد</h3>" +
        "<p>لم تُضف أي مدرسة حتى الآن. يضيف مالك الموقع المدارس في ملف <code>data/schools.json</code> داخل مستودع GitHub، فتظهر هنا لجميع الزوار.</p>" +
        (state.owner ? '<button class="btn btn-clay" type="button" data-add-school>إضافة أول مدرسة كمسودة</button>' : '<a class="btn btn-ghost" href="#/help">كيف تُضاف المدارس؟</a>') +
        "</div>";
    } else if (!list.length) {
      grid = '<div class="empty"><div class="empty-mark" aria-hidden="true">؟</div>' +
        "<h3>لا نتائج مطابقة</h3>" +
        "<p>جرّب كلمة بحث أخرى، أو امسح الفلاتر لعرض كل المدارس.</p>" +
        '<button class="btn btn-ghost" type="button" id="clearFilters">مسح البحث والفلاتر</button></div>';
    } else {
      grid = '<div class="grid">' + list.map(schoolCard).join("") + "</div>";
    }

    app.innerHTML =
    '<section class="hero"><div class="wrap">' +
      '<p class="hero-rule">أرشيف مفتوح · كل المدارس مرحّب بها</p>' +
      "<h1>كتابٌ سنويّ<br>لكل <span class=\"accent\">مدرسة</span>،<br>وذاكرةٌ لكل دفعة</h1>" +
      '<p class="hero-lead">مكان واحد تجمع فيه المدارس صفحاتها: الطلاب والمعلمون والأنشطة والذكريات، ' +
      "ليبقى عامٌ دراسي كامل محفوظًا كما عاشه أصحابه، لا كما تختصره الشهادات.</p>" +
      '<div class="hero-actions">' +
        '<a class="btn btn-clay" href="#directory">تصفّح دليل المدارس</a>' +
        '<a class="btn btn-ghost" href="#/help">كيف تُضاف مدرستي؟</a>' +
        (state.owner ? '<span class="hero-hint">أنت في وضع المالك: أزرار الإدارة ظاهرة لك وحدك في هذه الجلسة.</span>' : "") +
      "</div>" +
      '<div class="stats" role="list" aria-label="إحصاءات الأرشيف">' +
        '<div class="stat" role="listitem"><b>' + t.schools + "</b><span>مدرسة</span></div>" +
        '<div class="stat" role="listitem"><b>' + t.students + "</b><span>طالب وطالبة</span></div>" +
        '<div class="stat" role="listitem"><b>' + t.teachers + "</b><span>معلم ومعلمة</span></div>" +
        '<div class="stat" role="listitem"><b>' + t.memories + "</b><span>نشاط وذكرى</span></div>" +
      "</div>" +
    "</div></section>" +

    '<section class="directory" id="directory"><div class="wrap">' +
      '<div class="section-head"><span class="no">٠١</span><h2>دليل المدارس</h2>' +
      "<p>" + list.length + " من " + state.schools.length + " مدرسة</p>" +
      '<span class="spacer"></span>' +
      (state.owner ? '<button class="btn btn-primary btn-sm" type="button" data-add-school>+ إضافة مدرسة</button>' : "") +
      "</div>" +

      '<form class="toolbar" id="toolbar" role="search">' +
        '<div class="field"><label for="q">ابحث عن مدرسة</label>' +
          '<div class="search-box">' +
            '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M11 11l3.5 3.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>' +
            '<input id="q" type="search" placeholder="اسم المدرسة، المدينة، الشعار…" value="' + esc(state.query) + '" autocomplete="off">' +
          "</div></div>" +
        '<div class="field"><label for="cityFilter">المدينة</label><select id="cityFilter">' +
          '<option value="">كل المدن</option>' +
          cities.map(function (c) {
            return '<option value="' + esc(c) + '"' + (state.city === c ? " selected" : "") + ">" + esc(c) + "</option>";
          }).join("") +
        "</select></div>" +
        '<div class="field"><label for="stageFilter">المرحلة</label><select id="stageFilter">' +
          '<option value="">كل المراحل</option>' +
          stages.map(function (c) {
            return '<option value="' + esc(c) + '"' + (state.stage === c ? " selected" : "") + ">" + esc(c) + "</option>";
          }).join("") +
        "</select></div>" +
        '<div class="field"><label for="sortSelect">الترتيب</label><select id="sortSelect">' +
          '<option value="name"' + (state.sort === "name" ? " selected" : "") + ">حسب الاسم</option>" +
          '<option value="year"' + (state.sort === "year" ? " selected" : "") + ">الأحدث عامًا</option>" +
          '<option value="students"' + (state.sort === "students" ? " selected" : "") + ">الأكثر طلابًا</option>" +
        "</select></div>" +
      "</form>" + grid +
    "</div></section>";

    bindHome();
  }

  function bindHome() {
    var q = document.getElementById("q");
    if (q) q.addEventListener("input", function () {
      state.query = q.value;
      var pos = q.selectionStart;
      renderHome();
      var nq = document.getElementById("q");
      nq.focus();
      try { nq.setSelectionRange(pos, pos); } catch (e) { /* تجاهل */ }
    });
    var cf = document.getElementById("cityFilter");
    if (cf) cf.addEventListener("change", function () { state.city = cf.value; renderHome(); });
    var sf = document.getElementById("stageFilter");
    if (sf) sf.addEventListener("change", function () { state.stage = sf.value; renderHome(); });
    var so = document.getElementById("sortSelect");
    if (so) so.addEventListener("change", function () { state.sort = so.value; renderHome(); });
    var clear = document.getElementById("clearFilters");
    if (clear) clear.addEventListener("click", function () {
      state.query = ""; state.city = ""; state.stage = ""; renderHome();
    });
    bindOwnerButtons(app);
  }

  /* ---------- صفحة المدرسة ---------- */
  var TABS = [
    { key: "overview", label: "نبذة" },
    { key: "students", label: "الطلاب" },
    { key: "teachers", label: "المعلمون" },
    { key: "activities", label: "الأنشطة" },
    { key: "memories", label: "الذكريات" }
  ];

  function entryTools(kind, schoolId, entryId) {
    if (!state.owner) return "";
    return '<div class="entry-tools">' +
      '<button class="text-btn" type="button" data-edit-entry="' + kind + '" data-school="' + esc(schoolId) + '" data-entry="' + esc(entryId) + '">تعديل</button>' +
      '<button class="text-btn danger" type="button" data-delete-entry="' + kind + '" data-school="' + esc(schoolId) + '" data-entry="' + esc(entryId) + '">حذف</button>' +
    "</div>";
  }
  function panelHead(title, sub, addKind, schoolId, addLabel) {
    return '<div class="panel-head"><h2>' + title + "</h2>" +
      (sub ? "<p>" + sub + "</p>" : "") + '<span class="spacer"></span>' +
      (state.owner && addKind
        ? '<button class="btn btn-primary btn-sm" type="button" data-add-entry="' + addKind + '" data-school="' + esc(schoolId) + '">+ ' + addLabel + "</button>"
        : "") +
    "</div>";
  }
  function emptyPanel(text, addKind, schoolId, addLabel) {
    return '<div class="empty"><div class="empty-mark" aria-hidden="true">✦</div>' +
      "<h3>لا شيء هنا بعد</h3><p>" + text + "</p>" +
      (state.owner && addKind
        ? '<button class="btn btn-clay" type="button" data-add-entry="' + addKind + '" data-school="' + esc(schoolId) + '">+ ' + addLabel + "</button>"
        : "") +
      "</div>";
  }
  function personCard(p, role, kind, schoolId) {
    var photo = safeImg(p.photo);
    return '<article class="person">' +
      '<div class="avatar">' + (photo ? '<img src="' + esc(photo) + '" alt="">' : esc(initial(p.name))) + "</div>" +
      "<h3>" + esc(p.name) + "</h3>" +
      (role ? '<div class="role">' + esc(role) + "</div>" : "") +
      (p.quote ? "<blockquote>«" + esc(p.quote) + "»</blockquote>" : "") +
      entryTools(kind, schoolId, p.id) +
    "</article>";
  }

  function renderSchool(id, tab) {
    var s = findSchool(id);
    if (!s) {
      app.innerHTML = '<div class="wrap" style="padding:3rem 0"><div class="empty">' +
        '<div class="empty-mark" aria-hidden="true">؟</div><h3>لم نجد هذه المدرسة</h3>' +
        "<p>ربما حُذفت، أو أن الرابط غير صحيح.</p>" +
        '<a class="btn btn-ghost" href="#/">عودة إلى دليل المدارس</a></div></div>';
      return;
    }
    if (!TABS.some(function (t) { return t.key === tab; })) tab = "overview";
    document.title = s.name + " | الكتاب السنوي";
    var cover = safeImg(s.cover);
    var counts = { overview: null, students: s.students.length, teachers: s.teachers.length,
                   activities: s.activities.length, memories: s.memories.length };

    var panel = "";
    if (tab === "overview") {
      panel = panelHead("عن المدرسة", "", null, s.id, "") +
        (s.about
          ? '<p class="about-text">' + esc(s.about) + "</p>"
          : '<p class="about-text">لم تُكتب نبذة عن هذه المدرسة بعد.</p>') +
        '<dl class="facts">' +
          fact("المدينة", s.city) + fact("المرحلة", s.stage ? "المرحلة " + s.stage : "") +
          fact("العام الدراسي", s.year) + fact("قائد/ة المدرسة", s.principal) +
          fact("عدد الطلاب في الكتاب", String(s.students.length)) +
          fact("عدد المعلمين في الكتاب", String(s.teachers.length)) +
        "</dl>";
    } else if (tab === "students") {
      panel = panelHead("طلاب الدفعة", s.students.length + " طالب وطالبة", "students", s.id, "إضافة طالب") +
        (s.students.length
          ? '<div class="people-grid">' + s.students.map(function (p) {
              return personCard(p, p.className, "students", s.id);
            }).join("") + "</div>"
          : emptyPanel("لم يُضف طلاب إلى صفحة هذه المدرسة بعد.", "students", s.id, "إضافة طالب"));
    } else if (tab === "teachers") {
      panel = panelHead("المعلمون والمعلمات", s.teachers.length + " معلم ومعلمة", "teachers", s.id, "إضافة معلم") +
        (s.teachers.length
          ? '<div class="people-grid">' + s.teachers.map(function (p) {
              return personCard(p, p.subject, "teachers", s.id);
            }).join("") + "</div>"
          : emptyPanel("لم يُضف معلمون إلى صفحة هذه المدرسة بعد.", "teachers", s.id, "إضافة معلم"));
    } else if (tab === "activities") {
      panel = panelHead("أنشطة العام", s.activities.length + " نشاط", "activities", s.id, "إضافة نشاط") +
        (s.activities.length
          ? '<div class="timeline">' + s.activities.map(function (a) {
              var img = safeImg(a.image);
              return '<article class="activity">' +
                '<div class="thumb">' + (img ? '<img src="' + esc(img) + '" alt="">' : '<span class="thumb-mark" aria-hidden="true">✦</span>') + "</div>" +
                '<div class="activity-body">' +
                  (a.date ? '<div class="activity-date">' + esc(a.date) + "</div>" : "") +
                  "<h3>" + esc(a.title) + "</h3>" +
                  (a.desc ? "<p>" + esc(a.desc) + "</p>" : "") +
                  entryTools("activities", s.id, a.id) +
                "</div></article>";
            }).join("") + "</div>"
          : emptyPanel("لم تُضف أنشطة إلى صفحة هذه المدرسة بعد.", "activities", s.id, "إضافة نشاط"));
    } else if (tab === "memories") {
      panel = panelHead("ذكريات لا تُنسى", s.memories.length + " ذكرى", "memories", s.id, "إضافة ذكرى") +
        (s.memories.length
          ? '<div class="gallery">' + s.memories.map(function (m) {
              var img = safeImg(m.image);
              return '<figure class="memory" style="margin:0">' +
                '<div class="photo">' + (img ? '<img src="' + esc(img) + '" alt="">' : '<span aria-hidden="true">✦</span>') + "</div>" +
                "<h3>" + esc(m.title) + "</h3>" +
                (m.desc ? "<p>" + esc(m.desc) + "</p>" : "") +
                entryTools("memories", s.id, m.id) +
              "</figure>";
            }).join("") + "</div>"
          : emptyPanel("لم تُضف ذكريات إلى صفحة هذه المدرسة بعد.", "memories", s.id, "إضافة ذكرى"));
    }

    app.innerHTML =
    '<div class="wrap">' +
      '<p class="breadcrumb"><a href="#/">دليل المدارس</a> ← ' + esc(s.name) + "</p>" +
      '<section class="school-hero" style="--school:' + safeColor(s.color) + ';background:' + safeColor(s.color) + '">' +
        (cover ? '<img class="cover-img" src="' + esc(cover) + '" alt="">' : "") +
        '<div class="veil"></div>' +
        '<div class="school-hero-inner">' +
          '<p class="eyebrow">' + (s.example ? "صفحة مثال · " : "") + "الكتاب السنوي" + (s.year ? " · " + esc(s.year) : "") + "</p>" +
          "<h1>" + esc(s.name) + "</h1>" +
          (s.motto ? '<p class="motto">«' + esc(s.motto) + "»</p>" : "") +
          '<div class="hero-meta">' +
            (s.city ? '<span class="chip">' + esc(s.city) + "</span>" : "") +
            (s.stage ? '<span class="chip">المرحلة ' + esc(s.stage) + "</span>" : "") +
            (s.principal ? '<span class="chip">بقيادة ' + esc(s.principal) + "</span>" : "") +
          "</div>" +
          '<div class="school-actions">' +
            '<button class="btn btn-ghost btn-sm" type="button" id="printBtn">طباعة / حفظ PDF</button>' +
            (state.owner
              ? '<button class="btn btn-ghost btn-sm" type="button" data-edit-school="' + esc(s.id) + '">تعديل بيانات المدرسة</button>' +
                '<button class="btn btn-ghost btn-sm" type="button" data-delete-school="' + esc(s.id) + '">حذف المدرسة</button>'
              : "") +
          "</div>" +
        "</div>" +
      "</section>" +

      '<div class="tabs" role="tablist" aria-label="أقسام صفحة المدرسة">' +
        TABS.map(function (t) {
          var selected = t.key === tab;
          return '<button class="tab" role="tab" type="button" aria-selected="' + selected + '"' +
            ' data-tab="' + t.key + '">' + t.label +
            (counts[t.key] != null ? '<span class="count">' + counts[t.key] + "</span>" : "") +
            "</button>";
        }).join("") +
      "</div>" +
      '<section class="tab-panel" role="tabpanel">' + panel + "</section>" +
    "</div>";

    app.querySelectorAll("[data-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        location.hash = "#/school/" + encodeURIComponent(s.id) + "/" + btn.dataset.tab;
      });
    });
    var printBtn = document.getElementById("printBtn");
    if (printBtn) printBtn.addEventListener("click", function () { window.print(); });
    bindOwnerButtons(app);
  }
  function fact(label, value) {
    if (!value) return "";
    return '<div class="fact"><dt>' + esc(label) + "</dt><dd>" + esc(value) + "</dd></div>";
  }

  /* ---------- صفحة المساعدة ---------- */
  function renderHelp() {
    document.title = "كيف يعمل الكتاب السنوي؟";
    app.innerHTML =
    '<div class="wrap"><article class="help">' +
      '<p class="eyebrow">دليل المالك والزوار</p>' +
      "<h1>كيف يعمل هذا الكتاب؟</h1>" +
      "<p>هذا الموقع <strong>للقراءة فقط</strong> بالنسبة للزوار: يتصفحون المدارس وطلابها ومعلميها وذكرياتها، " +
      "ولا يستطيع أي زائر إضافة أو تعديل أو حذف أي شيء. التحكم الكامل بيد مالك واحد فقط: صاحب مستودع GitHub الذي يستضيف الموقع.</p>" +

      "<h2>من يتحكم في المحتوى؟</h2>" +
      "<p>مالك المستودع وحده. المحتوى المشترك الذي يراه الجميع يعيش في ملف <code>data/schools.json</code> داخل المستودع، " +
      "والصور في مجلد <code>assets/images</code>. لا توجد لوحة تحكم ولا كلمة مرور داخل الموقع، لأن كلمة مرور في كود ثابت ليست حماية حقيقية؛ " +
      "الحماية الحقيقية هي حساب GitHub نفسه وصلاحياته.</p>" +

      "<h2>متى يمكن التعديل؟</h2>" +
      "<p>في أي وقت، ليلًا أو نهارًا، من أي جهاز. كل تعديل يُحفظ بـ Commit في المستودع يُنشر تلقائيًا على GitHub Pages خلال دقيقة أو دقيقتين عادة.</p>" +

      "<h2>كيف أضيف مدرسة أو أعدّل المحتوى؟</h2>" +
      "<ol>" +
        "<li><strong>من متصفح GitHub مباشرة:</strong> افتح المستودع، ثم ملف <code>data/schools.json</code>، واضغط أيقونة القلم، عدّل أو أضف مدرسة بنفس البنية، ثم <em>Commit changes</em>.</li>" +
        "<li><strong>من جهازك:</strong> انسخ المستودع بـ <code>git clone</code>، وعدّل الملف في VS Code أو أي محرر، ثم <code>git add</code> و<code>git commit</code> و<code>git push</code>.</li>" +
        "<li><strong>بمساعدة أي ذكاء اصطناعي برمجي:</strong> أعطِ المساعد الذي تفضّله (Copilot أو ChatGPT أو Claude أو Gemini أو غيرها) رابط المستودع وطلبًا محددًا مثل: «أضف مدرسة … في مدينة … إلى data/schools.json بنفس البنية»، ثم راجع الفرق (Diff) بنفسك قبل اعتماد الـ Commit. القرار الأخير دائمًا لك.</li>" +
        "<li><strong>وضع المالك المحلي:</strong> افتح رابط الموقع وأضف <code>#/owner</code> في آخره لتظهر أدوات تحرير تجريبية. ما تفعله هناك مسودة في متصفحك فقط ولا يراه الزوار؛ صدّر JSON ثم ارفعه بنفسك إلى <code>data/schools.json</code> في المستودع لينشر.</li>" +
      "</ol>" +

      '<div class="notice"><strong>تنبيه مهم عن المسودات المحلية</strong>' +
      "<p>الإضافات من وضع المالك تُحفظ في متصفح هذا الجهاز فقط. إن مسحت بيانات المتصفح أو بدّلت الجهاز ضاعت المسودة ما لم تصدّرها. " +
      "المحتوى المنشور فعلًا هو فقط ما في المستودع.</p></div>" +

      "<h2>حماية حسابك</h2>" +
      "<ul>" +
        "<li>فعّل التحقق بخطوتين (2FA) في حساب GitHub.</li>" +
        "<li>لا تشارك كلمة المرور أو أي توكن مع أي شخص أو أي مساعد ذكاء اصطناعي.</li>" +
        "<li>لا تضف متعاونين (Collaborators) إلى المستودع إلا بقرار واعٍ منك؛ كل متعاون يستطيع تعديل المحتوى المنشور.</li>" +
        "<li>قبل أي Commit راجع التغييرات، خصوصًا إن أعدّها مساعد ذكاء اصطناعي.</li>" +
      "</ul>" +

      "<h2>الصور</h2>" +
      "<p>ضع صور المدارس والطلاب في مجلد <code>assets/images</code> داخل المستودع، ثم اكتب مسارها في حقل <code>cover</code> أو <code>photo</code> أو <code>image</code>، " +
      "مثل <code>assets/images/noor-cover.jpg</code>. يمكن أيضًا استخدام رابط صورة خارجي يبدأ بـ <code>https://</code>.</p>" +
    "</article></div>";
  }

  /* ---------- نماذج الإدارة (وضع المالك فقط) ---------- */
  var dialog = document.getElementById("formDialog");
  var form = document.getElementById("entityForm");
  var dialogBody = document.getElementById("dialogBody");
  var formError = document.getElementById("formError");
  var currentSubmit = null;
  var pendingImages = {};

  var SCHOOL_FIELDS = [
    { key: "name", label: "اسم المدرسة *", type: "text", required: true, placeholder: "مثال: مدرسة النور الأهلية" },
    { key: "city", label: "المدينة", type: "text", placeholder: "مثال: الرياض" },
    { key: "stage", label: "المرحلة", type: "select", options: STAGES },
    { key: "year", label: "العام الدراسي", type: "text", placeholder: "مثال: 1447هـ / 2025–2026" },
    { key: "motto", label: "شعار المدرسة", type: "text", placeholder: "جملة قصيرة تليق بغلاف الكتاب" },
    { key: "principal", label: "قائد/ة المدرسة", type: "text" },
    { key: "color", label: "لون هوية الصفحة", type: "color" },
    { key: "cover", label: "صورة الغلاف", type: "image", hint: "ارفع صورة أو الصق رابطًا يبدأ بـ https:// أو مسارًا مثل assets/images/cover.jpg" },
    { key: "about", label: "نبذة عن المدرسة", type: "textarea", full: true, placeholder: "فقرة أو فقرتان عن المدرسة ودفعتها هذا العام…" }
  ];
  var ENTRY_FIELDS = {
    students: {
      title: "طالب", fields: [
        { key: "name", label: "اسم الطالب/ة *", type: "text", required: true },
        { key: "className", label: "الصف / الفصل", type: "text", placeholder: "مثال: الثالث الثانوي — أ" },
        { key: "photo", label: "الصورة الشخصية", type: "image" },
        { key: "quote", label: "كلمة للذكرى", type: "textarea", full: true, placeholder: "جملة قصيرة تبقى في الكتاب…" }
      ]
    },
    teachers: {
      title: "معلم", fields: [
        { key: "name", label: "اسم المعلم/ة *", type: "text", required: true },
        { key: "subject", label: "المادة / الدور", type: "text", placeholder: "مثال: اللغة العربية" },
        { key: "photo", label: "الصورة الشخصية", type: "image" },
        { key: "quote", label: "كلمة للطلاب", type: "textarea", full: true }
      ]
    },
    activities: {
      title: "نشاط", fields: [
        { key: "title", label: "عنوان النشاط *", type: "text", required: true },
        { key: "date", label: "التاريخ / الفصل", type: "text", placeholder: "مثال: الفصل الدراسي الأول" },
        { key: "image", label: "صورة النشاط", type: "image" },
        { key: "desc", label: "وصف النشاط", type: "textarea", full: true }
      ]
    },
    memories: {
      title: "ذكرى", fields: [
        { key: "title", label: "عنوان الذكرى *", type: "text", required: true },
        { key: "image", label: "الصورة", type: "image" },
        { key: "desc", label: "تعليق على الصورة", type: "textarea", full: true }
      ]
    }
  };

  function fieldHtml(f, value) {
    var id = "f-" + f.key;
    var full = f.full || f.type === "image" ? " full" : "";
    var inner = "";
    if (f.type === "textarea") {
      inner = '<textarea id="' + id + '" name="' + f.key + '" placeholder="' + esc(f.placeholder || "") + '">' + esc(value) + "</textarea>";
    } else if (f.type === "select") {
      var opts = ['<option value="">— اختر —</option>'].concat(f.options.map(function (o) {
        return '<option value="' + esc(o) + '"' + (value === o ? " selected" : "") + ">" + esc(o) + "</option>";
      })).join("");
      inner = '<select id="' + id + '" name="' + f.key + '">' + opts + "</select>";
    } else if (f.type === "color") {
      inner = '<div class="color-row">' +
        '<input type="color" id="' + id + '" name="' + f.key + '" value="' + safeColor(value) + '" aria-label="اختيار لون مخصص">' +
        '<div class="swatches" role="group" aria-label="ألوان مقترحة">' +
          SWATCHES.map(function (c) {
            return '<button type="button" class="swatch" data-swatch="' + c + '" style="background:' + c + '"' +
              ' aria-label="لون ' + c + '" aria-pressed="' + (safeColor(value) === c) + '"></button>';
          }).join("") +
        "</div></div>";
    } else if (f.type === "image") {
      var isData = /^data:image\//.test(value || "");
      inner =
        '<input type="text" id="' + id + '" name="' + f.key + '" dir="ltr" style="text-align:left"' +
          ' placeholder="https://… أو assets/images/…" value="' + (isData ? "" : esc(value)) + '">' +
        '<div style="display:flex;gap:.6rem;align-items:center;margin-top:.5rem">' +
          '<label class="btn btn-ghost btn-sm" for="' + id + '-file" style="cursor:pointer">رفع صورة من الجهاز</label>' +
          '<input type="file" id="' + id + '-file" accept="image/*" hidden data-image-for="' + f.key + '">' +
          (isData ? '<span class="hint">توجد صورة مرفوعة محفوظة في المسودة</span>' : "") +
        "</div>" +
        '<div class="upload-preview' + (value ? " show" : "") + '" id="' + id + '-preview">' +
          (value ? '<img src="' + esc(safeImg(value)) + '" alt="">' : "") +
        "</div>";
    } else {
      inner = '<input type="text" id="' + id + '" name="' + f.key + '" placeholder="' + esc(f.placeholder || "") +
        '" value="' + esc(value) + '"' + (f.required ? " required" : "") + ">";
    }
    return '<div class="field' + full + '"><label for="' + id + '">' + esc(f.label) + "</label>" + inner +
      (f.hint ? '<span class="hint">' + esc(f.hint) + "</span>" : "") + "</div>";
  }

  function openForm(title, eyebrow, fields, values, onSubmit) {
    document.getElementById("dialogTitle").textContent = title;
    document.getElementById("dialogEyebrow").textContent = eyebrow;
    formError.hidden = true;
    pendingImages = {};
    dialogBody.innerHTML = fields.map(function (f) {
      return fieldHtml(f, values[f.key] || "");
    }).join("");

    dialogBody.querySelectorAll("[data-swatch]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var input = dialogBody.querySelector('input[type="color"]');
        if (input) input.value = btn.dataset.swatch;
        dialogBody.querySelectorAll("[data-swatch]").forEach(function (b) {
          b.setAttribute("aria-pressed", String(b === btn));
        });
      });
    });
    dialogBody.querySelectorAll("[data-image-for]").forEach(function (input) {
      input.addEventListener("change", function () {
        var file = input.files && input.files[0];
        if (!file) return;
        compressImage(file, function (dataUrl) {
          if (!dataUrl) { toast("تعذّرت قراءة الصورة.", true); return; }
          pendingImages[input.dataset.imageFor] = dataUrl;
          var preview = document.getElementById("f-" + input.dataset.imageFor + "-preview");
          if (preview) {
            preview.innerHTML = '<img src="' + dataUrl + '" alt="">';
            preview.classList.add("show");
          }
          var text = document.getElementById("f-" + input.dataset.imageFor);
          if (text) text.value = "";
        });
      });
    });

    currentSubmit = function () {
      var out = {};
      var missing = null;
      fields.forEach(function (f) {
        var el = form.elements[f.key];
        var v = el ? String(el.value).trim() : "";
        if (f.type === "image" && pendingImages[f.key]) v = pendingImages[f.key];
        else if (f.type === "image" && !v && /^data:image\//.test(values[f.key] || "")) v = values[f.key];
        out[f.key] = v;
        if (f.required && !v) missing = f.label.replace(" *", "");
      });
      if (missing) {
        formError.textContent = "حقل «" + missing + "» مطلوب.";
        formError.hidden = false;
        return false;
      }
      onSubmit(out);
      return true;
    };

    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    var first = dialogBody.querySelector("input, select, textarea");
    if (first) first.focus();
  }
  function closeForm() {
    if (dialog.open) dialog.close();
    currentSubmit = null;
  }
  function compressImage(file, done) {
    var reader = new FileReader();
    reader.onerror = function () { done(null); };
    reader.onload = function () {
      var img = new Image();
      img.onerror = function () { done(null); };
      img.onload = function () {
        var max = 1100;
        var scale = Math.min(1, max / Math.max(img.width, img.height));
        var canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        done(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  /* تأكيد الحذف */
  var confirmDialog = document.getElementById("confirmDialog");
  var confirmAction = null;
  function askConfirm(text, action) {
    document.getElementById("confirmText").textContent = text;
    confirmAction = action;
    if (typeof confirmDialog.showModal === "function") confirmDialog.showModal();
    else confirmDialog.setAttribute("open", "");
  }

  /* عمليات المدارس والعناصر */
  function addSchool() {
    openForm("إضافة مدرسة", "مسودة محلية — لا تُنشر تلقائيًا", SCHOOL_FIELDS,
      { color: SWATCHES[state.schools.length % SWATCHES.length] },
      function (v) {
        var s = normalizeSchool(Object.assign({}, v, { id: uid("school") }));
        state.schools.push(s);
        saveDraft();
        toast("أُضيفت «" + s.name + "» إلى مسودتك المحلية. صدّر JSON وارفعه إلى المستودع للنشر.");
        location.hash = "#/school/" + encodeURIComponent(s.id);
        render();
      });
  }
  function editSchool(id) {
    var s = findSchool(id);
    if (!s) return;
    openForm("تعديل بيانات المدرسة", s.name, SCHOOL_FIELDS, s, function (v) {
      Object.assign(s, v);
      s.color = safeColor(s.color);
      saveDraft();
      toast("حُفظ التعديل في مسودتك المحلية.");
      render();
    });
  }
  function deleteSchool(id) {
    var s = findSchool(id);
    if (!s) return;
    askConfirm("سيُحذف «" + s.name + "» وكل طلابها ومعلميها وذكرياتها من مسودتك المحلية. " +
      "المحتوى المنشور في المستودع لا يتأثر إلا إن صدّرت ورفعت النتيجة. هل أنت متأكد؟", function () {
      state.schools = state.schools.filter(function (x) { return x.id !== id; });
      saveDraft();
      toast("حُذفت المدرسة من المسودة.");
      if (parseRoute().view === "school") location.hash = "#/";
      render();
    });
  }
  function addEntry(kind, schoolId) {
    var s = findSchool(schoolId);
    var cfg = ENTRY_FIELDS[kind];
    if (!s || !cfg) return;
    openForm("إضافة " + cfg.title, s.name, cfg.fields, {}, function (v) {
      s[kind].push(Object.assign({ id: uid("e") }, v));
      saveDraft();
      toast("أُضيف إلى مسودتك المحلية.");
      render();
    });
  }
  function editEntry(kind, schoolId, entryId) {
    var s = findSchool(schoolId);
    var cfg = ENTRY_FIELDS[kind];
    if (!s || !cfg) return;
    var entry = s[kind].filter(function (e) { return e.id === entryId; })[0];
    if (!entry) return;
    openForm("تعديل " + cfg.title, s.name, cfg.fields, entry, function (v) {
      Object.assign(entry, v);
      saveDraft();
      toast("حُفظ التعديل في مسودتك المحلية.");
      render();
    });
  }
  function deleteEntry(kind, schoolId, entryId) {
    var s = findSchool(schoolId);
    var cfg = ENTRY_FIELDS[kind];
    if (!s || !cfg) return;
    var entry = s[kind].filter(function (e) { return e.id === entryId; })[0];
    var label = entry ? (entry.name || entry.title || cfg.title) : cfg.title;
    askConfirm("سيُحذف «" + label + "» من مسودتك المحلية. هل أنت متأكد؟", function () {
      s[kind] = s[kind].filter(function (e) { return e.id !== entryId; });
      saveDraft();
      toast("حُذف من المسودة.");
      render();
    });
  }
  function bindOwnerButtons(root) {
    if (!state.owner) return;
    root.querySelectorAll("[data-add-school]").forEach(function (b) {
      b.addEventListener("click", addSchool);
    });
    root.querySelectorAll("[data-edit-school]").forEach(function (b) {
      b.addEventListener("click", function () { editSchool(b.dataset.editSchool); });
    });
    root.querySelectorAll("[data-delete-school]").forEach(function (b) {
      b.addEventListener("click", function () { deleteSchool(b.dataset.deleteSchool); });
    });
    root.querySelectorAll("[data-add-entry]").forEach(function (b) {
      b.addEventListener("click", function () { addEntry(b.dataset.addEntry, b.dataset.school); });
    });
    root.querySelectorAll("[data-edit-entry]").forEach(function (b) {
      b.addEventListener("click", function () { editEntry(b.dataset.editEntry, b.dataset.school, b.dataset.entry); });
    });
    root.querySelectorAll("[data-delete-entry]").forEach(function (b) {
      b.addEventListener("click", function () { deleteEntry(b.dataset.deleteEntry, b.dataset.school, b.dataset.entry); });
    });
  }

  /* ---------- تصدير / استيراد / استعادة ---------- */
  function exportJson() {
    var payload = {
      version: 1,
      updatedAt: new Date().toISOString().slice(0, 10),
      schools: state.schools
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "schools.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    toast("نُزّل ملف schools.json. ارفعه إلى data/schools.json في مستودعك واعمل Commit لينشر للجميع.");
  }
  function importJson(file) {
    var reader = new FileReader();
    reader.onload = function () {
      var schools = null;
      try { schools = normalizeData(JSON.parse(reader.result)); } catch (e) { /* يبقى null */ }
      if (!schools) {
        toast("الملف ليس JSON صالحًا لبنية الكتاب السنوي.", true);
        return;
      }
      askConfirm("سيستبدل الاستيراد مسودتك الحالية بـ " + schools.length +
        " مدرسة من الملف. المحتوى المنشور لا يتغير حتى ترفع الملف إلى المستودع. متابعة؟", function () {
        state.schools = schools;
        saveDraft();
        toast("استُوردت البيانات إلى مسودتك المحلية.");
        location.hash = "#/";
        render();
      });
    };
    reader.readAsText(file);
  }
  function resetToShared() {
    askConfirm("ستُحذف مسودتك المحلية وتعود البيانات المنشورة في data/schools.json كما هي. متابعة؟", function () {
      try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* تجاهل */ }
      loadShared().then(function (schools) {
        state.schools = schools;
        toast("استُعيدت البيانات المنشورة.");
        location.hash = "#/";
        render();
      }).catch(function () {
        toast("تعذّر تحميل البيانات المنشورة.", true);
      });
    });
  }

  /* ---------- ربط الواجهة الثابتة ---------- */
  function bindChrome() {
    var menuBtn = document.getElementById("dataMenuBtn");
    var menu = document.getElementById("dataMenu");
    menuBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = menu.hidden;
      menu.hidden = !open;
      menuBtn.setAttribute("aria-expanded", String(open));
    });
    document.addEventListener("click", function (e) {
      if (!menu.hidden && !menu.contains(e.target)) {
        menu.hidden = true;
        menuBtn.setAttribute("aria-expanded", "false");
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !menu.hidden) {
        menu.hidden = true;
        menuBtn.setAttribute("aria-expanded", "false");
        menuBtn.focus();
      }
    });
    document.getElementById("addSchoolBtn").addEventListener("click", addSchool);
    document.getElementById("exportBtn").addEventListener("click", function () {
      menu.hidden = true; exportJson();
    });
    var importFile = document.getElementById("importFile");
    document.getElementById("importBtn").addEventListener("click", function () {
      menu.hidden = true; importFile.click();
    });
    importFile.addEventListener("change", function () {
      if (importFile.files && importFile.files[0]) importJson(importFile.files[0]);
      importFile.value = "";
    });
    document.getElementById("resetBtn").addEventListener("click", function () {
      menu.hidden = true; resetToShared();
    });
    document.getElementById("exitOwnerBtn").addEventListener("click", function () {
      setOwner(false);
      toast("خرجت من وضع المالك. الموقع الآن كما يراه الزوار: للقراءة فقط.");
      render();
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (currentSubmit && currentSubmit()) closeForm();
    });
    document.getElementById("dialogClose").addEventListener("click", closeForm);
    document.getElementById("dialogCancel").addEventListener("click", closeForm);
    document.getElementById("confirmCancel").addEventListener("click", function () {
      confirmDialog.close(); confirmAction = null;
    });
    document.getElementById("confirmOk").addEventListener("click", function () {
      confirmDialog.close();
      if (confirmAction) confirmAction();
      confirmAction = null;
    });

    window.addEventListener("hashchange", function () {
      render();
      window.scrollTo({ top: 0 });
    });
  }

  setOwner(state.owner);
  bindChrome();
  render();
  init();
})();
