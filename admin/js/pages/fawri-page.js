/**
 * fawri-page.js - إدارة قسم "الفوري" (admin/fawri.html)
 * =====================================================================
 * - إعدادات الصفحة (جدول fawri_settings): شغال/واقف + العنوان + صورة البنر.
 * - وقت تجهيز الطلب الفوري (order_rules.minPreparationTimeHoursFawri) - نفس الرقم اللي السيرفر بيفرضه.
 * - القطع الفورية: صفوف عادية في جدول products بـ id بيبدأ بـ fawri-. الكمية = stock_quantity،
 *   والسيرفر بيخصمها لوحده مع كل طلب ويقفل الصنف (is_available=false) لما توصل صفر.
 * الحماية الحقيقية على السيرفر (RLS + is_bose_admin) - الصفحة دي واجهة بس.
 */
(function () {
    "use strict";

    var UI = window.BoseAdminUI;
    var client = window.BoseAdmin.client;
    var e = UI.escapeHtml;

    var editingId = null;      // null = إضافة جديدة
    var formImage = "";        // رابط صورة النموذج الحالي
    var heroImage = "";
    var products = [];

    function $(id) { return document.getElementById(id); }

    function newId() {
        var d = new Date();
        var stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0");
        var rnd = Math.random().toString(36).slice(2, 6);
        return "fawri-" + stamp + "-" + rnd;
    }

    function setImg(imgEl, url) {
        if (url) { imgEl.src = url; imgEl.style.display = ""; } else { imgEl.removeAttribute("src"); imgEl.style.display = "none"; }
    }

    /* ---------------------- فتح/قفل الصفحة ---------------------- */

    var isOpen = true;

    function renderOpenState() {
        $("fw-open-status").textContent = isOpen ? "🟢 الفوري مفتوح للعملاء" : "🔴 الفوري مقفول";
        var btn = $("fw-open-toggle");
        btn.textContent = isOpen ? "اقفلي صفحة الفوري" : "افتحي صفحة الفوري";
        btn.classList.toggle("adm-btn-danger", isOpen);
        btn.classList.toggle("adm-btn-primary", !isOpen);
        btn.disabled = false;
    }

    // بيتحفظ فورًا، وبيغيّر is_open بس: الأصناف وكمياتها زي ما هي
    async function toggleOpen() {
        var next = !isOpen;
        $("fw-open-toggle").disabled = true;
        try {
            var res = await client.from("fawri_settings").upsert({ id: 1, is_open: next });
            if (res.error) throw res.error;
            isOpen = next;
            UI.showToast(next ? "الفوري اتفتح ✅ راجعي الكميات" : "الفوري اتقفل ✅");
        } catch (err) {
            console.error(err);
            UI.showToast("مقدرناش نغيّر حالة الفوري: " + (err.message || ""), "error");
        }
        renderOpenState();
    }

    /* ---------------------- الإعدادات ---------------------- */

    async function loadSettings() {
        var res = await client.from("fawri_settings").select("*").eq("id", 1).maybeSingle();
        if (res.error) throw res.error;
        var s = res.data || {};
        isOpen = s.is_open !== false;
        renderOpenState();
        $("fw-hero-title").value = s.hero_title || "";
        $("fw-hero-subtitle").value = s.hero_subtitle || "";
        heroImage = s.hero_image || "";
        setImg($("fw-hero-preview"), heroImage);
        $("fw-hero-clear").style.display = heroImage ? "" : "none";

        var rulesRes = await client.from("store_settings").select("order_rules").eq("id", 1).maybeSingle();
        var rules = (rulesRes.data && rulesRes.data.order_rules) || {};
        var lead = Number(rules.minPreparationTimeHoursFawri);
        $("fw-lead-hours").value = isFinite(lead) && rules.minPreparationTimeHoursFawri !== undefined ? lead : 1;
    }

    async function saveSettings() {
        var btn = $("fw-save-settings");
        btn.disabled = true;
        try {
            var lead = parseFloat($("fw-lead-hours").value);
            if (!isFinite(lead) || lead < 0) lead = 1;

            var up = await client.from("fawri_settings").upsert({
                id: 1,
                hero_title: $("fw-hero-title").value.trim() || null,
                hero_subtitle: $("fw-hero-subtitle").value.trim() || null,
                hero_image: heroImage || null,
            });
            if (up.error) throw up.error;

            // نقرا order_rules الحالية ونعدّل مفتاح واحد بس (من غير ما نمسح باقي القواعد)
            var cur = await client.from("store_settings").select("order_rules").eq("id", 1).maybeSingle();
            if (cur.error) throw cur.error;
            var rules = Object.assign({}, (cur.data && cur.data.order_rules) || {}, { minPreparationTimeHoursFawri: lead });
            var upd = await client.from("store_settings").update({ order_rules: rules, updated_at: new Date().toISOString() }).eq("id", 1);
            if (upd.error) throw upd.error;

            UI.showToast("اتحفظت إعدادات الفوري ✅");
        } catch (err) {
            console.error(err);
            UI.showToast("مقدرناش نحفظ الإعدادات: " + (err.message || "خطأ غير معروف"), "error");
        } finally {
            btn.disabled = false;
        }
    }

    /* ---------------------- القطع ---------------------- */

    async function loadProducts() {
        var res = await client.from("products").select("*").like("id", "fawri-%").order("sort_order", { ascending: true }).order("created_at", { ascending: false });
        if (res.error) throw res.error;
        products = res.data || [];
        renderList();
    }

    function renderList() {
        var box = $("fw-list");
        if (!products.length) {
            box.innerHTML = UI.emptyStateHTML({ icon: "fa-bolt", title: "مفيش قطع فورية لسه", text: "دوسي \"إضافة قطعة فورية\" وارفعي أول قطعة جاهزة." });
            return;
        }
        var shown = products.filter(function (p) {
            return !(p.options && p.options.group) || (Number(p.stock_quantity) || 0) > 0 || p.is_available === true;
        });
        if (!shown.length) {
            box.innerHTML = '<p style="padding:12px;">مفيش أصناف جاهزة النهارده. افتحي "كميات النهارده" واكتبي الكميات.</p>';
            return;
        }
        box.innerHTML = shown.map(function (p) {
            var stock = Number(p.stock_quantity) || 0;
            var live = p.is_available !== false && stock > 0;
            var tops = (p.options && Array.isArray(p.options.toppings)) ? p.options.toppings : [];
            var img = (p.images && p.images[0]) || "";
            return '<div class="adm-pending-order-row" data-id="' + e(p.id) + '" style="align-items:center; gap:12px; flex-wrap:wrap;">' +
                (img ? '<img src="' + e(img) + '" alt="" style="width:56px;height:56px;border-radius:10px;object-fit:cover;">' : "") +
                '<div class="adm-pending-order-info" style="flex:1; min-width:180px;">' +
                "<strong>" + e(p.title) + (p.flavor_name ? " - " + e(p.flavor_name) : "") + "</strong>" +
                "<small>" + Math.round(p.price || 0) + " ج.م - باقي " + stock + " قطعة" + (tops.length ? " - توبينج: " + e(tops.join("، ")) : "") + "</small>" +
                "</div>" +
                '<span class="adm-badge ' + (live ? "success" : "warning") + '">' + (live ? "ظاهر للعملاء" : "مقفول / خلص") + "</span>" +
                '<div style="display:flex; gap:6px; flex-wrap:wrap;">' +
                '<button type="button" class="adm-btn adm-btn-ghost adm-btn-sm" data-act="minus" title="نقّص قطعة">−</button>' +
                '<button type="button" class="adm-btn adm-btn-ghost adm-btn-sm" data-act="plus" title="زوّد قطعة">+</button>' +
                '<button type="button" class="adm-btn adm-btn-ghost adm-btn-sm" data-act="edit"><i class="fa-solid fa-pen"></i> تعديل</button>' +
                '<button type="button" class="adm-btn adm-btn-ghost adm-btn-sm" data-act="soldout"><i class="fa-solid fa-ban"></i> خلصت</button>' +
                '<button type="button" class="adm-btn adm-btn-danger adm-btn-sm" data-act="delete"><i class="fa-solid fa-trash"></i></button>' +
                "</div></div>";
        }).join("");
    }

    async function patchProduct(id, fields, okMsg) {
        var res = await client.from("products").update(Object.assign({ updated_at: new Date().toISOString() }, fields)).eq("id", id);
        if (res.error) { UI.showToast("مقدرناش نعدّل: " + res.error.message, "error"); return false; }
        if (okMsg) UI.showToast(okMsg);
        await loadProducts();
        return true;
    }

    async function onListClick(ev) {
        var btn = ev.target.closest("[data-act]");
        if (!btn) return;
        var row = btn.closest("[data-id]");
        var id = row && row.getAttribute("data-id");
        var p = products.filter(function (x) { return x.id === id; })[0];
        if (!p) return;
        var act = btn.getAttribute("data-act");
        var stock = Number(p.stock_quantity) || 0;

        if (act === "plus") await patchProduct(id, { stock_quantity: stock + 1, is_available: true });
        else if (act === "minus") { var n = Math.max(0, stock - 1); await patchProduct(id, { stock_quantity: n, is_available: n > 0 }); }
        else if (act === "soldout") { await patchProduct(id, { stock_quantity: 0, is_available: false }, "اتقفلت القطعة (خلصت)"); }
        else if (act === "edit") openForm(p);
        else if (act === "delete") {
            var ok = await UI.confirmAction({ title: "حذف القطعة؟", message: "هتتحذف \"" + p.title + "\" نهائيًا. الطلبات القديمة مش هتتأثر.", confirmLabel: "حذف", danger: true });
            if (!ok) return;
            var del = await client.from("products").delete().eq("id", id);
            if (del.error) { UI.showToast("مقدرناش نحذف: " + del.error.message, "error"); return; }
            UI.showToast("اتحذفت القطعة");
            await loadProducts();
        }
    }

    /* ---------------------- النموذج ---------------------- */

    function openForm(p) {
        editingId = p ? p.id : null;
        $("fw-form-title").textContent = p ? "تعديل قطعة فورية" : "قطعة فورية جديدة";
        $("fw-f-title").value = p ? (p.title || "") : "";
        $("fw-f-flavor").value = p ? (p.flavor_name || "") : "";
        $("fw-f-price").value = p ? Math.round(p.price || 0) : "";
        $("fw-f-stock").value = p ? (Number(p.stock_quantity) || 0) : "";
        var tops = p && p.options && Array.isArray(p.options.toppings) ? p.options.toppings : [];
        $("fw-f-toppings").value = tops.join("\n");
        formImage = p && p.images && p.images[0] ? p.images[0] : "";
        setImg($("fw-f-preview"), formImage);
        $("fw-form-card").style.display = "";
        $("fw-form-card").scrollIntoView({ behavior: "smooth", block: "start" });
    }
    function closeForm() { $("fw-form-card").style.display = "none"; editingId = null; }

    async function saveForm() {
        var title = $("fw-f-title").value.trim();
        var price = parseFloat($("fw-f-price").value);
        var stock = parseInt($("fw-f-stock").value, 10);
        if (!title) { UI.showToast("اكتبي اسم القطعة", "error"); return; }
        if (!isFinite(price) || price <= 0) { UI.showToast("اكتبي سعر صحيح", "error"); return; }
        if (!isFinite(stock) || stock < 0) { UI.showToast("اكتبي الكمية المتاحة (0 أو أكتر)", "error"); return; }
        if (!formImage) { UI.showToast("ارفعي صورة للقطعة - من غير صورة مش هتظهر كويس", "error"); return; }

        var tops = $("fw-f-toppings").value.split(/\r?\n|\s*[\/،,|]\s*/).map(function (t) { return t.trim(); }).filter(Boolean);
        // نفس الاسم مرتين = توبينج واحد
        tops = tops.filter(function (t, i) { return tops.indexOf(t) === i; });

        var btn = $("fw-f-save");
        btn.disabled = true;
        try {
            var existing = editingId ? products.filter(function (x) { return x.id === editingId; })[0] : null;
            var options = Object.assign({}, (existing && existing.options) || {});
            if (tops.length) options.toppings = tops; else delete options.toppings;

            var row = {
                title: title,
                flavor_name: $("fw-f-flavor").value.trim() || null,
                price: price,
                base_price: price,
                images: [formImage],
                stock_quantity: stock,
                is_available: stock > 0,
                options: options,
                updated_at: new Date().toISOString(),
            };
            var res;
            if (editingId) {
                res = await client.from("products").update(row).eq("id", editingId);
            } else {
                row.id = newId();
                row.layout = "grid-card";
                row.category_id = null;
                row.sort_order = 0;
                res = await client.from("products").insert(row);
            }
            if (res.error) throw res.error;
            UI.showToast(editingId ? "اتعدّلت القطعة ✅" : "اتضافت القطعة ✅ وبقت ظاهرة في صفحة الفوري");
            closeForm();
            await loadProducts();
        } catch (err) {
            console.error(err);
            UI.showToast("مقدرناش نحفظ القطعة: " + (err.message || "خطأ غير معروف"), "error");
        } finally {
            btn.disabled = false;
        }
    }

    async function uploadInto(inputId, onUrl) {
        var input = $(inputId);
        var file = input.files && input.files[0];
        if (!file) return;
        try {
            UI.showToast("جاري رفع الصورة...", "info");
            var url = await UI.uploadImageToCloudinary(file);
            onUrl(url);
            UI.showToast("اترفعت الصورة ✅");
        } catch (err) {
            console.error(err);
            UI.showToast("فشل رفع الصورة: " + (err.message || ""), "error");
        } finally {
            input.value = "";
        }
    }


    /* ---------------------- كميات الصبح (كل الأصناف مرة واحدة) ---------------------- */

    function groupOf(p) {
        return (p.options && p.options.group) ? String(p.options.group) : "أخرى";
    }

    function rowName(p) {
        return p.title + (p.flavor_name ? " - " + p.flavor_name : "");
    }

    function defaultQty() {
        var n = parseInt(($("fw-morning-default") || {}).value, 10);
        return (isFinite(n) && n > 0) ? n : 5;
    }

    var LAST_KEY = "boseFawriLastReady";
    function saveSnapshot() {
        try {
            var map = {};
            products.forEach(function (p) { var q = Number(p.stock_quantity) || 0; if (q > 0) map[p.id] = q; });
            if (Object.keys(map).length) localStorage.setItem(LAST_KEY, JSON.stringify(map));
        } catch (err) { /* مش مشكلة لو المتصفح مانع التخزين */ }
    }

    var tileStyle = "border:1.5px solid rgba(0,0,0,.14); border-radius:12px; padding:8px 6px; text-align:center; background:#fff; color:#3b2a2a; min-height:58px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:4px;";
    var tileOnStyle = "border:2px solid #d94f6f; background:#ffe9ef; font-weight:700;";

    function pickItemsOf(p) {
        var cfg = p.options && p.options.flavorPick;
        return (cfg && Array.isArray(cfg.items)) ? cfg.items.map(function (x) { return String(x || "").trim(); }).filter(Boolean) : [];
    }

    // صنف بيختار منه العميل نكهاته (إكلير/بروفترول): بلوك عريض فيه العدد + النكهات الجاهزة النهارده
    function pickBlockHTML(p) {
        var q = Number(p.stock_quantity) || 0;
        var items = pickItemsOf(p);
        var today = (p.options && Array.isArray(p.options.todayFlavors)) ? p.options.todayFlavors : [];
        return '<div data-mid="' + e(p.id) + '" style="grid-column:1/-1;' + tileStyle.replace("text-align:center;", "").replace("align-items:center;", "align-items:stretch;") + tileOnStyle + '">' +
            '<div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;"><span style="flex:1;">' + e(rowName(p)) + ' <small style="opacity:.65;">' + Math.round(p.price || 0) + ' ج</small></span>' +
            '<button type="button" data-mact="minus" aria-label="نقّصي" style="width:34px;height:34px;border-radius:50%;border:1px solid #d94f6f;background:#fff;font-size:18px;cursor:pointer;">−</button>' +
            '<strong style="min-width:22px;font-size:16px;text-align:center;">' + q + '</strong>' +
            '<button type="button" data-mact="plus" aria-label="زوّدي" style="width:34px;height:34px;border-radius:50%;border:1px solid #d94f6f;background:#fff;font-size:18px;cursor:pointer;">+</button></div>' +
            '<small style="margin-top:6px;">النكهات الجاهزة النهارده (شيلي علامة اللي مش موجودة):</small>' +
            '<div style="display:flex; flex-wrap:wrap; gap:6px 14px; padding:4px 0;">' +
            items.map(function (f) {
                var on = !today.length || today.indexOf(f) !== -1;
                return '<label style="display:flex; align-items:center; gap:4px; font-size:13px; font-weight:400;"><input type="checkbox" data-mflavor value="' + e(f) + '"' + (on ? " checked" : "") + '> ' + e(f) + '</label>';
            }).join("") + '</div></div>';
    }

    function tileHTML(p) {
        var q = Number(p.stock_quantity) || 0;
        var on = q > 0;
        if (on && pickItemsOf(p).length) return pickBlockHTML(p);
        var label = p.flavor_name || p.title;
        var price = '<small style="opacity:.65;">' + Math.round(p.price || 0) + ' ج</small>';
        var noImg = (p.images && p.images[0]) ? "" : '<small style="color:#a63855;">من غير صورة</small>';
        if (!on) {
            return '<button type="button" data-mid="' + e(p.id) + '" data-mact="toggle" style="' + tileStyle + ' cursor:pointer; font:inherit;">' +
                '<span>' + e(label) + '</span>' + price + noImg + '</button>';
        }
        return '<div data-mid="' + e(p.id) + '" style="' + tileStyle + tileOnStyle + '">' +
            '<span>' + e(label) + '</span>' +
            '<div style="display:flex; align-items:center; gap:10px;">' +
            '<button type="button" data-mact="minus" aria-label="نقّصي" style="width:34px;height:34px;border-radius:50%;border:1px solid #d94f6f;background:#fff;font-size:18px;cursor:pointer;">−</button>' +
            '<strong style="min-width:22px;font-size:16px;">' + q + '</strong>' +
            '<button type="button" data-mact="plus" aria-label="زوّدي" style="width:34px;height:34px;border-radius:50%;border:1px solid #d94f6f;background:#fff;font-size:18px;cursor:pointer;">+</button>' +
            '</div></div>';
    }

    function renderMorning() {
        var box = $("fw-morning-rows");
        if (!box) return;
        var q = (($("fw-morning-search") || {}).value || "").trim();
        var groups = [], map = {};
        products.forEach(function (p) {
            var g = groupOf(p);
            if (!map[g]) { map[g] = []; groups.push(g); }
            map[g].push(p);
        });
        var readyTotal = products.filter(function (p) { return (Number(p.stock_quantity) || 0) > 0; }).length;
        var html = '<p style="margin:0 0 8px;"><strong>جاهز النهارده دلوقتي: ' + readyTotal + ' صنف</strong></p>';
        groups.forEach(function (g) {
            var items = map[g].filter(function (p) { return !q || rowName(p).indexOf(q) !== -1; });
            if (!items.length) return;
            var ready = items.filter(function (p) { return (Number(p.stock_quantity) || 0) > 0; }).length;
            var titles = [];
            items.forEach(function (p) { if (titles.indexOf(p.title) === -1) titles.push(p.title); });
            var inner = titles.map(function (t) {
                var part = items.filter(function (p) { return p.title === t; });
                return (titles.length > 1 ? '<p style="margin:10px 0 6px; font-weight:700; opacity:.8;">' + e(t) + '</p>' : "") +
                    '<div style="display:grid; grid-template-columns:repeat(auto-fill,minmax(104px,1fr)); gap:8px;">' + part.map(tileHTML).join("") + '</div>';
            }).join("");
            html += '<details style="margin:8px 0; border:1px solid rgba(0,0,0,.1); border-radius:12px; padding:8px 10px;"' + ((q || ready) ? " open" : "") + '>' +
                '<summary style="cursor:pointer; font-weight:700;">' + e(g) + ' <small>(' + items.length + ' صنف' + (ready ? "، جاهز منهم " + ready : "") + ')</small></summary>' + inner + '</details>';
        });
        box.innerHTML = html || "<p>مفيش أصناف بالاسم ده.</p>";
    }

    // يحفظ الكمية فورًا (من غير زرار حفظ). لو فشل بنرجّع الرقم القديم.
    async function setStock(id, qty) {
        var p = products.filter(function (x) { return x.id === id; })[0];
        if (!p) return;
        if (qty < 0) qty = 0;
        if (qty > 0 && !(p.images && p.images[0])) { UI.showToast("«" + rowName(p) + "» محتاج صورة الأول", "error"); return; }
        var old = Number(p.stock_quantity) || 0;
        p.stock_quantity = qty; p.is_available = qty > 0;
        renderMorning();
        var res = await client.from("products").update({ stock_quantity: qty, is_available: qty > 0, updated_at: new Date().toISOString() }).eq("id", id);
        if (res.error) {
            p.stock_quantity = old; p.is_available = old > 0;
            renderMorning();
            UI.showToast("مقدرناش نحفظ: " + res.error.message, "error");
            return;
        }
        saveSnapshot();
        renderList();
    }

    async function saveTodayFlavors(id, box) {
        var p = products.filter(function (x) { return x.id === id; })[0];
        if (!p) return;
        var all = pickItemsOf(p), checked = [];
        box.querySelectorAll("[data-mflavor]").forEach(function (c) { if (c.checked) checked.push(c.value); });
        if (!checked.length) { UI.showToast("اختاري نكهة واحدة على الأقل", "error"); renderMorning(); return; }
        var opts = Object.assign({}, (p.options && !Array.isArray(p.options)) ? p.options : {});
        if (checked.length === all.length) delete opts.todayFlavors; else opts.todayFlavors = checked;
        var res = await client.from("products").update({ options: opts, updated_at: new Date().toISOString() }).eq("id", id);
        if (res.error) { UI.showToast("مقدرناش نحفظ النكهات: " + res.error.message, "error"); renderMorning(); return; }
        p.options = opts;
        UI.showToast("اتحفظت النكهات الجاهزة ✅");
    }

    function onMorningChange(ev) {
        var c = ev.target;
        if (!c || !c.matches || !c.matches("[data-mflavor]")) return;
        var holder = c.closest("[data-mid]");
        if (holder) saveTodayFlavors(holder.getAttribute("data-mid"), holder);
    }

    function onMorningClick(ev) {
        var btn = ev.target.closest("[data-mact]");
        if (!btn) return;
        var holder = btn.closest("[data-mid]");
        if (!holder) return;
        var id = holder.getAttribute("data-mid");
        var p = products.filter(function (x) { return x.id === id; })[0];
        if (!p) return;
        var cur = Number(p.stock_quantity) || 0;
        var act = btn.getAttribute("data-mact");
        if (act === "toggle") setStock(id, defaultQty());
        else if (act === "plus") setStock(id, cur + 1);
        else if (act === "minus") setStock(id, cur - 1);
    }

    async function repeatLast() {
        var map = null;
        try { map = JSON.parse(localStorage.getItem(LAST_KEY) || "null"); } catch (err) { map = null; }
        if (!map || !Object.keys(map).length) { UI.showToast("مفيش كميات محفوظة من آخر مرة", "error"); return; }
        var jobs = [], skipped = 0;
        Object.keys(map).forEach(function (id) {
            var p = products.filter(function (x) { return x.id === id; })[0];
            if (!p) return;
            if (!(p.images && p.images[0])) { skipped++; return; }
            jobs.push(client.from("products").update({ stock_quantity: map[id], is_available: true, updated_at: new Date().toISOString() }).eq("id", id));
        });
        var results = await Promise.all(jobs);
        var failed = results.filter(function (r) { return r && r.error; });
        if (failed.length) { UI.showToast("حصلت مشكلة: " + failed[0].error.message, "error"); }
        else { UI.showToast("اتكررت كميات آخر مرة ✅" + (skipped ? " (" + skipped + " من غير صورة اتخطوا)" : "")); }
        await loadProducts();
        renderMorning();
        renderList();
    }

    async function clearAll() {
        var ok = await UI.confirmAction({ title: "قفل كل الأصناف؟", message: "كل الأصناف هتبقى كميتها صفر ومش هتظهر للعملاء لحد ما تكتبي كميات جديدة.", confirmLabel: "قفل الكل", danger: true });
        if (!ok) return;
        var res = await client.from("products").update({ stock_quantity: 0, is_available: false, updated_at: new Date().toISOString() }).like("id", "fawri-%");
        if (res.error) { UI.showToast("مقدرناش نقفل: " + res.error.message, "error"); return; }
        UI.showToast("اتقفلت كل الأصناف");
        await loadProducts();
        renderMorning();
    }

    /* ---------------------- تشغيل ---------------------- */

    async function init() {
        $("fw-open-toggle").addEventListener("click", toggleOpen);
        $("fw-save-settings").addEventListener("click", saveSettings);
        $("fw-new-btn").addEventListener("click", function () { openForm(null); });
        $("fw-morning-toggle").addEventListener("click", function () {
            var m = $("fw-morning");
            var show = m.style.display === "none";
            if (show) renderMorning();
            m.style.display = show ? "" : "none";
        });
        $("fw-morning-repeat").addEventListener("click", repeatLast);
        $("fw-morning-rows").addEventListener("click", onMorningClick);
        $("fw-morning-rows").addEventListener("change", onMorningChange);
        $("fw-morning-search").addEventListener("input", renderMorning);
        $("fw-morning-clear").addEventListener("click", clearAll);
        $("fw-f-cancel").addEventListener("click", closeForm);
        $("fw-f-save").addEventListener("click", saveForm);
        $("fw-list").addEventListener("click", onListClick);
        $("fw-f-image").addEventListener("change", function () { uploadInto("fw-f-image", function (u) { formImage = u; setImg($("fw-f-preview"), u); }); });
        $("fw-hero-input").addEventListener("change", function () {
            uploadInto("fw-hero-input", function (u) { heroImage = u; setImg($("fw-hero-preview"), u); $("fw-hero-clear").style.display = ""; });
        });
        $("fw-hero-clear").addEventListener("click", function () { heroImage = ""; setImg($("fw-hero-preview"), ""); $("fw-hero-clear").style.display = "none"; });

        try {
            await Promise.all([loadSettings(), loadProducts()]);
        } catch (err) {
            console.error(err);
            UI.showToast("مقدرناش نحمّل بيانات الفوري: " + (err.message || ""), "error");
        }
    }

    // admin-auth-guard بيشيل شاشة التحميل بعد التأكد من الجلسة - نبدأ بعد تحميل الصفحة
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
})();
