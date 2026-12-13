/**
 * core-engine.js - المحرك المركزي العالمي وحارس البيانات والحسابات المالية
 * موقع حلويات بوسي (Boosy Sweets) - النسخة الاحترافية الملوكية المطورة V14.0
 * [تحديث V14.0]: تفعيل الكاش الذكي بالتحقق من بصمة الإصدار (get_bose_data_version)
 * بدل الاعتماد على صلاحية زمنية عمياء (15 دقيقة) فقط - راجع loadStoreDatabase().
 * محظور الحذف، الاختصار، الدمج، أو التبسيط نهائياً تماشياً مع فلسفة العلامة الفاخرة.
 */

(function() {
    "use strict";

    /**
     * 🎨👑 [Theme Engine - فصل المسؤوليات]: الدالة دي (pickActiveSeasonFrom)
     * مسؤولة عن سؤال واحد بس: "أنهي مناسبة شغالة دلوقتي؟" - تحديد الـ Theme
     * وتطبيقه بقى مسؤولية منفصلة تمامًا في js/season-theme-engine.js (راجع
     * applyForSeason تحت). ده قصدي عشان لو حد احتاج يعرف "المناسبة الشغالة
     * إيه" من غير ما يطبّق أي حاجة بصريًا، يقدر ينادي الدالة دي لوحدها.
     */

    /**
     * نفس منطق getActiveBoseSeason (المعرّفة تحت في نفس الملف) بس مستقلة
     * تماماً وبتاخد مصفوفة المواسم مباشرة كباراميتر - عشان نقدر نستخدمها هنا
     * فوق قبل ما باقي الملف يتحمّل، ومن جوه بيانات الكاش المحلي كمان.
     * @param {Array} seasons
     * @returns {Object|null}
     */
    function pickActiveSeasonFrom(seasons) {
        if (!Array.isArray(seasons) || !seasons.length) return null;
        const today = new Date();
        const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

        const found = seasons.find((s) => {
            if (s.manualOverride === true) return true;
            if (s.manualOverride === false) return false;

            // 🎉👑 [نظام المواسم التلقائي]: لو المناسبة عندها recurrence (مواسم
            // المكتبة الجاهزة)، تاريخها بيتحسب تلقائياً كل سنة - مش مكتوب يدوي.
            // لو معندهاش (مناسبة قديمة اتضافت يدوي)، بيرجع لمنطق startDate/endDate
            // الثابت القديم زي ما هو، للتوافق مع أي بيانات سابقة.
            if (s.recurrence && window.BoseSeasonDates) {
                const w = window.BoseSeasonDates.computeActiveWindow(s.recurrence, today);
                return w && todayStr >= w.startDate && todayStr <= w.endDate;
            }

            if (!s.startDate || !s.endDate) return false;
            return todayStr >= s.startDate && todayStr <= s.endDate;
        }) || null;

        if (!found) return null;

        // 🎉 [تكثيف رمضان → العيد]: لو المناسبة من نوع "سلسلة رمضان-عيد" وعندها
        // محتوى مرحلة تانية (phase2)، وتاريخ اليوم وصل لتاريخ التكثيف (عادةً 5
        // أيام قبل العيد)، بنستبدل البانر/الشارة بمحتوى العيد بدل رمضان تلقائياً
        // - نفس كائن المناسبة، من غير ما نلمس أي حاجة تانية فيه ولا نأثر على
        // باقي المستهلكين (شارة، بانر، لون، رسالة سلة).
        if (found.recurrence && found.recurrence.type === "ramadan-eid-chain" && found.phase2 && window.BoseSeasonDates) {
            const w = window.BoseSeasonDates.computeActiveWindow(found.recurrence, today);
            if (w && w.intensifyDate && todayStr >= w.intensifyDate) {
                return Object.assign({}, found, {
                    banner: found.phase2.banner || found.banner,
                    badge: found.phase2.badge || found.badge,
                });
            }
        }

        return found;
    }

    /**
     * 🎨 [تطبيق الـ Theme - مفوّض بالكامل لـ season-theme-engine.js]: core-engine.js
     * بيحدد "أنهي مناسبة؟" (pickActiveSeasonFrom) وبس - التطبيق الفعلي
     * (متغيرات CSS، meta theme-color، الطبقة الزخرفية) شغل الملف التاني تمامًا.
     * @param {Array} seasons
     */
    function applyBoseSeasonTheme(seasons) {
        const active = pickActiveSeasonFrom(seasons);
        if (window.BoseSeasonThemeEngine) window.BoseSeasonThemeEngine.applyForSeason(active);
    }

    // 🚀 مسار سريع: تطبيق فوري من الكاش المحلي (لو موجود) قبل أي طلب شبكة -
    // يقلل الوميض اللوني للزوار العائدين. هيتراجع/يتزامن تاني فور وصول بيانات
    // حقيقية جديدة عبر BoseDatabaseLoaded تحت.
    try {
        const cachedRaw = localStorage.getItem("bose_cached_store_data");
        if (cachedRaw) {
            const cached = JSON.parse(cachedRaw);
            if (cached && Array.isArray(cached.seasons)) applyBoseSeasonTheme(cached.seasons);
        }
    } catch (e) { /* تجاهل - هيتطبق الشكل الافتراضي لحد ما البيانات الحقيقية توصل */ }

    document.addEventListener("BoseDatabaseLoaded", function (e) {
        if (e.detail && Array.isArray(e.detail.seasons)) applyBoseSeasonTheme(e.detail.seasons);
    });

    /**
     * 🛡️🆕 [إصلاح]: شبكة أمان عامة (Global Error Handler) - قبل كده لو حصل خطأ
     * غير متوقع في أي مكان في رحلة الشراء (تحميل، كارت، تشيك أوت)، الصفحة كانت
     * "بتقف بصمت" من غير أي رسالة للعميلة، وهي حاسة إن حاجة اتعطلت بس مش عارفة
     * تعمل إيه. دلوقتي أي خطأ غير متوقع (window.onerror) أو Promise مرفوضة من
     * غير معالجة (unhandledrejection) بتظهر بانر واحد بسيط تحت الشاشة يوجّه
     * العميلة لإكمال طلبها مباشرة على واتساب بدل ما تفضل واقفة مش عارفة تكمل.
     * البانر بيظهر مرة واحدة بس في نفس تحميل الصفحة (مش هيتكرر مع كل خطأ لاحق)،
     * ومكتوب Inline بالكامل (مش معتمد على أي CSS/JS تاني) عشان يشتغل حتى لو
     * الخطأ نفسه كان في تحميل ملف تاني في الصفحة.
     */
    (function setupBoseGlobalErrorNet() {
        let alreadyShown = false;
        const FALLBACK_WHATSAPP_NUMBER = "201097238441";

        // 🛡️🆕 [إصلاح - رسالة البانر كانت واحدة تمام في كل صفحات الموقع
        // وبتفترض دايماً إن العميلة "بتكمل طلب جديد" ("أكملي طلبك على واتساب").
        // ده غلط منطقياً في أي صفحة مالهاش علاقة بعمل طلب جديد فعلياً - أوضح
        // مثال: track-order.html (العميلة بتتابع طلب اتعمل بالفعل، مش بتطلب)
        // وكذلك rewards.html/contact.html/about.html وصفحات السياسات. ظهور
        // "أكملي طلبك" هنا مربك وممكن يوهم العميلة إنها محتاجة تطلب تاني.
        // دلوقتي البانر بيختار نص/CTA مناسب حسب الصفحة الحالية فعلياً.
        const NON_ORDERING_PAGES = [
            "track-order.html", "rewards.html", "contact.html", "about.html",
            "privacy-policy.html", "refund-policy.html", "shipping-policy.html",
            "terms.html", "404.html", "favorites.html", "linkinbio.html",
        ];

        function currentPageFileName() {
            const parts = window.location.pathname.split("/");
            const last = parts[parts.length - 1];
            return last && last !== "" ? last : "index.html";
        }

        function showGlobalErrorBanner() {
            if (alreadyShown) return;
            alreadyShown = true;

            try {
                const isNonOrderingPage = NON_ORDERING_PAGES.indexOf(currentPageFileName()) !== -1;
                const waPromptText = isNonOrderingPage
                    ? "أهلاً، حصل عندي مشكلة في الموقع وحابة أستفسر معاكم من هنا 🌸"
                    : "أهلاً، حصل عندي مشكلة في الموقع وحابة أكمل طلبي معاكم من هنا 🌸";
                const waLink = (typeof window.buildWhatsappLink === "function")
                    ? window.buildWhatsappLink(FALLBACK_WHATSAPP_NUMBER, waPromptText)
                    : `https://wa.me/${FALLBACK_WHATSAPP_NUMBER}?text=${encodeURIComponent(waPromptText)}`;

                // 🛡️🆕 [إصلاح هوية بصرية - طلب صاحبة المتجر]: البانر ده كان بخلفية
                // سوداء بالكامل وعايم أسفل الشاشة - مخالف لهوية حلويات بوسي البصرية
                // (الأسود مكانه النصوص فقط، مش خلفيات). دلوقتي بخلفية بيضاء + حدود
                // وردية فاتحة (نفس أسلوب باقي كروت/تنبيهات الموقع)، وعايم *تحت الهيدر
                // مباشرة* بدل أسفل الشاشة تماماً - نفس منطق نظام التوست (#bose-toast-container)
                // اللي بيظهر فوق الهيدر، بس على ارتفاع مختلف شوية عشان الاتنين لو
                // ظهروا في نفس اللحظة (تنبيه عادي + رسالة الطوارئ دي) ميتصادموش بصرياً.
                const banner = document.createElement("div");
                banner.setAttribute("dir", "rtl");
                banner.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);top:calc(var(--bose-topbar-height, 44px) + 86px);z-index:2147483647;background:#FFFFFF;color:#603524;font-family:'Cairo',Tahoma,Arial,sans-serif;padding:14px 18px;display:flex;align-items:center;justify-content:space-between;gap:12px;box-shadow:0 10px 34px rgba(0,0,0,0.18);flex-wrap:wrap;width:min(92vw, 460px);border-radius:16px;border:1px solid rgba(var(--bose-pink-rgb),0.4);";

                const msg = document.createElement("span");
                msg.style.cssText = "font-size:14px;line-height:1.5;flex:1;min-width:200px;color:#603524;";
                msg.textContent = isNonOrderingPage
                    ? "حصل عندنا خطأ غير متوقع في الصفحة 🙏 ماتقلقيش، لو محتاجة أي مساعدة تقدري تتواصلي معانا على واتساب مباشرة."
                    : "حصل عندنا خطأ غير متوقع في الصفحة 🙏 ماتقلقيش، تقدري تكملي طلبك بسهولة على واتساب مباشرة.";

                const link = document.createElement("a");
                link.href = waLink;
                link.target = "_blank";
                link.rel = "noopener noreferrer";
                link.textContent = isNonOrderingPage ? "تواصلي معانا على واتساب" : "أكملي طلبك على واتساب";
                link.style.cssText = "background:var(--bose-pink);color:#ffffff;font-weight:700;text-decoration:none;padding:8px 16px;border-radius:8px;white-space:nowrap;font-size:14px;";

                const closeBtn = document.createElement("button");
                closeBtn.textContent = "✕";
                closeBtn.setAttribute("aria-label", "إغلاق");
                closeBtn.style.cssText = "background:transparent;border:none;color:#603524;opacity:0.55;font-size:16px;cursor:pointer;padding:4px 8px;";
                closeBtn.onclick = function() { banner.remove(); };

                banner.appendChild(msg);
                banner.appendChild(link);
                banner.appendChild(closeBtn);

                const attach = function() {
                    if (document.body) document.body.appendChild(banner);
                };
                if (document.body) attach();
                else document.addEventListener("DOMContentLoaded", attach);
            } catch (bannerErr) {
                // لو حتى إظهار البانر نفسه فشل، سيبها تفضل صامتة بدل ما تكسر أي حاجة تانية.
                console.error("⚠️ فشل عرض بانر الطوارئ نفسه:", bannerErr);
            }
        }

        window.addEventListener("error", function(event) {
            console.error("⚠️ [شبكة أمان عامة] خطأ غير متوقع في الصفحة:", event.error || event.message);
            showGlobalErrorBanner();
        });

        window.addEventListener("unhandledrejection", function(event) {
            console.error("⚠️ [شبكة أمان عامة] Promise مرفوضة من غير معالجة:", event.reason);
            showGlobalErrorBanner();
        });
    })();

    /**
     * 🛡️ [تنضيف - أغسطس 2026]: الكود اللي كان هنا قبل كده كان "شبكة أمان"
     * بتحاول تحمّل Font Awesome من jsdelivr/unpkg لو المصدر الأساسي فشل -
     * وده كان منطقي وقتها لإن الأيقونات كانت بتتحمّل من cdnjs.cloudflare.com
     * (مصدر خارجي حقيقي ممكن يفشل). دلوقتي الأيقونات مُستضافة محليًا بالكامل
     * على نفس دومين الموقع (vendor/fontawesome/) - يعني مفيش مصدر خارجي
     * يفشل أصلاً، فالكود ده بقى غير لازم (وكان أصلاً معطّل بصمت من زمان
     * لإن الـCSP style-src ما كانش بيسمح بـ jsdelivr/unpkg للـstylesheets).
     * اتشال بالكامل بدل ما يفضل كود ميت.
     */

    // 1. [صمام أمان الأداء]: حظر استعادة السكرول التلقائية لسرعة التصفح لراحة العميل النفسية
    if ('scrollRestoration' in history) {
        history.scrollRestoration = 'manual';
    }

    /**
     * 🧭🆕 [4.1 - نظام تتبع مصدر الزيارات]: بيتقرأ مرة واحدة بس (أول لمسة/first-touch)
     * على أي صفحة تدخلها العميلة لأول مرة، ومتتغيرش بعد كده حتى لو دخلت
     * الموقع تاني من مصدر مختلف - نفس فلسفة عمود first_source/first_medium/first_detail
     * في جدول customers (upsert_customer_on_order بيتجاهل أي تحديث ليهم بعد أول
     * إدراج، فمنطقي إن التخزين المحلي هنا يطابقها بنفس المنطق بدل ما يبعت قيمة
     * مختلفة في كل طلب لعميلة موجودة بالفعل).
     * أولوية القراءة: UTM params الصريحة (utm_source/utm_medium/utm_campaign أو utm_content)
     * ← لو مفيش، بنحاول نستنتج من الـ referrer (فيسبوك/انستجرام/تيكتوك/واتساب/جوجل)
     * ← ولو مفيش أي حاجة، بتتسجل "direct" (زيارة مباشرة، مفيش رابط قبلها).
     */
    function captureBoseAttribution() {
        try {
            if (localStorage.getItem('bose_attribution')) return; // أول لمسة محفوظة بالفعل، منسيبهاش

            const params = new URLSearchParams(window.location.search);
            let source = params.get('utm_source');
            let medium = params.get('utm_medium');
            let detail = params.get('utm_content') || params.get('utm_campaign');

            if (!source) {
                const ref = document.referrer || "";
                if (ref) {
                    let refHost = "";
                    try { refHost = new URL(ref).hostname.replace(/^www\./, ''); } catch (e) { refHost = ""; }
                    if (/facebook\.com|fb\.com/.test(refHost)) { source = "facebook"; medium = "social"; }
                    else if (/instagram\.com/.test(refHost)) { source = "instagram"; medium = "social"; }
                    else if (/tiktok\.com/.test(refHost)) { source = "tiktok"; medium = "social"; }
                    else if (/wa\.me|whatsapp\.com/.test(refHost)) { source = "whatsapp"; medium = "social"; }
                    else if (/google\./.test(refHost)) { source = "google"; medium = "organic"; }
                    else if (refHost) { source = refHost; medium = "referral"; }
                    detail = detail || (refHost || null);
                }
            }

            if (!source) { source = "direct"; medium = medium || "none"; }

            localStorage.setItem('bose_attribution', JSON.stringify({
                source: source,
                medium: medium || null,
                detail: detail || null,
                capturedAt: Date.now()
            }));
        } catch (e) { /* تجاهل بأمان لو التخزين المحلي ممتلئ أو غير متاح */ }
    }
    captureBoseAttribution();

    /**
     * @returns {{source: string, medium: string|null, detail: string|null}|null}
     */
    window.getBoseAttribution = function() {
        try {
            const raw = localStorage.getItem('bose_attribution');
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            return (parsed && parsed.source) ? parsed : null;
        } catch (e) {
            return null;
        }
    };

    function forceScrollToTop() {
        // 🛡️🆕 [إصلاح]: لو اللينك اللي فتحت بيه الصفحة فيه # (anchor)، سيبي
        // المتصفح يودّي العميلة لمكان الـ anchor نفسه، وما ترجعهاش لأول الصفحة
        // بالقوة. من غير الشرط ده، كانت العميلة بتوصل لجزء من الثانية لمكان
        // الـ anchor وبعدين بترجع تلقائي لأول الصفحة - وهي دايماً بتوصل بعد ما
        // الصفحة تخلص تحميل بالكامل (نداء window 'load') لأن forceScrollToTop
        // بتتنفذ 3 مرات: فورًا، وعلى DOMContentLoaded، وعلى load - وأي واحدة
        // فيهم من غير الشرط ده كانت كفيلة تلغي وصول العميلة لمكانها. باقي
        // روابط القائمة الجانبية (زي /cart.html، /menu.html...) مفيهاش #
        // أصلاً فمش بتتأثر، وده سبب إنها شغالة كويس من الأول.
        if (window.location.hash) return;
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
    forceScrollToTop();

    /**
     * 📊👑 [نمو - تركيب أدوات القياس]: كان الموقع كله من غير أي أداة قياس -
     * مفيش Google Analytics ولا Facebook Pixel ولا TikTok Pixel، يعني مفيش أي
     * طريقة نعرف بيها فعلياً مين بيدخل الموقع، مين بيشتري، ومفيش إمكانية نعمل
     * إعلانات ممولة تستهدف بيها متابعين السوشيال ميديا (23K+ فيسبوك) بدقة.
     * بيتحقن هنا مرة واحدة بنفس منطق حقن الـ structured data تحت -
     * أي صفحة عميل بتحمّل core-engine.js (كل الموقع ما عدا لوحة التحكم) بتاخد
     * القياس تلقائياً من غير ما نلمس الـ 19 صفحة يدوياً واحدة واحدة.
     * ✅ [تحديث]: الـ IDs التلاتة (GA4/Facebook/TikTok) وصلت واتركبت فعلاً تحت -
     * الكومنت القديم اللي كان بيقول "لسه مش متركبين" كان فات تحديثه من جلسة سابقة،
     * بيتصلح هنا بس عشان أي مراجعة مستقبلية متتلخبطش. راجع fireBoseCommerceEvent
     * تحت لأحداث AddToCart/InitiateCheckout/Purchase الحقيقية المبنية فوق البيكسلات دي.
     */
    (function ensureBoseAnalytics() {
        // --- Google Analytics 4 ---
        const GA4_MEASUREMENT_ID = "G-46D1CS3WLB"; // بسي-سويتس - من حساب المستخدمة على analytics.google.com
        if (GA4_MEASUREMENT_ID && !window.gtag) {
            const gaScript = document.createElement("script");
            gaScript.async = true;
            gaScript.src = `https://www.googletagmanager.com/gtag/js?id=${GA4_MEASUREMENT_ID}`;
            document.head.appendChild(gaScript);
            window.dataLayer = window.dataLayer || [];
            window.gtag = function () { window.dataLayer.push(arguments); };
            window.gtag("js", new Date());
            window.gtag("config", GA4_MEASUREMENT_ID);
        }

        // --- Facebook Pixel ---
        const FB_PIXEL_ID = "1867395257564538"; // BoseSweetsWebsite - من Facebook Events Manager
        if (FB_PIXEL_ID && !window.fbq) {
            !function (f, b, e, v, n, t, s) {
                if (f.fbq) return; n = f.fbq = function () {
                    n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
                };
                if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0";
                n.queue = []; t = b.createElement(e); t.async = !0; t.src = v;
                s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
            }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
            window.fbq("init", FB_PIXEL_ID);
            window.fbq("track", "PageView");
        }

        // --- TikTok Pixel ---
        const TT_PIXEL_ID = "DA2LEG3C77U7HHC75ADG"; // BoseSweetsWebsite - من TikTok Events Manager
        if (TT_PIXEL_ID && !window.ttq) {
            !function (w, d, t) {
                w.TiktokAnalyticsObject = t; var ttq = w[t] = w[t] || [];
                ttq.methods = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie", "holdConsent", "revokeConsent", "grantConsent"];
                ttq.setAndDefer = function (t, e) { t[e] = function () { t.push([e].concat(Array.prototype.slice.call(arguments, 0))); }; };
                for (var i = 0; i < ttq.methods.length; i++) ttq.setAndDefer(ttq, ttq.methods[i]);
                ttq.instance = function (t) { for (var e = ttq._i[t] || [], n = 0; n < ttq.methods.length; n++) ttq.setAndDefer(e, ttq.methods[n]); return e; };
                ttq.load = function (e, n) {
                    var r = "https://analytics.tiktok.com/i18n/pixel/events.js", o = n && n.partner;
                    ttq._i = ttq._i || {}; ttq._i[e] = []; ttq._i[e]._u = r; ttq._t = ttq._t || {}; ttq._t[e] = +new Date; ttq._o = ttq._o || {}; ttq._o[e] = n || {};
                    n = document.createElement("script"); n.type = "text/javascript"; n.async = !0; n.src = r + "?sdkid=" + e + "&lib=" + t;
                    e = document.getElementsByTagName("script")[0]; e.parentNode.insertBefore(n, e);
                };
                ttq.load(TT_PIXEL_ID);
                ttq.page();
            }(window, document, "ttq");
        }
    })();

    /**
     * 📊👑 [نمو - أحداث تجارية حقيقية للبيكسلات]: قبل كده البيكسلات التلاتة
     * (فوق) كانت بترصد بس "PageView" - يعني نعرف إن حد زار الموقع، لكن معندناش
     * أي فكرة مين حط منتج في السلة، مين بدأ يشتري، ومين اشترى فعلاً وبقيمة
     * كام. ده كان بيمنع أهم حاجتين في أي إعلان ممول: (1) إعادة استهداف دقيقة
     * ("اللي حطوا في السلة وماكملوش" - أعلى فرصة تحويل من أي جمهور تاني)،
     * و(2) بناء "جمهور شبيه" (Lookalike) مبني على مشتريين حقيقيين بدل زوار
     * عاديين. الدالة دي نقطة واحدة موحّدة بيستدعيها كل مكان في الموقع بيضيف
     * للسلة (core-engine.js نفسه، product.html، cake-engine.js، flower-engine.js،
     * cake-quick-engine.js) وصفحتي الشيك أوت والنجاح - وبتبعت لكل بيكسل بالاسم
     * القياسي المعروف له (GA4/Meta/TikTok مختلفين شوية عن بعض في أسماء
     * الأحداث القياسية)، مع حراسة try/catch لأي بيكسل مش محمّل (مثلاً حاجب
     * إعلانات) عشان محدش يعطّل رحلة الشراء نفسها لو فشل الإرسال.
     * @param {'add_to_cart'|'begin_checkout'|'purchase'} eventName
     * @param {{value?: number, currency?: string, contentId?: string, contentName?: string, quantity?: number, orderId?: string}} data
     */
    window.fireBoseCommerceEvent = function(eventName, data) {
        try {
            const value = Math.round((parseFloat(String(data && data.value)) || 0) * 100) / 100;
            const currency = (data && data.currency) || "EGP";
            const contentId = (data && data.contentId) || "";
            const contentName = (data && data.contentName) || "";
            const quantity = (data && data.quantity) || 1;

            // --- Google Analytics 4 (gtag) - نفس أسماء الأحداث القياسية بالظبط ---
            if (typeof window.gtag === "function") {
                /** @type {any} */
                const payload = { currency, value, items: [{ item_id: contentId, item_name: contentName, quantity, price: value }] };
                if (eventName === "purchase" && data && data.orderId) payload.transaction_id = data.orderId;
                window.gtag("event", eventName, payload);
            }

            // --- Facebook Pixel - أسماء الأحداث القياسية بتاعته مختلفة شوية ---
            if (typeof window.fbq === "function") {
                const fbEventMap = { add_to_cart: "AddToCart", begin_checkout: "InitiateCheckout", purchase: "Purchase" };
                const fbEventName = fbEventMap[eventName];
                if (fbEventName) {
                    window.fbq("track", fbEventName, {
                        value, currency, content_type: "product",
                        content_ids: contentId ? [contentId] : undefined,
                        contents: contentId ? [{ id: contentId, quantity }] : undefined,
                    });
                }
            }

            // --- TikTok Pixel - "CompletePayment" هو مكافئ حدث الشراء الفعلي عندهم ---
            if (window.ttq && typeof window.ttq.track === "function") {
                const ttEventMap = { add_to_cart: "AddToCart", begin_checkout: "InitiateCheckout", purchase: "CompletePayment" };
                const ttEventName = ttEventMap[eventName];
                if (ttEventName) {
                    window.ttq.track(ttEventName, {
                        value, currency, content_type: "product",
                        contents: contentId ? [{ content_id: contentId, content_name: contentName, quantity, price: value }] : undefined,
                    });
                }
            }
        } catch (e) { /* تجاهل بأمان - تتبع تحليلي اختياري، ما ينفعش يعطّل رحلة الشراء */ }
    };

    /**
     * 🛒👑 [نمو - تذكير بالسلة]: العميلة بتتصفح، تحط منتجات في السلة، وتتشتت (مكالمة،
     * إشعار تاني) - وترجع تاني بعد شوية من غير ما تكمل. بدل ما نسيبها تنسى، لو رجعت
     * للموقع وفي عربة منسية من زيارة سابقة (مش الزيارة الحالية - عشان متتكررش كل ثانية)
     * بيظهرلها شريط لطيف فوق يفكّرها وبيوديها للسلة بضغطة واحدة.
     * ملحوظة: ده تذكير على الموقع نفسه بس (مفيش بريد إلكتروني ولا SMS - الموقع مش
     * بيجمع إيميلات أصلاً)، فمش "استرجاع سلة متروكة" كامل بالمعنى الاحترافي، لكنه بديل
     * بسيط وآمن ما دام مفيش بنية تحتية لإيميلات/SMS في الموقع.
     */
    // 🔁 [2026-08-22] النسخة اللي كانت هنا اتشالت - الوظيفة دي بقت بمحرك مستقل
    // أدق (js/cart-reminder.js، بيقيس فترة سكون حقيقية للسلة بدل عدد ساعات بسيط
    // من آخر ظهور) بيتحقن يدويًا بس في صفحات التصفح المقصودة (الرئيسية/المنيو/
    // الفئة/المنتج/العروض)، مش في كل صفحة عميلة زي ما كان هنا. شوفي js/cart-reminder.js.

    /**
     * ℹ️👑 [نظام الشروح التوضيحية الموحد للموقع كله]: كان الشرح المنبثق (Popover)
     * موجود جوه cake-builder.html بس، بمنطق محلي مربوط بديكشنري ثابت من مفاتيح
     * معروفة مقدماً. المشكلة إن ده مبيصلحش لبقية الموقع لأن معظم كروت المنتجات
     * والمحتوى بيتبني ديناميكياً بعد تحميل بيانات المتجر (مش موجود وقت تحميل
     * الصفحة). الحل هنا: نظام واحد مشترك على مستوى الموقع كله، بيتحقن مرة واحدة
     * في <body> فور تحميل الصفحة (زي ensurePwaInstallability بالظبط)، وبيستخدم
     * event delegation على document بدل ما يربط listener لكل زرار لوحده - فأي
     * زرار ⓘ حتى لو اتحقن بعد كده جوه كارت منتج، بيشتغل تلقائياً من غير أي كود
     * إضافي. أي جزء في الموقع يقدر يستخدمه بس بإضافة:
     * <button class="bose-info-badge-inline" data-bose-info-title="..." data-bose-info-text="...">ⓘ</button>
     * أو برمجياً: window.BoseInfoPopover.open("العنوان", "النص التوضيحي").
     */
    (function ensureBoseInfoPopoverSystem() {
        if (document.getElementById('bose-global-info-popover-backdrop')) return;

        const backdrop = document.createElement('div');
        backdrop.id = 'bose-global-info-popover-backdrop';
        backdrop.className = 'bose-info-popover-backdrop';
        backdrop.innerHTML = `
            <div class="bose-info-popover-box" role="dialog" aria-modal="true" aria-labelledby="bose-global-info-popover-title">
                <button type="button" class="bose-info-popover-close" id="bose-global-info-popover-close" aria-label="إغلاق الشرح">&times;</button>
                <h4 id="bose-global-info-popover-title"></h4>
                <p id="bose-global-info-popover-text"></p>
            </div>
        `;

        function mountBackdrop() {
            if (document.body) document.body.appendChild(backdrop);
            else document.addEventListener('DOMContentLoaded', () => document.body.appendChild(backdrop));
        }
        mountBackdrop();

        function openPopover(title, text) {
            const titleEl = document.getElementById('bose-global-info-popover-title');
            const textEl = document.getElementById('bose-global-info-popover-text');
            if (!titleEl || !textEl || !text) return;
            titleEl.textContent = title || 'توضيح';
            textEl.textContent = text;
            backdrop.classList.add('show');
        }
        function closePopover() {
            backdrop.classList.remove('show');
        }

        backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closePopover(); });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && backdrop.classList.contains('show')) closePopover();
        });
        // 🛡️ [تفويض حدث واحد على مستوى الصفحة كلها]: يشتغل مع أي زرار ⓘ حالي أو
        // هيتحقن لاحقاً (كروت منتجات، صفحة تشيك أوت، أي مكان جديد) من غير أي setup إضافي.
        document.addEventListener('click', (e) => {
            const closeBtn = e.target.closest('#bose-global-info-popover-close');
            if (closeBtn) { closePopover(); return; }
            const badge = e.target.closest('[data-bose-info-text]');
            if (!badge) return;
            e.preventDefault();
            e.stopPropagation();
            openPopover(badge.dataset.boseInfoTitle, badge.dataset.boseInfoText);
        });

        window.BoseInfoPopover = { open: openPopover, close: closePopover };
    })();

    /**
     * 👑👑 [مرحلة جديدة - تحميل التطبيق]: ربط manifest.json فعلياً بكل صفحة في
     * الموقع + تسجيل Service Worker. الملف كان موجود على السيرفر من زمان لكن
     * ملحقش بأي صفحة HTML أبداً (مفيش أي <link rel="manifest"> في أي مكان)،
     * فمتصفح Chrome/Android مكانش يقدر يعتبر الموقع "قابل للتثبيت" خالص - يعني
     * زرار "ثبّتي التطبيق" في أي نافذة كان هيفضل شكلي بس بدون فايدة حقيقية.
     * الحقن هنا بيتم فوراً من غير أي تأخير (قبل حتى تحميل بيانات المتجر) عشان
     * يطبّق على كل صفحة في الموقع تلقائياً من نفس المكان، من غير ما نحتاج نعدّل
     * الـ <head> بتاع كل صفحة HTML على حدة يدوياً (أكتر من 20 صفحة).
     */
    (function ensurePwaInstallability() {
        if (!document.querySelector('link[rel="manifest"]')) {
            const manifestLink = document.createElement('link');
            manifestLink.rel = 'manifest';
            manifestLink.href = '/manifest.json';
            document.head.appendChild(manifestLink);
        }
        if (!document.querySelector('meta[name="theme-color"]')) {
            const themeMeta = document.createElement('meta');
            themeMeta.name = 'theme-color';
            themeMeta.content = '#FF91A4';
            document.head.appendChild(themeMeta);
        }
        /**
         * 👑👑 [حل جذري - سباق التوقيت على النت البطيء]: كان التسجيل هنا مؤجَّل
         * لحد ما تنطلق window 'load' (يعني: لحد ما كل حاجة في الصفحة تخلص تحميل
         * تمامًا - كل الصور والفيديوهات كمان، مش بس النص). على نت بطيء (زي بعض
         * مناطقنا اللي بتوصل لـ 13 كيلوبايت/ثانية) ده ممكن ياخد كذا ثانية زيادة،
         * وأي عميل يضغط "تثبيت التطبيق" قبل ما التسجيل يخلص بيبقى Chrome لسه
         * شايف الموقع "مش مؤهل للتثبيت الكامل" في اللحظة دي، فبيرجّعله اختصار
         * عادي (Add to Home Screen) بدل تطبيق حقيقي (WebAPK) - حتى لو ضغط زرار
         * "تثبيت" بالظبط. الحل: نسجّل فورًا من غير أي انتظار خالص - التسجيل
         * أصلاً غير متزامن (async) ومبيمنعش أي حاجة تانية من التحميل، وملف sw.js
         * نفسه صغير جدًا، فمفيش أي فايدة حقيقية من تأجيله، وتسجيله بدري يخلّي
         * الموقع "مؤهل للتثبيت" في أسرع وقت ممكن حتى على أضعف اتصال.
         */
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('/sw.js').catch(() => { /* فشل صامت - متأثرش على تجربة العميل العادية */ });
        }
    })();

    /**
     * 👑👑 [مرحلة جديدة - مشترك بين النافذة والبلوك الكبير]: نلقط حدث تثبيت الـ PWA
     * مرة واحدة بس هنا فوق (بدري قبل أي حاجة تانية)، ونخزنه في متغير مشترك على
     * مستوى الملف كله، عشان أي زرار تحميل تطبيق في أي مكان بالموقع (نافذة الترحيب
     * أو البلوك الكبير في الرئيسية) يقدر يستخدم نفس التقاطة الحدث دي بالظبط -
     * الحدث ده بيتفعّل مرة واحدة بس من المتصفح، فلازم نلقطه من نقطة مركزية وحيدة.
     */
    /** @type {any} */ let boseDeferredInstallPrompt = null;
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        boseDeferredInstallPrompt = e;
    });
    window.addEventListener('appinstalled', () => {
        localStorage.setItem('bose_app_installed_flag', 'true');
        const popup = document.getElementById('bose-app-install-popup-overlay');
        if (popup) popup.remove();
    });

    // 🛡️🆕 [إصلاح جذري - تكدس نافذة التطبيق فوق الجولة التعريفية]: كان فيه
    // محاولتين سابقتين لمنع التزاحم (هنا وفي guided-tour.js) لكن كل واحدة كانت
    // بتفحص حالة مختلفة وبتفحصها *مرة واحدة* وقت الجدولة بس - نافذة التطبيق
    // كانت بتستنى بس "الجولة الفعلية شغالة؟" (state.active) من غير ما تاخد بالها
    // من توست "عايزة نجولة معاكِ؟" الصغير اللي بيظهر *قبل* ما العميلة توافق
    // وتبدأ الجولة فعلياً - فلو العميلة وافقت على التوست بعد ما نافذة التطبيق
    // خلصت فحصها الأول (وكانت وقتها لسه "مش شغالة")، الاتنين كانوا بيظهروا فوق
    // بعض بالظبط، زي ما وصفت صاحبة المتجر. الدالة الموحدة دي بقت مصدر الحقيقة
    // الوحيد لسؤال "فيه أي حاجة onboarding ظاهرة دلوقتي؟" (النافذة + التوست +
    // الجولة الفعلية الثلاثة مع بعض)، وبتتفحص من جديد في كل مرة (مش مرة واحدة
    // بس وقت الجدولة) من الطرفين قبل أي عرض فعلي.
    window.isBoseOnboardingOverlayBusy = function () {
        if (document.getElementById('bose-app-install-popup-overlay')) return true;
        if (document.querySelector('.bose-tour-intro-toast')) return true;
        try {
            const raw = localStorage.getItem('bose_guided_tour_state_v4');
            if (raw) {
                const state = JSON.parse(raw);
                if (state && state.active) return true;
            }
        } catch (e) { /* لا شيء - لو القراءة فشلت منعتبرهاش مشغولة */ }
        return false;
    };

    /**
     * دالة موحّدة لتفعيل تثبيت التطبيق - تُستخدم من نافذة الترحيب وأزرار البلوك
     * الكبير في الرئيسية على حد سواء.
     * ⚠️ [TODO لصاحبة المتجر]: لحد ما يبقى فيه تطبيق حقيقي منشور على Google Play
     * و App Store، الزراير دي بتفعّل تثبيت الـ PWA بدل ما تفتح صفحة متجر حقيقية.
     * لما يبقى فيه روابط متجر حقيقية، استبدلي محتوى الدالة دي بفتح الرابط المناسب
     * حسب نظام تشغيل الجهاز (iOS → App Store link، Android → Google Play link).
     */
    /**
     * 👑👑 [حل جذري - إغلاق فجوة السباق نهائيًا]: حتى بعد تسريع تسجيل الـ
     * service worker، ممكن يفضل فيه نافذة زمنية صغيرة (ثانية أو اتنين) على نت
     * بطيء جدًا بين لحظة ضغط العميل "تثبيت" ولحظة ما Chrome يطلق حدث
     * beforeinstallprompt فعليًا. قبل كده كنا بنرجّع فورًا رسالة "روحي دوري في
     * القائمة يدوي" في اللحظة دي بالظبط - وده كان بيضمن عمليًا إن العميل ياخد
     * اختصار عادي بالغلط (لأن القائمة وقتها لسه فعلاً مش هتعرض "تثبيت التطبيق").
     * الحل: بدل الاستسلام الفوري، نستنى لحد 6 ثواني كاملة لفرصة حقيقية إن
     * الحدث يوصل، ونفعّل التثبيت الحقيقي أول ما يوصل تلقائيًا - العميل يحس إنه
     * ضغط زرار واحد بس واتثبت التطبيق صح، من غير ما يحتاج يعرف تفاصيل تقنية.
     */
    function waitForBoseInstallPromptEvent(timeoutMs) {
        return new Promise((resolve) => {
            if (boseDeferredInstallPrompt) { resolve(true); return; }
            let settled = false;
            const check = setInterval(() => {
                if (boseDeferredInstallPrompt && !settled) {
                    settled = true;
                    clearInterval(check);
                    resolve(true);
                }
            }, 200);
            setTimeout(() => {
                if (!settled) {
                    settled = true;
                    clearInterval(check);
                    resolve(false);
                }
            }, timeoutMs);
        });
    }

    window.triggerBoseAppInstall = async function() {
        if (!boseDeferredInstallPrompt) {
            // لسه محصلش الحدث - ممكن يبقى وصل خلال كام ثانية على نت بطيء، نستناه
            // بدل ما نستسلم فورًا (شايفي الشرح فوق).
            if (window.showBoseGlobalToast) {
                window.showBoseGlobalToast('لحظات، بنجهّزلك التثبيت...');
            }
            await waitForBoseInstallPromptEvent(6000);
        }
        if (boseDeferredInstallPrompt) {
            boseDeferredInstallPrompt.prompt();
            const choice = await boseDeferredInstallPrompt.userChoice;
            boseDeferredInstallPrompt = null;
            if (choice && choice.outcome === 'accepted') {
                localStorage.setItem('bose_app_installed_flag', 'true');
            }
        } else if (window.showBoseGlobalToast) {
            /**
             * 👑 [إصلاح - تعليمات صحيحة حسب نظام الجهاز]: كانت الرسالة القديمة بتدّي
             * خيارين مختلفين مع بعض ("تثبيت التطبيق" أو "إضافة إلى الشاشة الرئيسية")
             * من غير ما تحدد أنهي واحد صح - العميل كان بيختار العشوائي فيهم وغالبًا
             * بيطلعله اختصار (Shortcut) بعلامة المتصفح مش تطبيق حقيقي. كمان كانت نفس
             * الرسالة بتتقال لمستخدمي آيفون رغم إن Safari مفيهوش "قائمة تثبيت" خالص -
             * عنده بس زرار المشاركة. دلوقتي كل نظام بياخد التعليمات الصح بتاعته.
             */
            const ua = navigator.userAgent || '';
            const isIOS = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && 'ontouchend' in document);
            const isAndroid = /Android/.test(ua);
            let message;
            if (isIOS) {
                message = 'لتثبيت التطبيق على آيفون: من متصفح Safari دوسي على زرار المشاركة (المربع وفيه سهم لفوق) تحت الشاشة، وبعدين اختاري "إضافة إلى الشاشة الرئيسية".';
            } else if (isAndroid) {
                message = 'لتثبيت التطبيق: دوسي على الثلاث نقط أعلى المتصفح، وابحثي عن خيار "تثبيت التطبيق" (Install app) بالتحديد، مش "إضافة اختصار".';
            } else {
                message = 'لتثبيت التطبيق، افتحي قائمة المتصفح وابحثي عن خيار "تثبيت التطبيق" (Install app).';
            }
            window.showBoseGlobalToast(message);
        }
    };

    /**
     * 👑 [إصلاح جذري - كارثة الأحجام]: خريطة أسماء الأحجام الموحدة لكل الموقع (مطابقة
     * تماماً لنفس الأسماء المستخدمة في product.html/category.html). كانت هذه الأسماء
     * مكررة محلياً في أكتر من ملف، وأهم من كده: كروت المنتجات في الصفحة الرئيسية
     * وصفحة العروض وسلة "قد يعجبك أيضاً" كانت بتضيف المنتج للسلة بأرخص حجم (مثلث)
     * تلقائياً من غير ما تدي العميل أي فرصة يختار الحجم المناسب - ده كان بيسبب خسارة
     * فعلية في قيمة الطلب وارتباك للعميل لما يوصله منتج بحجم أصغر مما توقع. الخريطة دي
     * بقت متاحة عالمياً (window.BOSE_SIZE_LABELS) عشان أي كارت منتج في أي مكان بالموقع
     * يقدر يعرض تبويب اختيار الحجم بنفس الأسماء بالظبط.
     */
    window.BOSE_SIZE_LABELS = { triangle: "مثلث", medium: "طاجن", large: "حجم عائلي" };
    document.addEventListener('DOMContentLoaded', forceScrollToTop);
    window.addEventListener('load', forceScrollToTop);

    // تشغيل حقن الخطوط والأيقونات فوراً من هنا لسرعة الظهور
    injectEarlyDependencies();

    // تهيئة المتغيرات العالمية الموحدة في نطاق window لخدمة صفحات الموقع
    window.BoseStoreData = null; 
    window.boseServerTimeOffset = 0; // فارق التوقيت بالمللي ثانية: (وقت الخادم - وقت جهاز العميل)

    /**
     * 🧠 [V14.0 - كاش ذكي بالتحقق من الإصدار]: بدل ما كنا نعتمد بس على مرور
     * 15 دقيقة عشان نعتبر الكاش "قديم"، دلوقتي بنسأل قاعدة البيانات سؤال رخيص
     * جداً (get_bose_data_version - قيمة تاريخ واحدة بس، مش جدول كامل) عشان
     * نعرف هل فعلاً حصل أي تعديل حقيقي (منتج/فئة/عرض/منطقة شحن/إعدادات متجر)
     * من وقت آخر كاش محفوظ عندنا.
     *
     * 👑👑 [إصلاح جذري - أداء الهيدر والقائمة الجانبية]: قبل كده كان الهيدر
     * والقائمة الجانبية بالكامل (buildAndInjectGlobalComponents) بيستنوا طلب
     * "التحقق من الإصدار" يخلص فعلياً من السيرفر قبل ما يظهروا - حتى لو كان
     * عند العميلة كاش صالح 100%. يعني في أي اتصال بطيء، صفحة من غير هيدر ولا
     * زرار قائمة ولا سلة لثواني حقيقية. دلوقتي (Stale-While-Revalidate):
     * نعرض القائمة والهيدر وكل بيانات المتجر فوراً من الكاش المحلي، والتحقق
     * من وجود تحديث بيحصل بهدوء تام في الخلفية من غير ما يأخر ظهور أي حاجة.
     *
     * صمام أمان: لو التحقق نفسه فشل (مشكلة شبكة وقتية)، بيعيد المحاولة مرة
     * واحدة بعد نص ثانية قبل ما يستسلم لنفس الزيارة (ومفيش أي تأخير محسوس
     * للعميلة أصلاً لأنه بيحصل في الخلفية). وفيه سقف زمني قاسي (ساعتين) كخط
     * دفاع أخير عشان أي تعديل من لوحة التحكم (خصوصاً صور المنتجات) يوصل
     * للعميل بأسرع وقت ممكن.
     *
     * 🔧 [أداة تشخيص]: إضافة ?refresh=1 لأي رابط في الموقع بتتخطى الكاش المحلي
     * بالكامل وتجيب أحدث نسخة من قاعدة البيانات مباشرة - مفيدة لصاحبة المتجر
     * عشان تتأكد فوراً إن أي تعديل وصل فعلاً.
     */
    async function loadStoreDatabase() {
        if (window.BoseStoreData) return;

        const forceRefresh = new URLSearchParams(window.location.search).get('refresh') === '1';
        const cachedData = forceRefresh ? null : localStorage.getItem('bose_cached_store_data');
        const cachedTime = forceRefresh ? null : localStorage.getItem('bose_cached_store_time');
        const cachedVersion = forceRefresh ? null : localStorage.getItem('bose_cached_store_version');
        const cacheHardExpiry = 2 * 60 * 60 * 1000; // صمام أمان أخير: ساعتين
        const cacheWithinHardLimit = cachedData && cachedTime && (Date.now() - parseInt(cachedTime, 10) < cacheHardExpiry);

        if (cacheWithinHardLimit) {
            try {
                // نعرض فوراً من الكاش المحلي - مفيش أي استنى لأي طلب شبكة قبل ما
                // تشوف العميلة الهيدر/القائمة/المنتجات.
                const parsedCached = JSON.parse(cachedData);
                // 🎁 [عروض الكمية]: نسخة كاش قديمة من قبل إضافة العروض (مفيهاش مفتاح quantityPromos)
                // مينفعش نكمل بيها - بنرميها ونجيب نسخة جديدة فورًا عشان العرض يظهر من أول زيارة.
                if (!parsedCached || !Array.isArray(parsedCached.quantityPromos)) {
                    throw new Error("stale-cache-without-quantity-promos");
                }
                window.BoseStoreData = parsedCached;
                initCoreFlow();

                // التحقق من وجود تحديث بيحصل دلوقتي بهدوء في الخلفية - مش بيأخر
                // ولا بيقاطع أي حاجة العميلة شايفاها بالفعل.
                (async () => {
                    if (!window.BoseSupabase || typeof window.BoseSupabase.getBoseDataVersion !== "function") return;

                    /** محاولة واحدة لقراءة النسخة الحية - بترجع النسخة أو null على الفشل */
                    async function attemptVersionCheck() {
                        try {
                            const versionResult = await window.BoseSupabase.getBoseDataVersion();
                            const v = Array.isArray(versionResult)
                                ? (versionResult[0]?.get_bose_data_version ?? versionResult[0])
                                : (versionResult?.get_bose_data_version ?? versionResult);
                            return (v !== null && v !== undefined) ? v : null;
                        } catch (e) {
                            return null;
                        }
                    }

                    let liveVersion = await attemptVersionCheck();
                    if (liveVersion === null) {
                        await new Promise((r) => setTimeout(r, 500));
                        liveVersion = await attemptVersionCheck();
                    }
                    if (liveVersion === null || String(liveVersion) === String(cachedVersion)) return;

                    // النسخة اتغيرت فعلاً - نجيب البيانات الجديدة ونحدّث العناصر
                    // الحية بهدوء من غير Reload كامل يقاطع تصفح العميلة.
                    try {
                        const freshData = await window.BoseSupabase.loadBoseStoreDataFromSupabase();
                        window.BoseStoreData = freshData;
                        localStorage.setItem('bose_cached_store_data', JSON.stringify(freshData));
                        localStorage.setItem('bose_cached_store_time', String(Date.now()));
                        localStorage.setItem('bose_cached_store_version', String(liveVersion));
                        buildAndInjectGlobalComponents();
                        document.dispatchEvent(new CustomEvent('BoseDatabaseLoaded', { detail: window.BoseStoreData }));
                    } catch (e) { /* فشل التحديث الصامت في الخلفية - العميلة شغالة بالفعل بالنسخة المحفوظة الصالحة */ }
                })();

                return;
            } catch (e) {
                localStorage.removeItem('bose_cached_store_data');
                localStorage.removeItem('bose_cached_store_time');
                localStorage.removeItem('bose_cached_store_version');
            }
        }
        
        let retries = 5;
        let delay = 1000;
        
        while (retries > 0) {
            try {
                // 🛡️ [المرحلة 1 - الانتقال الكامل لـ Supabase]: الموقع بقى بيقرأ
                // قاعدة البيانات الحية من Supabase مباشرة بدل ملف data/site-data-final.json
                // الثابت. الملف الثابت اتشال نهائياً من مسار التحميل - أي تعديل سعر
                // أو منتج أو محتوى دلوقتي لازم يحصل من قاعدة البيانات (لوحة التحكم
                // في المرحلة الجاية) عشان يظهر فعلياً للعميل.
                if (!window.BoseSupabase || typeof window.BoseSupabase.loadBoseStoreDataFromSupabase !== "function") {
                    throw new Error("طبقة الاتصال بقاعدة البيانات (supabase-client.js) غير محمّلة قبل core-engine.js.");
                }

                window.BoseStoreData = await window.BoseSupabase.loadBoseStoreDataFromSupabase();

                // ملحوظة: الاتصال بـ Supabase REST بيتم عبر fetch داخلي في supabase-client.js
                // ومش بيرجّع نفس الوصول لهيدر Date اللي كنا بناخده من الملف الثابت،
                // فبنسيب فارق التوقيت صفر بدل ما نحسبه غلط. الدقة دي مش حرجة لوظيفة
                // الموقع الحالية (مفيش أي مكان بيعتمد عليها بشكل حاسم في الحسابات).
                window.boseServerTimeOffset = 0;

                localStorage.setItem('bose_cached_store_data', JSON.stringify(window.BoseStoreData));
                localStorage.setItem('bose_cached_store_time', String(Date.now()));

                // 🧠 [V14.0]: تسجيل بصمة النسخة الحالية فور نجاح الجلب، عشان أي زيارة
                // تانية (حتى لو بعد دقيقة واحدة) تقدر تتحقق بسرعة بدل ما تستنى 15 دقيقة.
                // فشل هذا الطلب تحديداً (مش حرج) بيتجاهل بأمان ويفضل الموقع شغال عادي،
                // وبس هيرجع يتحقق بطريقة أبطأ (تحميل كامل) في الزيارة الجاية.
                if (window.BoseSupabase && typeof window.BoseSupabase.getBoseDataVersion === "function") {
                    try {
                        const versionResult = await window.BoseSupabase.getBoseDataVersion();
                        const v = Array.isArray(versionResult)
                            ? (versionResult[0]?.get_bose_data_version ?? versionResult[0])
                            : (versionResult?.get_bose_data_version ?? versionResult);
                        if (v !== null && v !== undefined) {
                            localStorage.setItem('bose_cached_store_version', String(v));
                        } else {
                            localStorage.removeItem('bose_cached_store_version');
                        }
                    } catch (e) {
                        localStorage.removeItem('bose_cached_store_version');
                    }
                }
                
                initCoreFlow();
                return;
            } catch (error) {
                retries--;
                if (retries === 0) {
                    console.error("❌ خطأ حرج في تهيئة نظام حلويات بوسي الموحد:", error);
                    showGlobalFriendlyError();
                } else {
                    await new Promise(res => setTimeout(res, delay));
                    delay *= 2; 
                }
            }
        }
    }

    /**
     * دالة تشغيل التدفق المركزي والتهيئات البصرية المبكرة للموقع مع حماية صارمة ضد أخطاء الـ DOM
     */
    function initCoreFlow() {
        applyGlobalSEOAndBranding();
        buildAndInjectGlobalComponents();
        
        if (typeof window.updateGlobalCartCounter === 'function') {
            window.updateGlobalCartCounter();
        }
        
        setupAppInstallPopup();

        // 👑 [فصل الصفحة الرئيسية - 2026-08-25]: كل دوال عرض الصفحة الرئيسية
        // (شلال المنتجات، سلايدرات العروض/الأكثر مبيعاً، المحاكيات، عدادات
        // الفخر، صفحة كل العروض، صفحة المفضلة، بلوك تحميل التطبيق) انتقلت
        // لملف js/homepage-engine.js منفصل - بيسمع لحدث BoseDatabaseLoaded
        // اللي بيتطلق في آخر الدالة دي بالظبط زي ما كان، فمفيش أي تغيير في
        // التوقيت أو الترتيب اللي كانت بتشتغل بيه، هي بس بقت في ملف تاني عشان
        // باقي صفحات الموقع (السلة/الدفع/المنتج/الفئة/إلخ) متضطرش تحمّل كود
        // مش محتاجاه أصلاً. لو الملف ده مش محمّل في صفحة معينة، الحدث ببساطة
        // مالوش مستمع إضافي وميحصلش أي خطأ.

        document.dispatchEvent(new CustomEvent('BoseDatabaseLoaded', { detail: window.BoseStoreData }));
    }

    /**
     * 👑👑 [إصلاح جذري نهائي - كارثة اختفاء التبويب أسفل "اطلب الآن"]: بعد 9 محاولات
     * إصلاح سابقة فشلت جميعها (كل واحدة كانت بترقّع مشكلة تايمنج جديدة في نفس المحرك
     * اليدوي بالـ JS اللي بيحسب موضع transform بنفسه)، تقرر إلغاء فكرة "محرك السحب
     * اليدوي" بالكامل من جذورها بدل ما نضيف رقعة عاشرة. أي حل مبني على حساب موضع
     * العنصر بالـ JS (posX/halfWidth/pointermove) عنده احتمال يفشل في توقيت معين
     * (تحميل خط/أيقونة متأخر، تغيير viewport لحظة أول لمسة، bfcache، الخ) على جهاز
     * أو متصفح معين مهما زودنا الحراسات. الحل الجذري: نسيب المتصفح نفسه يتحكم في
     * التمرير الأفقي بشكل native (overflow-x: auto + scroll-snap في CSS) - مفيش أي
     * transform بيتحسب بالـ JS خالص، فمفيش أي احتمال "يختفي" لأن مفيش كود بيحرّكه؛
     * هو ببساطة صف عادي قابل للتمرير بإصبع العميل زي أي قائمة تانية في أي تطبيق.
     * دالة setupHeroTickerDragEngine اتشالت بالكامل من هنا ومن استدعائها في initCoreFlow.
     */


    /**
     * 👑 [6.3-أ - توحيد جزئي]: شارة الخصم + السعر القديم + جملة التوفير كانت
     * مكررة حرفيًا نفس المنطق في createProductCardHTML هنا وفي category.html
     * (اللي عنده كارت منتج منفصل عمدًا - بدون إضافة مباشرة للسلة، راجع تعليق
     * buildBoseFavButtonHTML تحت لتفاصيل ليه الكارتين مختلفين). دلوقتي المنطق
     * في مكان واحد بس، وأي تغيير في شكل الشارة هيتحدث تلقائيًا في كل مكان.
     * @param {Object} product
     * @param {{currencyLabel?: string, savingsVerb?: string}} [opts]
     * @returns {{hasDiscount: boolean, discountBadgeHtml: string, oldPriceHtml: string, savingsHtml: string}}
     */
    function buildBoseDiscountBadgeMarkup(product, opts) {
        const currencyLabel = (opts && opts.currencyLabel) || 'جنيه';
        const savingsVerb = (opts && opts.savingsVerb) || 'وفر';
        const hasDiscount = !!(product && product.oldPrice && product.oldPrice > product.price);
        if (!hasDiscount) {
            return { hasDiscount: false, discountBadgeHtml: '', oldPriceHtml: '', savingsHtml: '' };
        }
        const savingsAmount = product.oldPrice - product.price;
        const discountPercent = Math.round((savingsAmount / product.oldPrice) * 100);
        return {
            hasDiscount: true,
            discountBadgeHtml: `<div class="offer-badge bose-offer-badge">خصم ${discountPercent}%</div>`,
            oldPriceHtml: `<span class="product-old-price">${Math.round(product.oldPrice)} ${currencyLabel}</span>`,
            savingsHtml: `<span class="offer-savings-note">${savingsVerb} ${Math.round(savingsAmount)} ${currencyLabel}</span>`,
        };
    }
    window.buildBoseDiscountBadgeMarkup = buildBoseDiscountBadgeMarkup;

    /**
     * 👑 [6.3-أ - توحيد جزئي]: زرار المفضلة (القلب) كان مكررًا حرفيًا نفس الكود
     * في createProductCardHTML هنا وفي category.html. التوحيد الكامل لكارت
     * المنتج بالكامل بين الملفين اتفحص ورفض عمدًا: كارت category.html مصمم
     * بفلتر حجم جماعي واحد فوق الشبكة كلها (بدل تبويبات حجم داخل كل كارت)
     * وبدون زرار "إضافة للسلة"/عداد مباشر (بيودّي دايمًا لصفحة المنتج أولاً) -
     * فرق تصميم حقيقي مقصود، مش تكرار كود بالغلط. اللي اتوحد هو الجزء المكرر
     * فعليًا بس (الشارة فوق وزرار القلب ده).
     * @param {string} productId
     * @returns {string}
     */
    function buildBoseFavButtonHTML(productId) {
        const isFav = typeof window.isBoseFavorite === 'function' && window.isBoseFavorite(productId);
        return `
            <button type="button" class="bose-fav-btn${isFav ? ' is-active' : ''}" data-fav-id="${productId}" aria-label="${isFav ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}">
                <i class="fa-${isFav ? 'solid' : 'regular'} fa-heart"></i>
            </button>`;
    }
    window.buildBoseFavButtonHTML = buildBoseFavButtonHTML;

    /**
     * 🎉 [المواسم والمناسبات]: بيرجّع ريبون قطري صغير في زاوية كارت المنتج لو
     * المنتج مرتبط (بمعرّفه أو بفئته) بالمناسبة الشغالة دلوقتي - وإلا نص فاضي.
     * اللون بياخد نفس متغيّر --bose-pink المركزي (مش لون منفصل) عشان يتزامن
     * تلقائياً مع أي تغيير ثيم سيتم تطبيقه من applyBoseSeasonTheme فوق أول
     * الملف - مفيش حاجة تتفصل هنا يدوي.
     * @param {Object} product
     * @returns {string}
     */
    function buildBoseSeasonBadgeHTML(product) {
        let season = window.getActiveBoseSeason ? window.getActiveBoseSeason() : null;
        // 🧪 [Theme Debug Mode]: نفس منطق seasons-engine.js - المعاينة بتدوّر على
        // مناسبة حقيقية بنفس الـ themePreset عشان الريبون يبان أثناء التجربة.
        const previewId = window.BoseSeasonThemeEngine ? window.BoseSeasonThemeEngine.getPreviewThemeId() : null;
        if (previewId && window.BoseStoreData && Array.isArray(window.BoseStoreData.seasons)) {
            const previewSeason = window.BoseStoreData.seasons.find((s) => s.themePreset === previewId);
            if (previewSeason) season = previewSeason;
        }
        if (!season || !season.badge || !season.badge.text) return '';
        const hasSpecificLinks = (season.linkedProductIds && season.linkedProductIds.length) || (season.linkedCategoryIds && season.linkedCategoryIds.length);
        // 🎉 [لا روابط محددة = تنطبق على كل المنتجات]: المواسم الجاهزة من المكتبة
        // بتيجي من غير أي منتجات مربوطة يدوياً (هي أصلاً مصممة تشتغل عالميًا من
        // غير ما تكتبي حاجة) - فعدم وجود أي ربط بيتفسّر كـ"كل المنتجات"، وتقدري
        // تضيّقيها لاحقاً باختيار فئات/منتجات محددة من لوحة التحكم لو حبيتي.
        const isLinked = !hasSpecificLinks
            || (season.linkedProductIds || []).includes(product.id)
            || (season.linkedCategoryIds || []).includes(product.category);
        if (!isLinked) return '';

        // 🎉 [سنة ديناميكية]: نفس substituteYear الموجودة في seasons-engine.js
        // بس نسخة صغيرة هنا لإن الشارة بتتبني من الملف ده مش من هناك.
        let badgeText = season.badge.text;
        if (badgeText.indexOf('{year}') !== -1) {
            let year = new Date().getFullYear();
            if (season.recurrence && window.BoseSeasonDates) {
                const w = window.BoseSeasonDates.computeActiveWindow(season.recurrence, new Date());
                if (w && w.coreStartDate) year = parseInt(w.coreStartDate.slice(0, 4), 10);
            }
            badgeText = badgeText.replace(/\{year\}/g, String(year));
        }

        const iconHtml = season.badge.icon ? `<i class="fa-solid ${window.escapeBoseHTML(season.badge.icon)}"></i> ` : '';
        // ✦ [أيقونة زخرفية صغيرة للمواسم اللي عندها Theme كامل - راجع css/season-themes.css]
        const decorIconHtml = season.themePreset ? '<span class="bsn-badge-icon" aria-hidden="true">✦</span>' : '';
        return `<div class="bose-season-ribbon"><span>${decorIconHtml}${iconHtml}${window.escapeBoseHTML(badgeText)}</span></div>`;
    }
    window.buildBoseSeasonBadgeHTML = buildBoseSeasonBadgeHTML;

    /**
     * 👑 [محرك موحد وحيد لكل كروت المنتجات في الموقع كله]
     * أي منتج معاه oldPrice أكبر من price بيتحول تلقائياً وفي كل مكان يظهر فيه
     * (فئة، أكثر مبيعاً، وصل حديثاً، صفحة العروض) لكارت "عليه عرض" واضح بشارة خصم
     * وسعر قديم مشطوب ومبلغ التوفير - بدل ما يظهر كمنتج مستقل مربك للعميل.
     * ده الحل الجذري لمشكلة تكرار منتجات العروض (مش بس الجاتوهات) في كل الفئات.
     * @param {Object} product
     * @returns {string}
     */
    function createProductCardHTML(product, renderMode) {
        if (!product) return '';
        // 🍧👑 [حل مشكلة "مش عارف يختار من خلاله" - دمج المنتج جوه نافذة الفئة]:
        // بعد ما اتشالت صفحة المنتج المستقلة وبقى كل التفاعل الحقيقي (سعر/كمية/إضافة
        // للسلة) بيحصل جوه نافذة التفاصيل في category.html اللي بتستخدم نفس الدالة
        // دي، منتج الميكس محتاج شكلين مختلفين فعلاً: كارت مصغّر عادي (زي أي مكان
        // تاني بيستخدم الدالة دي - الرئيسية/العروض/المفضلة/مقترحات السلة) بيودّي
        // لنافذة التفاصيل بدل ما يضيف "ميكس فاضي" بضغطة واحدة، مقابل الشكل الكامل
        // التفاعلي (renderMode = 'detail') جوه النافذة نفسها فيه فعلاً أداة اختيار
        // التوبينجين + زرار إضافة شغال (راجع renderBoseMixToppingPickerInModal في
        // category.html اللي بتضيف أداة الاختيار دي تحت الكارت ده مباشرة).
        const isDetailView = renderMode === 'detail';
        const rawImg = (product.images && product.images.length > 0 && product.images[0]) ? product.images[0] : '/images/logo-512.png';
        const safeImg = window.optimizeBoseImageUrl(rawImg, 400);
        const safeTitle = window.escapeBoseHTML(product.title);
        const safeFlavor = window.escapeBoseHTML(product.flavorName || '');
        // 🛡️ [إصلاح - الوصف كان بيتقص عند 80 حرف حتى في صفحة التفاصيل]: في عرض التفاصيل الوصف كامل،
        // وفي الكروت المصغّرة بنقص بس لو أطول من 80 حرف (من غير "..." لو قصير أصلاً).
        const fullDescText = product.description || '';
        const safeDesc = window.escapeBoseHTML(product.flavorDesc || (isDetailView ? fullDescText : (fullDescText.length > 80 ? fullDescText.substring(0, 80) + '...' : fullDescText)));

        // 🛡️ [إصلاح جذري]: أي منتج "رئيسي" مرتبط بمحاكي تفاعلي (تورت مخصص / بوكيه ورد)
        // معندوش سعر أو تفاصيل ثابتة أصلاً — سعره وتفاصيله بيتحددوا داخل المحاكي فقط.
        // قبل كده كان الكارت بيوديه لصفحة منتج ثابتة (product.html) بسعر ووصف تقريبي غلط،
        // وكأنه "تورتة جاهزة" منفصلة عن المحاكي. دلوقتي بيوديه للمحاكي مباشرة وبس، ومفيش
        // زرار "إضافة للسلة" مباشر أو عداد كمية لأنه مش منطقي هنا خالص.
        const isBuilderMaster = !!product.customBuilderUrl && product.builderType && product.builderType !== 'standard';

        // 🍧 [حل مشكلة "مش عارف يختار من خلاله" - منتجات الميكس]: منتج زي "قشطوطة
        // ميكس" لازم العميل يختار توبينجين مختلفين بنفسه قبل ما يتضاف للسلة - مفيش
        // سعر أو تفاصيل ثابتة تصح إضافتها مباشرة من كارت المنتج زي أي منتج عادي (فرق
        // جوهري عن باقي النكهات: هنا في اختيار حقيقي لازم يحصل الأول). نفس فلسفة
        // isBuilderMaster فوق بالظبط - الكارت بيوديها لصفحة المنتج المستقلة عشان
        // تختار من هناك بدل ما تضيف "ميكس فاضي" بغلط بضغطة واحدة.
        const isMixFlavor = product.options && product.options.mixFlavor === true;
        const mixDetailUrl = `/product.html?slug=${encodeURIComponent(product.slug)}`;

        if (isMixFlavor && !isDetailView) {
            const startingPrice = window.calculateProductFinalPrice(product, {});
            return `
                <div class="product-card-unified bose-builder-master-card" data-id="${product.id}" data-nav-url="${mixDetailUrl}" style="cursor:pointer;">
                    ${buildBoseSeasonBadgeHTML(product)}
                    <img src="${safeImg}" alt="${safeTitle} | حلويات بوسي" class="product-card-img" width="300" height="300" loading="lazy" />
                    <h3 class="product-card-title">${safeTitle}</h3>
                    <span class="product-card-flavor-name">${safeFlavor}</span>
                    <p class="product-card-desc">${safeDesc}</p>
                    <button type="button" class="bose-desc-toggle-btn" hidden aria-expanded="false">اظهار المزيد</button>
                    <div class="product-card-price">
                        <span>أسعار تبدأ من ${Math.round(startingPrice)} جنيه</span>
                    </div>
                    <button class="btn-add-to-cart">
                        <i class="fa-solid fa-layer-group"></i> اختاري توبينجاتك
                    </button>
                </div>
            `;
        }

        if (isBuilderMaster) {
            return `
                <div class="product-card-unified bose-builder-master-card" data-id="${product.id}" data-nav-url="${product.customBuilderUrl}" style="cursor:pointer;">
                    ${buildBoseSeasonBadgeHTML(product)}
                    <img src="${safeImg}" alt="${safeTitle} | حلويات بوسي" class="product-card-img" width="300" height="300" loading="lazy" />
                    <h3 class="product-card-title">${safeTitle}</h3>
                    <span class="product-card-flavor-name">${safeFlavor}</span>
                    <p class="product-card-desc">${safeDesc}</p>
                    <button type="button" class="bose-desc-toggle-btn" hidden aria-expanded="false">اظهار المزيد</button>
                    <div class="product-card-price">
                        <span>أسعار تبدأ من ${Math.round(product.basePrice || product.price || 0)} جنيه</span>
                    </div>
                    <button class="btn-add-to-cart">
                        <i class="fa-solid fa-wand-magic-sparkles"></i> ابدأ التصميم الآن
                    </button>
                </div>
            `;
        }

        // 👑 [إصلاح جذري - كارثة الأحجام]: لو المنتج عنده أكتر من حجم سعر حقيقي (زي
        // الديسباسيتو/القشطوطة: مثلث/وسط/كبير)، لازم يظهر تبويب اختيار حجم مصغر جوه
        // الكارت نفسه في أي مكان يظهر فيه (الرئيسية، العروض، المقترحات) - مش بس في
        // صفحة الفئة أو صفحة المنتج المستقلة. قبل كده كان العميل بيضغط "إضافة للسلة"
        // من هنا فيتضاف تلقائياً بأرخص وأصغر حجم من غير أي تنبيه، وده اللي كانت
        // صاحبة المتجر بتوصفه بـ"الكارثة".
        const availableSizes = (product.prices && typeof product.prices === 'object') ? Object.keys(product.prices) : [];
        const distinctSizePrices = new Set(availableSizes.map(s => product.prices[s]));
        const hasMultipleSizes = availableSizes.length > 1 && distinctSizePrices.size > 1;
        const defaultSizeKey = (product.defaultSize && availableSizes.includes(product.defaultSize)) ? product.defaultSize : (availableSizes[0] || null);
        // 🧁 [اختيار نوع الكيك داخل الدستة]: منتج بـ options.flavorChoice بيعرض تبويب اختيار حتى لو الأسعار متساوية.
        const isFlavorChoice = !!(product.options && product.options.flavorChoice === true) && availableSizes.length > 1;

        let sizeTabsHtml = '';
        if ((hasMultipleSizes || isFlavorChoice) && isDetailView) {
            sizeTabsHtml = `
                <div class="bose-mini-size-note"><i class="fa-solid fa-circle-info"></i> ${isFlavorChoice ? 'اختار نوع الكيك:' : 'متاح بأحجام متعددة، اختار اللي يناسبك:'}</div>
                <div class="bose-card-size-tabs" role="group" aria-label="اختيار الحجم">
                    ${availableSizes.map(sizeKey => `
                        <button type="button" class="bose-card-size-pill${sizeKey === defaultSizeKey ? ' active' : ''}"
                                data-size-key="${sizeKey}">${window.BOSE_SIZE_LABELS[sizeKey] || sizeKey}</button>
                    `).join('')}
                </div>
            `;
        }

        // 🖼️🛡️ [إصلاح جذري - الصورة مش بتتغيّر مع الحجم]: الكارت هنا كان دايماً
        // بيعرض images[0] بس، حتى لو المنتج (زي الديسباسيتو والريدڤيلڤت) عنده
        // صورة مختلفة مسجلة لكل حجم في product.sizeImages (نفس البيانات اللي
        // صفحة المنتج وصفحة الفئة بيستخدموها بالفعل). دلوقتي بيبدأ بصورة الحجم
        // الافتراضي المختار لو موجودة، وبيترك data-size-img عشان handleBoseCardSizeChange
        // يقدر يبدّلها لحظياً لما العميل يغيّر تبويب الحجم.
        const defaultSizeImgRaw = (product.sizeImages && defaultSizeKey && product.sizeImages[defaultSizeKey]) ? product.sizeImages[defaultSizeKey] : rawImg;
        const cardImg = window.optimizeBoseImageUrl(defaultSizeImgRaw, 400);

        const calculatedPrice = window.calculateProductFinalPrice(product, hasMultipleSizes ? { size: defaultSizeKey } : {});
        const { hasDiscount, discountBadgeHtml, oldPriceHtml, savingsHtml } = buildBoseDiscountBadgeMarkup(product);

        // 🛡️ [V14.0]: منتج نفدت كميته (isAvailable === false) بيفضل ظاهر في الشبكة
        // (عشان العميل يعرف إنه كان موجود ويرجع يسأل عليه) لكن بيتقفل زرار الإضافة
        // للسلة وبتتحط شارة واضحة بدل ما يتباع منتج مش موجود فعلياً بالخطأ.
        // 🎂 [حل مشكلة "العميل مش فاهم الكمية"]: لو المنتج عنده quantity_note حقيقي
        // من لوحة التحكم (مثال: "دستة كاملة = 12 قطعة")، بيتعرض هنا دايماً وبشكل
        // واضح جنب السعر - مش مخفي جوه ⓘ اختياري - عشان دي حقيقة أساسية لازم كل
        // عميل يشوفها من غير ما يحتاج يكتشفها بنفسه.
        // 🍩🆕 [تبسيط كروت التصفح - سبتمبر 2026]: الملاحظة دي (وباقي التفاصيل تحت)
        // كانت بتتعرض في كل مكان بيستخدم الكارت الموحد (الرئيسية/العروض/المفضلة/
        // مقترحات السلة)، وده كان بيخلي ارتفاع الكروت يختلف بشكل كبير وغير منظم
        // من منتج لمنتج (خصوصاً بعد إضافة اختيار الحشو للسينابون وملاحظة أقل حجز
        // للدوناتس). دلوقتي التفاصيل دي كلها (حجم/حشو/كمية أقل/ملاحظة الكمية)
        // بتتعرض بس في صفحة المنتج المستقلة (isDetailView) - كروت التصفح في أي
        // مكان تاني بسيطة وموحدة الشكل دايماً: صورة + اسم + سعر + زرار عرض
        // التفاصيل بس، وكل حاجة تانية تتحسم هناك.
        const quantityNoteHtml = (product.quantityNote && isDetailView)
            ? `<div class="bose-qty-clarity-note"><i class="fa-solid fa-circle-info"></i><span>${window.escapeBoseHTML(product.quantityNote)}</span></div>`
            : '';

        const isUnavailable = product.isAvailable === false;

        // 🧁 [أقل كمية للحجز + اختيار الحشو]: من إعدادات الفئة (لوحة التحكم → الفئات).
        // الملاحظة بتظهر دايماً (مش جوه ⓘ) عشان العميلة تعرف الحد من أول لحظة، ومش
        // بتظهر على البوكسات اللي لوحدها بتحقق الحد (6 قطع في الوحدة).
        const orderRules = window.getBoseCategoryOrderRules(product.category);
        const piecesPerUnit = window.getBoseProductPiecesPerUnit(product);
        const minQtyNoteHtml = (orderRules.minQty > 1 && piecesPerUnit < orderRules.minQty && !isUnavailable && isDetailView)
            ? `<div class="bose-min-qty-note" role="note">
                   <strong>أقل حجز ${orderRules.minQty} قطع</strong>
                   <small>لازم تطلبي ${orderRules.minQty} قطع أو أكتر من ${window.escapeBoseHTML(orderRules.title)} عشان الطلب يكمل.</small>
               </div>`
            : '';
        const defaultFilling = (orderRules.fillings.length && !isUnavailable) ? orderRules.fillings[0] : '';
        // 🧁 نفس شكل اختيار طريقة الدفع في الشيك أوت: كروت كبيرة، خط واضح، والمختار بيتلوّن.
        window.__boseFillingSeq = (window.__boseFillingSeq || 0) + 1;
        const fillingGroupName = `bose-filling-${window.__boseFillingSeq}`;
        const fillingPickerHtml = (defaultFilling && isDetailView)
            ? `<div class="bose-filling-picker" role="radiogroup" aria-label="اختيار الحشو">
                   <div class="bose-filling-title">اختاري الحشو</div>
                   ${orderRules.fillings.map((/** @type {string} */ f) => `
                       <label class="bose-filling-option${f === defaultFilling ? ' is-selected' : ''}" data-filling="${window.escapeBoseHTML(f)}">
                           <input type="radio" name="${fillingGroupName}" value="${window.escapeBoseHTML(f)}"${f === defaultFilling ? ' checked' : ''}>
                           <span class="bose-filling-text"><strong>حشو ${window.escapeBoseHTML(f)}</strong></span>
                       </label>
                   `).join('')}
               </div>`
            : '';
        // 🍧 [حل مشكلة "مش عارف يختار من خلاله" - منتجات الميكس في النافذة المدمجة]:
        // زرار الإضافة هنا بيبدأ معطّل دايماً لمنتج الميكس في وضع التفاصيل - أداة
        // اختيار التوبينجين (renderBoseMixToppingPickerInModal في category.html)
        // هي اللي بتفعّله بعد ما العميلة تختار توبينجين مختلفين فعلاً، وبتنادي
        // window.handleBoseMixAddToCartClick بدل الإضافة المباشرة العادية عشان
        // تقرأ التوبينجين المختارين من بيانات الكارت نفسه وقت الإضافة الفعلية.
        const addToCartButtonHtml = isUnavailable
            ? `<button class="btn-add-to-cart" disabled style="opacity:0.6; cursor:not-allowed;">
                    <i class="fa-solid fa-ban"></i> نفدت الكمية حالياً
               </button>`
            : (isMixFlavor && isDetailView)
            ? `<button class="btn-add-to-cart btn-add-to-cart-mix" disabled style="opacity:0.6; cursor:not-allowed;">
                    <i class="fa-solid fa-layer-group"></i> اختاري توبينجاتك تحت أولاً
               </button>`
            : `<button class="btn-add-to-cart">
                    <i class="fa-solid fa-basket-shopping"></i> اضافة للسلة
               </button>`;

        // 💗 [نظام المفضلة]: زرار قلب دائري بيظهر في الركن العلوي المقابل لشارة
        // الخصم/نفدت الكمية (عشان ما يتعارضش معاها بصرياً) في كل كارت منتج قياسي
        // بأي مكان بالموقع (رئيسية، فئة، عروض، مقترحات). الحالة (ممتلئ/فاضي)
        // بتتقرأ فوراً من localStorage عبر window.isBoseFavorite لو محرك المفضلة
        // متحمّل، وبتتحدّث حياً لحظة الضغط عبر window.toggleBoseFavorite.
        const favBtnHtml = buildBoseFavButtonHTML(product.id);

        // 🍩🆕 [تبسيط كروت التصفح]: في وضع التصفح (مش صفحة المنتج) الكارت بيوّدي
        // دايماً لصفحة المنتج المستقلة بدل أي تفاعل مباشر (زي كارت الميكس/المحاكي
        // بالظبط) - عشان كل الكروت تفضل بنفس الارتفاع والشكل مهما كان المنتج.
        const browseDetailUrl = `/product.html?slug=${encodeURIComponent(product.slug)}${defaultSizeKey ? '&size=' + encodeURIComponent(defaultSizeKey) : ''}`;

        if (!isDetailView) {
            return `
                <div class="product-card-unified${hasDiscount ? ' bose-offer-card' : ''}${isUnavailable ? ' bose-unavailable-card' : ''}" data-id="${product.id}" data-slug="${encodeURIComponent(product.slug)}" data-selected-size="${defaultSizeKey || ''}" data-nav-url="${browseDetailUrl}" style="cursor:pointer;">
                    ${discountBadgeHtml}
                    ${isUnavailable ? `<div class="bose-offer-badge bose-stock-badge">نفدت الكمية</div>` : ''}
                    ${favBtnHtml}
                    ${buildBoseSeasonBadgeHTML(product)}
                    <img src="${cardImg}" alt="${safeFlavor ? safeTitle + ' - ' + safeFlavor : safeTitle} | حلويات بوسي" class="product-card-img" width="300" height="300" loading="lazy" style="${isUnavailable ? 'filter:grayscale(60%); opacity:0.75;' : ''}" />
                    <h3 class="product-card-title">${safeTitle}</h3>
                    <span class="product-card-flavor-name">${safeFlavor}</span>
                    <p class="product-card-desc">${safeDesc}</p>
                    <button type="button" class="bose-desc-toggle-btn" hidden aria-expanded="false">اظهار المزيد</button>
                    <div class="product-card-price">
                        ${oldPriceHtml}
                        <span>${hasMultipleSizes ? 'يبدأ من ' : ''}${Math.round(calculatedPrice)} جنيه</span>
                        ${savingsHtml}
                    </div>
                    ${isUnavailable
                        ? `<button class="btn-add-to-cart" disabled style="opacity:0.6; cursor:not-allowed;"><i class="fa-solid fa-ban"></i> نفدت الكمية حالياً</button>`
                        : `<button class="btn-add-to-cart"><i class="fa-solid fa-eye"></i> عرض التفاصيل</button>`}
                </div>
            `;
        }

        return `
            <div class="product-card-unified${hasDiscount ? ' bose-offer-card' : ''}${isUnavailable ? ' bose-unavailable-card' : ''}" data-id="${product.id}" data-slug="${encodeURIComponent(product.slug)}" data-selected-size="${defaultSizeKey || ''}" data-selected-filling="${window.escapeBoseHTML(defaultFilling)}" style="cursor:pointer;">
                ${discountBadgeHtml}
                ${isUnavailable ? `<div class="bose-offer-badge bose-stock-badge">نفدت الكمية</div>` : ''}
                ${favBtnHtml}
                ${buildBoseSeasonBadgeHTML(product)}
                <img src="${cardImg}" alt="${safeFlavor ? safeTitle + ' - ' + safeFlavor : safeTitle} | حلويات بوسي" class="product-card-img" data-size-img="1" width="300" height="300" loading="lazy" style="${isUnavailable ? 'filter:grayscale(60%); opacity:0.75;' : ''}" />
                <h3 class="product-card-title">${safeTitle}</h3>
                <span class="product-card-flavor-name">${safeFlavor}</span>
                <p class="product-card-desc">${safeDesc}</p>
                <button type="button" class="bose-desc-toggle-btn" hidden aria-expanded="false">اظهار المزيد</button>
                ${sizeTabsHtml}
                ${quantityNoteHtml}
                ${minQtyNoteHtml}
                ${fillingPickerHtml}
                
                <div class="product-card-qty-wrapper" style="${isUnavailable ? 'display:none;' : ''}">
                    <button class="btn-qty-plus">+</button>
                    <input type="number" class="input-qty-value" value="1" min="1" readonly />
                    <button class="btn-qty-minus">-</button>
                </div>
                
                <div class="product-card-price" data-base-price="${calculatedPrice}">
                    ${oldPriceHtml}
                    <span>${Math.round(calculatedPrice)} جنيه</span>
                    ${savingsHtml}
                </div>
                ${addToCartButtonHtml}
            </div>
        `;
    }

    /**
     * 👑 [إصلاح جذري - كارثة الأحجام]: تفعيل تبويب الحجم المصغر جوه أي كارت منتج
     * (رئيسية/عروض/مقترحات) - بيحدث السعر المعروض لحظياً وبيسجل الحجم المختار
     * على الكارت نفسه، عشان handleBoseDirectAddToCart يقرأه صح وقت الإضافة الفعلية.
     * @param {HTMLElement} pillElement
     * @param {string} productId
     */
    window.handleBoseCardSizeChange = function(pillElement, productId) {
        if (!window.BoseStoreData || !pillElement) return;
        const product = window.BoseStoreData.products ? window.BoseStoreData.products.find((/** @type {any} */ p) => p.id === productId || p.slug === productId) : null;
        if (!product) return;

        const card = pillElement.closest('.product-card-unified');
        if (!card) return;
        const sizeKey = pillElement.dataset.sizeKey;

        card.querySelectorAll('.bose-card-size-pill').forEach((/** @type {HTMLElement} */ p) => p.classList.remove('active'));
        pillElement.classList.add('active');
        card.dataset.selectedSize = sizeKey;

        const newPrice = window.calculateProductFinalPrice(product, { size: sizeKey });
        const priceDisplay = card.querySelector('.product-card-price');
        if (priceDisplay) {
            priceDisplay.dataset.basePrice = String(newPrice);
            const priceSpan = priceDisplay.querySelector('span');
            if (priceSpan) priceSpan.textContent = `${Math.round(newPrice)} جنيه`;
        }

        // 🖼️🛡️ [إصلاح جذري - الصورة مش بتتغيّر مع الحجم]: نفس الإصلاح المطبّق في
        // category.html، لكن هنا في المحرك الموحد اللي بيغذي كروت الرئيسية/العروض/
        // المقترحات كلها. لو المنتج عنده صورة مسجلة للحجم الجديد في sizeImages
        // بنبدّلها بفيد بسيط، ولو مفيش صورة مخصصة لهذا الحجم بتفضل الصورة الحالية
        // زي ما هي (مفيش أي كسر أو صورة فاضية).
        const imgNode = card.querySelector('.product-card-img[data-size-img]');
        if (imgNode && product.sizeImages && product.sizeImages[sizeKey]) {
            const newImgUrl = product.sizeImages[sizeKey];
            const optimizedUrl = window.optimizeBoseImageUrl(newImgUrl, 400);
            if (imgNode.getAttribute('src') !== optimizedUrl) {
                imgNode.style.transition = 'opacity 0.15s ease';
                imgNode.style.opacity = '0.4';
                setTimeout(() => {
                    imgNode.src = optimizedUrl;
                    imgNode.style.opacity = '1';
                }, 120);
            }
        }
    };

    // 🛡️ [إصلاح معماري جذري]: createProductCardHTML كانت دالة "موحدة" بالاسم بس،
    // من غير ما تكون متاحة فعلياً لأي صفحة تانية غير core-engine.js نفسه (مش معلقة
    // على window). النتيجة: صفحات زي category.html و cart.html اضطرت تكتب نسخة
    // خاصة بيها من نفس منطق الكارت يدوياً بدل ما تستدعي الدالة دي - وكل نسخة من
    // النسخ دي ممكن تتصلح لوحدها وتفضل الباقي فيهم نفس المشكلة (بالظبط اللي حصل
    // مع مشكلة "تكرار منتجات العروض"). تعليقها هنا على window بيخلي أي صفحة في
    // الموقع كله تقدر تستخدم window.createProductCardHTML(product) بدل ما تعيد
    // كتابة نفس الكود من الصفر.
    // 🆕 [تبسيط - نقل الاختيار مش تكراره]: لما العميلة تفتح تفاصيل منتج من كارته
    // (في أي مكان: فئة/رئيسية/عروض/مقترحات) بعد ما اختارت حجم و/أو غيّرت الكمية
    // في الكارت نفسه، مفيش داعي صفحة المنتج تسألها تاني من الصفر - بنمرر
    // اختيارها الحالي في رابط الصفحة (size/qty) عشان تفتح وهي محمّلة بيه
    // تلقائياً. دالة واحدة مشتركة يستخدمها الكارت الموحد وأي صفحة تانية
    // (category.html) بدل ما كل صفحة تبني الرابط بمنطقها الخاص.
    // 🆕👑 [رجوع صفحة المنتج المستقلة]: بعد التجربة مع النافذة المدمجة جوه
    // category.html، اتقرر الرجوع لصفحة product.html حقيقية ومستقلة - أبسط
    // وأوضح للعميلة (زي هديتك بالظبط)، من غير ما تتلخبط جوه صفحة تانية. أي
    // كارت في أي مكان بالموقع (الرئيسية/الفئة/العروض/المفضلة/مقترحات السلة)
    // بيودّي هنا دلوقتي.
    window.buildBoseProductDetailUrl = function(cardEl) {
        if (!cardEl) return '/menu.html';
        const slug = decodeURIComponent(cardEl.dataset.slug || '');
        const size = cardEl.dataset.selectedSize || '';
        const qtyInput = cardEl.querySelector('.input-qty-value');
        const qty = qtyInput ? parseInt(qtyInput.value, 10) : 1;
        const params = new URLSearchParams();
        params.set('slug', slug);
        if (size) params.set('size', size);
        if (qty && qty > 1) params.set('qty', String(qty));
        return `/product.html?${params.toString()}`;
    };

    window.createProductCardHTML = createProductCardHTML;

    /**
     * 🆕👑 [رجوع صفحة المنتج المستقلة - نقل منطق مشترك]: الدالتين دول كانوا
     * قبل كده معرّفين محليًا جوه category.html بس (لخدمة نافذة التفاصيل القديمة).
     * دلوقتي معلّقين هنا على window عشان أي صفحة تانية تقدر تستخدمهم - أهم
     * حاجة product.html (الصفحة الحقيقية الجديدة)، وبرضه category.html نفسها
     * لسه محتاجاهم كـ fallback لروابط قديمة. نفس فلسفة createProductCardHTML
     * بالظبط: دالة واحدة، كل الصفحات تستخدمها، بدل نسخ متعددة ممكن تتلخبط.
     *
     * @param {HTMLElement} container - العنصر اللي هيتحقن فيه شبكة "قد يعجبك أيضاً"
     * @param {Object} currentProduct - المنتج المفتوح حالياً (بيتستبعد من القائمة)
     */
    window.boseRenderRelatedProductsInto = function(container, currentProduct) {
        if (!container || !window.BoseStoreData || !window.BoseStoreData.products) return;
        // 🎯 [اقتراحات مخصصة لكل عميلة - js/user-interest.js]: بتترتب حسب اللي هي نفسها
        // اتصفحته/ضافته للسلة/فضّلته، مش أول 8 منتجات ثابتة للكل. لو الملف مش محمّل لأي
        // سبب، بنرجع للسلوك القديم بالظبط.
        let suggestionsList;
        try {
            suggestionsList = window.BoseInterest ? window.BoseInterest.recommend(currentProduct, 8) : null;
        } catch (e) { suggestionsList = null; }
        if (!suggestionsList) {
            suggestionsList = window.BoseStoreData.products.filter(function(p) {
                return p.slug !== currentProduct.slug && !!p.isGift === !!currentProduct.isGift && !(p.customBuilderUrl && p.builderType && p.builderType !== 'standard');
            }).slice(0, 8);
        }

        if (suggestionsList.length === 0) {
            container.innerHTML = '<p style="width:100%; text-align:center; opacity:0.6; font-weight:600; padding:20px;">استكشف المزيد من المفاجآت والأصناف الفاخرة بداخل المنيو الشامل 🌸</p>';
            return;
        }
        container.innerHTML = suggestionsList.map(function(p) { return window.createProductCardHTML(p); }).join('');
    };

    /**
     * 🍧 [حل مشكلة "مش عارف يختار من خلاله" - منتجات الميكس]: بتبني أداة اختيار
     * توبينجين مختلفين لمنتج ميكس (زي قشطوطة ميكس) وتحقنها تحت الكارت التفاعلي
     * مباشرة. مصدر التوبينجات هو باقي نكهات نفس القسم، مع استبعاد منتجات العروض
     * "promo-" ومنتجات الميكس التانية وأي نكهة نفدت كميتها حالياً. العميلة لازم
     * تختار توبينجين مختلفين قبل ما زرار "أضف للسلة" (المعطّل افتراضياً) يتفعّل.
     * @param {Object} product
     * @param {HTMLElement} cardEl
     */
    window.renderBoseMixToppingPicker = function(product, cardEl) {
        const allProducts = (window.BoseStoreData && window.BoseStoreData.products) || [];
        // 🐛✅ [إصلاح - "كل النكهات في كل الأحجام مكدسة مع بعض"]: كانت التوبينجات
        // بتتفلتر بس على أساس نفس القسم (category)، من غير أي اعتبار للحجم -
        // فمنتج زي "ديسباسيتو - طاجن" (sizeKey: medium) كان بيجيب توبينجات
        // المثلث والطاجن والحجم العائلي كلهم مع بعض (نفس النكهة 3 مرات بـ3
        // أسعار مختلفة). دلوقتي لو المنتج الحالي عنده sizeKey، بنقصر التوبينجات
        // على نفس الـ sizeKey بالظبط - العميلة بتشوف بس النكهات المتوفرة في
        // الحجم اللي هي فعلاً واقفة عليه. لو المنتج مالوش sizeKey أصلاً (قسم
        // تاني من غير نظام أحجام)، السلوك القديم فاضل زي ما هو (من غير فلترة حجم).
        const currentSizeKey = product.options && product.options.sizeKey;
        const pool = allProducts.filter(function (p) {
            return p.category === product.category &&
                !!p.isGift === !!product.isGift &&
                p.slug !== product.slug &&
                !String(p.id).startsWith('promo-') &&
                !(p.options && p.options.mixFlavor === true) &&
                p.isAvailable !== false &&
                (!currentSizeKey || (p.options && p.options.sizeKey === currentSizeKey));
        });

        // 🍧 مفيش توبينجات كفاية للاختيار منها حالياً - بنسيب الكارت زي ما هو
        // (زرار الإضافة هيفضل معطّل، وده أهون من أداة مكسورة).
        if (pool.length < 2) return;

        const pickerRoot = document.createElement('div');
        pickerRoot.className = 'bose-mix-picker-wrapper';
        pickerRoot.innerHTML =
            '<label class="bose-mix-picker-title">' +
            '<i class="fas fa-layer-group" style="color:var(--bose-pink);"></i> اختاري توبينجاتك (لازم تختاري اتنين مختلفين)</label>' +
            '<div class="bose-mix-picker-subtitle">التوبينج الأول</div>' +
            '<div class="bose-mix-chip-row" id="bose-mix-picker-a"></div>' +
            '<div class="bose-mix-picker-subtitle">التوبينج الثاني</div>' +
            '<div class="bose-mix-chip-row" id="bose-mix-picker-b"></div>';

        cardEl.insertAdjacentElement('afterend', pickerRoot);

        // 🍧 حالة الاختيار الحالية مخزّنة على الكارت نفسه - window.handleBoseMixAddToCartClick
        // (فوق في نفس الملف) بيقرأها من هنا وقت الإضافة الفعلية للسلة.
        cardEl._boseMixSelection = { mixToppingASlug: null, mixToppingBSlug: null, mixToppingAName: '', mixToppingBName: '' };

        function renderPickerCards(containerId, currentSlug, otherSlug, onPick) {
            const container = pickerRoot.querySelector('#' + containerId);
            container.innerHTML = pool.map(function (top) {
                return '<div class="bose-mix-chip' + (top.slug === currentSlug ? ' selected' : '') + '"' +
                    ' data-slug="' + top.slug + '"' +
                    ' style="' + (top.slug === otherSlug ? 'opacity:0.35;' : '') + '">' +
                    '<span class="bose-mix-chip-name">' + window.escapeBoseHTML(top.flavorName || top.title) + '</span>' +
                    '<span class="bose-mix-chip-price">' + Math.round(top.price) + ' جنيه</span>' +
                    '</div>';
            }).join('');
            container.querySelectorAll('.bose-mix-chip').forEach(function (card) {
                card.addEventListener('click', function () {
                    if (this.dataset.slug === otherSlug) {
                        if (typeof window.showBoseGlobalToast === 'function') {
                            window.showBoseGlobalToast('مينفعش تختاري نفس التوبينج مرتين - اختاري توبينج مختلف للنص التاني 🍧', { type: 'warning' });
                        }
                        return;
                    }
                    onPick(this.dataset.slug);
                });
            });
        }

        function refreshBothPickers() {
            const sel = cardEl._boseMixSelection;
            renderPickerCards('bose-mix-picker-a', sel.mixToppingASlug, sel.mixToppingBSlug, function (slug) {
                sel.mixToppingASlug = slug;
                const t = pool.find(function (p) { return p.slug === slug; });
                sel.mixToppingAName = t ? (t.flavorName || t.title) : '';
                onMixSelectionChange();
            });
            renderPickerCards('bose-mix-picker-b', sel.mixToppingBSlug, sel.mixToppingASlug, function (slug) {
                sel.mixToppingBSlug = slug;
                const t = pool.find(function (p) { return p.slug === slug; });
                sel.mixToppingBName = t ? (t.flavorName || t.title) : '';
                onMixSelectionChange();
            });
        }

        function onMixSelectionChange() {
            refreshBothPickers();
            const sel = cardEl._boseMixSelection;
            const bothSelected = sel.mixToppingASlug && sel.mixToppingBSlug;
            const btn = cardEl.querySelector('.btn-add-to-cart-mix');
            const priceDisplay = cardEl.querySelector('.product-card-price');
            const flavorNode = cardEl.querySelector('.product-card-flavor-name');

            if (bothSelected) {
                const unitPrice = window.calculateProductFinalPrice(product, {
                    mixToppingASlug: sel.mixToppingASlug,
                    mixToppingBSlug: sel.mixToppingBSlug
                });
                if (priceDisplay) {
                    const priceSpan = priceDisplay.querySelector('span');
                    if (priceSpan) priceSpan.textContent = Math.round(unitPrice) + ' جنيه';
                }
                if (flavorNode) flavorNode.textContent = sel.mixToppingAName + ' + ' + sel.mixToppingBName;
                if (btn) {
                    btn.disabled = false;
                    btn.style.opacity = '';
                    btn.style.cursor = '';
                    btn.innerHTML = '<i class="fa-solid fa-basket-shopping"></i> اضافة للسلة';
                }
            } else {
                if (flavorNode) flavorNode.textContent = product.flavorName || '';
                if (btn) {
                    btn.disabled = true;
                    btn.style.opacity = '0.6';
                    btn.style.cursor = 'not-allowed';
                    btn.innerHTML = '<i class="fa-solid fa-layer-group"></i> اختاري توبينجاتك تحت أولاً';
                }
            }
        }

        refreshBothPickers();
    };

    // 🛡️ [تصليب CSP - إزالة كل onclick المضمّنة من كارت المنتج الموحد]: كارت
    // المنتج (createProductCardHTML) كان بيبني كل تفاعلاته (فتح التفاصيل/قلب
    // المفضلة/تغيير الحجم/+ -/إضافة للسلة) بـ onclick مضمّن جوه الـ HTML string
    // نفسه. ده بيتعارض مع أي CSP بيمنع 'unsafe-inline' في script-src (هيتمنع
    // صامت في الإنتاج). الحل: مستمع واحد مفوّض (event delegation) على الصفحة
    // كلها، بيتصرف بالظبط زي كل onclick القديمة - نفس الترتيب ونفس الاستثناءات.
    document.addEventListener("click", function (e) {
        // 1) زرار قلب المفضلة
        const favBtn = e.target.closest(".bose-fav-btn[data-fav-id]");
        if (favBtn) {
            e.stopPropagation();
            if (window.toggleBoseFavorite) window.toggleBoseFavorite(favBtn.dataset.favId, favBtn);
            return;
        }

        // 2) زرار "اظهار المزيد" (وصف الكارت الطويل)
        const descToggleBtn = e.target.closest(".bose-desc-toggle-btn");
        if (descToggleBtn) {
            e.stopPropagation();
            window.toggleBoseCardDesc(descToggleBtn);
            return;
        }

        // 3) تبويب اختيار الحجم المصغر جوه الكارت
        const sizePill = e.target.closest(".bose-card-size-pill[data-size-key]");
        if (sizePill) {
            e.stopPropagation();
            const sizeCard = sizePill.closest(".product-card-unified");
            if (sizeCard) window.handleBoseCardSizeChange(sizePill, sizeCard.dataset.id);
            return;
        }

        // 3.5) اختيار الحشو (السينابون) جوه الكارت
        const fillingOpt = e.target.closest(".bose-filling-option[data-filling]");
        if (fillingOpt) {
            e.stopPropagation();
            const fillingCard = fillingOpt.closest(".product-card-unified");
            if (fillingCard) {
                fillingCard.querySelectorAll(".bose-filling-option").forEach((o) => o.classList.remove("is-selected"));
                fillingOpt.classList.add("is-selected");
                const radio = fillingOpt.querySelector('input[type="radio"]');
                if (radio) radio.checked = true;
                fillingCard.dataset.selectedFilling = fillingOpt.dataset.filling || "";
            }
            return;
        }

        // 4) زرار "إضافة للسلة" لمنتج الميكس (وضع التفاصيل) - مفعّل بس بعد ما
        //    العميلة تختار توبينجين مختلفين فعلاً من أداة الاختيار
        const mixAddBtn = e.target.closest(".btn-add-to-cart-mix:not([disabled])");
        if (mixAddBtn) {
            const mixCard = mixAddBtn.closest(".product-card-unified");
            if (mixCard) window.handleBoseMixAddToCartClick(mixAddBtn, mixCard.dataset.id);
            return;
        }

        // 5) زرار "إضافة للسلة" العادي - مستثنى هنا كارت الميكس/المحاكي المبسّط
        //    (عندهم data-nav-url وبيودّوا لصفحة التفاصيل مش إضافة مباشرة)
        const addBtn = e.target.closest(".btn-add-to-cart:not([disabled])");
        if (addBtn && !addBtn.closest("[data-nav-url]")) {
            const addCard = addBtn.closest(".product-card-unified");
            if (addCard) window.handleBoseDirectAddToCart(addBtn, addCard.dataset.id);
            return;
        }

        // 6) أزرار +/- عداد الكمية
        const qtyPlus = e.target.closest(".btn-qty-plus");
        if (qtyPlus) { window.handleBoseCardQtyChange(qtyPlus, 1); return; }
        const qtyMinus = e.target.closest(".btn-qty-minus");
        if (qtyMinus) { window.handleBoseCardQtyChange(qtyMinus, -1); return; }

        // 7) كارت الميكس/المحاكي المبسّط - أي ضغطة (غير الاستثناءات فوق) بتودّي
        //    لنفس الرابط المسجل عليه (صفحة التفاصيل أو المحاكي المخصص)
        const navCard = e.target.closest("[data-nav-url]");
        if (navCard) {
            window.location.href = navCard.dataset.navUrl;
            return;
        }

        // 8) الكارت الموحد القياسي - أي ضغطة على مساحة فاضية توديه لتفاصيل
        //    المنتج، إلا لو كانت جوه عداد الكمية/كروت الحجم/زرار الإضافة/المفضلة
        //    (نفس الاستثناءات اللي كانت في الـ onclick الأصلي بالظبط)
        const standardCard = e.target.closest(".product-card-unified");
        if (standardCard) {
            // 🛡️ [إصلاح - اختيار النكهة كان بيعمل ريفرش]: كارت صفحة المنتج نفسها
            // مينفعش يودّي لصفحة المنتج؛ كان أي ضغطة على زرار نكهة/خانة الحساسية/صورة
            // بتعيد تحميل الصفحة وتمسح الاختيار. (كروت المقترحات تحت بره العنصر ده فشغالة زي ما هي)
            if (standardCard.closest("#bose-product-page-root")) return;

            if (
                e.target.closest(".product-card-qty-wrapper") ||
                e.target.closest(".btn-add-to-cart") ||
                e.target.closest(".bose-card-size-tabs") ||
                e.target.closest(".bose-filling-picker") ||
                e.target.closest(".bose-fav-btn")
            ) return;
            window.location.href = window.buildBoseProductDetailUrl(standardCard);
        }
    });

    /**
     * 📏 [إصلاح - كارت وصف طويل بيكسر ارتفاع الصف]: النص الأصلي (flavorDesc)
     * بيفضل موجود كامل زي ما هو في الـHTML (مفيش تقصير فعلي للنص)، لكن بصرياً
     * مقصوص لـ3 أسطر بس بـCSS (line-clamp). زرار "اظهار المزيد/اظهار أقل"
     * ده بيبدّل كلاس bose-desc-expanded على فقرة الوصف عشان يوريها كاملة أو
     * يرجعها مقصوصة. مستخدم من كل كروت المنتج (core-engine.js + category.html).
     * @param {HTMLElement} btn
     */
    window.toggleBoseCardDesc = function(btn) {
        if (!btn) return;
        // 🛡️ [يدعم أكتر من شكل كارت]: كارت core-engine.js الفقرة والزرار جنب
        // بعض مباشرة (previousElementSibling كافي)، لكن كارت category.html
        // الفقرة جوه <a> لف حواليها والزرار بره الـ<a> - فبندوّر جوه أقرب
        // حاوية كارت معروفة (product-card-unified / product-card / بطاقة
        // المحاكي) عن أول ‎.product-card-desc بدل الاعتماد على ترتيب الأشقاء.
        const cardWrap = btn.closest('.product-card-unified, .product-card, .bose-builder-master-card') || btn.parentElement;
        const desc = cardWrap ? cardWrap.querySelector('.product-card-desc') : null;
        if (!desc || !desc.classList || !desc.classList.contains('product-card-desc')) return;
        const expanded = desc.classList.toggle('bose-desc-expanded');
        btn.textContent = expanded ? 'اظهار أقل' : 'اظهار المزيد';
        btn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    };

    /**
     * زرار "اظهار المزيد" لازم يظهر بس لو النص فعلاً مقصوص (أطول من 3 أسطر) -
     * مش كل الأوصاف طويلة كده، فمفيش داعي نوري زرار فاضي المعنى على كارت
     * وصفه أصلاً قصير وماخدش أكتر من سطرين. بنتأكد بقياس فعلي (scrollHeight
     * أكبر من clientHeight) بعد ما المتصفح يحسب التخطيط فعلياً.
     * @param {HTMLElement} descEl
     */
    function checkBoseDescOverflow(descEl) {
        // 🛡️ نفس منطق البحث في toggleBoseCardDesc: الزرار مش دايماً الشقيق
        // المباشر التالي (كارت category.html بيلف الفقرة جوه <a>)، فبندوّر
        // جوه أقرب حاوية كارت معروفة عن الزرار المناظر لنفس الوصف.
        const cardWrap = descEl.closest('.product-card-unified, .product-card, .bose-builder-master-card') || descEl.parentElement;
        const btn = cardWrap ? cardWrap.querySelector('.bose-desc-toggle-btn') : null;
        if (!btn) return;
        // لو العميل فاتح الوصف بالفعل (bose-desc-expanded)، سيبي الزرار زي ما هو
        if (descEl.classList.contains('bose-desc-expanded')) return;
        const isOverflowing = descEl.scrollHeight > descEl.clientHeight + 1;
        btn.hidden = !isOverflowing;
    }

    /**
     * مراقب واحد بيغطي كل الموقع (بدل ما كل صفحة/دالة رندر تستدعي فحص يدوي):
     * أي كارت منتج جديد بيتضاف لأي مكان في الصفحة (رئيسية/عروض/فئة/سلة/
     * مقترحات...) بيتفحص وصفه تلقائياً فور إضافته. بيشتغل مرة واحدة بس لكل
     * صفحة (window.__boseDescObserverInit) عشان ميتسجلش أكتر من observer.
     */
    function initBoseDescToggleObserver() {
        if (window.__boseDescObserverInit) return;
        window.__boseDescObserverInit = true;

        const scanNode = (node, toCheck) => {
            if (!node || node.nodeType !== 1) return;
            if (node.classList && node.classList.contains('product-card-desc')) toCheck.push(node);
            if (node.querySelectorAll) node.querySelectorAll('.product-card-desc').forEach(d => toCheck.push(d));
        };

        const observer = new MutationObserver((mutations) => {
            const toCheck = [];
            mutations.forEach(m => m.addedNodes.forEach(node => scanNode(node, toCheck)));
            if (toCheck.length) {
                requestAnimationFrame(() => toCheck.forEach(checkBoseDescOverflow));
            }
        });
        observer.observe(document.body, { childList: true, subtree: true });

        // لما عرض الشاشة يتغيّر (تدوير الموبايل، تغيير حجم نافذة الديسكتوب)،
        // عدد الأسطر اللي بتتقص عندها ممكن يتغيّر، فبنعيد فحص كل الأوصاف
        // الظاهرة حالياً (بدون إعادة توسيعها لو كانت مفتوحة بالفعل).
        let resizeTimer = null;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                document.querySelectorAll('.product-card-desc').forEach(checkBoseDescOverflow);
            }, 200);
        });
    }
    initBoseDescToggleObserver();

    /**
     * @param {HTMLElement} buttonElement
     * @param {number} direction
     */
    window.handleBoseCardQtyChange = function(buttonElement, direction) {
        const qtyContainer = buttonElement.closest('.product-card-qty-wrapper');
        const cardContainer = buttonElement.closest('.product-card-unified');
        if (!qtyContainer || !cardContainer) return;

        /** @type {HTMLInputElement|null} */
        const qtyInput = qtyContainer.querySelector('.input-qty-value');
        const priceDisplay = cardContainer.querySelector('.product-card-price');
        if (!qtyInput || !priceDisplay) return;

        let currentQty = parseInt(qtyInput.value, 10) || 1;
        currentQty += direction;
        if (currentQty < 1) currentQty = 1;
        qtyInput.value = String(currentQty);

        const basePrice = parseFloat(priceDisplay.getAttribute('data-base-price') || '0') || 0;
        priceDisplay.textContent = `${Math.round(basePrice * currentQty)} جنيه`;
    };


    /**
     * @param {number} basePrice
     * @param {string} applyOnContext
     * @returns {number}
     */
    window.calculateBosePrice = function(basePrice, applyOnContext = "menu-only") {
        if (!window.BoseStoreData) return basePrice;
        const rule = window.BoseStoreData.store.priceIncrease;
        if (rule && rule.enabled && (rule.applyOn === "all" || rule.applyOn === applyOnContext)) {
            return parseFloat((basePrice * (1 + (rule.percent / 100))).toFixed(4));
        }
        return basePrice;
    };

    /**
     * @param {Object} product
     * @param {Object} selectedOptions
     * @returns {number}
     */
    window.calculateProductFinalPrice = function(product, selectedOptions) {
        const opts = selectedOptions || {};
        let price = 0;
        
        if (product) {
            // 🎁 [بطاقة هدية بمبلغ حر]: مفيش تسعير عادي هنا - السعر هو المبلغ اللي
            // العميل كتبه بنفسه، محصور بين الحد الأدنى والأقصى المحفوظين في
            // options الخاصة بالمنتج. الحصر هنا للتجربة/العرض بس - الفحص الملزم
            // الحقيقي بيحصل تاني في create_order_with_items على السيرفر.
            price = product.price || product.basePrice || 0;

            // 🍧 [حل مشكلة "مش عارف يختار من خلاله" - سعر منتجات الميكس]: قررت
            // صاحبة المتجر إن سعر الميكس يتغير حسب التوبينجين المختارين فعلاً (مش
            // سعر ثابت)، فالسعر النهائي = متوسط سعر التوبينجين نفسهم (كل توبينج هو
            // منتج/نكهة حقيقية موجودة أصلاً بسعرها الخاص). بندوّر عليهم في نفس مصفوفة
            // المنتجات المحمّلة أصلاً (window.BoseStoreData.products) بدل أي نداء
            // شبكة إضافي. لو المنتج عنده أحجام (زي مثلث/طاجن/كبير)، بناخد سعر نفس
            // الحجم المختار من كل توبينج لو موجود، وإلا سعره الأساسي. لو لسه محددش
            // توبينجين (زي وقت عرض الكارت في الفئة/الرئيسية قبل ما تدخل صفحة المنتج)،
            // بيفضل يعرض سعر المنتج الأساسي المسجل من لوحة التحكم كـ"يبدأ من".
            if (product.options && product.options.mixFlavor === true && opts.mixToppingASlug && opts.mixToppingBSlug) {
                const allProducts = (window.BoseStoreData && window.BoseStoreData.products) || [];
                const toppingA = allProducts.find((/** @type {any} */ p) => p.slug === opts.mixToppingASlug);
                const toppingB = allProducts.find((/** @type {any} */ p) => p.slug === opts.mixToppingBSlug);
                const priceOfTopping = (/** @type {any} */ topping) => {
                    if (!topping) return null;
                    if (topping.prices && opts.size && topping.prices[opts.size] !== undefined) return parseFloat(topping.prices[opts.size]) || 0;
                    return topping.price || topping.basePrice || 0;
                };
                const priceA = priceOfTopping(toppingA);
                const priceB = priceOfTopping(toppingB);
                if (priceA !== null && priceB !== null) {
                    return window.calculateBosePrice((priceA + priceB) / 2, "menu-only");
                }
            }
            // 🚨🚨 [إصلاح جذري حرج - العروض بتلغي نفسها]: عمود "prices" (الخاص
            // بالأحجام) ممكن يفضل فيه القيمة القديمة قبل الخصم غلط في البيانات
            // (حصل فعلاً مع منتج "جاتوه كلاسيك" سابقاً) - فأي مكان بيمرر "size"
            // كان بيلغي الخصم تماماً ويرجّع السعر القديم. الحل: نستخدم قيمة الحجم
            // بس لو المقاسات فعلاً مختلفة عن بعضها (يعني المنتج multi-size حقيقي)،
            // وإلا نفضل معتمدين على product.price الصحيح المحدث بعد أي خصم.
            if (product.prices && opts.size) {
                const sizeValues = Object.values(product.prices);
                const hasRealSizeVariation = new Set(sizeValues).size > 1;
                if (hasRealSizeVariation) {
                    price = product.prices[opts.size] || price;
                }
            }
            const selectedPrinting = opts.printing || opts.printingType || 'none';
            if (selectedPrinting && selectedPrinting !== 'none') {
                let printingFee = 0;
                if (product.customizationOptions && product.customizationOptions.printing) {
                    const printOptions = product.customizationOptions.printing.options;
                    if (Array.isArray(printOptions)) {
                        const printingOpt = printOptions.find((/** @type {any} */ opt) => opt.id === selectedPrinting || opt.type === selectedPrinting);
                        if (printingOpt) printingFee = printingOpt.price;
                    }
                }
                if (printingFee === 0) {
                    if (selectedPrinting === 'edible' || selectedPrinting === 'printable-edible' || selectedPrinting === 'صورة_صالحة_للأكل') {
                        printingFee = 60;
                    } else if (selectedPrinting === 'non-edible' || selectedPrinting === 'printable-non-edible' || selectedPrinting === 'صورة_غير_صالحة_للأكل') {
                        printingFee = 15;
                    }
                }
                price += printingFee;
            }
        }
        // 🍰 [نسبة النكهة الأغلى - بيستاشيو]: سعر الدستة/البولة بيتقسم على عدد النكهات المختارة،
        // والنسبة (options.flavorSurcharge) بتتضاف على نصيب النكهة الأغلى بس. نفس الحساب بالظبط في السيرفر.
        const surcharge = product && product.options && product.options.flavorSurcharge;
        const pickedForPrice = Array.isArray(opts.flavors) ? opts.flavors : [];
        if (surcharge && typeof surcharge === 'object' && pickedForPrice.length) {
            let surchargePct = 0;
            pickedForPrice.forEach((/** @type {any} */ f) => { surchargePct += parseFloat(surcharge[String(f).trim()]) || 0; });
            price = Math.round(price * (1 + (surchargePct / 100) / pickedForPrice.length));
        }
        return window.calculateBosePrice(price, "menu-only");
    };

    /**
     * @param {number|string} persons
     * @param {Object} options
     * @returns {number}
     */
    window.calculateCustomCakePrice = function(persons, options = {}) {
        const config = window.BoseStoreData?.cakeBuilder;
        const safePersons = parseInt(String(persons), 10) || (config ? config.persons.minimum : 10) || 10;
        let price = (config ? config.basePrice : 580) || 580;
        const minPersons = (config ? config.persons.minimum : 10) || 10;
        const pricePerPerson = (config ? config.pricePerPerson : 145) || 145; 
        const extraPersons = Math.max(0, safePersons - minPersons);
        price += extraPersons * pricePerPerson;
        
        const selectedPrinting = options.printingType || options.printing || 'none';
        if (selectedPrinting && selectedPrinting !== 'none') {
            let printingFee = 0;
            if (config && config.printingOptions) {
                const printOpt = config.printingOptions.find((/** @type {any} */ opt) => opt.id === selectedPrinting);
                if (printOpt) printingFee = printOpt.price;
            }
            if (printingFee === 0) {
                printingFee = (selectedPrinting === 'edible' || selectedPrinting === 'صورة_صالحة_للأكل') ? 60 : 15;
            }
            price += printingFee;
        }
        if (options.wrappingPrice) price += parseFloat(options.wrappingPrice) || 0;
        // 🐛💳 [إصلاح جذري - سعر كارت الإهداء كان بيختفي من الإجمالي]: الحارس المركزي
        // هنا (المستخدم فعلياً وقت الإضافة للسلة) كان بيتجاهل خيار hasGiftCard تماماً
        // رغم إنه بيتبعت له من محاكي التورت، وده عكس calculateCustomFlowerPrice اللي
        // بيضيف giftCardPrice بشكل صحيح - فكانت العميلة بتشوف سطر "+30 جنيه" في
        // ملخص الطلب لكن الإجمالي الفعلي المحسوب والمخزن في السلة معندوش ده الفرق،
        // يعني بتتحاسب أقل من سعر طلبها الحقيقي بـ30 جنيه في كل مرة تختار الكارت.
        if (options.hasGiftCard) {
            const giftCardPrice = parseFloat(config?.giftCard?.price) || 30;
            price += giftCardPrice;
        }
        // 💰🛡️ [إصلاح جذري - سياسة زيادة الأسعار الموسمية]: قبل كده كان بيتبعت
        // "menu-only" ثابتة هنا رغم إن التورت المخصص مش "منتج عادي" - فكان
        // اختيار "المنتجات العادية فقط" في الإعدادات بيطبّق الزيادة على
        // التورت المخصص كمان بالغلط. دلوقتي بيتبعت السياق الحقيقي "builder"
        // اللي بيتطابق مع نفس المنطق المطبّق في create_order_with_items على
        // القاعدة (الزيادة على المحاكيات بس لو applyOn = "all").
        return window.calculateBosePrice(price, "builder");
    };

    /**
     * @param {number|string} flowerCount
     * @param {Object} options
     * @returns {number}
     */
    window.calculateCustomFlowerPrice = function(flowerCount, options = {}) {
        // 🧮 [توحيد مصدر الأسعار - المرحلة 3]: القراءة من window.BoseStoreData.flowerBuilder
        // بدل الأرقام المكتوبة يدوياً، عشان أي تعديل مستقبلي على السعر من قاعدة البيانات
        // ينعكس فعلياً على الموقع. القيم بعد "||" هي نفس الأرقام القديمة تماماً كقيمة
        // احتياطية فقط لو الحقل مفقود من الـ JSON لأي سبب - نفس القيم المستخدمة حرفياً
        // في flower-engine.js لضمان تطابق سعر المحاكي مع سعر الحارس المركزي بالمليم.
        const fbConfig = window.BoseStoreData?.flowerBuilder || {};
        const basePrice = parseFloat(fbConfig.basePrice) || 400;
        const baseFlowers = parseInt(fbConfig.baseFlowers, 10) || 15;
        const extraFlowerPrice = parseFloat(fbConfig.extraFlowerPrice) || 35;
        const photoPrintPrice = parseFloat(fbConfig.photoPrintPrice) || 15;
        // 💰👑 [توحيد سعر كارت الإهداء مع محاكي التورت]: القيمة الاحتياطية هنا كانت
        // 20 وبقت 30 - نفس التعديل المطبق في flowerConfig.giftCardPrice بملف
        // flower-engine.js، عشان الحارس المركزي هنا (اللي بيتأكد من السعر وقت
        // الإضافة للسلة والتشيك أوت) يفضل مطابق تماماً للسعر المعروض للعميل.
        const giftCardPrice = parseFloat(fbConfig.giftCardPrice) || 30;
        // 💰👑 [حقل رسمي لسعر شريط الستان المطبوع]: satinRibbonPrice بقى بيتقرا من
        // flowerBuilder.satinRibbonPrice (لوحة التحكم) بدل القيمة الثابتة 50 -
        // نفس التعديل في flowerConfig.satinRibbonPrice بملف flower-engine.js
        // عشان الحارس المركزي هنا يفضل مطابق تماماً لسعر المحاكي المعروض للعميل.
        const satinRibbonPrice = parseFloat(fbConfig.satinRibbonPrice) || 50;

        // 🐛💰👑 [إصلاح جذري - أنواع الورد ذات السعر الثابت كانت بتتحاسب غلط هنا]:
        // من لما محاكي الورد بقى بيسمح للأدمن يضيف نوع باقة جديد بسعر ثابت
        // (usesFlowerCount: false، زي "بوكيه فراشات" أو "بوكيه صور") - flower-engine.js
        // بيحسب سعره صح فعلاً (بيستخدم السعر الثابت المسجل للنوع)، لكن الحارس
        // المركزي هنا كان لسه بيتجاهل نوع الباقة تماماً ويحسب دايماً بمعادلة "سعر
        // أساسي + سعر الوردة الإضافية" - يعني أي طلب بنوع باقة ثابت السعر كان سعره
        // النهائي المسجل فعلياً في السلة/الطلب يختلف تماماً عن السعر اللي شافته
        // وقبلته العميلة في المحاكي. دلوقتي بيدور على نوع الباقة (options.flowerType)
        // في نفس قائمة fbConfig.flowerTypes، وبيحترم usesFlowerCount زي flower-engine.js
        // بالحرف.
        const flowerTypesList = Array.isArray(fbConfig.flowerTypes) ? fbConfig.flowerTypes : [];
        const selectedType = options.flowerType ? flowerTypesList.find((t) => t && t.id === options.flowerType) : null;
        const usesFlowerCount = !selectedType || selectedType.usesFlowerCount !== false;

        const safeFlowerCount = parseInt(String(flowerCount), 10) || baseFlowers;
        const extraFlowers = Math.max(0, safeFlowerCount - baseFlowers);
        let servicePrice;
        if (usesFlowerCount) {
            servicePrice = basePrice + (extraFlowers * extraFlowerPrice);
        } else {
            servicePrice = (selectedType && selectedType.price > 0) ? parseFloat(selectedType.price) : basePrice;
        }
        if (options.hasSatinRibbon) servicePrice += satinRibbonPrice; 
        const safePhotoCount = parseInt(options.photoCount, 10) || 0;
        if (options.hasPhotos && safePhotoCount > 0) servicePrice += safePhotoCount * photoPrintPrice; 
        if (options.hasGiftCard) servicePrice += giftCardPrice; 
        // 💰🛡️ [إصلاح جذري - نفس إصلاح calculateCustomCakePrice]: الورد المخصص
        // مش "منتج عادي" برضه، فبيتبعت سياق "builder" الحقيقي بدل "menu-only"
        // الثابتة، متطابق مع منطق create_order_with_items على القاعدة.
        const finalServicePrice = window.calculateBosePrice(servicePrice, "builder");
        
        const safeCashAmount = parseFloat(options.cashAmount) || 0;
        const safeChocolateBudget = parseFloat(options.chocolateBudget) || 0;
        return finalServicePrice + safeCashAmount + safeChocolateBudget;
    };

    /**
     * 🧁 [أقل كمية للحجز + اختيار الحشو لكل فئة - سبتمبر 2026]: قواعد بتتحدد من
     * لوحة التحكم (الفئات) وبتتخزن في جدول categories:
     *  - min_order_qty: أقل عدد قطع للحجز من الفئة (مجموع كل نكهاتها مع بعض)
     *  - filling_options: مصفوفة خيارات حشو (زي ["قرفة","شوكولاتة"]) بتظهر على كارت المنتج
     * وعلى المنتج نفسه (options.piecesPerUnit): عدد القطع في الوحدة الواحدة
     * (بوكس 6 قطع = 6) عشان البوكس يتحسب صح ضد الحد الأدنى.
     * الحماية الملزمة الحقيقية على السيرفر (create_order_with_items) - دي للتجربة بس.
     * @param {string} categoryId
     * @returns {{minQty:number, fillings:string[], title:string}}
     */
    window.getBoseCategoryOrderRules = function(categoryId) {
        const cats = (window.BoseStoreData && Array.isArray(window.BoseStoreData.categories)) ? window.BoseStoreData.categories : [];
        const cat = cats.find((/** @type {any} */ c) => c && c.id === categoryId);
        if (!cat) return { minQty: 0, fillings: [], title: '' };
        let min = parseInt(cat.min_order_qty, 10) || 0;
        // 🎁 [عروض الكمية]: لو فيه عرض شغال حاليًا على الفئة دي ومفعّل عليه "يخفّض الحد الأدنى"،
        // الحد الأدنى بينزل لأقل عدد قطع يبدأ عنده أي عرض (نفس معادلة bose_effective_min_qty في السيرفر).
        if (min > 1 && typeof window.getBoseActiveQuantityPromos === 'function') {
            window.getBoseActiveQuantityPromos().forEach((/** @type {any} */ r) => {
                if (r.lowers_min_order && r.scope_type === 'category' && Array.isArray(r.scope_ids)
                    && r.scope_ids.indexOf(categoryId) !== -1) {
                    const mp = parseInt(r.min_pieces, 10) || 0;
                    if (mp > 0 && mp < min) min = mp;
                }
            });
        }
        const fillings = Array.isArray(cat.filling_options)
            ? cat.filling_options.map((/** @type {any} */ f) => String(f == null ? '' : f).trim()).filter(Boolean)
            : [];
        return { minQty: min > 1 ? min : 0, fillings: fillings, title: cat.title || '' };
    };

    /**
     * @param {any} product
     * @returns {number}
     */
    window.getBoseProductPiecesPerUnit = function(product) {
        const opts = product && product.options;
        const n = (opts && !Array.isArray(opts) && typeof opts === 'object') ? parseInt(opts.piecesPerUnit, 10) : 0;
        return n > 0 ? n : 1;
    };

    /**
     * بتحسب لكل فئة ليها حد أدنى وموجود منها حاجة في السلة: عدد القطع الحالي
     * (كمية × قطع الوحدة) وكام ناقص. التورت/الورد المخصص وبطاقات الهدية مستثناة.
     * @param {Array} cart
     * @returns {Array<{categoryId:string,title:string,minQty:number,pieces:number,missing:number,ok:boolean}>}
     */
    window.getBoseCartMinQtyStatus = function(cart) {
        if (!Array.isArray(cart) || !window.BoseStoreData || !Array.isArray(window.BoseStoreData.products)) return [];
        /** @type {Record<string, any>} */
        const totals = {};
        cart.forEach((/** @type {any} */ item) => {
            if (!item) return;
            if (item.type === 'custom-cake' || item.type === 'custom-flower' || item.type === 'mini-cake' || item.type === 'gift-card') return;
            const product = window.BoseStoreData.products.find((/** @type {any} */ p) => p.slug === item.productSlug);
            if (!product) return;
            const rules = window.getBoseCategoryOrderRules(product.category);
            if (!rules.minQty) return;
            const qty = parseInt(item.quantity, 10) || 0;
            if (!totals[product.category]) {
                totals[product.category] = { categoryId: product.category, title: rules.title, minQty: rules.minQty, pieces: 0 };
            }
            totals[product.category].pieces += qty * window.getBoseProductPiecesPerUnit(product);
        });
        return Object.keys(totals).map((k) => {
            const t = totals[k];
            return { ...t, missing: Math.max(0, t.minQty - t.pieces), ok: t.pieces >= t.minQty };
        });
    };

    /**
     * @param {Object} product
     * @param {Object} selectedOptions
     * @param {number} quantity
     * @returns {Object|null}
     */
    window.createCartItem = function(product, selectedOptions, quantity = 1) {
        if (!product) return null;
        const opts = selectedOptions || {};
        let finalUnitPrice = 0;
        if (product.type === "custom-flower") {
            finalUnitPrice = window.calculateCustomFlowerPrice(opts.flowerCount, opts);
        } else if (product.type === "custom-cake") {
            finalUnitPrice = window.calculateCustomCakePrice(opts.persons, opts);
        } else {
            finalUnitPrice = window.calculateProductFinalPrice(product, opts);
        }
        
        const isCustomizable = product.isMiniCake ||
                             product.type === "custom-cake" || 
                             product.type === "custom-flower" || 
                             (product.options && product.options.mixFlavor === true) ||
                             (product.customizationOptions && Object.keys(opts).length > 0);
                             
        const finalId = isCustomizable ? `${product.slug}-${Date.now()}` : String(product.slug || product.id);
        // 🎁 [إصلاح - وصف نكهة خاطئ لبطاقة الهدية]: بطاقة الهدية منتج رقمي
        // مالوش أي "نكهة" أصلاً - قبل كده كانت بتقع في نفس fallback البتاع
        // المنتجات العادية ("جاهز وفريش") لأن مفيش opts.flavorName/cakeType
        // بيتبعتوا لها، فكانت تظهر في السلة/الفاتورة بوصف مربك زي "جاهز
        // وفريش" على منتج مالوش أي علاقة بالتحضير أو الطزاجة.
        let correctFlavor = (opts.flavorName || opts.cakeType || product.flavorName || product.flavor || "جاهز وفريش");
        if (correctFlavor === "none" || correctFlavor === "افتراضي") {
            correctFlavor = product.flavorName || "جاهز وفريش";
        }
        // 🧁 [اختيار الحشو - السينابون]: الحشو المختار بيتضاف لاسم النكهة نفسه عشان يظهر
        // تلقائياً في السلة/الشيك أوت/الفاتورة/لوحة الطلبات (كلهم بيعرضوا flavorName)،
        // وبيتخزن كمان لوحده في customDetails.filling كبيانات منظمة.
        const fillingLabel = (typeof opts.filling === "string") ? opts.filling.trim() : "";
        if (fillingLabel) correctFlavor = `${correctFlavor} • حشو ${fillingLabel}`;
        // 🍓 [نكهات الميني تورتة]: النكهة/النكهتين المختارين بيتضافوا لاسم النكهة نفسه (بيظهروا في السلة والفاتورة ولوحة الطلبات).
        const pickedFlavors = Array.isArray(opts.flavors) ? opts.flavors.map((/** @type {any} */ f) => String(f).trim()).filter(Boolean) : [];
        if (pickedFlavors.length) correctFlavor = `${correctFlavor} • النكهة: ${pickedFlavors.join(' + ')}`;
        // 🧁 [نوع الكيك داخل الدستة]: الاختيار بيظهر في السلة/الفاتورة/لوحة الطلبات كجزء من اسم النكهة.
        const isFlavorChoiceItem = !!(product.options && product.options.flavorChoice === true);
        if (isFlavorChoiceItem && opts.size) correctFlavor = `${correctFlavor} • نوع الكيك: ${opts.size}`;

        return {
            id: finalId,
            productSlug: product.slug,
            title: product.title,
            flavorName: correctFlavor,
            basePrice: parseFloat((product.price || product.basePrice || 0).toFixed(4)),
            finalPrice: parseFloat(finalUnitPrice.toFixed(4)),
            quantity: parseInt(String(quantity), 10) || 1,
            image: (product.images && product.images[0]) || product.image || "/images/logo-512.png",
            // 🎁 [بطاقة هدية بمبلغ حر]: item_type = "gift-card" هو اللي بيخلي
            // create_order_with_items على السيرفر يعامل السطر ده كمبلغ حر
            // (يتحقق منه ضد الحد الأدنى/الأقصى) بدل ما يدور عليه في جدول
            // المنتجات بسعر ثابت، وهو نفسه اللي بيخلي واجهة السلة/الشيكاوت
            // تستثنيه من الشحن وموعد التسليم لأنه منتج رقمي بالكامل.
            type: (product.type || (product.isMiniCake ? "mini-cake" : "standard")),
            customDetails: {
                cakeType: opts.cakeType || opts.cakeFlavor || "فانيليا",
                shape: opts.shape || "circle",
                persons: parseInt(opts.persons, 10) || (product.isMiniCake ? 2 : 0),
                printingType: opts.printingType || opts.printing || "none",
                customMessage: opts.customMessage || "",
                allergyNote: opts.allergyNote || "",
                // 🐛 [إصلاح خلل موجود من قبل]: isGift وoccasionLabel كانا بيترسلوا من
                // محاكي التورت جوه customOptions لكن معندهمش أي سطر هنا كانوا بيتقروا
                // منه - يعني كانوا بيتمسحوا بصمت ومحدش كان بيشوفهم في السلة ولا فاتورة
                // الواتساب، رغم إن العميلة فعلاً بتختارهم/بتكتبهم.
                isGift: !!opts.isGift,
                occasionLabel: opts.occasionLabel || "",
                flowerType: opts.flowerType || "none",
                flowerCount: parseInt(opts.flowerCount, 10) || 0,
                cashAmount: parseFloat(opts.cashAmount) || 0,
                // 💵👑 [تصليح فاتورة الكاش - فئة الأوراق النقدية]
                cashDenomination: parseFloat(opts.cashDenomination) || 0,
                hasSatinRibbon: !!opts.hasSatinRibbon,
                satinRibbonText: opts.satinRibbonText || "",
                photoCount: parseInt(opts.photoCount, 10) || 0,
                // 🛡️👑📸 [إصلاح جذري حرج - فصل الصور الشخصية عن صورة التصميم]: قبل
                // كده كانت خطوة "صور شخصية جوه الباقة" بتعيد استخدام نفس صورة
                // التصميم (item.image) من غير أي رفع حقيقي مستقل، فمكانش فيه أي
                // مكان لتخزين الصور الشخصية الحقيقية أصلاً. دلوقتي كل صورة شخصية
                // رفعتها العميلة فعلياً (راجع flower-engine.js) بتتخزن هنا كمصفوفة
                // مستقلة تماماً عن item.image (اللي فضل مخصص لصورة التصميم بس).
                personalPhotoUrls: Array.isArray(opts.personalPhotoUrls) ? opts.personalPhotoUrls.filter(u => typeof u === "string" && u.startsWith("http")) : [],
                hasChocolate: !!opts.hasChocolate,
                chocolateBudget: parseFloat(opts.chocolateBudget) || 0,
                hasGiftCard: !!opts.hasGiftCard,
                giftCardText: opts.giftCardText || "",
                // 🖼️ [تمييز نوع كل صورة]: صورة "الطباعة على السطح" وصورة "التصميم
                // المرجعي المطلوب تقريبه" مختلفتان تماماً في الغرض - بنخزنهم منفصلين
                // بدل قايمة واحدة مجهولة، عشان فاتورة الواتساب تقدر توضح لكل واحدة
                // غرضها بالظبط بدل ما تظهر كـ"صورة مرجعية" عامة غامضة.
                printImageUrl: opts.printImageUrl || "",
                replicaImageUrl: opts.replicaImageUrl || "",
                // 👑 [إصلاح جذري - كارثة الأحجام]: نخزن الحجم المختار فعلياً (لو المنتج
                // بيدعم أكتر من حجم سعر) جوه بيانات عنصر السلة، عشان يظهر بوضوح في
                // صفحة السلة وفي فاتورة الواتساب - بدل ما يختفي تماماً ويفضل السعر
                // هو الفرق الوحيد الصامت بين حجم وحجم.
                size: opts.size || null,
                // 🍰 النكهات المختارة (للسيرفر: بيحسب منها نسبة النكهة الأغلى زي بيستاشيو)
                flavors: pickedFlavors,
                sizeLabel: (opts.size && !isFlavorChoiceItem) ? (window.BOSE_SIZE_LABELS[opts.size] || opts.size) : "",
                filling: fillingLabel,
                // 🍧 [حل مشكلة "مش عارف يختار من خلاله" - منتجات الميكس]: التوبينجين
                // اللي اختارتهم العميلة فعلياً لمنتج ميكس (زي قشطوطة ميكس)، مخزّنين هنا
                // منفصلين بالإضافة لـ flavorName المدمج فوق - عشان أي عرض إداري مستقبلي
                // يقدر يستخدمهم منفصلين لو احتاج (تقارير التوبينجات الأكتر طلبًا مثلاً).
                mixToppingA: opts.mixToppingAName || "",
                mixToppingB: opts.mixToppingBName || "",
                // 🎁🖋️ [تخصيص بطاقة الهدية]: بيانات التصميم اللي اختارتها العميلة من
                // gift-card-builder.html - كلها بيانات عرض/فاتورة بس (مش بتأثر على
                // السعر، السعر بيتحسب من amount فوق زي ما هو). بتوصل فاضية لأي
                // منتج تاني عادي فمفيش أي كسر أو تأثير على باقي أنواع السلة.
                giftDesignName: opts.giftDesignName || "",
                giftOccasionLabel: opts.giftOccasionLabel || "",
                recipientName: opts.recipientName || "",
                senderName: opts.senderName || "",
                giftMessage: opts.giftMessage || "",
                giftSendOption: opts.giftSendOption || "now",
                giftScheduledSendAtLabel: opts.giftScheduledSendAtLabel || "",
                giftScheduledSendAtISO: opts.giftScheduledSendAtISO || "",
                // 🚨🎁 [إصلاح حرج - 2026-09-06]: الـtrigger الفعلي في قاعدة البيانات
                // (handle_gift_card_purchase_delivery) بيقرا custom_details بمفاتيح
                // مختلفة عن اللي فوق (اللي هي بس لعرض السلة/الفاتورة): بيتوقع
                // personalMessage / designTheme / recipientPhone بالظبط. من غيرهم
                // بيتصدر كود البطاقة في جدول gift_cards وكل بيانات التخصيص
                // (recipient_name/personal_message/design_theme/recipient_phone)
                // بتفضل NULL للأبد - زي ما حصل فعلياً مع أول بطاقة اتباعت. الحقول
                // دي إضافية بس (نفس القيم اللي فوق) عشان الـtrigger يلاقيها من غير
                // ما نلمس أي حاجة في عرض السلة/الفاتورة الحالي.
                personalMessage: opts.giftMessage || "",
                designTheme: opts.designThemeId || "",
                recipientPhone: opts.recipientPhone || ""
            }
        };
    };

    
    /**
     * @param {string} phone
     * @param {boolean} isOptional
     * @returns {boolean}
     */
    // 🚚 [نُقلت إلى js/phone-utils.js - 2026-09-19]: النسخة القديمة كانت بتشيل
    // قايمة محددة من المحارف بس وبتطابق regex على ASCII، فكانت بترفض بصمت أي رقم
    // جايّ معاه علامة اتجاه مخفية (LRM/RLM/ALM) - وده اللي بيحصل تلقائياً لما
    // أندرويد يلزق رقم من جهات الاتصال جوه صفحة عربية. التعريف الوحيد دلوقتي في
    // phone-utils.js اللي بيتحمّل قبل الملف ده في كل الصفحات.

    /**
     * @param {string} phone
     * @returns {string}
     */
    // 🚚 [نُقلت إلى js/phone-utils.js - 2026-09-19] - شوفي الملاحظة فوق.

    /**
     * @param {string} phone
     * @returns {string}
     */
    window.toInternationalWhatsappNumber = function(phone) {
        let cleaned = window.sanitizeBosePhoneNumber(phone || "");
        if (cleaned.startsWith("0")) cleaned = cleaned.substring(1);
        return "20" + cleaned;
    };

    /**
     * @param {string} phone
     * @param {string} text
     * @returns {string}
     */
    window.buildWhatsappLink = function(phone, text) {
        const intlNumber = window.toInternationalWhatsappNumber(phone);
        const encodedText = encodeURIComponent(text || "");

        // 🛡️🐛👑 [إصلاح جذري - سبب رئيسي لفشل إرسال فاتورة الواتساب]: كان هنا قبل
        // كده رابط "intent://" خاص بأندرويد بيجبر النظام يفتح تحديداً تطبيق
        // واتساب بيزنس (package=com.whatsapp.w4b) - لو العميلة عندها واتساب
        // العادي بس (الغالبية العظمى)، أندرويد المفروض "يرجع" لرابط wa.me
        // العادي (browser_fallback_url) تلقائياً، لكن ده مش مضمون خالص في كل
        // المتصفحات، وأهم حاجة: متصفحات الويب الداخلية اللي بتفتح فيها الصفحة
        // (متصفح إنستجرام/فيسبوك الداخلي In-App Browser - وده أغلب مصدر زيارات
        // متجر بيسوّق على السوشيال ميديا) بترفض غالباً روابط "intent://"
        // الطويلة دي تماماً، فالصفحة كانت بتفضل فاضية ومفيش حاجة بتحصل - العميلة
        // حاسة إن الطلب "خلص" بس مقدرتش تبعت رسالة الواتساب فعلياً. كمان رابط
        // الـintent بالتصميم القديم كان بيحتوي نسخة تانية كاملة من نفس النص
        // مرمّزة (Double-Encoded) جوه S.browser_fallback_url، فكان بيضاعف طول
        // الرابط لأكتر من الضعف (اختبار حقيقي بطلب من صنفين بس كان بيوصل
        // الرابط النهائي لـ~15,600 حرف!) - وده كان بيخلي فرصة الفشل في أي
        // متصفح محدود أعلى بكتير. الحل: رابط wa.me العادي بيشتغل موثوق على
        // أندرويد وiOS والمتصفحات الداخلية كلها، وبيفتح أي نسخة واتساب فعلياً
        // مثبتة عند العميلة (عادي أو بيزنس) من غير ما نجبرها على واحدة بعينها.
        return `https://wa.me/${intlNumber}?text=${encodedText}`;
    };

    
    /**
     * 🎁 [عروض الكمية]: العروض الشغالة دلوقتي (مفعّلة + جوه نافذة التاريخ) من جدول quantity_promos.
     * السيرفر (create_order_with_items) هو اللي بيحسم الخصم الحقيقي - ده للعرض والمعاينة بس.
     * @returns {Array<any>}
     */
    window.getBoseActiveQuantityPromos = function() {
        const d = window.BoseStoreData;
        const list = (d && Array.isArray(d.quantityPromos)) ? d.quantityPromos : [];
        const now = Date.now();
        return list.filter((/** @type {any} */ r) => {
            if (!r || r.is_active === false) return false;
            if (r.starts_at && new Date(r.starts_at).getTime() > now) return false;
            if (r.ends_at && new Date(r.ends_at).getTime() <= now) return false;
            return true;
        });
    };

    /**
     * أسطر السلة اللي ينفع تدخل في عروض الكمية (منتجات جاهزة بس - مفيش تورت/ورد مخصص/ميني/بطاقة هدية).
     * @param {Array<any>} cart
     */
    function getBosePromoLines(cart) {
        const products = (window.BoseStoreData && Array.isArray(window.BoseStoreData.products)) ? window.BoseStoreData.products : [];
        /** @type {Array<any>} */
        const lines = [];
        (Array.isArray(cart) ? cart : []).forEach((/** @type {any} */ item) => {
            if (!item) return;
            if (item.type === 'custom-cake' || item.type === 'custom-flower' || item.type === 'mini-cake' || item.type === 'gift-card') return;
            const product = products.find((/** @type {any} */ p) => p.slug === item.productSlug);
            if (!product) return;
            const ppu = window.getBoseProductPiecesPerUnit(product);
            const qty = Math.max(1, parseInt(item.quantity, 10) || 1);
            const unit = parseFloat(item.finalPrice) || 0;
            lines.push({ productId: product.slug, categoryId: product.category, pieces: qty * ppu, lineTotal: unit * qty, piecePrice: unit / ppu });
        });
        return lines;
    }

    /**
     * @param {any} rule
     * @param {Array<any>} lines
     */
    function evalBosePromoRule(rule, lines) {
        const ids = Array.isArray(rule.scope_ids) ? rule.scope_ids : [];
        let pieces = 0, subtotal = 0, minPiece = Infinity;
        lines.forEach((l) => {
            const inScope = rule.scope_type === 'category' ? ids.indexOf(l.categoryId) !== -1
                : (rule.scope_type === 'product' ? ids.indexOf(l.productId) !== -1 : false);
            if (!inScope) return;
            pieces += l.pieces; subtotal += l.lineTotal;
            if (l.piecePrice < minPiece) minPiece = l.piecePrice;
        });
        return { pieces, subtotal, minPiece: isFinite(minPiece) ? minPiece : 0 };
    }

    /**
     * بتختار عرض الكمية الواحد للسلة: أعلى مرحلة اتحققت (أكبر عدد قطع) - نفس منطق bose_best_quantity_promo في السيرفر بالظبط.
     * @param {Array<any>} cart
     * @param {number} shippingFee رسوم الشحن قبل أي تخفيض
     * @returns {{id:string,title:string,discount:number,shippingWaived:number,giftPieces:number,allowLoyaltyStack:boolean,rewardType:string}|null}
     */
    window.computeBoseQuantityPromo = function(cart, shippingFee, shippingUnknown) {
        const rules = window.getBoseActiveQuantityPromos();
        if (!rules.length) return null;
        const lines = getBosePromoLines(cart);
        if (!lines.length) return null;
        const ship = Math.max(0, parseFloat(String(shippingFee)) || 0);
        /** @type {any} */
        let best = null;
        rules.forEach((/** @type {any} */ r) => {
            const ev = evalBosePromoRule(r, lines);
            const rmin = parseInt(r.min_pieces, 10) || 0;
            if (ev.pieces < rmin) return;
            let disc = 0, waived = 0, gifts = 0;
            if (r.reward_type === 'percent_off') {
                disc = Math.round(ev.subtotal * (parseFloat(r.percent) || 0) / 100);
            } else if (r.reward_type === 'free_piece') {
                // 🎁 قطعة هدية: العميلة بتدفع تمن اللي طلبته كله، والقطعة الهدية بتتضاف زيادة (مش خصم)
                const every = Math.max(2, parseInt(r.free_every, 10) || rmin);
                gifts = Math.floor(ev.pieces / every);
            } else if (r.reward_type === 'free_shipping') {
                waived = ship;
            }
            disc = Math.min(disc, ev.subtotal);
            // في السلة الشحن لسه مش معروف (بيتحدد في الدفع): عرض الشحن المجاني بيتحسب مستحَق بقيمة 0 لحد الدفع
            if (disc + waived + gifts <= 0 && !(shippingUnknown && r.reward_type === 'free_shipping')) return;
            const cand = { id: r.id, title: r.title, discount: disc, shippingWaived: waived, giftPieces: gifts,
                allowLoyaltyStack: r.allow_loyalty_stack !== false, rewardType: r.reward_type,
                _rmin: rmin, _sort: parseInt(r.sort_order, 10) || 0 };
            // مراحل ثابتة: أعلى مرحلة (أكبر عدد قطع) اتحققت هي اللي بتتطبق - نفس ترتيب السيرفر بالظبط
            if (!best
                || cand._rmin > best._rmin
                || (cand._rmin === best._rmin && (cand.discount + cand.shippingWaived + cand.giftPieces) > (best.discount + best.shippingWaived + best.giftPieces))
                || (cand._rmin === best._rmin && (cand.discount + cand.shippingWaived + cand.giftPieces) === (best.discount + best.shippingWaived + best.giftPieces) && cand._sort < best._sort)) {
                best = cand;
            }
        });
        return best;
    };

    /**
     * تلميحات "ناقص كام قطعة وتاخدي العرض" للعروض اللي العميلة بدأت تقرّب منها (عندها قطع من نطاق العرض
     * لكن لسه تحت الحد الأدنى). مرتبة الأقرب أولاً.
     * @param {Array<any>} cart
     * @returns {Array<{title:string,missing:number,minPieces:number,rewardType:string}>}
     */
    window.getBoseQuantityPromoHints = function(cart) {
        const rules = window.getBoseActiveQuantityPromos();
        if (!rules.length) return [];
        const lines = getBosePromoLines(cart);
        /** @type {Array<any>} */
        const hints = [];
        rules.forEach((/** @type {any} */ r) => {
            const ev = evalBosePromoRule(r, lines);
            const rmin = parseInt(r.min_pieces, 10) || 0;
            if (ev.pieces > 0 && ev.pieces < rmin) {
                hints.push({ title: r.title, missing: rmin - ev.pieces, minPieces: rmin, rewardType: r.reward_type });
            }
        });
        return hints.sort((a, b) => a.missing - b.missing);
    };


    /**
     * 🎉 [احتفالية العروض]: قصاقيص ورق ملونة متطايرة + رسالة كبيرة في نص الشاشة لما العميلة تكسب عرض.
     * بتتكرر مع كل عرض (خصم / شحن مجاني / قطعة هدية). بتظهر مرة واحدة لكل عرض في الجلسة، وتتقفل لوحدها
     * بعد ~4.5 ثانية أو بلمسة. بتحترم "تقليل الحركة" عند الأجهزة اللي مفعّلاه (بدون قصاقيص، الرسالة بس).
     * @param {{id?:string,title?:string,rewardType?:string,discount?:number,shippingWaived?:number,giftPieces?:number}} promo
     */
    window.celebrateBosePromo = function(promo) {
        try {
            if (!promo || !promo.id) return;
            const key = 'bose_promo_celebrated_' + promo.id;
            if (sessionStorage.getItem(key)) return;
            sessionStorage.setItem(key, '1');
            if (document.getElementById('bose-celebrate-overlay')) return;

            let headline = 'مبروك! كسبتي عرض على الأوردر 🎉';
            let sub = promo.title || '';
            if (promo.rewardType === 'free_piece') {
                const n = promo.giftPieces || 1;
                headline = n > 1 ? `مبروك! كسبتي ${n} قطع هدية على الأوردر 🎁` : 'مبروك! كسبتي قطعة هدية على الأوردر 🎁';
                sub = 'القطعة الهدية هتتضاف لطلبك من غير ما تدفعي فيها جنيه';
            } else if (promo.rewardType === 'free_shipping') {
                headline = 'مبروك! كسبتي شحن مجاني على الأوردر 🚚';
                sub = 'الشحن المجاني بيتطبق على التوصيل لمنطقتك';
            } else if (promo.rewardType === 'percent_off') {
                headline = 'مبروك! كسبتي خصم على الأوردر 🎉';
                sub = (promo.discount ? ('وفّرتِ ' + Math.round(promo.discount) + ' جنيه على طلبك') : (promo.title || ''));
            }

            const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            const overlay = document.createElement('div');
            overlay.id = 'bose-celebrate-overlay';
            overlay.setAttribute('role', 'status');
            overlay.style.cssText = 'position:fixed; inset:0; z-index:2147483000; display:flex; align-items:center; justify-content:center; background:rgba(96, 53, 36,0.45); direction:rtl; opacity:0; transition:opacity .25s;';
            overlay.innerHTML = '<canvas id="bose-confetti" style="position:absolute; inset:0; width:100%; height:100%; pointer-events:none;"></canvas>' +
                '<div style="position:relative; max-width:88vw; width:420px; text-align:center; background:#fff; border-radius:26px; padding:30px 22px 26px; box-shadow:0 24px 70px rgba(0,0,0,.35); border:3px solid var(--bose-pink, #FF91A4); transform:scale(.85); transition:transform .35s cubic-bezier(.2,1.4,.4,1);" id="bose-celebrate-card">' +
                '<div style="font-size:clamp(26px,7.4vw,36px); line-height:1.5; font-weight:900; color:#603524;">' + (window.escapeBoseHTML ? window.escapeBoseHTML(headline) : headline) + '</div>' +
                '<div style="margin-top:12px; font-size:15px; font-weight:700; line-height:1.8; color:#603524; opacity:.75;">' + (window.escapeBoseHTML ? window.escapeBoseHTML(sub) : sub) + '</div>' +
                '<div style="margin-top:18px; font-size:12.5px; font-weight:700; opacity:.5;">المس الشاشة للمتابعة</div></div>';
            document.body.appendChild(overlay);
            requestAnimationFrame(function () {
                overlay.style.opacity = '1';
                const card = document.getElementById('bose-celebrate-card');
                if (card) card.style.transform = 'scale(1)';
            });

            let raf = 0;
            const close = function () {
                if (raf) cancelAnimationFrame(raf);
                overlay.style.opacity = '0';
                setTimeout(function () { overlay.remove(); }, 260);
            };
            overlay.addEventListener('click', close);
            setTimeout(close, 4500);

            if (reduce) return;
            const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('bose-confetti'));
            const ctx = canvas.getContext('2d');
            const dpr = window.devicePixelRatio || 1;
            const W = canvas.width = Math.floor(window.innerWidth * dpr);
            const H = canvas.height = Math.floor(window.innerHeight * dpr);
            const colors = ['#FF91A4', '#FFD166', '#06D6A0', '#118AB0', '#EF476F', '#FFFFFF', '#9B5DE5'];
            const pieces = [];
            for (let i = 0; i < 150; i++) {
                pieces.push({
                    x: Math.random() * W, y: -Math.random() * H * 0.6,
                    w: (6 + Math.random() * 8) * dpr, h: (10 + Math.random() * 10) * dpr,
                    c: colors[i % colors.length], vy: (2 + Math.random() * 3.5) * dpr, vx: (Math.random() - 0.5) * 2.4 * dpr,
                    r: Math.random() * Math.PI * 2, vr: (Math.random() - 0.5) * 0.3, sway: Math.random() * Math.PI * 2
                });
            }
            const start = performance.now();
            const frame = function (t) {
                ctx.clearRect(0, 0, W, H);
                pieces.forEach(function (p) {
                    p.y += p.vy; p.x += p.vx + Math.sin(p.sway + t / 400) * 0.8 * dpr; p.r += p.vr;
                    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
                    ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
                });
                if (t - start < 4400) raf = requestAnimationFrame(frame);
            };
            raf = requestAnimationFrame(frame);
        } catch (e) { /* الاحتفالية زينة بس - مفيش حاجة تكسر الطلب */ }
    };

    /**
     * 🧾 [فاتورة السلة]: الإجمالي = (المجموع الفرعي - خصم الولاء التلقائي - خصم عرض الكمية) + الشحن (بعد تخفيض
     * عرض الشحن المجاني)، ومقرّب لأقرب جنيه بنفس معادلة دالة الطلب في القاعدة (create_order_with_items) - القاعدة
     * هي مصدر الحقيقة وبتعيد الحساب بنفسها. مفيش كوبونات ولا قسائم ولا بطاقات هدايا.
     * @param {Array} cart
     * @param {Object} storeData
     * @param {number} shippingFee
     * @param {number} [loyaltyDiscountAmount] خصم الولاء التلقائي المتوقع (معاينة فقط)
     * @param {boolean} [shippingUnknown] true في صفحة السلة (الشحن لسه متحددش)
     */
    window.calculateBoseInvoice = function(cart, storeData, shippingFee, loyaltyDiscountAmount, shippingUnknown) {
        const safeCart = Array.isArray(cart) ? cart : [];
        const safeShippingFee = parseFloat(String(shippingFee)) || 0;

        let subtotal = 0;
        let itemsCount = 0;
        safeCart.forEach((/** @type {any} */ item) => {
            const unitPrice = parseFloat(item.finalPrice) || 0;
            const qty = parseInt(item.quantity, 10) || 1;
            subtotal += unitPrice * qty;
            itemsCount += qty;
        });
        subtotal = parseFloat(subtotal.toFixed(4));

        // 🎁 عرض الكمية (لو فيه) - لو العرض مش بيتجمع مع الولاء، خصم الولاء بيتلغي (نفس السيرفر)
        const promo = (typeof window.computeBoseQuantityPromo === 'function')
            ? window.computeBoseQuantityPromo(safeCart, safeShippingFee, !!shippingUnknown) : null;

        // الخصم مايتخطاش المجموع الفرعي أبداً
        let safeLoyaltyDiscount = Math.min(Math.max(0, parseFloat(String(loyaltyDiscountAmount)) || 0), subtotal);
        if (promo && !promo.allowLoyaltyStack) safeLoyaltyDiscount = 0;
        const promoDiscount = promo ? Math.min(promo.discount, Math.max(0, subtotal - safeLoyaltyDiscount)) : 0;
        const shippingWaived = promo ? Math.min(promo.shippingWaived, safeShippingFee) : 0;
        const shippingAfterPromo = Math.max(0, safeShippingFee - shippingWaived);
        const grandTotal = Math.round(Math.max(0, subtotal - safeLoyaltyDiscount - promoDiscount) + shippingAfterPromo);

        return {
            subtotal: subtotal,
            discount: safeLoyaltyDiscount,
            loyaltyDiscountAmount: safeLoyaltyDiscount,
            shippingFee: shippingAfterPromo,
            shippingFeeOriginal: safeShippingFee,
            grandTotal: grandTotal,
            itemsCount: itemsCount,
            promoTitle: promo ? promo.title : "",
            promoDiscountAmount: promoDiscount,
            promoShippingWaived: shippingWaived,
            promoGiftPieces: promo ? (promo.giftPieces || 0) : 0,
            promoId: promo ? promo.id : "",
            promoRewardType: promo ? promo.rewardType : ""
        };
    };

    /**
     * 🆔 [إصلاح حرج - المرحلة 1]: توليد رقم طلب فريد فعلياً (طابع زمني بصيغة Base36 + رقم عشوائي)
     * لمنع تصادم أرقام الطلبات بين عمليتي شراء متزامنتين.
     * @returns {string}
     */
    window.generateBoseOrderId = function() {
        const timestampPart = Date.now().toString(36).toUpperCase();
        const randomPart = Math.floor(1000 + Math.random() * 9000);
        return `${timestampPart}${randomPart}`;
    };

    /**
     * @param {string} url
     * @param {number|string} width
     * @returns {string}
     */
    window.optimizeBoseImageUrl = function(url, width) {
        if (!url || typeof url !== "string") return url;
        if (!url.includes("res.cloudinary.com") || !url.includes("/upload/")) return url;
        const safeWidth = parseInt(String(width), 10) || 600;
        // 🛡️🛡️ [إصلاح جذري - جودة الصور الضبابية]: كنا بنطلب من Cloudinary نفس
        // عرض الـ CSS المعروض بالبكسل بالظبط (180/250/300px..) من غير أي اعتبار
        // لكثافة بكسل الشاشة (Device Pixel Ratio). شاشات الموبايل والتابلت
        // الحديثة (Retina/2x/3x) بتعرض كل "بكسل CSS" بـ 2 أو 3 بكسل فعلي فيها،
        // فكانت كل صور الموقع بتوصل بدقة أقل بكتير من دقة الشاشة الحقيقية وتظهر
        // ضبابية/معتمة (خصوصاً في قسم "تسوق حسب الفئة" اللي كروته بتوصل لـ 420px
        // ارتفاع فعلي بينما كان بيتطلب منها بس 250px). دلوقتي بنضرب العرض
        // المطلوب في نسبة كثافة بكسل الجهاز الفعلية (بحد أقصى 3x لتفادي تحميل
        // صور ضخمة بلا داعي وإهدار بيانات). كمان رفعنا q_auto العادي لـ
        // q_auto:good كأرضية جودة أعلى تفادياً لأي ضغط عدواني زيادة عن اللزوم
        // من وضع q_auto الافتراضي على صور فيها تفاصيل دقيقة (كريمة/زهور/تزيين).
        // 🖥️ [إصلاح شكل سطح المكتب]: شاشات الكمبيوتر العادية DPR=1 فكانت الصورة بتتطلب بالعرض الحرفي (مثلاً 400px)
        // وبتتعرض أحياناً في كارت أعرض منها فتتمدد وتبان مضغوطة. حد أدنى 1.5 بيدي هامش أمان للجودة من غير تضخيم مبالغ فيه.
        const dpr = (typeof window !== "undefined" && window.devicePixelRatio) ? Math.min(Math.max(window.devicePixelRatio, 1.5), 3) : 2;
        const targetWidth = Math.round(safeWidth * dpr);
        const transform = `f_auto,q_auto:good,w_${targetWidth},c_limit`;
        if (url.includes("/upload/f_auto") || url.includes("/upload/q_auto")) return url;
        return url.replace("/upload/", `/upload/${transform}/`);
    };

    /**
     * 🛡️ [إصلاح - مصدر واحد حي لصور الفئات]: بترجع قايمة الفئات جاهزة للعرض
     * (id/title/image/builderType) مبنية مباشرة من جدول categories الحي
     * (data.categories) بدل الاعتماد على نسخة homepage.categoriesSlider
     * المحفوظة (snapshot) اللي كانت بتفضل قديمة لحد ما حد يفتح صفحة الهوم
     * بيدج في لوحة التحكم ويدوس حفظ. النتيجة: أي صورة/عنوان فئة بيتغيّر من
     * admin/categories.html بيظهر فوراً في الرئيسية والمنيو من غير أي خطوة
     * تانية. بيرجع للـ snapshot القديم بس لو جدول categories وصل فاضي فعلاً
     * (حماية من كسر الصفحة، مش السلوك المتوقع في الاستخدام العادي).
     * @returns {Array<Object>}
     */
    window.getBoseCategoriesList = function() {
        const data = window.BoseStoreData;
        if (!data) return [];
        if (Array.isArray(data.categories) && data.categories.length) {
            return data.categories
                .slice()
                .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
                .map((c) => ({
                    id: c.id,
                    title: c.title,
                    image: c.image || "",
                    builderType: c.builder_type || "standard",
                    // 🚨 [إصلاح حرج - الوصف العام للفئة]: كان الحقل ده ناقص هنا تمامًا، فأي
                    // صفحة فئة (category.html) بتحاول تجيب categoryObj.description كانت
                    // دايمًا بتلاقيه undefined وتقع تلقائيًا (fallback) على وصف أول منتج
                    // في الفئة حسب الترتيب - يعني مثلاً فئة "الجاتوهات" كانت بتعرض وصف
                    // منتج "جاتوه ملكي" (أول منتج بترتيب 1) كأنه الوصف العام للفئة كلها،
                    // بدل الوصف العام الحقيقي المكتوب فعليًا في جدول categories.
                    description: c.description || "",
                }));
        }
        return (data.homepage && data.homepage.categoriesSlider) || [];
    };

    /**
     * 📖✨ [أداة موحدة: "قراءة المزيد" لأي نص طويل في الموقع]: بتقيس الارتفاع
     * الحقيقي لعنصر بعد ما يترسم، ولو طلع أطول من collapsedHeight بيتقص بصريًا
     * (مع تظليل تدريجي في الآخر) ويظهر زرار تبديل "قراءة المزيد ↔ عرض أقل".
     * لو النص قصير أصلاً مفيش أي تقصير ولا زرار. مصممة عشان تتستخدم في أي صفحة
     * فيها نص طويل (وصف المنتج، فقرات "من نحن"، ...إلخ) بنفس الشكل والسلوك.
     *
     * 🐛 [إصلاح باج حقيقي - القياس كان بيحصل بدري جدًا]: كان القياس بيحصل
     * فورًا وقت الرسم، قبل ما يخلص تحميل خط Cairo (اللي بيتحمّل بـ
     * font-display:swap فبيبان بخط احتياطي الأول) وقبل ما الصور اللي فوق
     * النص تخلص تحميل - فالارتفاع الحقيقي كان بيتقاس غلط (أصغر من الحقيقة)،
     * فنصوص طويلة جدًا كانت بتفلت من الشرط وتتعرض كاملة من غير تقصير ولا زرار
     * "قراءة المزيد" خالص، خصوصًا على نت بطيء. الحل: كل عنصر بيتسجّل في قائمة
     * وبيتعاد قياسه تلقائيًا تاني بعد ما الخط يخلص تحميل فعليًا (document.fonts.ready)
     * وبعد ما الصفحة تخلص تحميل بالكامل (window load، للصور) - وبيحافظ على
     * اختيار العميل لو كانت فعلاً ضغطت "قراءة المزيد" قبل كده (مبترجعش تتقفل
     * تحته من غير ما تحس).
     * @param {HTMLElement} el
     * @param {number} collapsedHeight
     */
    window.__boseReadMoreTargets = window.__boseReadMoreTargets || new Map();
    let boseReadMoreListenersAttached = false;
    function boseReadMoreRemeasureAll() {
        window.__boseReadMoreTargets.forEach(function (collapsedHeight, el) {
            if (el && el.isConnected) {
                window.initBoseReadMore(el, collapsedHeight);
            } else {
                window.__boseReadMoreTargets.delete(el);
            }
        });
    }
    window.initBoseReadMore = function (el, collapsedHeight) {
        if (!el) return;
        window.__boseReadMoreTargets.set(el, collapsedHeight);

        if (!boseReadMoreListenersAttached) {
            boseReadMoreListenersAttached = true;
            if (document.fonts && document.fonts.ready) {
                document.fonts.ready.then(function () {
                    requestAnimationFrame(boseReadMoreRemeasureAll);
                });
            }
            window.addEventListener("load", function () {
                requestAnimationFrame(boseReadMoreRemeasureAll);
            });
        }

        // لو العميل فاتحة الوصف بالفعل (ضغطت "قراءة المزيد")، منسيبهاش ونقفله
        // تحتها لما القياس يتعاد بعد تحميل الخط/الصور.
        if (el._boseReadMoreBtn && el._boseReadMoreBtn.getAttribute("aria-expanded") === "true") {
            return;
        }

        if (el._boseReadMoreBtn) {
            el._boseReadMoreBtn.remove();
            el._boseReadMoreBtn = null;
        }
        el.classList.remove("bose-readmore-collapsed", "bose-readmore-expanded");
        el.style.maxHeight = "";

        const fullHeight = el.scrollHeight;
        if (fullHeight <= collapsedHeight + 24) return; // النص قصير أصلاً، مفيش داعي لزرار

        el.classList.add("bose-readmore-collapsed");
        el.style.maxHeight = collapsedHeight + "px";

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "bose-read-more-btn";
        btn.setAttribute("aria-expanded", "false");
        btn.innerHTML = `<span>قراءة المزيد</span><i class="fa-solid fa-chevron-down"></i>`;
        btn.addEventListener("click", function () {
            const expanded = el.classList.toggle("bose-readmore-expanded");
            el.classList.toggle("bose-readmore-collapsed", !expanded);
            el.style.maxHeight = expanded ? el.scrollHeight + "px" : collapsedHeight + "px";
            btn.classList.toggle("is-expanded", expanded);
            btn.setAttribute("aria-expanded", expanded ? "true" : "false");
            btn.querySelector("span").textContent = expanded ? "عرض أقل" : "قراءة المزيد";
        });

        el.insertAdjacentElement("afterend", btn);
        el._boseReadMoreBtn = btn;
    };

    /**
     * 🎉 [المواسم والمناسبات]: بتحدد المناسبة الشغالة دلوقتي (لو في واحدة) من
     * store_settings.seasons - غلاف بسيط حوالين pickActiveSeasonFrom (معرّفة
     * فوق أول الملف، نفس المنطق بالظبط مستخدم هناك لتطبيق لون الثيم بدري) عشان
     * باقي الموقع يقدر يستخدمها بمعرفة window.BoseStoreData بس من غير ما
     * يبعت المصفوفة يدوي. لازم يتزامن مع getSeasonStatus في
     * admin/js/pages/seasons-page.js لو اتغيّر منطق الحالة مستقبلاً.
     * @returns {Object|null}
     */
    window.getActiveBoseSeason = function() {
        const seasons = (window.BoseStoreData && window.BoseStoreData.seasons) || [];
        return pickActiveSeasonFrom(seasons);
    };

    /**
     * @param {string} str
     * @returns {string}
     */
    window.escapeBoseHTML = function(str) {
        if (str === null || str === undefined) return "";
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    };

    /**
     * @param {string} dateStr
     * @param {string} timeStr
     * @returns {boolean}
     */
    // 🕐 [مواعيد ثابتة لكل العملاء - بدون أي استثناء]: 24 ساعة على الأقل للمنتجات
    // العادية، و72 ساعة (3 أيام) للتورت والورد المخصص من المحاكي. الأرقام دي بتتقرا من
    // إعدادات المتجر (minPreparationTimeHours / minPreparationTimeHoursCustom) والقيم
    // الافتراضية تحت بتشتغل بس لو الإعدادات فاضية. مفيش طلب "مستعجل" ولا موعد أقرب من
    // كده مسموح بأي طريقة، والفحص الملزم نفسه بيتكرر على السيرفر في create_order_with_items.
    window.validateBoseDeliverySchedule = function(dateStr, timeStr, isCustomOrder = false) {
        if (!dateStr || !timeStr) return false;
        const selectedDateTime = new Date(`${dateStr}T${timeStr}`);
        const currentDateTime = new Date(Date.now() + (window.boseServerTimeOffset || 0));
        if (selectedDateTime <= currentDateTime) return false;
        const rules = window.BoseStoreData?.orderRules || {};
        // ⚡ [قسم الفوري]: isCustomOrder بقت "وضع جدولة": true = مخصص، "fawri" = سلة كلها فوري
        // (وقت تجهيز قصير - نفس رقم السيرفر minPreparationTimeHoursFawri، الافتراضي ساعة)، أي حاجة تانية = عادي.
        const fawriHours = Number(rules.minPreparationTimeHoursFawri);
        const requiredHours = isCustomOrder === "fawri"
            ? ((Number.isFinite(fawriHours) && fawriHours >= 0 ? fawriHours : 1) - 0.05)
            : isCustomOrder
            ? (rules.minPreparationTimeHoursCustom || 72) - 0.05
            : (rules.minPreparationTimeHours || 24) - 0.05;
        return (selectedDateTime.getTime() - currentDateTime.getTime()) / (1000 * 60 * 60) >= requiredHours;
    };

    // 🧠🆕 [مواعيد ذكية بالكامل - سبتمبر 2026]: قبل كده الشيك أوت كان بيسيب العميلة
    // تختار أي ساعة (1-12 + صباحًا/مساءً) على أي تاريخ، وبعدين يرفضها بعد الاختيار
    // لو الساعة برة نطاق العمل أو أقرب من مدة التحضير - فكانت العميلة بتتفاجئ وتفضل
    // "تجرّب وتتاكد" أكتر من مرة. أخطر حالة: لو دلوقتي قريب من آخر ساعات العمل (مثلاً
    // 10 بالليل)، بكرة الساعة المطابقة (10 بالليل تاني) بتبقى برة نطاق العمل أصلاً،
    // فمفيش أي ساعة صالحة يوم بكرة خالص - ده كان بيضيع في المنطق القديم (اللي كان
    // بيحسب "أقرب تاريخ" كعدد أيام بس من غير ما يتأكد إن فيه ساعة عمل فعلاً صالحة
    // فيه)، فالعميلة كانت بتوصلها اقتراحات ليوم مفيهوش أي ساعة تقدر تختارها أصلاً.
    // الدوال التلاتة دي بتحل المشكلة من جذرها: بيتحسب كل شيء (الساعات المتاحة،
    // وأقرب موعد فعلي) مرة واحدة هنا، ونفس القائمة اللي بتتعرض للعميلة هي بالظبط
    // اللي هتتقبل - يبقى مستحيل تختار ميعاد مرفوض من الأساس.

    // ⏱️ كل ساعات العمل الصحيحة (من businessHoursStart لحد businessHoursEnd، فاصل
    // ساعة كاملة زي باقي الموقع) - نفس القائمة لأي تاريخ، من غير أي فحص لمدة التحضير.
    window.getBoseBusinessHourSlots = function () {
        const rules = window.BoseStoreData?.orderRules || {};
        const bhStart = rules.businessHoursStart || "09:00";
        const bhEnd = rules.businessHoursEnd || "22:00";
        const startH = parseInt(String(bhStart).split(":")[0], 10);
        const endH = parseInt(String(bhEnd).split(":")[0], 10);
        const safeStart = isNaN(startH) ? 9 : startH;
        const safeEnd = isNaN(endH) ? 22 : endH;
        const slots = [];
        for (let h = safeStart; h <= safeEnd; h++) {
            const value = `${String(h).padStart(2, "0")}:00`;
            const h12 = h % 12 === 0 ? 12 : h % 12;
            const period = h < 12 ? "صباحًا" : "مساءً";
            slots.push({ value, label: `${h12}:00 ${period}` });
        }
        return slots;
    };

    // 📅 لتاريخ معيّن، بيرجع بس ساعات العمل اللي فعلاً تعدّي فحص مدة التحضير
    // (نفس validateBoseDeliverySchedule بالظبط، مطبّق على كل ساعة عمل لوحدها) -
    // القائمة دي هي اللي المفروض تتعرض للعميلة، مش كل ساعات العمل بدون تمييز.
    window.getBoseValidHoursForDate = function (dateStr, isCustomOrder) {
        if (!dateStr || typeof window.validateBoseDeliverySchedule !== "function") return [];
        return window.getBoseBusinessHourSlots().filter((slot) =>
            window.validateBoseDeliverySchedule(dateStr, slot.value, isCustomOrder)
        );
    };

    // 🎯 أقرب موعد صالح فعليًا (تاريخ + ساعة) - بيدور يوم بيوم (حد أقصى 60 يوم أمان)
    // عن أول يوم فيه ساعة عمل واحدة صالحة على الأقل ومش مكتمل السعة (isDayFullFn
    // اختيارية). ده اللي بيسمح للشيك أوت "يحدد الميعاد تلقائي" بدل ما يسيب العميلة
    // تجرّب بنفسها.
    window.getBoseEarliestValidSlot = function (isCustomOrder, isDayFullFn) {
        const now = new Date(Date.now() + (window.boseServerTimeOffset || 0));
        const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        for (let i = 0; i < 60; i++) {
            const dateStr = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(cursor.getDate()).padStart(2, "0")}`;
            if (!(typeof isDayFullFn === "function" && isDayFullFn(dateStr))) {
                const validHours = window.getBoseValidHoursForDate(dateStr, isCustomOrder);
                if (validHours.length > 0) return { dateStr: dateStr, time: validHours[0].value };
            }
            cursor.setDate(cursor.getDate() + 1);
        }
        return null;
    };

    // ⏱️ وصف مدة التحضير بالعربي من عدد الساعات (نفس الصياغة في الشيك أوت والسلة):
    // 24 → "24 ساعة"، 72 → "3 أيام"، 48 → "يومين"، أي رقم تاني → "N ساعة".
    window.formatBoseLeadTimeAr = function(hours) {
        const h = Math.round(Number(hours) || 0);
        if (h >= 48 && h % 24 === 0) {
            const days = h / 24;
            return days === 2 ? "يومين" : `${days} أيام`;
        }
        return `${h} ساعة`;
    };

    // 🛡️ [إصلاح - المرحلة 2]: دالة مشتركة موحّدة لتحديد هل السلة فيها منتج مخصص
    // (تورت محاكي / ورد محاكي) يستوجب قاعدة الأسبوع، بدل تكرار نفس الشرط في أكتر
    // من ملف (cart-engine.js وcheckout.html) بشكل منفصل وعرضة للتعارض مستقبلاً.
    // 🎁 [قسم الهدايا]: الهدايا والزينة والورد بتتجهز حسب الطلب، فبتاخد نفس مدة
    // تحضير التورت المخصص (3 أيام) - السيرفر بيفرضها برضه في create_order_with_items.
    window.boseIsGiftCartItem = function(item) {
        return !!item && typeof item.productSlug === "string" && item.productSlug.indexOf("gift-") === 0;
    };
    window.boseCartHasGiftItem = function(cart) {
        return Array.isArray(cart) && cart.some(window.boseIsGiftCartItem);
    };
    // التورت/الورد المخصص الحقيقي فقط (من غير الهدايا) - بيتستخدم لحدود السعة اليومية للمخصص.
    window.boseCartHasTrueCustomItem = function(cart) {
        if (!Array.isArray(cart)) return false;
        return cart.some(item =>
            item.type === "custom-cake" ||
            item.type === "mini-cake" ||
            item.type === "custom-flower" ||
            item.productSlug === "toort-custom-master" ||
            item.productSlug === "flowers-master"
        );
    };
    window.boseCartHasCustomItem = function(cart) {
        return window.boseCartHasTrueCustomItem(cart) || window.boseCartHasGiftItem(cart);
    };
    // ⚡ [قسم الفوري]: منتجات id بيبدأ بـ fawri- (كمية محدودة جاهزة دلوقتي).
    window.boseIsFawriCartItem = function(item) {
        return !!item && typeof item.productSlug === "string" && item.productSlug.indexOf("fawri-") === 0;
    };
    // السلة "فوري بس" = كل عناصرها فوري (أي منتج عادي معاها بيرجّعها للقواعد العادية - نفس قاعدة السيرفر).
    window.boseCartIsFawriOnly = function(cart) {
        return Array.isArray(cart) && cart.length > 0 && cart.every(window.boseIsFawriCartItem);
    };
    // وضع الجدولة اللي بيتمرر لـ validateBoseDeliverySchedule وباقي دوال المواعيد: true | "fawri" | false
    window.boseCartScheduleMode = function(cart) {
        if (window.boseCartHasCustomItem(cart)) return true;
        return window.boseCartIsFawriOnly(cart) ? "fawri" : false;
    };

    // 🛡️🎂 [عزل الطلبات المختلطة]: السلة اللي فيها تورت/ورد مخصص (بيتحجز على
    // موعد بعد أسبوع) بجانب منتجات عادية (المفروض تتسلّم أسرع بكتير) بتاخد
    // كلها نفس الموعد المتأخر حاليًا - قرار صاحبة المتجر: نسمح بالخلط لكن
    // لازم نوضّح للعميلة بشفافية إن منتجاتها العادية هتتأخر معاه، مش تتفاجئ
    // بعد ما تأكد الطلب. الدالة دي بترجع true بس لو فيه الاتنين مع بعض (مخصص
    // + عادي)، مش لو السلة كلها مخصصة أو كلها عادية.
    window.boseCartHasMixedRegularAndCustom = function(cart) {
        if (!Array.isArray(cart) || cart.length === 0) return false;
        if (!window.boseCartHasCustomItem(cart)) return false;
        return cart.some(item =>
            item.type !== "custom-cake" &&
            item.type !== "mini-cake" &&
            item.type !== "custom-flower" &&
            item.productSlug !== "toort-custom-master" &&
            item.productSlug !== "flowers-master" &&
            !window.boseIsGiftCartItem(item)
        );
    };

    // 🌸 [تخصيص ملاحظات السكر/الحساسية حسب محتوى السلة]: التسمية العامة
    // "سكر خفيف / حساسية معينة" في checkout.html معناها فعلياً للحلويات
    // بس - العميلة اللي بتطلب بوكيه ورد مخصص فقط (من غير أي تورت/حلويات)
    // مالهاش أي داعي تشوف كلمة "سكر" ضمن ملاحظات طلبها، ده بيلخبط ومش
    // منطقي. الدالة دي بترجع تصنيف بسيط للسلة يستخدمه checkout.html
    // (وأي صفحة تانية محتاجة نفس التمييز) عشان يغيّر تسمية الحقل ديناميكيًا.
    window.boseGetCartItemsComposition = function(cart) {
        if (!Array.isArray(cart) || cart.length === 0) {
            return { hasFlowerItem: false, hasFoodItem: false };
        }
        const isFlowerItem = (item) => item.type === "custom-flower" || item.productSlug === "flowers-master";
        const hasFlowerItem = cart.some(isFlowerItem);
        const hasFoodItem = cart.some(item => !isFlowerItem(item));
        return { hasFlowerItem, hasFoodItem };
    };

    /**
     * @param {Object} item
     * @returns {number}
     */
    window.recalculateCartItemPrice = function(item) {
        if (!item || !window.BoseStoreData) return parseFloat(item?.finalPrice) || 0;
        const details = item.customDetails || {};

        if (item.type === "custom-cake") {
            // 🐛💳 [إصلاح جذري - نفس خلل كارت الإهداء لكن في حارس الأمان وقت التشيك
            // أوت]: الدالة دي هي اللي بتتأكد إن سعر كل عنصر في السلة "موثوق" فعلاً
            // (مش متلاعب فيه) قبل إتمام الطلب - كانت بتعيد حساب سعر التورت المخصص من
            // غير ما تبعت hasGiftCard خالص، يعني حتى بعد إصلاح calculateCustomCakePrice
            // نفسها، أي عنصر فيه كارت إهداء كان هيتحسب سعره التقديري هنا من غير الـ30
            // جنيه، والفرق ده كان هيتعامل معاه كـ"تلاعب بالسعر" ويتفرض عليه السعر الأقل
            // تلقائياً، أو في أسوأ الأحوال يمنع إتمام الطلب - فكارت الإهداء كان مقضي
            // عليه يختفي حتى لو العميلة والموقع اتفقوا عليه صح في المحاكي.
            return window.calculateCustomCakePrice(details.persons, { printingType: details.printingType, hasGiftCard: details.hasGiftCard });
        }
        if (item.type === "custom-flower") {
            return window.calculateCustomFlowerPrice(details.flowerCount, {
                flowerType: details.flowerType,
                hasSatinRibbon: details.hasSatinRibbon,
                photoCount: details.photoCount,
                hasPhotos: details.photoCount > 0,
                hasGiftCard: details.hasGiftCard,
                cashAmount: details.cashAmount,
                chocolateBudget: details.hasChocolate ? details.chocolateBudget : 0
            });
        }

        const product = window.BoseStoreData.products?.find((/** @type {any} */ p) => p.slug === item.productSlug);
        if (!product) return parseFloat(item.finalPrice) || 0;

        return window.calculateProductFinalPrice(product, {
            printing: details.printingType
        });
    };

    /**
     * @param {Array} cart
     * @returns {{cart: Array, wasTampered: boolean}}
     */
    window.recalculateFullCart = function(cart) {
        let wasTampered = false;
        const fixedCart = (cart || []).map((/** @type {any} */ item) => {
            const trustedPrice = window.recalculateCartItemPrice(item);
            const storedPrice = parseFloat(item.finalPrice) || 0;
            if (Math.abs(trustedPrice - storedPrice) > 0.5) wasTampered = true;
            return { ...item, finalPrice: parseFloat(trustedPrice.toFixed(4)) };
        });
        return { cart: fixedCart, wasTampered };
    };

    /**
     * 🆕 [إعادة تصميم الإشعارات - سبتمبر 2026]: بدل ما كل الرسائل تبقى بنفس
     * اللون الوردي وتختفي بعد 3.2 ثانية ثابتة مهما كان طول الرسالة أو أهميتها،
     * دلوقتي فيه أربعة أنواع (success/error/warning/info) بألوان مختلفة، شريط
     * تقدّم بيوضّح الوقت المتبقي، زرار إغلاق واضح، والعدّاد بيقف تماماً لو
     * العميل حطّ إيده/ركّز على الإشعار (pause on hover/focus) - مهم خصوصاً
     * لضعاف القراءة والنظر اللي محتاجين وقت أطول أو يتحكموا في التوقيت بنفسهم
     * بدل ما يتسابقوا مع عدّاد ثابت. التوافق مع النداء القديم
     * showBoseToast(message, 4000) لسه شغال زي ما هو (duration رقم = نفس
     * المعنى القديم، من غير النوع/الأيقونة الجديدة اللي بتتفعل بس لو النداء
     * الجديد استخدم كائن خيارات).
     * @param {string} message
     * @param {number|{type?: 'success'|'error'|'warning'|'info', duration?: number, closable?: boolean}} [options]
     */
    window.showBoseToast = function (message, options) {
        if (!message) return;
        if (typeof options === 'number') options = { duration: options };
        const {
            type = 'info',
            duration = 6500,
            closable = true
        } = options || {};

        let container = document.getElementById('bose-toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'bose-toast-container';
            document.body.appendChild(container);
        }

        const toast = document.createElement('div');
        toast.className = 'bose-toast-message';
        toast.dataset.type = type;
        // 🛡️ أخطاء تتقرأ فوراً (aria-live="assertive")، باقي الأنواع بتتقرأ
        // من غير ما تقاطع اللي قارئ الشاشة بيقوله دلوقتي (aria-live="polite").
        toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
        toast.setAttribute('aria-live', type === 'error' ? 'assertive' : 'polite');

        const icon = document.createElement('span');
        icon.className = 'bose-toast-icon';
        icon.setAttribute('aria-hidden', 'true');
        toast.appendChild(icon);

        const body = document.createElement('div');
        body.className = 'bose-toast-body';
        const text = document.createElement('div');
        text.className = 'bose-toast-text';
        text.textContent = message;
        body.appendChild(text);

        let progressFill = null;
        if (duration > 0) {
            const progress = document.createElement('div');
            progress.className = 'bose-toast-progress';
            progressFill = document.createElement('div');
            progressFill.className = 'bose-toast-progress-fill';
            progress.appendChild(progressFill);
            body.appendChild(progress);
        }
        toast.appendChild(body);

        if (closable) {
            const closeBtn = document.createElement('button');
            closeBtn.type = 'button';
            closeBtn.className = 'bose-toast-close';
            closeBtn.setAttribute('aria-label', 'إغلاق الإشعار');
            closeBtn.innerHTML = '&times;';
            closeBtn.addEventListener('click', () => removeToast());
            toast.appendChild(closeBtn);
        }

        container.appendChild(toast);

        // فريم إضافي قبل إضافة is-visible عشان الـ transition يشتغل فعلاً
        // (لو ضفناها في نفس الفريم، المتصفح مش هيعمل انتقال من الحالة الابتدائية)
        requestAnimationFrame(() => {
            requestAnimationFrame(() => toast.classList.add('is-visible'));
        });

        let hideTimer = null;
        let remaining = duration;
        let startedAt = Date.now();

        function scheduleHide() {
            if (duration <= 0) return; // duration=0 يعني "متختفيش لوحدها" - العميل هو اللي يقفلها
            startedAt = Date.now();
            hideTimer = setTimeout(removeToast, remaining);
            if (progressFill) {
                requestAnimationFrame(() => {
                    progressFill.style.transition = `width ${remaining}ms linear`;
                    progressFill.style.width = '0%';
                });
            }
        }

        function pauseHide() {
            if (duration <= 0 || !hideTimer) return;
            clearTimeout(hideTimer);
            hideTimer = null;
            remaining -= (Date.now() - startedAt);
            if (progressFill) {
                const currentWidth = progressFill.getBoundingClientRect().width;
                const parentWidth = progressFill.parentElement.getBoundingClientRect().width;
                const currentPercent = parentWidth ? (currentWidth / parentWidth) * 100 : 0;
                progressFill.style.transition = 'none';
                progressFill.style.width = currentPercent + '%';
            }
        }

        function removeToast() {
            toast.classList.remove('is-visible');
            toast.classList.add('is-leaving');
            setTimeout(() => toast.remove(), 420);
        }

        toast.addEventListener('mouseenter', pauseHide);
        toast.addEventListener('mouseleave', scheduleHide);
        toast.addEventListener('focusin', pauseHide);
        toast.addEventListener('focusout', scheduleHide);

        scheduleHide();
    };

    /**
     * 🌸🌸 [نظام يتفاعل مع العميل ويتعرّف عليه]: "ملف تعريف العميل" بيتحفظ
     * محلياً في جهاز العميل (localStorage) بمجرد ما يخلّص أول طلب بنجاح -
     * اسمه، أرقام هاتفه، تفاصيل عنوانه، منطقته، وملاحظاته (حساسية/سكر خفيف +
     * ملاحظات الشحن). الهدف إن العميل ميضطرش يكتب نفس البيانات من الأول في
     * كل مرة، وإن الموقع "يفتكره" ويرحب بيه باسمه لما يرجع تاني (راجع نداء
     * showBoseToast في نهاية buildAndInjectGlobalComponents تحت).
     * @param {{name: string, phone1?: string, phone2?: string, deliveryMethod?: string, zoneId?: string, addressDetails?: string, orderNotes?: string, shippingNotes?: string}} profileData
     */
    window.saveBoseCustomerProfile = function(profileData) {
        if (!profileData || !profileData.name) return;
        try {
            localStorage.setItem('bose_customer_profile', JSON.stringify({
                name: profileData.name,
                phone1: profileData.phone1 || "",
                phone2: profileData.phone2 || "",
                deliveryMethod: profileData.deliveryMethod || "",
                zoneId: profileData.zoneId || "",
                addressDetails: profileData.addressDetails || "",
                orderNotes: profileData.orderNotes || "",
                shippingNotes: profileData.shippingNotes || "",
                savedAt: Date.now()
            }));
        } catch (e) { /* تجاهل بأمان لو التخزين المحلي ممتلئ أو غير متاح */ }
    };

    /**
     * @returns {null | {name: string, phone1: string, phone2: string, deliveryMethod: string, zoneId: string, addressDetails: string, orderNotes: string, shippingNotes: string}}
     */
    window.getBoseCustomerProfile = function() {
        try {
            const raw = localStorage.getItem('bose_customer_profile');
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            return (parsed && parsed.name) ? parsed : null;
        } catch (e) {
            return null;
        }
    };

    window.updateGlobalCartCounter = function() {
        const cartCountBadges = document.querySelectorAll('#nav-cart-count, .nav-cart-badge');
        if (cartCountBadges.length === 0) return;

        // 🛡️ [إصلاح]: الدالة دي بتشتغل في كل صفحة (تحديث عداد السلة في الهيدر)،
        // فلو بيانات bose_cart المحفوظة اتلخبطت لأي سبب، كانت هتكسر رندرة
        // الهيدر بالكامل في كل صفحات الموقع - دلوقتي بترجع سلة فاضية بأمان
        // بدل ما توقف تنفيذ باقي كود الصفحة.
        let cart = [];
        try {
            const rawCart = localStorage.getItem('bose_cart');
            cart = rawCart ? JSON.parse(rawCart) : [];
            if (!Array.isArray(cart)) cart = [];
        } catch (e) {
            console.warn("⚠️ بيانات السلة المحفوظة كانت تالفة أثناء تحديث عداد الهيدر.", e);
            cart = [];
        }
        let totalDisplayItems = 0;
        cart.forEach((/** @type {any} */ item) => {
            // ملاحظة: المنتجات المخصصة (تورت/ورد) بيتولد لها id بالشكل `${slug}-${Date.now()}`
            // يعني بينتهي بسلسلة أرقام طويلة (timestamp)، وده الفارق الحقيقي عن أكواد
            // المنتجات العادية اللي بتستخدم شرطات في كتابتها (kebab-case) زي donuts-matilda
            const hasTimestampSuffix = item.id && /-\d{10,}$/.test(String(item.id));
            const isBespokeOrCustom = item.type === "custom-cake" || 
                                      item.type === "custom-flower" || 
                                      item.type === "mini-cake" || 
                                      hasTimestampSuffix;
            totalDisplayItems += isBespokeOrCustom ? 1 : (parseInt(item.quantity, 10) || 1);
        });
        cartCountBadges.forEach((badge) => badge.textContent = String(totalDisplayItems));

        // 🛒 [سلة عائمة اتشالت]: كان هنا تبديل حالة الفقاعة العائمة - اتشال مع حذف
        // الزر نفسه، عداد السلة بقى بيتحدث بس على أيقونة الهيدر الثابتة.
    };

    /**
     * 🆕 [موحّد مع showBoseToast]: كانت دي نسخة تانية منفصلة تماماً (نفس الـ
     * CSS بس بمنطق JS مختلف، ومدة ثابتة 3 ثواني من غير أي تحكم من العميل) -
     * وهي كانت الأكتر استخدامًا فعلياً في الموقع (السلة، المفضلة، رفع صور
     * التورت/الورد، الكوبونات..إلخ)، يعني تحسين showBoseToast لوحدها كان
     * هيسيب أغلب الإشعارات الحقيقية اللي بتظهر للعميل بره التحسين. دلوقتي
     * بقت مجرد غلاف رفيع فوق showBoseToast عشان كل مكان بينادي عليها ياخد
     * نفس التصميم الجديد (نوع/أيقونة/شريط تقدّم/زرار إغلاق) تلقائياً من غير
     * ما نغيّر كل نداء ليها في كل الملفات.
     * @param {string} message
     * @param {number|{type?: 'success'|'error'|'warning'|'info', duration?: number, closable?: boolean}} [options]
     */
    window.showBoseGlobalToast = function(message, options) {
        window.showBoseToast(message, options);
    };

    /**
     * @param {HTMLElement} buttonElement
     * @param {string} productId
     */
    /**
     * 🆕 [مطالبة "بعد الإضافة للسلة" - سبتمبر 2026]: بتتنادى بعد أي إضافة
     * ناجحة للسلة (من أي مكان في الموقع - كارت منتج، محاكي تورت/ورد، بطاقة
     * هدية) وبتديلها زرارين واضحين بدل ما تفضل واقفة متلخبطة: "إتمام الطلب"
     * يودّيها checkout.html على طول، و"أكمل التسوق" يقفل المطالبة وترجع لنفس
     * الصفحة تكمل تصفح. من غير عداد اختفاء تلقائي - قرار مقصود، القرار مهم
     * كفاية إن العميلة تاخد وقتها فيه من غير ما "يفوتها" الاختيار.
     * 🧁 options.blockCheckout: لو فيه فئة لسه ناقصها الحد الأدنى للحجز، زرار
     * "إتمام الطلب" بيتحوّل لـ"أكمل اختيار النكهات" وتاني زرار بيودّي للسلة.
     * @param {{message?: string, blockCheckout?: boolean}} [options]
     */
    window.showBosePostAddToCartPrompt = function(options) {
        const message = (options && options.message) || 'تمت إضافة المنتج للسلة بنجاح 🎉';
        const blockCheckout = !!(options && options.blockCheckout);

        let overlay = document.getElementById('bose-post-add-overlay');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'bose-post-add-overlay';
            overlay.className = 'bose-post-add-overlay';
            overlay.innerHTML =
                '<div class="bose-post-add-card" role="dialog" aria-modal="true" aria-labelledby="bose-post-add-title">' +
                    '<div class="bose-post-add-icon" aria-hidden="true">✓</div>' +
                    '<p id="bose-post-add-title" class="bose-post-add-title"></p>' +
                    '<div class="bose-post-add-actions">' +
                        '<button type="button" class="bose-post-add-btn-primary" id="bose-post-add-checkout-btn">إتمام الطلب</button>' +
                        '<button type="button" class="bose-post-add-btn-secondary" id="bose-post-add-continue-btn">أكمل التسوق</button>' +
                    '</div>' +
                '</div>';
            document.body.appendChild(overlay);

            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) window.hideBosePostAddToCartPrompt();
            });
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && overlay.classList.contains('is-visible')) {
                    window.hideBosePostAddToCartPrompt();
                }
            });
            overlay.querySelector('#bose-post-add-checkout-btn').addEventListener('click', () => {
                if (overlay.dataset.blockCheckout === '1') { window.hideBosePostAddToCartPrompt(); return; }
                window.location.href = '/checkout.html';
            });
            overlay.querySelector('#bose-post-add-continue-btn').addEventListener('click', () => {
                if (overlay.dataset.blockCheckout === '1') { window.location.href = '/cart.html'; return; }
                window.hideBosePostAddToCartPrompt();
            });
        }
        overlay.dataset.blockCheckout = blockCheckout ? '1' : '0';
        const promptPrimaryBtn = overlay.querySelector('#bose-post-add-checkout-btn');
        const promptSecondaryBtn = overlay.querySelector('#bose-post-add-continue-btn');
        if (promptPrimaryBtn) promptPrimaryBtn.textContent = blockCheckout ? 'أكمل اختيار النكهات' : 'إتمام الطلب';
        if (promptSecondaryBtn) promptSecondaryBtn.textContent = blockCheckout ? 'شوفي السلة' : 'أكمل التسوق';

        const titleEl = overlay.querySelector('.bose-post-add-title');
        if (titleEl) titleEl.textContent = message;

        requestAnimationFrame(() => {
            requestAnimationFrame(() => overlay.classList.add('is-visible'));
        });
    };

    window.hideBosePostAddToCartPrompt = function() {
        const overlay = document.getElementById('bose-post-add-overlay');
        if (overlay) overlay.classList.remove('is-visible');
    };

    window.handleBoseDirectAddToCart = function(buttonElement, productId) {
        if (!window.BoseStoreData || !buttonElement) return;
        const product = window.BoseStoreData.products ? window.BoseStoreData.products.find((/** @type {any} */ p) => p.id === productId || p.slug === productId) : null;
        if (!product) return;

        // 🛡️ [إصلاح حرج - السلة كانت بتضيف التورت/البوكيه المخصص مباشرة من غير محاكي]:
        // createProductCardHTML وحدها كانت بتتأكد إن المنتج "رئيسي مرتبط بمحاكي"
        // (isBuilderMaster) قبل ما تعرض زرار "اضافة للسلة" أصلاً - أي استدعاء تاني
        // لهذه الدالة من مكان مختلف (مثلاً كارت "منتجات مقترحة" داخل صفحة السلة أو
        // صفحة منتج) كان بيعدي من غير أي فحص، فيضيف تورتة/بوكيه بسعر ووصف افتراضي
        // فارغين تماماً بدون ما العميل يختار الطعم/الشكل/عدد الأفراد من المحاكي.
        // الفحص دلوقتي بقى موجود جوه الدالة نفسها (مش بس جوه الكارت) عشان
        // مفيش أي طريقة تانية تقدر تتحايل عليه مهما كان مصدر الاستدعاء.
        const isBuilderMasterProduct = !!product.customBuilderUrl && product.builderType && product.builderType !== 'standard';
        if (isBuilderMasterProduct) {
            window.location.href = product.customBuilderUrl;
            return;
        }

        // 🍧 [نفس حارس isMixFlavor في createProductCardHTML لكن جوه الدالة نفسها]:
        // عشان مفيش أي طريقة تانية (كارت مقترحات صفحة السلة/المنتج مثلاً) تقدر
        // تتحايل على اختيار التوبينجين وتضيف المنتج مباشرة بتوبينج فاضي.
        if (product.options && product.options.mixFlavor === true) {
            window.location.href = `/product.html?slug=${encodeURIComponent(product.slug)}`;
            return;
        }

        // 🛡️ [V14.0]: حارس أخير يمنع إضافة منتج نفدت كميته للسلة حتى لو حصل أي
        // استدعاء مباشر للدالة دي متجاوز لواجهة الزرار المعطّل في createProductCardHTML.
        if (product.isAvailable === false) {
            if (typeof window.showBoseGlobalToast === 'function') {
                window.showBoseGlobalToast('معلش، الصنف ده خلص من المخزن دلوقتي.', { type: 'warning' });
            }
            return;
        }

        const cardContainer = buttonElement.closest('.product-card-unified');
        let qty = 1;
        if (cardContainer) {
            /** @type {HTMLInputElement|null} */
            const qtyInput = cardContainer.querySelector('.input-qty-value');
            if (qtyInput) qty = parseInt(qtyInput.value, 10) || 1;
        }

        // 👑 [إصلاح جذري - كارثة الأحجام]: نقرأ الحجم اللي العميل اختاره فعلياً من
        // تبويب الحجم المصغر جوه الكارت (لو المنتج بيدعم أكتر من حجم) بدل ما نضيفه
        // دايماً بأرخص حجم افتراضي زي ما كان بيحصل قبل كده في أي كارت خارج صفحة الفئة.
        const selectedSize = cardContainer ? (cardContainer.dataset.selectedSize || null) : null;
        /** @type {{size?: string, filling?: string, allergyNote?: string, flavors?: string[]}} */
        const addOpts = selectedSize ? { size: selectedSize } : {};
        // ⚠️ [خانة الحساسية - صفحة الكب كيك]: لو العميل كتب مشكلة صحية مع أي أكل، بتتسجل مع السطر ده بالذات.
        const allergyEl = cardContainer ? cardContainer.querySelector('.bose-allergy-input') : null;
        const allergyText = allergyEl ? String(/** @type {HTMLTextAreaElement} */ (allergyEl).value || '').trim().slice(0, 300) : '';
        if (allergyText) addOpts.allergyNote = allergyText;

        // 🍓 [اختيار نكهات الميني تورتة]: نكهة واحدة على الأقل ولحد أقصى (نكهتين) من القايمة المسموحة للمنتج بس.
        const pickWrap = cardContainer ? cardContainer.querySelector('.bose-pick-wrap') : null;
        if (pickWrap) {
            const pickCfg = (product.options && product.options.flavorPick) || {};
            const allowed = Array.isArray(pickCfg.items) ? pickCfg.items : [];
            const maxPick = parseInt(pickCfg.max, 10) || 2;
            const picked = Array.from(pickWrap.querySelectorAll('.bose-pick-chip.is-on'))
                .map((c) => String(c.getAttribute('data-flavor') || '').trim())
                .filter((f) => f && allowed.includes(f))
                .slice(0, maxPick);
            if (!picked.length) {
                window.showBoseToast('اختار نكهة واحدة على الأقل 🍓', { type: 'error', duration: 4500 });
                pickWrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
            }
            addOpts.flavors = picked;
        }

        // 🧁 [اختيار الحشو - السينابون]: لو فئة المنتج ليها خيارات حشو، لازم يتسجل حشو
        // صالح دايماً (اللي العميلة اختارته من الكارت، أو الأول كافتراضي لو الكارت
        // مالوش اختيار - زي كروت المقترحات) - وبيتحقق منه هنا مش بس في الواجهة.
        const boseCatRules = window.getBoseCategoryOrderRules(product.category);
        let selectedFilling = null;
        if (boseCatRules.fillings.length) {
            const pickedFilling = cardContainer ? (cardContainer.dataset.selectedFilling || '') : '';
            selectedFilling = boseCatRules.fillings.includes(pickedFilling) ? pickedFilling : boseCatRules.fillings[0];
            addOpts.filling = selectedFilling;
        }

        // 🛡️ [إصلاح]: لو بيانات السلة المحفوظة تالفة، منمنعش العميلة من الإضافة -
        // بنرجع سلة فاضية ونكمل عادي بدل ما الضغطة على "أضف للسلة" تفشل بصمت.
        let cart = [];
        try {
            const rawCart = localStorage.getItem('bose_cart');
            cart = rawCart ? JSON.parse(rawCart) : [];
            if (!Array.isArray(cart)) cart = [];
        } catch (e) {
            console.warn("⚠️ بيانات السلة المحفوظة كانت تالفة أثناء الإضافة، تم البدء بسلة فاضية.", e);
            cart = [];
        }
        // السطر بيتميّز بالحجم والحشو معاً: نفس النكهة بحشو مختلف = سطر منفصل في السلة.
        const cartLineId = [product.slug, selectedSize, selectedFilling ? `fill-${encodeURIComponent(selectedFilling)}` : null, allergyText ? `note-${Date.now()}` : null, addOpts.flavors ? `pick-${encodeURIComponent(addOpts.flavors.join('+'))}` : null].filter(Boolean).join('-');
        // 🛡️ [إصلاح]: نفس الحد الأقصى المنطقي المطبّق في صفحة السلة (20 قطعة)،
        // عشان العميلة متقدرش تتخطاه حتى وهي لسه في صفحة المنتج/الفئة.
        const MAX_QTY_FROM_PRODUCT_CARD = 20;
        const existingItem = cart.find((/** @type {any} */ item) => item.id === cartLineId);
        if (existingItem) {
            existingItem.quantity = Math.min(existingItem.quantity + qty, MAX_QTY_FROM_PRODUCT_CARD);
        } else {
            const cappedQty = Math.min(qty, MAX_QTY_FROM_PRODUCT_CARD);
            const newItem = window.createCartItem(product, addOpts, cappedQty);
            if (newItem) { newItem.id = cartLineId; cart.push(newItem); }
        }

        localStorage.setItem('bose_cart', JSON.stringify(cart));
        window.updateGlobalCartCounter();

        // 📊 [نمو - AddToCart]: حدث تجاري حقيقي لكل الأماكن اللي بتستخدم الدالة
        // دي (كارت المنتج في الفئة/المنيو/اقتراحات صفحة السلة والمنتج).
        const finalUnitPriceForEvent = window.calculateProductFinalPrice(product, addOpts);
        window.fireBoseCommerceEvent('add_to_cart', {
            value: finalUnitPriceForEvent * qty, currency: window.BoseStoreData?.store?.currency || 'EGP',
            contentId: product.id || product.slug, contentName: product.title, quantity: qty
        });

        if (cardContainer) {
            /** @type {HTMLInputElement|null} */ const qtyInput = cardContainer.querySelector('.input-qty-value');
            const priceDisplay = cardContainer.querySelector('.product-card-price');
            const finalUnitPrice = window.calculateProductFinalPrice(product, addOpts);
            if (qtyInput) qtyInput.value = "1";
            if (priceDisplay) {
                const priceSpan = priceDisplay.querySelector('span');
                if (priceSpan) priceSpan.textContent = `${Math.round(finalUnitPrice)} جنيه`;
                else priceDisplay.textContent = `${Math.round(finalUnitPrice)} جنيه`;
            }
        }

        const originalHtml = buttonElement.innerHTML;
        buttonElement.innerHTML = '<i class="fa-solid fa-check"></i> تمت الإضافة';
        buttonElement.classList.add('is-added');
        /** @type {HTMLButtonElement} */ (buttonElement).disabled = true;

        // 🧁 [أقل كمية للحجز]: لو الفئة ليها حد أدنى، الرسالة بتقول للعميلة وصلت لفين
        // وناقص كام قطعة، وزرار "إتمام الطلب" بيتحوّل لـ"أكمل اختيار النكهات" لحد ما الحد يتحقق.
        let promptMessage = 'تمت إضافة المنتج للسلة بنجاح 🎉';
        let promptBlocksCheckout = false;
        const minStatusForCat = window.getBoseCartMinQtyStatus(cart).find((/** @type {any} */ st) => st.categoryId === product.category);
        if (minStatusForCat) {
            if (minStatusForCat.ok) {
                promptMessage = `تمت الإضافة 🎉 - عندك ${minStatusForCat.pieces} قطع ${minStatusForCat.title}، والحد الأدنى اتحقق ✅`;
            } else {
                promptMessage = `تمت الإضافة 🎉 - عندك ${minStatusForCat.pieces} من ${minStatusForCat.minQty} قطع ${minStatusForCat.title}. ناقص ${minStatusForCat.missing} قطع عشان تكمّلي الطلب.`;
                promptBlocksCheckout = true;
            }
        }
        window.showBosePostAddToCartPrompt({ message: promptMessage, blockCheckout: promptBlocksCheckout });

        setTimeout(() => {
            buttonElement.innerHTML = originalHtml;
            buttonElement.classList.remove('is-added');
            /** @type {HTMLButtonElement} */ (buttonElement).disabled = false;
        }, 2500);
    };

    /**
     * 🍧 [حل مشكلة "مش عارف يختار من خلاله" - إضافة منتج الميكس للسلة]: نظير
     * window.handleBoseDirectAddToCart لكن مخصص لمنتج ميكس داخل نافذة تفاصيل
     * المنتج (category.html) - بيقرأ التوبينجين اللي اختارتهم العميلة فعلاً من
     * `card._boseMixSelection` (بتتخزن هناك بواسطة renderBoseMixToppingPickerInModal
     * لحظة كل اختيار)، وبيرفض الإضافة تماماً لو لسه ناقص توبينج واحد على الأقل -
     * نفس حماية الزرار المعطّل بصريًا، لكن جوه الدالة نفسها كمان (دفاع مزدوج).
     * @param {HTMLElement} buttonElement
     * @param {string} productId
     */
    window.handleBoseMixAddToCartClick = function(buttonElement, productId) {
        if (!window.BoseStoreData || !buttonElement) return;
        const product = window.BoseStoreData.products ? window.BoseStoreData.products.find((/** @type {any} */ p) => p.id === productId || p.slug === productId) : null;
        if (!product) return;

        const cardContainer = buttonElement.closest('.product-card-unified');
        const sel = cardContainer && /** @type {any} */ (cardContainer)._boseMixSelection;
        if (!sel || !sel.mixToppingASlug || !sel.mixToppingBSlug) {
            if (typeof window.showBoseGlobalToast === 'function') {
                window.showBoseGlobalToast('اختاري توبينجين مختلفين الأول قبل ما تضيفي للسلة 🍧', { type: 'warning' });
            }
            return;
        }

        let qty = 1;
        if (cardContainer) {
            /** @type {HTMLInputElement|null} */
            const qtyInput = cardContainer.querySelector('.input-qty-value');
            if (qtyInput) qty = parseInt(qtyInput.value, 10) || 1;
        }

        const addOpts = {
            mixToppingASlug: sel.mixToppingASlug,
            mixToppingBSlug: sel.mixToppingBSlug,
            mixToppingAName: sel.mixToppingAName,
            mixToppingBName: sel.mixToppingBName,
            flavorName: `${sel.mixToppingAName} + ${sel.mixToppingBName}`,
        };
        // ⚠️ [خانة الحساسية]: بتتسجل مع سطر الميكس لو العميل كتب حاجة.
        const mixAllergyEl = cardContainer ? cardContainer.querySelector('.bose-allergy-input') : null;
        const mixAllergyText = mixAllergyEl ? String(/** @type {HTMLTextAreaElement} */ (mixAllergyEl).value || '').trim().slice(0, 300) : '';
        if (mixAllergyText) /** @type {any} */ (addOpts).allergyNote = mixAllergyText;

        let cart = [];
        try {
            const rawCart = localStorage.getItem('bose_cart');
            cart = rawCart ? JSON.parse(rawCart) : [];
            if (!Array.isArray(cart)) cart = [];
        } catch (e) {
            console.warn("⚠️ بيانات السلة المحفوظة كانت تالفة أثناء إضافة منتج الميكس، تم البدء بسلة فاضية.", e);
            cart = [];
        }

        // 🍧 [نفس منطق إيجاد سطر السلة المطابق زي أي منتج تاني قابل للتخصيص]: مزيج
        // توبينجين معين (مش أي مزيج) هو اللي بيحدد لو ده "نفس المنتج" لغرض جمع
        // الكمية - مزيج مختلف (توبينجات مختلفة) لازم ياخد سطر منفصل في السلة.
        const MAX_QTY_FROM_PRODUCT_CARD = 20;
        const existingItem = mixAllergyText ? null : cart.find((/** @type {any} */ item) =>
            item.productSlug === product.slug && item.flavorName === addOpts.flavorName && !(item.customDetails && item.customDetails.allergyNote));
        if (existingItem) {
            existingItem.quantity = Math.min(existingItem.quantity + qty, MAX_QTY_FROM_PRODUCT_CARD);
        } else {
            const cappedQty = Math.min(qty, MAX_QTY_FROM_PRODUCT_CARD);
            const newItem = window.createCartItem(product, addOpts, cappedQty);
            if (newItem) cart.push(newItem);
        }

        localStorage.setItem('bose_cart', JSON.stringify(cart));
        window.updateGlobalCartCounter();

        const finalUnitPriceForEvent = window.calculateProductFinalPrice(product, addOpts);
        window.fireBoseCommerceEvent('add_to_cart', {
            value: finalUnitPriceForEvent * qty, currency: window.BoseStoreData?.store?.currency || 'EGP',
            contentId: product.id || product.slug, contentName: product.title, quantity: qty
        });

        const originalHtml = buttonElement.innerHTML;
        buttonElement.innerHTML = '<i class="fa-solid fa-check"></i> تمت الإضافة';
        buttonElement.classList.add('is-added');
        /** @type {HTMLButtonElement} */ (buttonElement).disabled = true;

        window.showBosePostAddToCartPrompt({ message: 'تمت إضافة المنتج للسلة بنجاح 🎉' });

        setTimeout(() => {
            buttonElement.innerHTML = originalHtml;
            buttonElement.classList.remove('is-added');
            /** @type {HTMLButtonElement} */ (buttonElement).disabled = false;
        }, 2500);
    };

    function injectEarlyDependencies() {
        if (!document.querySelector('link[href*="fonts.googleapis.com"]')) {
            const p1 = document.createElement('link'); p1.rel = 'preconnect'; p1.href = 'https://fonts.googleapis.com';
            const p2 = document.createElement('link'); p2.rel = 'preconnect'; p2.href = 'https://fonts.gstatic.com'; p2.crossOrigin = 'anonymous';
            const font = document.createElement('link'); font.rel = 'stylesheet'; font.href = 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&display=swap';
            document.head.append(p1, p2, font);
        }
        /* 🛡️ [إصلاح جذري - اختفاء الأيقونات]: الأيقونات بقت مُستضافة محليًا (/vendor/fontawesome/)
           بدل CDN خارجي، فالشرط هنا لازم يتعرّف على المسار الجديد "fontawesome" (من غير شرطة)
           مش بس القديم "font-awesome" (بشرطة) - غير كده كان هيفضل يحقن رابط الـCDN القديم
           من جديد في كل صفحة ويرجّع نفس مشكلة الاعتماد على مصدر خارجي واحد. */
        if (!document.querySelector('link[href*="fontawesome"], link[href*="font-awesome"]')) {
            const fa = document.createElement('link'); fa.rel = 'stylesheet'; fa.href = '/vendor/fontawesome/css/all.min.css?v=2026_local_v1.0';
            document.head.appendChild(fa);
        }
        // 🛡️ [إصلاح - المرحلة 3]: manifest.json كان موجود كملف بس مش متربط بأي صفحة،
        // فكانت ميزة "تثبيت الموقع كتطبيق" (PWA) معطّلة فعلياً بدون أي فايدة من وجود
        // الملف. الحقن هنا مركزي في المحرك الرئيسي بدل تكرار الوسم يدوياً في كل صفحة.
        if (!document.querySelector('link[rel="manifest"]')) {
            const manifest = document.createElement('link'); manifest.rel = 'manifest'; manifest.href = '/manifest.json';
            document.head.appendChild(manifest);
        }
        if (!document.querySelector('meta[name="theme-color"]')) {
            const theme = document.createElement('meta'); theme.name = 'theme-color'; theme.content = '#FF91A4';
            document.head.appendChild(theme);
        }
    }

    function applyGlobalSEOAndBranding() {
        if (!window.BoseStoreData) return;
        const data = window.BoseStoreData;
        if (data.seo && data.seo.title && document.title !== data.seo.title) {
            document.title = data.seo.title;
        }
        injectBoseStructuredData(data);
    }

    /**
     * 🔍👑 [SEO/GEO - بيانات مهيكلة Schema.org]: بيانات JSON-LD موحّدة (منظمة +
     * نشاط تجاري محلي + موقع إلكتروني) بتتحقن في كل صفحة من هنا مركزياً، بقيم حية
     * جايه فعلياً من إعدادات المتجر في قاعدة البيانات (اسم المتجر، اللوجو، الهاتف،
     * روابط السوشيال ميديا، عنوان الاستلام) - مش بيانات ثابتة مكتوبة يدوياً هتفضل
     * قديمة أول ما حد يغيّر حاجة من لوحة التحكم.
     *
     * ليه ده مهم:
     * 1) هو الطريقة الرسمية اللي جوجل بيعتمد عليها عشان يعرض لوجو البراند بجانب
     *    اسم الموقع في نتائج البحث (Organization.logo) بدل الأيقونة الافتراضية.
     * 2) بيدي محركات البحث والذكاء الاصطناعي (ChatGPT/Perplexity/Google AI Overviews)
     *    فهم واضح ومباشر لهوية النشاط التجاري (اسمه، نوعه Bakery، رقم تواصله،
     *    حساباته الرسمية) بدل ما يحاولوا "يخمّنوا" ده من النص العادي - ده جوهر
     *    الـ GEO (Generative Engine Optimization).
     * 3) WebSite schema بيفتح الباب لظهور مربع بحث مباشر (Sitelinks Search Box)
     *    جوه نتيجة جوجل نفسها.
     */
    function injectBoseStructuredData(data) {
        try {
            const store = data.store || {};
            const social = data.social || {};
            const seo = data.seo || {};
            const pageUrl = window.location.origin + window.location.pathname;
            const logoUrl = store.logo || "/images/logo-512.png";
            const storeName = store.name || "حلويات بوسي";

            const sameAs = [social.facebook, social.instagram, social.tiktok].filter(Boolean);

            const graph = [
                {
                    "@type": ["Organization", "Bakery", "Florist"],
                    "@id": window.location.origin + "/#organization",
                    "name": storeName,
                    "url": window.location.origin + "/",
                    "logo": logoUrl,
                    "image": logoUrl,
                    "description": seo.description || store.slogan || "",
                    ...(store.phone ? { "telephone": store.phone } : {}),
                    ...(sameAs.length ? { "sameAs": sameAs } : {}),
                    ...(store.pickup && store.pickup.address ? {
                        "address": {
                            "@type": "PostalAddress",
                            "streetAddress": store.pickup.address,
                            "addressLocality": "الفرافرة",
                            "addressRegion": "الوادي الجديد",
                            "addressCountry": "EG"
                        }
                    } : {}),
                    // 🔍👑 [GEO - كتالوج خدمات صريح]: قائمة منظّمة بأهم "خدمات" النشاط
                    // (مش بس منتجات جاهزة) - بتدّي أي AI/محرك بحث تأكيد مباشر ومهيكل
                    // إن تصميم بوكيه الورد المخصص هو خدمة أساسية بتقدَّم فعلاً، بنفس
                    // وزن تصميم التورتة المخصصة، بدل ما يعتمد بس على نص FAQ حر تحت.
                    "hasOfferCatalog": {
                        "@type": "OfferCatalog",
                        "name": `خدمات ومنتجات ${storeName}`,
                        "itemListElement": [
                            {
                                "@type": "Offer",
                                "itemOffered": {
                                    "@type": "Service",
                                    "name": "تصميم بوكيه ورد مخصص",
                                    "description": "تصميم بوكيه ورد حسب الطلب - طبيعي أو صناعي فاخر أو ساتان، بأي عدد وإضافات.",
                                    "url": window.location.origin + "/flower-builder.html"
                                }
                            },
                            {
                                "@type": "Offer",
                                "itemOffered": {
                                    "@type": "Service",
                                    "name": "تصميم تورتة مخصصة",
                                    "description": "تصميم تورتة حسب الطلب - النكهة والشكل وعدد الأفراد والطباعة والرسالة.",
                                    "url": window.location.origin + "/cake-builder.html"
                                }
                            },
                            {
                                "@type": "Offer",
                                "itemOffered": {
                                    "@type": "Product",
                                    "name": "حلويات جاهزة (كب كيك، دوناتس، جاتوهات وأكتر)",
                                    "url": window.location.origin + "/menu.html"
                                }
                            }
                        ]
                    }
                },
                {
                    "@type": "WebSite",
                    "@id": window.location.origin + "/#website",
                    "url": window.location.origin + "/",
                    "name": storeName,
                    "publisher": { "@id": window.location.origin + "/#organization" },
                    "inLanguage": "ar"
                }
            ];

            const jsonLd = { "@context": "https://schema.org", "@graph": graph };

            // 🤖👑 [GEO - تصدر محركات البحث الذكية وترشيح الـ AI]: FAQPage schema بس على
            // الرئيسية (لازم يتطابق مع محتوى ظاهر فعلياً في الصفحة - قسم "أسئلة شائعة"
            // تحت، مش بيانات مخفية). ده اللي بيخلي ChatGPT/Perplexity/Google AI Overview
            // يقدروا يقتبسوا إجابات دقيقة عن حلويات بوسي بدل ما يتجاهلوا الموقع تماماً -
            // محركات الذكاء الاصطناعي بتفضل صفحات فيها إجابات واضحة سؤال/جواب على
            // فقرات تسويقية عامة. كل الإجابات مبنية على حقائق حقيقية من الموقع نفسه
            // (صفحة الدفع، صفحة "من نحن") مفيش أي رقم أو ادعاء مختلق.
            if (window.location.pathname === "/" || window.location.pathname.endsWith("/index.html")) {
                jsonLd["@graph"].push({
                    "@type": "FAQPage",
                    "mainEntity": [
                        {
                            "@type": "Question",
                            "name": "إزاي أقدر أطلب من حلويات بوسي؟",
                            "acceptedAnswer": { "@type": "Answer", "text": "تقدري تتصفحي المنتجات على الموقع وتختاري اللي يعجبك، أو تصممي تورتة أو بوكيه ورد بنفسك عن طريق المحاكي التفاعلي، وبعدها تكمّلي طلبك وهيتواصل معاكِ فريقنا على واتساب لتأكيد التفاصيل والدفع." },
                        },
                        {
                            "@type": "Question",
                            "name": "المكونات اللي بتستخدموها آمنة وطبيعية؟",
                            "acceptedAnswer": { "@type": "Answer", "text": "نعم، كل منتجاتنا بتتحضر بمكونات طبيعية طازجة، وخالية تماماً من أي إضافات تجارية ضارة، لأن الأمان الصحي جزء أساسي من فلسفة حلويات بوسي من أول يوم." },
                        },
                        {
                            "@type": "Question",
                            "name": "إيه طرق الدفع المتاحة؟",
                            "acceptedAnswer": { "@type": "Answer", "text": "في صفحة إتمام الطلب تختاري بين الدفع عند الاستلام (كاش وقت الاستلام) أو الدفع أونلاين بالتحويل على InstaPay أو محفظة إلكترونية، وطلبك بيتسجل فوراً وبنتواصل معاكي لتأكيده." },
                        },
                        {
                            "@type": "Question",
                            "name": "فيه توصيل ولا استلام من المحل بس؟",
                            "acceptedAnswer": { "@type": "Answer", "text": "الاتنين متاحين - تقدري تختاري التوصيل لباب البيت أو الاستلام مباشرة، حسب الأسهل لك وقت إتمام الطلب." },
                        },
                        {
                            "@type": "Question",
                            "name": "أقدر أصمم تورتة أو بوكيه ورد بنفسي؟",
                            "acceptedAnswer": { "@type": "Answer", "text": "أيوة، عندنا محاكي تفاعلي مخصص لتصميم التورتات وبوكيهات الورد خطوة بخطوة حسب ذوقك ومناسبتك، وتقدري تشوفي السعر بيتغير مباشرة مع كل اختيار." },
                        },
                    ],
                });
            }

            let script = document.getElementById("bose-structured-data");
            if (!script) {
                script = document.createElement("script");
                script.type = "application/ld+json";
                script.id = "bose-structured-data";
                document.head.appendChild(script);
            }
            script.textContent = JSON.stringify(jsonLd);
        } catch (e) {
            // فشل حقن البيانات المهيكلة مش لازم يكسر الموقع - نتجاهله بأمان
        }
    }

    /**
     * 👑👑 [مرحلة جديدة - تحميل التطبيق]: نافذة ترحيبية بهوية حلويات بوسي بالكامل
     * (وردي/أبيض/ذهبي، خط Cairo) بتظهر للعميل بعد ثواني من دخوله الموقع لأول مرة،
     * بتستخدم شخصية الشيف بتاعة اللوجو (مش أي ماسكوت جاهز)، وبتدعو العميل يثبّت
     * تطبيق الويب (PWA) بتاعنا على شاشته الرئيسية زي أي تطبيق عادي.
     *
     * ✅ [تم]: رابط الصورة تحت هو صورة الماسكوت الحقيقية اللي اترفعت على
     * Cloudinary فعليًا (مش اللوجو العادي زي قبل كده).
     */
    // 🎨 [تحسين شكل الصورة - طلب صاحبة المتجر]: نفس الصورة الأصلية بالظبط، لكن
    // بنضيف باراميترز Cloudinary لجودة/دقة أعلى عند التسليم (نفس أسلوب q_auto/f_auto
    // المستخدم بالفعل مع الفيديوهات في الموقع) - بيخلي الصورة أوضح وأنضف لما تتعرض
    // بحجم أكبر من قبل، من غير ما نرفع أي ملف جديد. w_500 بيطلب نسخة أعلى دقة عشان
    // تبقى واضحة (retina) حتى بعد التكبير الجديد في الـ CSS.
    const BOSE_APP_MASCOT_IMAGE_URL = "https://res.cloudinary.com/dyx4w0dr1/image/upload/f_auto,q_auto,w_500/v1787925413/1786711441254_r3nmln.jpg";

    function setupAppInstallPopup() {
        // لو التطبيق شغال بالفعل كـ PWA مثبّت (standalone)، العميل مثبّته أصلاً - متعرضيش عليه يثبّته تاني
        const alreadyInstalled = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
        if (alreadyInstalled) return;
        if (localStorage.getItem('bose_app_installed_flag') === 'true') return;

        // 🛡️👑 [إصلاح - طلب صاحبة المتجر]: النافذة دي بتقفل شاشة السلة/الدفع بالكامل
        // (overlay بملء الشاشة) في أهم وأحرج خطوتين في رحلة الشراء - العميلة ممكن
        // تحس إن الموقع "معلّق" أو إن فيه مشكلة وهي في نص إتمام طلبها. منمنعش النافذة
        // من الظهور خالص في السلة وصفحة الدفع.
        const currentPath = window.location.pathname;
        if (currentPath.endsWith('/cart.html') || currentPath.endsWith('/checkout.html')) return;

        // 👑 [تعديل بناءً على طلب صاحبة المتجر]: شلنا فكرة "متتكررش قبل 14 يوم" نهائياً.
        // النافذة دلوقتي بتظهر في كل *دخول جديد* للموقع (فتح تبويب/متصفح جديد) طول
        // ما العميل لسه ما ثبّتش التطبيق فعلياً - مفيش أي تأجيل زمني تاني. بنستخدم
        // sessionStorage (مش localStorage) عشان نمنع بس ظهورها المزعج في كل صفحة
        // تانية العميل يدخلها *جوه نفس الجلسة/التبويب الحالي* بعد ما قفلها فعلاً -
        // لكن أي دخول جديد للموقع (تبويب جديد/فتح المتصفح تاني) هيوريها له تاني من الأول.
        if (sessionStorage.getItem('bose_app_popup_dismissed_this_session') === 'true') return;

        // 🆕👑 [تعديل بناءً على طلب صاحبة المتجر]: زودنا اختيار "متظهرش تاني" دائم -
        // لو العميلة حطت صح جنبها وقفلت النافذة، بنسجل علامة دائمة في localStorage
        // ومتفضلش تظهرلها تاني في أي زيارة جاية أبداً (بعكس sessionStorage اللي
        // بيتصفر مع كل جلسة/تبويب جديد).
        if (localStorage.getItem('bose_app_popup_permanently_dismissed') === 'true') return;

        const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);

        const closePopup = () => {
            const popup = document.getElementById('bose-app-install-popup-overlay');
            const dontShowCheckbox = document.getElementById('bose-app-install-dont-show-again');
            if (dontShowCheckbox && dontShowCheckbox.checked) {
                localStorage.setItem('bose_app_popup_permanently_dismissed', 'true');
            }
            if (popup) popup.remove();
            sessionStorage.setItem('bose_app_popup_dismissed_this_session', 'true');
        };
        // 🛡️🆕 [إصلاح - أولوية الجولة عند طلب صريح من العميلة]: لو العميلة دوست
        // "آه وريني" على توست الجولة والنافذة كانت فاتحة في نفس اللحظة (سباق
        // توقيت نادر جداً بس وارد)، guided-tour.js بينادي الدالة دي عشان يقفل
        // النافذة فوراً من غير ما يستنى - فعل مستخدم صريح لازم ياخد الأولوية
        // على نافذة ترويجية سلبية، مش يستنى دقيقة كاملة لحد ما النافذة "تلاقي
        // وقتها" تتقفل لوحدها.
        window.boseCloseAppInstallPopup = closePopup;

        const showPopup = () => {
            // ضمان أخير: لو فتحت صفحة تانية في نفس الجلسة والنافذة ظهرت فعلاً قبل كده، منكررهاش
            if (document.getElementById('bose-app-install-popup-overlay')) return;

            // 🛡️🆕 [إصلاح - فحص أخير لحظي]: بين آخر مرة اتفحص فيها busy() في
            // showPopupWhenTourIsClear وبين تنفيذ السطر ده ممكن يكون العميلة
            // وافقت على توست الجولة فعلاً (سباق نادر بميلي ثانية) - فحص أخير
            // متزامن هنا (مش setTimeout تاني) يقفل الاحتمال ده تماماً بدل ما
            // يتفتح النافذتين مع بعض بفارق أجزاء من الثانية.
            if (typeof window.isBoseOnboardingOverlayBusy === 'function' && window.isBoseOnboardingOverlayBusy()) {
                setTimeout(showPopupWhenTourIsClear, 700);
                return;
            }

            const ctaHtml = isIOS
                ? `<div class="bose-app-install-ios-note">
                        <i class="fa-solid fa-arrow-up-from-bracket"></i>
                        من متصفح Safari: اضغطي زر "المشاركة" تحت، واختاري <strong>"إضافة إلى الشاشة الرئيسية"</strong>
                   </div>`
                : `<button type="button" id="bose-app-install-cta-btn" class="bose-app-install-cta-btn">
                        <i class="fa-solid fa-download"></i> ثبّتي التطبيق الآن
                   </button>`;

            const popupHtml = `
                <div id="bose-app-install-popup-overlay" class="bose-app-install-popup-overlay">
                    <div class="bose-app-install-popup-card" role="dialog" aria-modal="true" aria-label="تثبيت تطبيق حلويات بوسي">
                        <button type="button" class="bose-app-install-close-btn" id="bose-app-install-close-btn" aria-label="إغلاق"><i class="fa-solid fa-xmark"></i></button>
                        <div class="bose-app-install-mascot-wrapper">
                            <img src="${BOSE_APP_MASCOT_IMAGE_URL}" alt="شيف حلويات بوسي" class="bose-app-install-mascot-img" width="210" height="210" loading="lazy" />
                        </div>
                        <h3 class="bose-app-install-title">حمّلي تطبيقنا! 🎀</h3>
                        <p class="bose-app-install-desc">اطلبي حلوياتك المفضلة في ثواني، واستلمي عروضنا الحصرية أول بأول من غير ما تفوتك حاجة</p>
                        ${ctaHtml}
                        <button type="button" class="bose-app-install-secondary-link" id="bose-app-install-later-btn">مش دلوقتي</button>
                        <label class="bose-app-install-dont-show-label" for="bose-app-install-dont-show-again">
                            <input type="checkbox" id="bose-app-install-dont-show-again" />
                            <span>متظهرش تاني</span>
                        </label>
                    </div>
                </div>
            `;
            document.body.insertAdjacentHTML('beforeend', popupHtml);

            const overlay = document.getElementById('bose-app-install-popup-overlay');
            const closeBtn = document.getElementById('bose-app-install-close-btn');
            const laterBtn = document.getElementById('bose-app-install-later-btn');
            const ctaBtn = document.getElementById('bose-app-install-cta-btn');

            if (closeBtn) closeBtn.addEventListener('click', closePopup);
            if (laterBtn) laterBtn.addEventListener('click', closePopup);
            if (overlay) overlay.addEventListener('click', (e) => { if (e.target === overlay) closePopup(); });
            if (ctaBtn) {
                ctaBtn.addEventListener('click', async () => {
                    await window.triggerBoseAppInstall();
                    closePopup();
                });
            }
        };

        // 🛡️🆕 [إصلاح - تكدس نافذة التطبيق فوق الجولة التعريفية]: النافذة دي
        // كانت بتظهر بعد 3.5 ثانية بشكل مستقل تماماً عن نظام الجولة التعريفية
        // (js/guided-tour.js) - لو العميلة كانت وسط جولة تعريفية شغالة (نفس
        // z-index تقريباً: 99999 للاتنين)، النافذتين كانوا بيترصّوا فوق بعض
        // فجأة في نفس اللحظة، وده بالظبط اللي ظهر في اسكرين شوت صاحبة المتجر
        // (كارت الجولة "16/15" وكارت "حمّلي تطبيقنا" ظاهرين مع بعض في نفس
        // اللحظة). الحل: قبل ما نعرض النافذة، بنتأكد إن مفيش جولة تعريفية
        // شغالة دلوقتي (بنقرا نفس مفتاح localStorage اللي guided-tour.js
        // بيحفظ فيه حالة الجولة - bose_guided_tour_state_v4 - وبنفحص .active).
        // لو فيه جولة شغالة، بنأجل ظهور النافذة وبنعيد المحاولة كل ثانيتين
        // (سقف 30 محاولة = دقيقة كحد أقصى) لحد ما الجولة تخلص أو العميلة
        // تقفلها - النافذة برضه بتحترم كل قواعد عدم التكرار العادية بتاعتها.
        // 🛡️🆕 [إصلاح - النافذة كانت بترصّ فوق قايمة اختيار الجولة]: الفحص ده
        // كان بيتأكد بس إن فيه *جولة بدأت فعلياً* (state.active) - لكن لو
        // العميلة دوست على زرار "الجولة" العائم وفتحت قايمة الاختيار من غير
        // ما تختار جولة لسه، الحالة دي مش متسجلة في bose_guided_tour_state_v4
        // خالص، فالنافذة كانت بتحسب إن مفيش جولة شغالة وتظهر فوق القايمة
        // المفتوحة فجأة. دلوقتي بنفحص كمان كلاس bose-tour-fab-panel-open.
        function isBoseGuidedTourCurrentlyActive() {
            try {
                const panel = document.getElementById('bose-tour-fab-panel');
                if (panel && panel.classList.contains('bose-tour-fab-panel-open')) return true;
                const raw = localStorage.getItem('bose_guided_tour_state_v4');
                if (!raw) return false;
                const state = JSON.parse(raw);
                return !!(state && state.active);
            } catch (e) {
                return false;
            }
        }

        // 🛡️🆕 [إصلاح جذري - تكدس نافذة التطبيق فوق الجولة التعريفية]: كانت
        // بتفحص بس "الجولة الفعلية شغالة؟" (تجاهلت توست الدعوة الصغير قبلها)
        // وكل فحص كل ثانيتين (فترة كافية عشان العميلة توافق على التوست وتبدأ
        // جولة كاملة قبل الفحص الجاي). دلوقتي بتستخدم isBoseOnboardingOverlayBusy
        // الموحدة (نافذة + توست + جولة مع بعض) بفحص أسرع (700ms) + فحص أخير
        // مباشرة قبل الحقن الفعلي في showPopup() عشان نقفل شباك السباق لأقل
        // ما يمكن.
        let tourWaitAttempts = 0;
        function showPopupWhenTourIsClear() {
            const busy = typeof window.isBoseOnboardingOverlayBusy === 'function'
                ? window.isBoseOnboardingOverlayBusy()
                : isBoseGuidedTourCurrentlyActive();
            if (busy && tourWaitAttempts < 85) { // ≈ دقيقة كحد أقصى بفترة 700ms
                tourWaitAttempts++;
                setTimeout(showPopupWhenTourIsClear, 700);
                return;
            }
            showPopup();
        }

        // نستنى شوية ثواني بعد التحميل الكامل عشان النافذة متبانش فجأة لحظة ما العميل
        // لسه بيحمل الصفحة - إحساس أهدى واحترافي أكتر من ظهور فوري صادم
        setTimeout(showPopupWhenTourIsClear, 3500);
    }

    function buildAndInjectGlobalComponents() {
        const data = window.BoseStoreData;
        if (!data) return;

        // 🏷️ [العروض زي الفوري]: روابط العروض (القائمة الجانبية + الشريط السفلي) بتظهر بس وقت
        // وجود عرض شغال فعلاً، وبتختفي لوحدها لما العروض تخلص. نفس شرط بلوك العروض بالرئيسية
        // (renderOffersSection): عرض كمية مفعّل ومخلصش، أو منتج مضاف في جدول offers وسعره
        // القديم أكبر من الحالي ومتاح. صفحة offers.html نفسها بتفضل موجودة وشغالة.
        const boseHasLiveOffers = (() => {
            const now = Date.now();
            const promos = (Array.isArray(data.quantityPromos) ? data.quantityPromos : []).some((r) =>
                r && r.is_active !== false && (!r.ends_at || new Date(r.ends_at).getTime() > now));
            if (promos) return true;
            const offerIds = new Set((Array.isArray(data.offers) ? data.offers : []).map((o) => o.product_id));
            if (!offerIds.size) return false;
            return (Array.isArray(data.products) ? data.products : []).some((p) =>
                offerIds.has(p.id) && p.oldPrice && p.oldPrice > p.price && p.isAvailable !== false);
        })();

        const headerInjector = document.getElementById('bose-header-injector');
        if (headerInjector) {
            const marqueeMessages = data.navigation?.topBarMessages || ["صنعناها بحب لتهديها لمن تحب", "توصيل طازج يومياً لجميع المناطق"];
            // 🎉 [المواسم والمناسبات]: لو فيه مناسبة شغالة دلوقتي وعندها رسالة شريط
            // علوي، بتتحط أول الدوران - على مستوى العرض بس، من غير ما تلمس أو
            // تستبدل رسائل navigation.topBarMessages المحفوظة فعليًا.
            const activeSeasonForMarquee = window.getActiveBoseSeason ? window.getActiveBoseSeason() : null;
            const seasonAwareMessages = (activeSeasonForMarquee && activeSeasonForMarquee.banner && activeSeasonForMarquee.banner.title)
                ? [`🎉 ${activeSeasonForMarquee.banner.title}`, ...marqueeMessages]
                : marqueeMessages;
            const effectiveMarqueeMessages = seasonAwareMessages;
            let marqueeItemsHtml = '';
            // 🛡️ [تحصين إضافي - دفاع في العمق]: رسائل الشريط المتحرك بتيجي من لوحة
            // التحكم (store_settings.navigation) وبتتحقن هنا لكل زائر في كل صفحة بالموقع
            // من غير أي تعقيم. نفس مبدأ التحصين المطبّق فعلاً على باقي الحقول الإدارية
            // في الموقع (زي عنوان الفرع في cart-engine.js) بيتطبق هنا كمان - حتى لو
            // الحساب الإداري موثوق حالياً، أي اختراق مستقبلي لحساب الأدمن أو أي ثغرة
            // تانية في لوحة التحكم مبتتحولش لسكريبت شغال على جهاز كل زائر للموقع.
            effectiveMarqueeMessages.forEach((/** @type {string} */ msg) => { marqueeItemsHtml += `<span class="bose-marquee-item">${window.escapeBoseHTML(msg)}</span>`; });

            // ⚙️ [تحكم في سرعة الشريط العلوي وتشغيله/إيقافه من لوحة التحكم]:
            // بيتقرا من navigation.topBarSpeedSeconds و navigation.topBarEnabled.
            // 🐛👑 [إبطاء الافتراضي 50%]: كان 44 (القيمة الافتراضية فقط، تُستخدم
            // لو الأدمن لسه ما حفظتش قيمة مخصصة بنفسها) - ضاعفناها لـ 88 عشان
            // تتطابق مع نفس التعديل في css/global.css (.bose-top-bar-marquee-track).
            const topBarSpeed = Number(data.navigation?.topBarSpeedSeconds) > 0 ? Number(data.navigation.topBarSpeedSeconds) : 88;
            const topBarEnabled = data.navigation?.topBarEnabled !== false;
            const topBarTrackStyle = `animation-duration:${topBarSpeed}s !important; animation-play-state:${topBarEnabled ? 'running' : 'paused'} !important;`;

            // 🛡️👑 [إدارة كاملة للشريط - حجمه وإيقافه فعلياً]: قبل كده "إيقاف"
            // الشريط من لوحة التحكم كان بيوقّف حركة السحب بس (animation-play-state)
            // ويسيبه ظاهر وثابت ومكانه محجوز فوق الهيدر - مش إيقاف حقيقي. ومفيش
            // أي تحكم في حجم خط الشريط أصلاً. دلوقتي:
            // 1) حجم الخط (navigation.topBarFontSize) بيتحكم فيه الأدمن، وارتفاع
            //    الشريط بيتحسب تلقائياً منه بنفس النسبة اللي كانت مضبوطة يدويًا
            //    قبل كده (18px خط ↔ 44px ارتفاع)، عشان الشكل يفضل متناسق مهما
            //    الحجم اتغيّر.
            // 2) لو "topBarEnabled" = false دلوقتي الشريط بيختفي بالكامل فعليًا
            //    (مش بس بيوقف عن الحركة) وارتفاعه بيبقى صفر، والهيدر والمحتوى
            //    اللي تحته بيرتفعوا تلقائيًا يملوا المكان الفاضي - عبر متغيرات
            //    CSS (--bose-topbar-height/--bose-topbar-font-size) بتتظبط هنا
            //    وكل من .bose-sticky-header و body في global.css بيقروا منها
            //    بدل الأرقام الثابتة القديمة (44px / 120px)، فأي قيمة يختارها
            //    الأدمن بتنعكس فورًا على كل الصفحة من غير أي تصادم أو قص محتوى.
            const topBarFontSize = Number(data.navigation?.topBarFontSize) > 0 ? Number(data.navigation.topBarFontSize) : 18;
            const topBarHeight = topBarEnabled ? (Math.round(topBarFontSize * 2) + 8) : 0;
            document.documentElement.style.setProperty('--bose-topbar-height', topBarHeight + 'px');
            document.documentElement.style.setProperty('--bose-topbar-font-size', topBarFontSize + 'px');
            const topBarContainerStyle = topBarEnabled ? '' : 'display:none !important;';

            headerInjector.innerHTML = `
                <div id="top-bar-marquee" class="bose-top-bar-marquee-container" style="${topBarContainerStyle}" aria-hidden="${topBarEnabled ? 'false' : 'true'}" aria-label="شريط الإعلانات التسويقية">
                    <div class="bose-top-bar-marquee-track" style="${topBarTrackStyle}">
                        ${marqueeItemsHtml} ${marqueeItemsHtml}
                    </div>
                </div>

                <header class="bose-sticky-header">
                    <div class="header-right-side">
                        <button id="mobile-menu-toggle" class="bose-nav-btn" aria-label="فتح القائمة الجانبية">
                            <i class="fa-solid fa-bars-staggered"></i>
                        </button>
                        <a href="/index.html" class="brand-logo-container">
                            <img id="bose-store-logo" src="${window.optimizeBoseImageUrl(data.store?.logo || '/images/logo-512.png', 150)}" alt="لوجو ${window.escapeBoseHTML(data.store?.name || 'حلويات بوسي')} الفاخرة" class="brand-logo-img" width="80" height="80" />
                            <span class="brand-name-display" title="${window.escapeBoseHTML(data.store?.name || 'حلويات بوسي')}">${window.escapeBoseHTML(data.store?.name || 'حلويات بوسي')}</span>
                        </a>
                    </div>
                    <div class="header-left-side">
                        <button id="nav-search-btn" class="bose-nav-btn" aria-label="البحث عن صنف أو نكهة">
                            <i class="fa-solid fa-magnifying-glass"></i>
                        </button>
                        <a href="/favorites.html" class="nav-cart-icon-wrapper" aria-label="عرض المفضلة">
                            <i class="fa-solid fa-heart bose-nav-btn" style="padding:0;"></i>
                            <span id="nav-fav-count" class="nav-cart-count-badge nav-fav-count-badge" style="display:none;">0</span>
                        </a>
                        <a href="/cart.html" class="nav-cart-icon-wrapper" aria-label="عرض سلة المشتريات">
                            <i class="fa-solid fa-bag-shopping bose-nav-btn" style="padding:0;"></i>
                            <span id="nav-cart-count" class="nav-cart-count-badge">0</span>
                        </a>
                    </div>
                </header>

                <div id="bose-sidebar-drawer" class="bose-sidebar-drawer" aria-hidden="true">
                    <div class="sidebar-header">
                        <div class="sidebar-logo-container">
                            <img src="${window.optimizeBoseImageUrl(data.store?.logo || '/images/logo-512.png', 150)}" alt="لوجو ${window.escapeBoseHTML(data.store?.name || 'حلويات بوسي')}" class="sidebar-logo" width="80" height="80" />
                            <span class="sidebar-brand-name">${window.escapeBoseHTML(data.store?.name || 'حلويات بوسي')}</span>
                        </div>
                        <button id="sidebar-close-btn" class="sidebar-close-btn" aria-label="إغلاق القائمة">
                            <i class="fa-solid fa-xmark"></i>
                        </button>
                    </div>
                    
                    <div class="sidebar-scrollable-content">
                        <div class="sidebar-menu-wrapper">
                            <button type="button" id="sidebar-categories-toggle" class="sidebar-section-title sidebar-expand-toggle" aria-expanded="false">
                                تسوّقي حسب الفئة
                                <i class="fa-solid fa-chevron-down toggle-chevron"></i>
                            </button>
                            <ul class="sidebar-links-list sidebar-categories-collapse" id="sidebar-categories-list" style="display:none;">
                                <li class="sidebar-link-item"><a href="/cake-builder.html"><span class="link-main-side"><i class="fa-solid fa-birthday-cake main-icon"></i>التورت الفاخرة</span></a></li>
                                <li class="sidebar-link-item"><a href="/category.html?category=taswaq-gatowat"><span class="link-main-side"><i class="fa-solid fa-cheese main-icon"></i>الجاتوهات الملكية</span></a></li>
                                <li class="sidebar-link-item"><a href="/category.html?category=taswaq-qashtota"><span class="link-main-side"><i class="fa-solid fa-stroopwafel main-icon"></i>القشطوطة الغنية</span></a></li>
                                <li class="sidebar-link-item"><a href="/category.html?category=taswaq-despacito"><span class="link-main-side"><i class="fa-solid fa-box main-icon"></i>الديسباسيتو الفاخر</span></a></li>
                                <li class="sidebar-link-item"><a href="/category.html?category=taswaq-cinabon"><span class="link-main-side"><i class="fa-solid fa-cookie main-icon"></i>السينابون الطازج</span></a></li>
                                <li class="sidebar-link-item"><a href="/category.html?category=taswaq-donuts"><span class="link-main-side"><i class="fa-solid fa-ring main-icon"></i>الدوناتس الهشة</span></a></li>
                                <li class="sidebar-link-item"><a href="/category.html?category=taswaq-red-velvet"><span class="link-main-side"><i class="fa-solid fa-heart main-icon"></i>الريدڤيلڤت</span></a></li>
                                <li class="sidebar-link-item"><a href="/category.html?category=taswaq-cupcake"><span class="link-main-side"><i class="fa-solid fa-cookie-bite main-icon"></i>الكب كيك</span></a></li>
                                <li class="sidebar-link-item"><a href="/category.html?category=taswaq-cake-pops"><span class="link-main-side"><i class="fa-solid fa-birthday-cake main-icon"></i>كيك بوبس</span></a></li>
                                <li class="sidebar-link-item"><a href="/category.html?category=taswaq-mini-cake"><span class="link-main-side"><i class="fa-solid fa-cubes main-icon"></i>الميني تورت</span></a></li>
                                <li class="sidebar-link-item"><a href="/flower-builder.html"><span class="link-main-side"><i class="fa-solid fa-spa main-icon"></i>بوكيهات الورد</span></a></li>
                                <li class="sidebar-link-item"><a href="/category.html?category=taswaq-happiness-cups"><span class="link-main-side"><i class="fa-solid fa-ice-cream main-icon"></i>كبات السعادة</span></a></li>
                                <li class="sidebar-link-item"><a href="/category.html?category=taswaq-relax-box"><span class="link-main-side"><i class="fa-solid fa-gift main-icon"></i>البوكسات</span></a></li>
                            </ul>
                        </div>

                        <div class="sidebar-menu-wrapper" style="margin-top: 25px;">
                            <div class="sidebar-section-title">اكتشفي</div>
                            <ul class="sidebar-links-list">
                                <li class="sidebar-link-item">
                                    <a href="/index.html">
                                        <span class="link-main-side"><i class="fa-solid fa-house main-icon"></i>الرئيسية</span>
                                        <i class="fa-solid fa-chevron-left arrow-icon"></i>
                                    </a>
                                </li>
                                <li class="sidebar-link-item">
                                    <a href="/fawri.html" id="sidebar-link-fawri" class="sidebar-link-fawri">
                                        <span class="link-main-side"><i class="fa-solid fa-bolt main-icon"></i>فوري دلوقتي</span>
                                        <i class="fa-solid fa-chevron-left arrow-icon"></i>
                                    </a>
                                </li>
                                <li class="sidebar-link-item">
                                    <a href="#" data-start-bose-tour="1">
                                        <span class="link-main-side"><i class="fa-solid fa-circle-question main-icon"></i>جولة تعريفية بالموقع</span>
                                        <i class="fa-solid fa-chevron-left arrow-icon"></i>
                                    </a>
                                </li>
                                <li class="sidebar-link-item">
                                    <a href="/menu.html" id="sidebar-link-menu">
                                        <span class="link-main-side"><i class="fa-solid fa-utensils main-icon"></i>المنيو الشامل</span>
                                        <i class="fa-solid fa-chevron-left arrow-icon"></i>
                                    </a>
                                </li>
                                ${boseHasLiveOffers ? `<li class="sidebar-link-item">
                                    <a href="/offers.html" id="sidebar-link-offers">
                                        <span class="link-main-side"><i class="fa-solid fa-tags main-icon"></i>العروض والخصومات</span>
                                        <i class="fa-solid fa-chevron-left arrow-icon"></i>
                                    </a>
                                </li>` : ''}
                                <li class="sidebar-link-item">
                                    <a href="/cake-builder.html" id="sidebar-link-cake-builder">
                                        <span class="link-main-side"><i class="fa-solid fa-cake-candles main-icon"></i>محاكي التورت التفاعلي</span>
                                        <i class="fa-solid fa-chevron-left arrow-icon"></i>
                                    </a>
                                </li>
                                <li class="sidebar-link-item">
                                    <a href="/flower-builder.html" id="sidebar-link-flower-builder">
                                        <span class="link-main-side"><i class="fa-solid fa-seedling main-icon"></i>محاكي الورد الخاص</span>
                                        <i class="fa-solid fa-chevron-left arrow-icon"></i>
                                    </a>
                                </li>
                                <li class="sidebar-link-item">
                                    <a href="/cake-quick-order.html" id="sidebar-link-quick-order">
                                        <span class="link-main-side"><i class="fa-solid fa-wand-magic-sparkles main-icon"></i>اطلبي تورتتك في خطوة</span>
                                        <i class="fa-solid fa-chevron-left arrow-icon"></i>
                                    </a>
                                </li>
                                <li class="sidebar-link-item">
                                    <a href="/gifts.html" id="sidebar-link-gifts">
                                        <span class="link-main-side"><i class="fa-solid fa-gifts main-icon"></i>الهدايا والزينة</span>
                                        <i class="fa-solid fa-chevron-left arrow-icon"></i>
                                    </a>
                                </li>
                            </ul>
                        </div>

                        <!-- 🛡️ [تحسين تنظيم القائمة]: "التصفح الفاخر" كانت 10 روابط مصفوفة تحت بعض
                             من غير أي تجميع منطقي - دلوقتي مقسّمة لمجموعتين بمعنى واضح: "اكتشفي"
                             (تصفح/استلهام) و"أدواتك" (حاجات العميلة اللي عندها طلب/حساب شغال) عشان
                             العين تلاقي اللي بتدور عليه أسرع من غير ما نشيل أي رابط. -->
                        <div class="sidebar-menu-wrapper" style="margin-top: 25px;">
                            <div class="sidebar-section-title">أدواتك</div>
                            <ul class="sidebar-links-list">
                                <li class="sidebar-link-item">
                                    <a href="/favorites.html">
                                        <span class="link-main-side"><i class="fa-solid fa-heart main-icon"></i>المفضلة</span>
                                        <i class="fa-solid fa-chevron-left arrow-icon"></i>
                                    </a>
                                </li>
                                <li class="sidebar-link-item">
                                    <a href="/cart.html">
                                        <span class="link-main-side"><i class="fa-solid fa-basket-shopping main-icon"></i>سلة التسوق</span>
                                        <i class="fa-solid fa-chevron-left arrow-icon"></i>
                                    </a>
                                </li>

                                <li class="sidebar-link-item">
                                    <a href="/track-order.html" id="sidebar-link-track-order">
                                        <span class="link-main-side"><i class="fa-solid fa-location-crosshairs main-icon"></i>تتبعي طلبك</span>
                                        <i class="fa-solid fa-chevron-left arrow-icon"></i>
                                    </a>
                                </li>
                                <li class="sidebar-link-item">
                                    <a href="/rewards.html" id="sidebar-link-rewards">
                                        <span class="link-main-side"><i class="fa-solid fa-gift main-icon"></i>مكافآتك</span>
                                        <i class="fa-solid fa-chevron-left arrow-icon"></i>
                                    </a>
                                </li>
                            </ul>
                        </div>

                        <div class="sidebar-menu-wrapper" style="margin-top: 25px;">
                            <div class="sidebar-section-title">روابط المعرفة</div>
                            <ul class="sidebar-links-list">
                                <li class="sidebar-link-item">
                                    <a href="/about.html">
                                        <span class="link-main-side"><i class="fa-solid fa-heart-pulse main-icon"></i>مَنْ نحن</span>
                                        <i class="fa-solid fa-chevron-left arrow-icon"></i>
                                    </a>
                                </li>
                                <li class="sidebar-link-item">
                                    <a href="/contact.html">
                                        <span class="link-main-side"><i class="fa-solid fa-phone-flip main-icon"></i>تواصل معنا</span>
                                        <i class="fa-solid fa-chevron-left arrow-icon"></i>
                                    </a>
                                </li>
                                <li class="sidebar-link-item">
                                    <a href="/policies/shipping-policy.html">
                                        <span class="link-main-side"><i class="fa-solid fa-truck main-icon"></i>سياسة الشحن والتوصيل</span>
                                        <i class="fa-solid fa-chevron-left arrow-icon"></i>
                                    </a>
                                </li>
                                <li class="sidebar-link-item">
                                    <a href="/policies/refund-policy.html">
                                        <span class="link-main-side"><i class="fa-solid fa-rotate-left main-icon"></i>سياسة الاسترجاع</span>
                                        <i class="fa-solid fa-chevron-left arrow-icon"></i>
                                    </a>
                                </li>
                                <li class="sidebar-link-item">
                                    <a href="/policies/privacy-policy.html">
                                        <span class="link-main-side"><i class="fa-solid fa-shield-halved main-icon"></i>سياسة الخصوصية</span>
                                        <i class="fa-solid fa-chevron-left arrow-icon"></i>
                                    </a>
                                </li>
                                <li class="sidebar-link-item">
                                    <a href="/policies/terms.html">
                                        <span class="link-main-side"><i class="fa-solid fa-file-contract main-icon"></i>الشروط والأحكام</span>
                                        <i class="fa-solid fa-chevron-left arrow-icon"></i>
                                    </a>
                                </li>
                            </ul>
                        </div>
                    </div>

                    <div class="sidebar-footer-contacts">
                        <a href="${window.buildWhatsappLink(data.social?.whatsapp || '201097238441', '')}" target="_blank" rel="noopener noreferrer" class="sidebar-contact-pill">
                            <i class="fa-brands fa-whatsapp"></i>
                            <span>راسلنا فوري عبر الواتساب</span>
                        </a>
                        <a href="tel:${data.store?.phone || '01097238441'}" class="sidebar-contact-pill">
                            <i class="fa-solid fa-phone"></i>
                            <span>اتصال هاتفي مباشر</span>
                        </a>
                    </div>
                </div>
                <div id="bose-sidebar-overlay" class="bose-sidebar-overlay"></div>

                <div id="bose-search-modal" class="bose-search-modal" aria-hidden="true">
                    <div class="search-modal-header">
                        <button id="search-modal-close" class="bose-nav-btn" style="font-size: 26px;" aria-label="إغلاق البحث">
                            <i class="fa-solid fa-xmark"></i>
                        </button>
                    </div>
                    <div class="search-input-wrapper">
                        <input type="text" id="bose-search-field" class="bose-search-field" placeholder="ابحث عن النكهة أو الصنف (لوتس، بيستاشيو...)" aria-label="حقل البحث" autocomplete="off" />
                        <i class="fa-solid fa-magnifying-glass search-field-icon"></i>
                    </div>
                    <div id="search-results-container" class="search-results-container"></div>
                </div>
            `;
            setupHeaderAndSidebarEvents();

            if (topBarEnabled && !window.matchMedia('(prefers-reduced-motion: reduce)').matches && !window.__boseTopBarScrollHideBound) {
                const marqueeEl = document.getElementById('top-bar-marquee');
                if (marqueeEl) {
                    window.__boseTopBarScrollHideBound = true;
                    let lastScrollY = window.scrollY;
                    let isHidden = false;
                    let ticking = false;
                    const SHOW_NEAR_TOP_PX = 40;
                    const HIDE_AFTER_SCROLL_PX = 60;

                    const applyState = () => {
                        const currentY = window.scrollY;
                        const scrolledDown = currentY > lastScrollY;

                        if (currentY <= SHOW_NEAR_TOP_PX) {
                            if (isHidden) {
                                isHidden = false;
                                marqueeEl.classList.remove('bose-top-bar-scroll-hidden');
                                document.documentElement.style.setProperty('--bose-topbar-height', topBarHeight + 'px');
                            }
                        } else if (scrolledDown && currentY > HIDE_AFTER_SCROLL_PX) {
                            if (!isHidden) {
                                isHidden = true;
                                marqueeEl.classList.add('bose-top-bar-scroll-hidden');
                                document.documentElement.style.setProperty('--bose-topbar-height', '0px');
                            }
                        } else if (!scrolledDown) {
                            if (isHidden) {
                                isHidden = false;
                                marqueeEl.classList.remove('bose-top-bar-scroll-hidden');
                                document.documentElement.style.setProperty('--bose-topbar-height', topBarHeight + 'px');
                            }
                        }
                        lastScrollY = currentY;
                        ticking = false;
                    };

                    window.addEventListener('scroll', () => {
                        if (!ticking) {
                            window.requestAnimationFrame(applyState);
                            ticking = true;
                        }
                    }, { passive: true });
                }
            }
        }

        // 🔧 [إصلاح جذري]: الشريط السفلي الثابت كان Hardcoded جوه index.html بس، فكان بيختفي
        // تماماً في أي صفحة تانية (منتج، فئة، سلة، دفع...). دلوقتي بيتحقن تلقائياً في كل صفحة
        // محملة core-engine.js، وزرار "العروض" بقى بيوجه لصفحة العروض المستقلة الحقيقية
        // offers.html بدل ما يعمل Scroll جوه الرئيسية بس (اللي أصلاً معندهاش تأثير في أي صفحة تانية).
        //
        // 🐛🛡️ [إصلاح جذري - 2026-08-23]: كل الروابط جوه core-engine.js (الشريط السفلي،
        // القائمة الجانبية، الفوتر) كانت مكتوبة كروابط نسبية بدون "/" في الأول (زي
        // href="cart.html")، وده بيشتغل صح بس لو الصفحة الحالية في جذر الموقع مباشرة.
        // أي صفحة جوه مجلد فرعي (زي policies/privacy-policy.html) كانت بتخلي الرابط ده
        // يترجم غلط لمسار زي "/policies/cart.html" (مش موجود أصلاً) بدل "/cart.html"
        // الصح - فأي ضغطة من جوه صفحات السياسات كانت بتوديك لصفحة خطأ 404. دلوقتي كل
        // الروابط في الملف ده بقت مطلقة (بتبدأ بـ "/") فبتشتغل صح من أي عمق مجلد.
        if (!document.querySelector('.bose-bottom-nav-bar')) {
            const currentPage = (window.location.pathname.split('/').pop() || 'index.html');
            const isHome = currentPage === '' || currentPage === 'index.html';
            const isOffers = currentPage === 'offers.html';
            const isMenu = currentPage === 'menu.html';
            const isFawri = currentPage === 'fawri.html';

            const bottomNav = document.createElement('nav');
            bottomNav.className = 'bose-bottom-nav bose-bottom-nav-bar';
            bottomNav.setAttribute('aria-label', 'التنقل السفلي السريع');
            bottomNav.innerHTML = `
                <a href="/index.html" class="bottom-nav-item bose-bottom-nav-item${isHome ? ' active' : ''}">
                    <i class="fas fa-home"></i>
                    <span>الرئيسية</span>
                </a>
                <a href="/menu.html" class="bottom-nav-item bose-bottom-nav-item${isMenu ? ' active' : ''}">
                    <i class="fas fa-book-open"></i>
                    <span>المنيو</span>
                </a>
                ${(boseHasLiveOffers || isOffers) ? `<a href="/offers.html" class="bottom-nav-item bose-bottom-nav-item${isOffers ? ' active' : ''}">
                    <i class="fas fa-tags"></i>
                    <span>العروض</span>
                </a>` : ''}
                <a href="/fawri.html" class="bottom-nav-item bose-bottom-nav-item bose-bottom-nav-fawri${isFawri ? ' active' : ''}">
                    <i class="fas fa-bolt"></i>
                    <span>فوري</span>
                </a>
                <a href="${window.buildWhatsappLink(data.social?.whatsapp || '201097238441', '')}" target="_blank" rel="noopener noreferrer" class="bottom-nav-item bose-bottom-nav-item whatsapp-item">
                    <i class="fab fa-whatsapp"></i>
                    <span>الواتساب</span>
                </a>
            `;
            document.body.appendChild(bottomNav);
        }

        // 🛒 [سلة عائمة اتشالت]: كانت فقاعة سلة عائمة ثابتة فوق التبويب السفلي - اتشالت
        // لأنها كانت تكرار تالت لنفس وظيفة أيقونة السلة في الهيدر الثابت (position: fixed
        // وظاهر طول الوقت في كل صفحة)، وكانت كمان بتزاحم بصريًا زر "اكتشفي" العائم التاني.

        const footerInjector = document.getElementById('bose-footer-injector');
        if (footerInjector) {
            footerInjector.innerHTML = `
                <footer class="bose-footer" role="contentinfo">
                    <div class="footer-grid-layout">
                        <div class="footer-column-block">
                            <div class="footer-brand-meta">
                                <img src="${window.optimizeBoseImageUrl(data.store?.logo || '/images/logo-512.png', 150)}" alt="${window.escapeBoseHTML(data.store?.name || 'حلويات بوسي')} الفاخرة" class="footer-logo" width="80" height="80" />
                                <span class="footer-title">${window.escapeBoseHTML(data.store?.name || 'حلويات بوسي')}</span>
                            </div>
                            <p id="footer-about-text" class="footer-about-paragraph">${window.escapeBoseHTML(data.footer?.about || 'صنعناها بحب لتهديها لمن تحب')}</p>
                            <p class="footer-location-line"><i class="fas fa-location-dot" aria-hidden="true"></i> الفرافرة - الوادي الجديد</p>
                            <div id="footer-social-links" class="footer-social-wrapper">
                                <a href="${data.social?.facebook || '#'}" target="_blank" rel="noopener noreferrer" class="footer-social-icon-btn"><i class="fa-brands fa-facebook-f"></i></a>
                                <a href="${data.social?.instagram || '#'}" target="_blank" rel="noopener noreferrer" class="footer-social-icon-btn"><i class="fa-brands fa-instagram"></i></a>
                                <a href="${data.social?.tiktok || '#'}" target="_blank" rel="noopener noreferrer" class="footer-social-icon-btn"><i class="fa-brands fa-tiktok"></i></a>
                                <a href="${window.buildWhatsappLink(data.social?.whatsapp || '201097238441', '')}" target="_blank" rel="noopener noreferrer" class="footer-social-icon-btn"><i class="fa-brands fa-whatsapp"></i></a>
                            </div>
                        </div>
                        <div class="footer-column-block">
                            <h3 class="footer-heading-title">روابط سريعة</h3>
                            <ul class="footer-links-ul">
                                <li><a href="/index.html">الرئيسية</a></li>
                                <li><a href="/menu.html">المنيو الشامل</a></li>
                                <li><a href="/cake-builder.html">محاكي التورت</a></li>
                                <li><a href="/flower-builder.html">محاكي الورد</a></li>
                                <li><a href="/cart.html">سلة التسوق</a></li>
                            </ul>
                        </div>
                        <div class="footer-column-block">
                            <h3 class="footer-heading-title">وثائق وسياسات</h3>
                            <ul class="footer-links-ul">
                                <li><a href="/policies/privacy-policy.html">سياسة الخصوصية</a></li>
                                <li><a href="/policies/refund-policy.html">سياسة الاسترجاع المالي</a></li>
                                <li><a href="/policies/shipping-policy.html">سياسة الشحن والتوصيل</a></li>
                                <li><a href="/policies/terms.html">الشروط والأحكام</a></li>
                                <li class="footer-contact-item" style="margin-top: 15px; display: flex; align-items: center; gap: 8px; font-size: 14px; color: #603524;">
                                    <i class="fa-solid fa-location-dot" style="color: var(--bose-pink);"></i>
                                    <span>${window.escapeBoseHTML(data.store?.pickup?.address || 'العنوان الرئيسي')}</span>
                                </li>
                            </ul>
                        </div>
                    </div>
                    <p class="footer-copyright-block">جميع الحقوق محفوظة &copy; <span id="footer-year-display">2026</span> لعلامة ${window.escapeBoseHTML(data.store?.name || 'حلويات بوسي')} الفاخرة.</p>
                </footer>
            `;
        }

        // 🌸🌸 [نظام يتفاعل مع العميل ويتعرّف عليه]: لو عندنا "ملف تعريف" محفوظ
        // للعميل ده من طلب سابق (راجع saveBoseCustomerProfile)، بنرحّب بيه باسمه
        // كإشعار علوي فور دخوله الموقع - مرة واحدة بس لكل جلسة تصفح (sessionStorage)
        // عشان الترحيب ميتكررش في كل صفحة يتنقل لها جوه نفس الزيارة.
        try {
            const welcomeProfile = typeof window.getBoseCustomerProfile === "function" ? window.getBoseCustomerProfile() : null;
            if (welcomeProfile && welcomeProfile.name && !sessionStorage.getItem('bose_welcome_shown')) {
                sessionStorage.setItem('bose_welcome_shown', '1');
                setTimeout(() => {
                    if (typeof window.showBoseToast === "function") {
                        window.showBoseToast(`أهلاً بعودتك يا ${welcomeProfile.name} 🌸 وحشتينا!`, { type: 'success', duration: 4200 });
                    }
                }, 700);
            }
        } catch (e) { /* تجاهل بأمان */ }
    }

    function setupHeaderAndSidebarEvents() {
        const toggleBtn = document.getElementById('mobile-menu-toggle');
        const closeBtn = document.getElementById('sidebar-close-btn');
        const sidebar = document.getElementById('bose-sidebar-drawer');
        const overlay = document.getElementById('bose-sidebar-overlay');
        
        const searchBtn = document.getElementById('nav-search-btn');
        const searchModal = document.getElementById('bose-search-modal');
        const searchClose = document.getElementById('search-modal-close');
        /** @type {HTMLInputElement|null} */ const searchField = document.querySelector('#bose-search-field');
        const resultsContainer = document.getElementById('search-results-container');

        if (toggleBtn && sidebar && overlay) {
            toggleBtn.addEventListener('click', () => {
                sidebar.classList.add('open');
                overlay.classList.add('show');
                document.body.classList.add('drawer-active');
            });
        }
        
        const closeSidebar = () => {
            if (sidebar && overlay) {
                sidebar.classList.remove('open');
                overlay.classList.remove('show');
                document.body.classList.remove('drawer-active');
            }
        };

        if (closeBtn) closeBtn.addEventListener('click', closeSidebar);
        if (overlay) overlay.addEventListener('click', closeSidebar);

        const categoriesToggle = document.getElementById('sidebar-categories-toggle');
        const categoriesList = document.getElementById('sidebar-categories-list');
        if (categoriesToggle && categoriesList) {
            categoriesToggle.addEventListener('click', () => {
                const isOpen = categoriesList.style.display === 'block';
                categoriesList.style.display = isOpen ? 'none' : 'block';
                categoriesToggle.setAttribute('aria-expanded', String(!isOpen));
                categoriesToggle.classList.toggle('expanded', !isOpen);
            });
        }

        if (searchBtn && searchModal) {
            searchBtn.addEventListener('click', () => {
                searchModal.classList.add('active');
                setTimeout(() => searchField?.focus(), 200);
            });
        }

        if (searchClose) {
            searchClose.addEventListener('click', () => {
                searchModal.classList.remove('active');
            });
        }

        if (searchField && resultsContainer) {
            let searchDebounceTimer = null;
            searchField.addEventListener('input', (e) => {
                if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
                const target = /** @type {HTMLInputElement} */ (e.target);
                const rawQuery = target.value;
                searchDebounceTimer = setTimeout(() => {
                    const query = rawQuery.trim().toLowerCase();
                    if (!query) { resultsContainer.innerHTML = ''; return; }

                    const allProducts = window.BoseStoreData?.products || [];
                    const filtered = allProducts.filter((/** @type {any} */ p) => !p.isGift && (p.title?.toLowerCase().includes(query) || p.flavorName?.toLowerCase().includes(query)));

                    let html = '';
                    filtered.forEach((/** @type {any} */ p) => {
                        let targetUrl = (p.id === 'toort-custom-master' || p.slug === 'toort-custom-master') ? 'cake-builder.html' : 
                                        ((p.id === 'flowers-master' || p.slug === 'flowers-master') ? 'flower-builder.html' : `product.html?slug=${encodeURIComponent(p.slug)}`);
                        const safeImg = window.optimizeBoseImageUrl((p.images && p.images.length > 0 && p.images[0]) ? p.images[0] : '/images/logo-512.png', 120);
                        const safeTitle = window.escapeBoseHTML(p.title);
                        const safeFlavor = window.escapeBoseHTML(p.flavorName || '');
                        html += `
                            <a href="${targetUrl}" class="search-result-card-item">
                                <img src="${safeImg}" class="search-result-img" width="60" height="60" loading="lazy" alt="${safeTitle}" />
                                <div class="search-result-info">
                                    <div class="search-result-name">${safeTitle}</div>
                                    ${safeFlavor ? `<div class="search-result-flavor">${safeFlavor}</div>` : ''}
                                </div>
                                <div class="search-result-price-view">${Math.round(p.price)} جنيه</div>
                            </a>
                        `;
                    });
                    resultsContainer.innerHTML = html || '<div class="search-no-results-msg">لم نجد أصنافاً تطابق بحثك.</div>';
                }, 200);
            });
        }
    }

    function showGlobalFriendlyError() {
        try {
            const FALLBACK_WHATSAPP_NUMBER = "201097238441";
            const waPromptText = "أهلاً، الموقع مش راضي يفتح عندي دلوقتي وحابة أطلب/أستفسر من هنا 🌸";
            const waLink = (typeof window.buildWhatsappLink === "function")
                ? window.buildWhatsappLink(FALLBACK_WHATSAPP_NUMBER, waPromptText)
                : `https://wa.me/${FALLBACK_WHATSAPP_NUMBER}?text=${encodeURIComponent(waPromptText)}`;

            const overlay = document.createElement("div");
            overlay.setAttribute("dir", "rtl");
            overlay.id = "bose-global-fatal-error-overlay";
            overlay.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:rgba(255,255,255,0.97);display:flex;align-items:center;justify-content:center;padding:24px;font-family:'Cairo',Tahoma,Arial,sans-serif;";

            const card = document.createElement("div");
            card.style.cssText = "background:#FFFFFF;border:1px solid rgba(var(--bose-pink-rgb),0.4);border-radius:20px;box-shadow:0 10px 34px rgba(0,0,0,0.18);padding:32px 26px;max-width:380px;width:100%;text-align:center;";

            const icon = document.createElement("div");
            icon.textContent = "📡";
            icon.style.cssText = "font-size:38px;margin-bottom:6px;";

            const title = document.createElement("h2");
            title.textContent = "في صعوبة بسيطة في الاتصال";
            title.style.cssText = "font-size:19px;font-weight:800;color:#603524;margin:0 0 10px;";

            const msg = document.createElement("p");
            msg.textContent = "معلش، شكلنا مش قادرين نوصل لبيانات المتجر دلوقتي - غالباً بسبب ضعف مؤقت في الاتصال بالنت. جربي إعادة المحاولة، أو كلمينا على واتساب ونساعدك فوراً.";
            msg.style.cssText = "font-size:14px;line-height:1.7;color:#444444;margin:0 0 22px;";

            const retryBtn = document.createElement("button");
            retryBtn.type = "button";
            retryBtn.textContent = "🔄 إعادة المحاولة";
            retryBtn.style.cssText = "display:block;width:100%;background:var(--bose-pink);color:#ffffff;font-weight:800;font-size:15px;border:none;padding:14px;border-radius:50px;cursor:pointer;margin-bottom:12px;";
            retryBtn.onclick = function() { window.location.reload(); };

            const waLinkEl = document.createElement("a");
            waLinkEl.href = waLink;
            waLinkEl.target = "_blank";
            waLinkEl.rel = "noopener noreferrer";
            waLinkEl.textContent = "تواصلي معانا على واتساب";
            waLinkEl.style.cssText = "display:block;width:100%;background:#FFFFFF;color:#128C7E;font-weight:700;font-size:14px;border:2px solid #128C7E;padding:11px;border-radius:50px;text-decoration:none;box-sizing:border-box;";

            card.appendChild(icon);
            card.appendChild(title);
            card.appendChild(msg);
            card.appendChild(retryBtn);
            card.appendChild(waLinkEl);
            overlay.appendChild(card);

            const attach = function() {
                if (document.body) document.body.appendChild(overlay);
            };
            if (document.body) attach();
            else document.addEventListener("DOMContentLoaded", attach);
        } catch (fatalErrorUiErr) {
            console.error("⚠️ فشل عرض كارت الخطأ الحرج نفسه:", fatalErrorUiErr);
        }
    }

    /**
     * 🛡️🆕 [إصلاح - الصفحة بتفضل من غير هيدر ولا فوتر خالص لو النت بطيء]:
     * قبل كده buildAndInjectGlobalComponents (اللي بيرسم الهيدر/الفوتر
     * الحقيقيين) كان بيستنى بيانات المتجر توصل من Supabase الأول - على نت
     * بطيء جداً (زي 13 كيلوبايت/ث اللي ظهر في اسكرين شوت صاحبة المتجر)،
     * أو لو الاتصال فشل تماماً بعد كل المحاولات، العميلة كانت بتفضل شايفة
     * صفحة من غير أي تنقل (مفيش لوجو، مفيش زرار قائمة، مفيش سلة) لثواني
     * طويلة أو للأبد. دلوقتي بيتحقن هيدر/فوتر ثابتين وبسيطين فوراً (منطق ثابت،
     * مش معتمدين على أي بيانات من القاعدة) بمجرد ما الـDOM يجهز - قبل ما
     * loadStoreDatabase() يبدأ أصلاً. الهيدر/الفوتر الحقيقيين الديناميكيين
     * (بالشريط المتحرك ولوجو المتجر الفعلي وعداد السلة إلخ) بيستبدلوهم تلقائياً
     * بمجرد ما البيانات توصل - العميلة ميلاحظش أي "قفزة" غريبة لإن الشكل العام
     * (لوجو + اسم + أيقونات) متطابق تقريباً.
     */
    function injectBoseInstantFallbackShell() {
        const headerInjector = document.getElementById('bose-header-injector');
        if (headerInjector && !headerInjector.hasChildNodes()) {
            headerInjector.innerHTML = `
                <header class="bose-sticky-header">
                    <div class="header-right-side">
                        <button id="mobile-menu-toggle" class="bose-nav-btn" aria-label="فتح القائمة الجانبية">
                            <i class="fa-solid fa-bars-staggered"></i>
                        </button>
                        <a href="/index.html" class="brand-logo-container">
                            <img src="/images/logo-512.png" alt="لوجو حلويات بوسي" class="brand-logo-img" width="80" height="80" />
                            <span class="brand-name-display">حلويات بوسي</span>
                        </a>
                    </div>
                    <div class="header-left-side">
                        <a href="/favorites.html" class="nav-cart-icon-wrapper" aria-label="عرض المفضلة">
                            <i class="fa-solid fa-heart bose-nav-btn" style="padding:0;"></i>
                        </a>
                        <a href="/cart.html" class="nav-cart-icon-wrapper" aria-label="عرض سلة المشتريات">
                            <i class="fa-solid fa-bag-shopping bose-nav-btn" style="padding:0;"></i>
                        </a>
                    </div>
                </header>
            `;
        }
        const footerInjector = document.getElementById('bose-footer-injector');
        if (footerInjector && !footerInjector.hasChildNodes()) {
            footerInjector.innerHTML = `
                <footer class="bose-footer-fallback" role="contentinfo" style="text-align:center;padding:32px 16px;font-family:'Cairo',sans-serif;color:var(--bose-black,#603524);opacity:0.65;font-size:0.85rem;">
                    <p style="margin:0;">© ${new Date().getFullYear()} حلويات بوسي</p>
                </footer>
            `;
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () {
            injectBoseInstantFallbackShell();
            loadStoreDatabase();
        });
    } else {
        injectBoseInstantFallbackShell();
        loadStoreDatabase();
    }

    // 🐛👑 [إصلاح جذري - عدادات السلة/المفضلة بتفضل عالقة على رقم قديم بعد
    // "الرجوع" لصفحة سابقة]: نفس مشكلة bfcache اللي اتصلحت قبل كده في
    // cart-engine.js (راجع pageshow هناك) - لكن الإصلاح ده كان مقصور بس على
    // صفحة السلة نفسها. الحقيقة إن المشكلة عامة في كل صفحات الموقع، لأن
    // core-engine.js (اللي بيحقن الهيدر والشريط السفلي وعدادات السلة/المفضلة
    // في كل صفحة) كان بيشتغل فقط عند حدث DOMContentLoaded - وده حدث بيحصل مرة
    // واحدة بس عند أول تحميل حقيقي للصفحة من السيرفر. لو العميلة أضافت منتج
    // من صفحة تانية وبعدين دوست "رجوع" في المتصفح، المتصفح (خصوصاً على
    // الموبايل) بيرجّع "لقطة" قديمة مجمّدة من الصفحة زي ما كانت بالظبط قبل ما
    // تسيبها - يعني بالعداد القديم (أو صفر لو كانت السلة فاضية وقتها) - رغم إن
    // بيانات السلة/المفضلة الحقيقية في localStorage سليمة ومحدّثة 100%. الحل:
    // حدث `pageshow` بيتفعّل دايماً لما الصفحة تظهر للعميلة (تحميل جديد أو
    // استرجاع من الكاش)، وخاصية `event.persisted` بتحدد إنها كانت استرجاع من
    // الكاش. في الحالة دي بس، بنعيد حساب وعرض عدادي السلة والمفضلة من أحدث
    // نسخة localStorage فوراً - نفس اللي كان هيحصل لو الصفحة اتحمّلت من جديد.
    window.addEventListener('pageshow', function (event) {
        if (!event.persisted) return;
        if (typeof window.updateGlobalCartCounter === 'function') window.updateGlobalCartCounter();
        if (typeof window.updateFavoritesBadge === 'function') window.updateFavoritesBadge();
        // لو العميلة رجعت لصفحة المفضلة نفسها من الكاش وكانت شالت/ضافت منتج من
        // مكان تاني، نعيد رسم شبكة المفضلة كمان مش بس العداد.
        if (typeof window.renderBoseFavoritesPage === 'function' && document.getElementById('bose-favorites-grid')) {
            window.renderBoseFavoritesPage();
        }
    });
})();

