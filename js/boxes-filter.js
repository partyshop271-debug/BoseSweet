/* صفحة البوكسات: تقسيم لمجموعات + تصفية + إضافة للسلة من الكارت */
(function () {
    var CAT = new URLSearchParams(location.search).get('category');
    if (CAT !== 'taswaq-relax-box' && CAT !== 'taswaq-birthday') return;
    var IS_BOX = CAT === 'taswaq-relax-box';
    var PRICES = [['أقل من 300', 0, 299], ['300 لـ 500', 300, 499], ['500 لـ 1000', 500, 999], ['1000 وأكتر', 1000, 1e9]];
    var FEAST = ['ضيوف وعزومة', 'مناسبة كبيرة'];
    var OCC = [['feast', 'عزومة ومناسبة كبيرة', FEAST], ['family', 'قعدة العيلة', ['قعدة العيلة']], ['friends', 'الشغل والصحاب', ['الشغل والصحاب']], ['gift', 'هدية', ['هدية']], ['me', 'دلع نفسك', ['دلع نفسك']]];
    var GROUPS = ['على قد الإيد', 'هدية لحد بتحبيه', 'قعدة العيلة والصحاب', 'عزومة ومناسبة كبيرة'];
    var params = new URLSearchParams(location.search);
    var state = { price: params.get('price') || '', occ: params.get('occ') || '', prod: params.get('prod') || '', sort: params.get('sort') || '' };
    var css = '#bose-cc-landing .bose-cc-shelf,#bose-cc-landing .bose-cc-steps,#bose-cc-landing .bose-cc-all-title,.bose-category-sort-row{display:none}'
        + (IS_BOX ? '#bose-cc-landing .bose-cc-hero__media,#bose-cc-landing .bose-cc-hero__cta{display:none}#bose-cc-landing .bose-cc-hero{margin-bottom:10px}' : '')
        + '#bose-bf{margin:0 0 18px;padding:12px;border-radius:18px;background:#fff;border:1px solid rgba(255,145,164,.35);color:#603524}'
        + '#bose-bf h3{margin:6px 0;font-size:1rem;font-weight:800}'
        + '#bose-bf .row{display:flex;flex-wrap:wrap;gap:8px}'
        + '#bose-bf summary{cursor:pointer;font-weight:800;padding:10px 0}'
        + '#bose-bf button,#bose-bf select{font:inherit;font-weight:700;border-radius:999px;padding:9px 14px;border:1px solid rgba(255,145,164,.6);background:#FFF5ED;color:#603524;cursor:pointer}'
        + '#bose-bf button[aria-pressed="true"]{background:#A63855;border-color:#A63855;color:#fff}'
        + '#bose-bf .foot{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-top:8px;font-weight:800}'
        + '.bose-bf-h{grid-column:1/-1;width:100%;margin:10px 0 0;font-size:1.25rem;font-weight:800;color:#A63855}'
        + '.bose-bf-add{display:block;width:100%;margin-top:8px;font:inherit;font-weight:800;border:0;border-radius:999px;padding:11px;background:#A63855;color:#fff;cursor:pointer}'
        + '.bose-bf-link{display:block;text-align:center;margin:14px 0 0;padding:14px;border-radius:999px;font-weight:800;text-decoration:none;background:#A63855;color:#fff}'
        + '.bose-bf-link.alt{background:#FFF5ED;color:#603524;border:1px solid #FF91A4}';

    var fawri = {};
    css += '.bose-bf-x{text-align:right;margin-top:8px}.bose-bf-x ul{margin:6px 0;padding-inline-start:18px;line-height:1.8;font-size:.9rem}'
        + '.bose-bf-ready{font-weight:800;font-size:.85rem;color:#603524}.bose-bf-x .bose-bf-change{background:none;border:0;padding:6px 0;font:inherit;font-weight:700;color:#A63855;text-decoration:underline;cursor:pointer}'
        + '.bose-bf-x textarea{box-sizing:border-box;width:100%;font:inherit;border-radius:12px;border:1px solid #FF91A4;padding:8px}.bose-bf-x small{display:block;line-height:1.6}';

    function details(card, p) {
        if (!IS_BOX || card.querySelector('.bose-bf-x')) return;
        var x = document.createElement('div'); x.className = 'bose-bf-x';
        var parts = String(p.flavorDesc || '').replace(/[.]\s*$/, '').split(' + ');
        var n = parseInt((p.options || {}).piecesPerUnit, 10);
        if (n > 1) { var c = document.createElement('strong'); c.textContent = 'فيه ' + n + (n <= 10 ? ' قطع' : ' قطعة'); x.appendChild(c); }
        if (parts.length > 1) {
            var ul = document.createElement('ul');
            parts.forEach(function (t) { var li = document.createElement('li'); li.textContent = t; ul.appendChild(li); });
            x.appendChild(ul);
            Array.prototype.forEach.call(card.querySelectorAll('.product-card-desc,.bose-desc-toggle-btn'), function (el) { el.style.display = 'none'; });
        }
        var ready = document.createElement('div'); ready.className = 'bose-bf-ready';
        ready.textContent = fawri[p.id] ? '⚡ متاح النهارده' : '⏱ بيتجهز خلال 24 ساعة';
        x.appendChild(ready);
        var link = document.createElement('button'); link.type = 'button'; link.className = 'bose-bf-change'; var free = p.id === 'relax-box';
        link.textContent = free ? 'اكتبي النكهات اللي تحبيها' : 'عايزة تغيّري نكهة؟';
        var wrap = document.createElement('div'); wrap.hidden = true;
        wrap.innerHTML = '<textarea rows="2" maxlength="150" aria-label="النكهة اللي عايزة تغيّريها" placeholder="مثلاً: بدّلوا دوناتس لوتس بأوريو"></textarea><small>التغيير من نفس الصنف وبنفس السعر، وحسب المتاح.' + (fawri[p.id] ? ' وبيتجهز خلال 24 ساعة.' : '') + '</small>';
        link.addEventListener('click', function () { wrap.hidden = !wrap.hidden; });
        if (free) { var ta = wrap.querySelector('textarea'); ta.placeholder = 'نكهات التورتة والكوبايات'; ta.setAttribute('aria-label', ta.placeholder); wrap.querySelector('small').textContent = 'كل النكهات باختيارك، وحسب المتاح.'; }
        x.appendChild(link); x.appendChild(wrap);
        x.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); });
        card.appendChild(x);
    }

    function find(slug) {
        return ((window.BoseStoreData || {}).products || []).find(function (p) { return p.category === CAT && p.slug === slug; });
    }
    function has(p, list) {
        var o = (p.options || {}).occasions || [];
        return list.some(function (v) { return o.indexOf(v) > -1; });
    }
    function groupOf(p) {
        var price = Number(p.price);
        if (price < 300) return 0;
        if (price >= 1000 || has(p, ['مناسبة كبيرة'])) return 3;
        return has(p, ['قعدة العيلة', 'الشغل والصحاب']) ? 2 : 1;
    }
    function addToCart(p, note) {
        var cart = [];
        try { cart = JSON.parse(localStorage.getItem('bose_cart') || '[]'); } catch (e) {}
        if (!Array.isArray(cart)) cart = [];
        var line = !note && cart.find(function (i) { return i.id === p.slug; });
        if (line) line.quantity = Math.min(line.quantity + 1, Number(p.stockQuantity) || 20, 20);
        else {
            var item = window.createCartItem(p, note ? { flavorName: (p.flavorName || p.title) + ' • تغيير نكهة: ' + note } : {}, 1);
            if (!item) return false;
            item.id = note ? p.slug + '-' + Date.now() : p.slug; cart.push(item);
        }
        try { localStorage.setItem('bose_cart', JSON.stringify(cart)); } catch (e) { return false; }
        if (window.updateGlobalCartCounter) window.updateGlobalCartCounter();
        if (window.showBoseGlobalToast) window.showBoseGlobalToast('اتضاف للسلة 🎁', { type: 'success' });
        if (window.fireBoseCommerceEvent) {
            try { window.fireBoseCommerceEvent('add_to_cart', { value: Number(p.price), currency: 'EGP', contentId: p.id, contentName: p.title, quantity: 1 }); } catch (e) {}
        }
        return true;
    }
    function addButton(card, p) {
        if (card.querySelector('.bose-bf-add') || p.isAvailable === false || (p.options || {}).flavorPick || typeof window.createCartItem !== 'function') return;
        var b = document.createElement('button'); b.type = 'button'; b.className = 'bose-bf-add'; b.textContent = 'ضيفي للسلة';
        b.addEventListener('click', function (e) {
            e.preventDefault(); e.stopPropagation();
            var area = card.querySelector('.bose-bf-x textarea');
            var note = area && !area.parentNode.hidden ? area.value.trim() : '';
            var base = find(p.slug) || p;
            if (!addToCart((!note && fawri[p.id]) || base, note)) { location.href = '/product.html?slug=' + encodeURIComponent(p.slug); return; }
            b.textContent = 'اتضاف ✓ ضيفي كمان';
        });
        card.appendChild(b);
    }

    function todaySection() {
        var old = document.getElementById('bose-bf-today'); if (old) old.remove();
        var items = Object.keys(fawri).map(function (k) { return fawri[k]; }).filter(function (f) { return find(String(f.id).replace(/^fawri-(box-)?/, function (m, b) { return b || ''; })); });
        if (!items.length) return;
        var s = document.createElement('section'); s.id = 'bose-bf-today';
        s.style.cssText = 'margin:0 0 14px;padding:12px;border-radius:18px;background:#FFF5ED;border:2px solid #FF91A4';
        s.innerHTML = '<h2 class="bose-bf-h" style="margin:0 0 6px">⚡ جاهز النهارده</h2>';
        items.forEach(function (f) {
            var row = document.createElement('div'); row.style.cssText = 'padding:8px 0;font-weight:800;color:#603524';
            row.textContent = f.title + ' · ' + Number(f.price) + ' ج';
            var b = document.createElement('button'); b.type = 'button'; b.className = 'bose-bf-add'; b.textContent = 'ضيفي للسلة';
            b.addEventListener('click', function () { if (addToCart(f)) b.textContent = 'اتضاف ✓'; });
            row.appendChild(b); s.appendChild(row);
        });
        document.getElementById('bose-bf').insertAdjacentElement('beforebegin', s);
    }

    function start(grid) {
        var list = window.BoseStoreData.products.filter(function (p) { return p.category === CAT; });
        var style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
        var box = document.createElement('section'); box.id = 'bose-bf'; box.setAttribute('aria-label', 'تصفية');
        function group(parent, title, key, items) {
            if (!items.length) return;
            var h = document.createElement('h3'); h.textContent = title; parent.appendChild(h);
            var row = document.createElement('div'); row.className = 'row'; parent.appendChild(row);
            if (!items.some(function (it) { return it[0] === state[key]; })) state[key] = '';
            [['', 'الكل']].concat(items).forEach(function (it) {
                var b = document.createElement('button'); b.type = 'button'; b.textContent = it[1];
                b.dataset.key = key; b.dataset.val = it[0]; b.setAttribute('aria-pressed', String(it[0] === state[key]));
                row.appendChild(b);
            });
        }
        group(box, 'البوكس لمين؟', 'occ', OCC.filter(function (o) { return list.some(function (p) { return has(p, o[2]); }); }));
        group(box, 'على قد ميزانيتك (بالجنيه)', 'price', PRICES.map(function (r, i) { return [String(i), r[0]]; }));
        var prods = [];
        list.forEach(function (p) { ((p.options || {}).products || []).forEach(function (v) { if (prods.indexOf(v) < 0) prods.push(v); }); });
        if (prods.length) {
            var more = document.createElement('details'); more.innerHTML = '<summary>تصفية أكتر: نفسك في إيه؟</summary>';
            group(more, 'المنتج', 'prod', prods.map(function (v) { return [v, v]; }));
            more.open = !!state.prod; box.appendChild(more);
        }
        var foot = document.createElement('div'); foot.className = 'foot';
        foot.innerHTML = '<span id="bose-bf-count" role="status"></span><select aria-label="ترتيب"><option value="">ترتيبنا</option><option value="up">الأرخص الأول</option><option value="down">الأغلى الأول</option></select><button type="button" id="bose-bf-reset">امسحي التصفية</button>';
        box.appendChild(foot);
        foot.querySelector('select').value = state.sort;
        grid.insertAdjacentElement('beforebegin', box);

        var links = document.createElement('div');
        links.innerHTML = '<a class="bose-bf-link" href="category.html?category=' + (IS_BOX ? 'taswaq-birthday">🎂 عندك عيد ميلاد؟ شوفي الباكدجات' : 'taswaq-relax-box">🎁 شوفي كل البوكسات') + '</a>'
            + '<a class="bose-bf-link alt" target="_blank" rel="noopener" href="https://wa.me/201097238441?text=' + encodeURIComponent('أهلاً، محتارة أختار بوكس ومحتاجة مساعدة 🌸') + '">محتارة؟ كلمينا على واتساب</a>';
        grid.insertAdjacentElement('afterend', links);

        function apply() {
            var shown = 0, inGroup = [0, 0, 0, 0], grouped = IS_BOX && !state.sort;
            Array.prototype.forEach.call(grid.querySelectorAll('.product-card'), function (card, i) {
                var p = find(card.getAttribute('data-slug'));
                if (!p) return;
                var price = Number(p.price), r = PRICES[state.price], g = groupOf(p);
                var occ = OCC.find(function (o) { return o[0] === state.occ; });
                var ok = (!r || (price >= r[1] && price <= r[2])) && (!occ || has(p, occ[2]))
                    && (!state.prod || ((p.options || {}).products || []).indexOf(state.prod) > -1);
                card.style.display = ok ? '' : 'none';
                card.style.order = String(state.sort ? Math.round(state.sort === 'up' ? price : -price) : (IS_BOX ? g * 1000 + i + 1 : 0));
                details(card, p);
                addButton(card, p);
                if (ok) { shown++; inGroup[g]++; }
            });
            if (IS_BOX) GROUPS.forEach(function (title, g) {
                var h = grid.querySelector('.bose-bf-h[data-g="' + g + '"]');
                if (!h) {
                    h = document.createElement('h2'); h.className = 'bose-bf-h'; h.dataset.g = g; h.textContent = title;
                    h.style.order = String(g * 1000); grid.appendChild(h);
                }
                h.style.display = grouped && inGroup[g] ? '' : 'none';
            });
            box.querySelector('#bose-bf-count').textContent = shown ? 'قدامك ' + shown + ' اختيار' : 'مفيش حاجة بالاختيارات دي، جربي تشيلي اختيار';
        }
        function changed() {
            var u = new URL(location.href);
            Object.keys(state).forEach(function (k) { if (state[k]) u.searchParams.set(k, state[k]); else u.searchParams.delete(k); });
            history.replaceState(null, '', u);
            Array.prototype.forEach.call(box.querySelectorAll('button[data-key]'), function (x) { x.setAttribute('aria-pressed', String(x.dataset.val === state[x.dataset.key])); });
            apply();
        }
        box.addEventListener('click', function (e) {
            var b = e.target.closest('button'); if (!b) return;
            if (b.id === 'bose-bf-reset') { state = { price: '', occ: '', prod: '', sort: '' }; box.querySelector('select').value = ''; }
            else state[b.dataset.key] = b.dataset.val;
            changed();
        });
        box.querySelector('select').addEventListener('change', function () { state.sort = this.value; changed(); });
        new MutationObserver(apply).observe(grid, { childList: true });
        apply();
        if (IS_BOX && window.BoseSupabase && window.BoseSupabase.loadBoseFawriData) {
            window.BoseSupabase.loadBoseFawriData().then(function (d) {
                if (!d || !d.settings.isOpen) return;
                d.products.forEach(function (f) { fawri[String(f.id).replace(/^fawri-(box-)?/, function (m, b) { return b || ''; })] = f; });
                Array.prototype.forEach.call(grid.querySelectorAll('.bose-bf-x'), function (x) { x.remove(); });
                apply();
                todaySection();
            }).catch(function () {});
        }
    }
    document.addEventListener('DOMContentLoaded', function () {
        var tries = 0, timer = setInterval(function () {
            var card = document.querySelector('.product-card[data-slug]'), data = window.BoseStoreData;
            if (card && data && data.products) { clearInterval(timer); start(card.parentNode); }
            else if (++tries > 600) clearInterval(timer);
        }, 200);
    });
})();
