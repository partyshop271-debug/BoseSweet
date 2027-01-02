/* زينة رمضان: العداد + الفوانيس. للإيقاف الفوري: احذفي السطرين من صفحات HTML أو غيّري HIDE_AFTER. للمعاينة من غير زينة: ?ramadan=off */
(function () {
  "use strict";
  // تواريخ متوقعة حسب الرؤية - عدّليها بعد إعلان دار الإفتاء
  var START = "2027-02-08", EID = "2027-03-09", HIDE_AFTER = "2027-03-12";
  var today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());
  if (today > HIDE_AFTER || /[?&]ramadan=off/.test(location.search)) return;
  var diff = Math.round((Date.parse(START) - Date.parse(today)) / 86400000);
  document.documentElement.classList.add("rm-on");

  function svg(body) { return '<svg viewBox="0 0 24 44" fill="currentColor" aria-hidden="true">' + body + "</svg>"; }
  var SHAPES = [
    svg('<path d="M5 12Q12 0 19 12ZM6 34H18L14 42H10Z"/><path d="M6 14H18L21 23L18 32H6L3 23Z" fill="#FFD98A" stroke="currentColor" stroke-width="2"/><path d="M12 14V32" stroke="#A8323E" stroke-width="1.5"/>'),
    svg('<path d="M15 10A13 13 0 1 0 23 30A11 11 0 0 1 15 10Z"/>'),
    svg('<path d="M12 10L15 19L24 22L15 25L12 34L9 25L0 22L9 19Z"/>')
  ];

  function days(n) { return n === 1 ? "يوم" : n === 2 ? "يومين" : n <= 10 ? "أيام" : "يوم"; }

  function build() {
    var page = location.pathname.replace(/.*\//, "").replace(/\.html$/, "") || "index";
    var msg = "رمضان أحلى مع حلويات بوسي";
    if (page === "cart") msg = "سلتك بتجهز لفرحة رمضان";
    if (page === "checkout") msg = "خطوة واحدة وحلو رمضان يوصلكم";
    if (page === "order-success") msg = "كل سنة وإنتم طيبين، طلبكم منوّر";
    var count;
    var left = diff - 1; // الأيام الكاملة الباقية (من غير النهارده ومن غير أول يوم رمضان)
    if (diff > 0) count = left > 0 ? "<span>فاضل على رمضان</span><b>" + (left > 2 ? left : "") + "</b><span>" + days(left) + "</span>" : "<span>رمضان بكرة إن شاء الله</span>";
    else if (today < EID) count = "<span>رمضان كريم، النهارده</span><b>" + (1 - diff) + "</b><span>رمضان</span>";
    else count = "<span>عيد فطر سعيد</span>";

    var box = document.createElement("div");
    box.className = "rm-hero" + (page === "index" ? "" : " rm-compact");
    box.innerHTML = '<div class="rm-garland" aria-hidden="true">' +
      [0, 1, 0, 2, 0, 1, 0].map(function (i) { return '<span class="rm-drop">' + SHAPES[i] + "</span>"; }).join("") +
      '</div><p class="rm-msg">' + msg + '</p><div class="rm-count">' + count + "</div>";
    var host = document.querySelector("main") || document.body;
    host.insertBefore(box, host.firstChild);

    // الزينة بتتغير كل 5 ثواني
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      var step = 0, drops = box.querySelectorAll(".rm-drop");
      setInterval(function () {
        step++;
        drops.forEach(function (d, i) { d.innerHTML = SHAPES[(i + step) % SHAPES.length]; });
      }, 5000);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();