/**
 * 💡👑 [شريط معلومات دوّار مشترك - محاكي التورت ومحاكي الورد]: كارت واحد
 * بيعرض معلومة مفيدة وحقيقية، وبيتنقل تلقائياً للمعلومة اللي بعدها كل
 * فترة زمنية، مع شريط تقدّم رفيع بيوضح توقيت الانتقال - نفس المكوّن
 * بالحرف مستخدم في المحاكيين الاتنين عشان العميلة تحس إنها نفس التجربة.
 * بيتوقف تلقائياً لو العميلة حطت إيدها/الماوس عليه، وبيكمل لما تسيبه،
 * وبيتقدم خطوة لو ضغطت عليه يدوياً.
 */
(function () {
    "use strict";

    window.initBoseInfoCarousel = function (opts) {
        const trackId = opts && opts.trackId;
        const progressId = opts && opts.progressId;
        const tips = (opts && opts.tips) || [];
        const intervalMs = (opts && opts.intervalMs) || 6000;
        const enabled = !(opts && opts.enabled === false);
        const fontSize = (opts && Number(opts.fontSize) > 0) ? Number(opts.fontSize) : null;

        const track = document.getElementById(trackId);
        if (!track) return;
        const container = track.closest(".bose-info-carousel");

        // 🛡️👑 [إيقاف حقيقي من لوحة التحكم]: لو الأدمن قفلت "الشريط ظاهر
        // ومُفعّل" لمحاكي التورت أو الورد، الشريط بيختفي بالكامل (مش بس
        // بيوقف عن التغيير) - نفس منطق الشريط العلوي المتحرك في الرئيسية.
        if (!enabled) {
            if (container) container.style.display = "none";
            return;
        }
        if (container) container.style.display = "";

        if (!Array.isArray(tips) || tips.length === 0) return;

        // 🛡️👑 [حجم الخط ديناميكي من لوحة التحكم]: بيتظبط عبر متغير CSS على
        // الحاوية نفسها (--bose-info-carousel-font-size) بدل رقم ثابت -
        // راجع css/simulators.css.
        if (container && fontSize) {
            container.style.setProperty("--bose-info-carousel-font-size", fontSize + "px");
        }

        const esc = window.escapeBoseHTML || (s => s);
        track.innerHTML = tips.map((t, i) => `
            <div class="bose-info-carousel-slide${i === 0 ? " active" : ""}">
                <strong>${esc(t.title || "")}</strong>
                <span>${esc(t.text || "")}</span>
            </div>`).join("");

        const slides = track.querySelectorAll(".bose-info-carousel-slide");
        const progressFill = progressId ? document.getElementById(progressId) : null;
        const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        let idx = 0;
        let timer = null;

        function showSlide(newIdx) {
            slides.forEach(s => s.classList.remove("active"));
            slides[newIdx].classList.add("active");
            idx = newIdx;
            if (progressFill && !prefersReducedMotion) {
                progressFill.style.transition = "none";
                progressFill.style.width = "0%";
                void progressFill.offsetWidth;
                progressFill.style.transition = `width ${intervalMs}ms linear`;
                progressFill.style.width = "100%";
            }
        }

        function goNext() {
            showSlide((idx + 1) % slides.length);
        }

        function start() {
            stop();
            if (prefersReducedMotion || slides.length < 2) return;
            timer = setInterval(goNext, intervalMs);
        }
        function stop() {
            if (timer) clearInterval(timer);
            timer = null;
        }

        if (container) {
            container.addEventListener("mouseenter", stop);
            container.addEventListener("mouseleave", () => { showSlide(idx); start(); });
            container.addEventListener("click", () => { goNext(); start(); });
            container.setAttribute("tabindex", "0");
            container.setAttribute("role", "group");
            container.addEventListener("keydown", (e) => {
                if (e.key === "Enter" || e.key === " ") { e.preventDefault(); goNext(); start(); }
            });
        }

        showSlide(0);
        start();
    };
})();

/* ============================================================================
 * 🔗 لينك الطلب الجاهز (?add=) + 📊 قياس ضغطات الواتساب
 * - أي لينك زي  https://bose-sweet.vercel.app/cart.html?add=box-family-12  بيضيف البوكس للسلة
 *   ويفتح السلة. ممكن أكتر من صنف: ?add=box-family-12:1,box-share-6:2  (الرقم بعد : هو الكمية).
 *   الأصناف اللي محتاجة اختيار (حجم/حشو/نكهات) بتفتح صفحة الصنف نفسه بدل ما تتضاف غلط.
 * - كل ضغطة على أي لينك واتساب بتتسجل كحدث whatsapp_click في GA4 وفيسبوك وتيك توك.
 * ============================================================================ */
(function () {
    "use strict";

    function runCartLink() {
        try {
            var params = new URLSearchParams(window.location.search);
            var raw = params.get("add");
            if (!raw || window.__boseCartLinkDone) return;
            var data = window.BoseStoreData;
            if (!data || !Array.isArray(data.products) || typeof window.createCartItem !== "function") return;
            window.__boseCartLinkDone = true;

            var cart = [];
            try {
                cart = JSON.parse(localStorage.getItem("bose_cart") || "[]");
                if (!Array.isArray(cart)) cart = [];
            } catch (e) { cart = []; }

            var MAX_QTY = 20;
            var added = 0;
            var needsChoiceProduct = null;
            var unavailable = 0;

            raw.split(",").forEach(function (part) {
                var bits = part.split(":");
                var key = "";
                try { key = decodeURIComponent((bits[0] || "").trim()); } catch (e) { key = (bits[0] || "").trim(); }
                if (!key) return;
                var qty = Math.max(1, Math.min(MAX_QTY, parseInt(bits[1], 10) || 1));
                var p = data.products.find(function (x) { return x.id === key || x.slug === key; });
                if (!p) return;
                if (p.isAvailable === false) { unavailable++; return; }

                var fillings = (typeof window.getBoseCategoryOrderRules === "function")
                    ? (window.getBoseCategoryOrderRules(p.category).fillings || []) : [];
                var sizePrices = (p.prices && typeof p.prices === "object") ? Object.keys(p.prices).map(function (k) { return p.prices[k]; }) : [];
                var multiSize = sizePrices.length > 1 && new Set(sizePrices).size > 1;
                var needsChoice = (p.options && (p.options.mixFlavor === true || p.options.flavorPick)) || fillings.length > 0 || multiSize
                    || (p.customBuilderUrl && p.builderType && p.builderType !== "standard");
                if (needsChoice) { needsChoiceProduct = needsChoiceProduct || p; return; }

                var lineId = p.slug;
                var existing = cart.find(function (i) { return i.id === lineId; });
                if (existing) {
                    existing.quantity = Math.min(existing.quantity + qty, MAX_QTY);
                } else {
                    var item = window.createCartItem(p, {}, qty);
                    if (item) { item.id = lineId; cart.push(item); } else { return; }
                }
                added++;
                try {
                    var unit = typeof window.calculateProductFinalPrice === "function" ? window.calculateProductFinalPrice(p, {}) : (p.price || 0);
                    if (typeof window.fireBoseCommerceEvent === "function") {
                        window.fireBoseCommerceEvent("add_to_cart", { value: unit * qty, currency: (data.store && data.store.currency) || "EGP", contentId: p.id || p.slug, contentName: p.title, quantity: qty });
                    }
                } catch (e) {}
            });

            // نشيل باراميتر add من اللينك عشان ما يتكررش لو العميلة عملت ريفريش
            params.delete("add");
            var cleanQs = params.toString();
            var cleanUrl = window.location.pathname + (cleanQs ? "?" + cleanQs : "") + window.location.hash;
            try { window.history.replaceState(null, "", cleanUrl); } catch (e) {}

            if (added) {
                localStorage.setItem("bose_cart", JSON.stringify(cart));
                if (typeof window.updateGlobalCartCounter === "function") window.updateGlobalCartCounter();
                if (typeof window.showBoseGlobalToast === "function") window.showBoseGlobalToast("اتضاف طلبك للسلة 🎁", { type: "success" });
                if (!/\/cart(\.html)?$/.test(window.location.pathname)) {
                    window.location.replace("/cart.html");
                } else if (typeof window.renderFullCart === "function") {
                    try { window.renderFullCart(); } catch (e) { window.location.reload(); }
                } else {
                    window.location.reload();
                }
            } else if (needsChoiceProduct) {
                window.location.replace("/product.html?slug=" + encodeURIComponent(needsChoiceProduct.slug));
            } else if (unavailable && typeof window.showBoseGlobalToast === "function") {
                window.showBoseGlobalToast("معلش، الصنف ده خلص من المخزن دلوقتي.", { type: "warning" });
            }
        } catch (err) {
            try { console.warn("cart link failed", err); } catch (e) {}
        }
    }

    if (window.BoseStoreData && window.BoseStoreData.products) {
        runCartLink();
    } else {
        document.addEventListener("BoseDatabaseLoaded", runCartLink);
    }

    // 📊 قياس ضغطات الواتساب: نعرف كام عميلة بتهرب للواتساب، ومن أنهي مكان، وهل كان في سلتها حاجة
    document.addEventListener("click", function (e) {
        try {
            var t = e.target;
            var a = t && t.closest ? t.closest('a[href*="wa.me"], a[href*="api.whatsapp.com"], a[href^="whatsapp:"]') : null;
            if (!a) return;
            var place = "other";
            if (a.closest("#bose-bottom-nav, .bottom-nav, .bose-bottom-nav")) place = "bottom_nav";
            else if (a.closest(".sidebar, #bose-sidebar, aside")) place = "sidebar";
            else if (/floating|fab|float/i.test(a.className || "")) place = "floating_button";
            var cartCount = 0;
            try {
                var c = JSON.parse(localStorage.getItem("bose_cart") || "[]");
                if (Array.isArray(c)) cartCount = c.reduce(function (n, i) { return n + (i.quantity || 1); }, 0);
            } catch (e2) {}
            var payload = { page_path: window.location.pathname, link_location: place, cart_items: cartCount, on_checkout: /checkout/.test(window.location.pathname) };
            if (typeof window.gtag === "function") window.gtag("event", "whatsapp_click", payload);
            if (typeof window.fbq === "function") window.fbq("trackCustom", "WhatsAppClick", payload);
            if (window.ttq && typeof window.ttq.track === "function") window.ttq.track("Contact", payload);
        } catch (err) { /* تتبع اختياري - ما ينفعش يعطّل الضغطة */ }
    }, true);
})();

/* ============================================================================
 * 🔁 "اطلبي طلبك الأخير تاني": بعد ما أي طلب يتم، نحفظ سلته، ولما العميلة ترجع (والسلة فاضية)
 * بنعرض لها شريط صغير بضغطة واحدة يرجّع نفس الأصناف للسلة. مفيش أي تكلفة ولا خصم فيه.
 * ============================================================================ */
(function () {
    "use strict";
    try {
        var path = window.location.pathname;
        // 1) صفحة نجاح الطلب: ننقل نسخة سلة صفحة الدفع إلى "آخر طلب"
        if (/order-success/.test(path)) {
            var pending = localStorage.getItem("bose_pending_order_cart");
            if (pending) {
                localStorage.setItem("bose_last_order_cart", pending);
                localStorage.removeItem("bose_pending_order_cart");
            }
            return;
        }
        // 2) الشريط بيظهر في الرئيسية والسلة والفئات بس لو السلة فاضية وفي آخر طلب محفوظ
        if (!/(^\/$|\/index(\.html)?$|\/cart(\.html)?$|\/category(\.html)?$)/.test(path)) return;
        if (sessionStorage.getItem("bose_reorder_dismissed") === "1") return;
        var last = localStorage.getItem("bose_last_order_cart");
        if (!last) return;
        var lastItems; try { lastItems = JSON.parse(last); } catch (e) { return; }
        if (!Array.isArray(lastItems) || !lastItems.length) return;
        var current = []; try { current = JSON.parse(localStorage.getItem("bose_cart") || "[]"); } catch (e) { current = []; }
        if (Array.isArray(current) && current.length) return;

        function show() {
            if (document.getElementById("bose-reorder-bar")) return;
            var bar = document.createElement("div");
            bar.id = "bose-reorder-bar";
            bar.setAttribute("dir", "rtl");
            bar.style.cssText = "position:fixed;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:9990;display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:16px;background:#fff;border:1.5px solid var(--bose-pink,#e91e8c);box-shadow:0 8px 24px rgba(0,0,0,.14);font-family:'Cairo',sans-serif;color:#603524;";
            bar.innerHTML = '<span style="flex:1;font-weight:700;font-size:.9rem;line-height:1.6;">🔁 عايزة تكرري طلبك الأخير؟</span>'
                + '<button type="button" id="bose-reorder-go" style="border:0;border-radius:12px;padding:9px 14px;font-weight:800;font-family:inherit;background:var(--bose-pink,#e91e8c);color:#fff;cursor:pointer;">اطلبيه تاني</button>'
                + '<button type="button" id="bose-reorder-x" aria-label="إغلاق" style="border:0;background:transparent;font-size:1.3rem;line-height:1;cursor:pointer;color:#603524;">×</button>';
            document.body.appendChild(bar);
            document.getElementById("bose-reorder-x").addEventListener("click", function () {
                try { sessionStorage.setItem("bose_reorder_dismissed", "1"); } catch (e) {}
                bar.remove();
            });
            document.getElementById("bose-reorder-go").addEventListener("click", function () {
                try {
                    localStorage.setItem("bose_cart", last);
                    if (typeof window.updateGlobalCartCounter === "function") window.updateGlobalCartCounter();
                } catch (e) {}
                window.location.href = "/cart.html";
            });
        }
        if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(show, 1200); });
        else setTimeout(show, 1200);
    } catch (e) { /* ميزة اختيارية - ما ينفعش تعطّل الصفحة */ }
})();
