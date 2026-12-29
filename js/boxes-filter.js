/* تصفية صفحة البوكسات: السعر + المناسبة + المنتج + الترتيب */
(function () {
    var CAT = new URLSearchParams(location.search).get('category');
    if (CAT !== 'taswaq-relax-box' && CAT !== 'taswaq-birthday') return;
    var PRICES = [['أقل من 300', 0, 299], ['300 لـ 500', 300, 500], ['500 لـ 1000', 501, 999], ['1000 لـ 2000', 1000, 2000], ['فوق 2000', 2001, 1e9]];
    var state = { price: '', occ: '', prod: '', sort: '' };
    var css = '#bose-cc-landing .bose-cc-shelf,#bose-cc-landing .bose-cc-steps,#bose-cc-landing .bose-cc-all-title{display:none}'
        + '#bose-bf{margin:0 0 18px;padding:14px;border-radius:18px;background:#fff;border:1px solid rgba(255,145,164,.35);color:#603524;scroll-margin-top:90px}'
        + '#bose-bf h3{margin:8px 0 6px;font-size:1rem;font-weight:800}'
        + '#bose-bf .row{display:flex;gap:8px;overflow-x:auto;padding-bottom:6px}'
        + '#bose-bf button,#bose-bf select{font:inherit;font-weight:700;white-space:nowrap;border-radius:999px;padding:9px 16px;border:1px solid rgba(255,145,164,.6);background:#FFF5ED;color:#603524;cursor:pointer}'
        + '#bose-bf button[aria-pressed="true"]{background:#A63855;border-color:#A63855;color:#fff}'
        + '#bose-bf .foot{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-top:8px;font-weight:800}';
    function start(grid, products) {
        var byslug = {};
        products.forEach(function (p) { if (p.category === CAT) byslug[p.slug || p.id] = p; });
        var list = Object.keys(byslug).map(function (k) { return byslug[k]; });
        function values(key) {
            var out = [];
            list.forEach(function (p) { ((p.options || {})[key] || []).forEach(function (v) { if (out.indexOf(v) < 0) out.push(v); }); });
            return out;
        }
        var style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
        var box = document.createElement('section'); box.id = 'bose-bf'; box.setAttribute('aria-label', 'تصفية');
        function group(title, key, items) {
            var h = document.createElement('h3'); h.textContent = title; box.appendChild(h);
            var row = document.createElement('div'); row.className = 'row'; box.appendChild(row);
            [['', 'الكل']].concat(items).forEach(function (it) {
                var b = document.createElement('button'); b.type = 'button'; b.textContent = it[1];
                b.dataset.key = key; b.dataset.val = it[0]; b.setAttribute('aria-pressed', String(it[0] === ''));
                row.appendChild(b);
            });
        }
        group('على قد ميزانيتك (بالجنيه)', 'price', PRICES.map(function (r, i) { return [String(i), r[0]]; }));
        group('المناسبة', 'occ', values('occasions').map(function (v) { return [v, v]; }));
        group('نفسك في إيه؟', 'prod', values('products').map(function (v) { return [v, v]; }));
        var foot = document.createElement('div'); foot.className = 'foot';
        foot.innerHTML = '<span id="bose-bf-count" role="status"></span><select id="bose-bf-sort" aria-label="ترتيب"><option value="">ترتيبنا</option><option value="up">الأرخص الأول</option><option value="down">الأغلى الأول</option></select><button type="button" id="bose-bf-reset">امسحي التصفية</button>';
        box.appendChild(foot);
        grid.insertAdjacentElement('beforebegin', box);
        var link = document.createElement('a');
        link.href = 'category.html?category=' + (CAT === 'taswaq-birthday' ? 'taswaq-relax-box' : 'taswaq-birthday');
        link.textContent = CAT === 'taswaq-birthday' ? '🎁 شوف كل البوكسات' : '🎂 عندك عيد ميلاد؟ شوف الباكدجات';
        link.style.cssText = 'display:block;text-align:center;margin:0 0 12px;padding:14px;border-radius:999px;background:#A63855;color:#fff;font-weight:800;text-decoration:none';
        box.insertAdjacentElement('beforebegin', link);
        function apply() {
            var shown = 0;
            Array.prototype.forEach.call(grid.querySelectorAll('.product-card'), function (card) {
                var p = byslug[card.getAttribute('data-slug')];
                if (!p) return;
                var o = p.options || {}, price = Number(p.price), r = PRICES[state.price];
                var ok = (!r || (price >= r[1] && price <= r[2]))
                    && (!state.occ || (o.occasions || []).indexOf(state.occ) > -1)
                    && (!state.prod || (o.products || []).indexOf(state.prod) > -1);
                card.style.display = ok ? '' : 'none';
                card.style.order = state.sort ? String(Math.round(state.sort === 'up' ? price : -price)) : '';
                if (ok) shown++;
            });
            box.querySelector('#bose-bf-count').textContent = shown ? 'قدامك ' + shown + ' اختيار' : 'مفيش حاجة بالاختيارات دي، جربي تشيلي اختيار';
        }
        box.addEventListener('click', function (e) {
            var b = e.target.closest('button'); if (!b) return;
            if (b.id === 'bose-bf-reset') {
                state = { price: '', occ: '', prod: '', sort: '' };
                box.querySelector('select').value = '';
                Array.prototype.forEach.call(box.querySelectorAll('button[data-key]'), function (x) { x.setAttribute('aria-pressed', String(x.dataset.val === '')); });
            } else {
                state[b.dataset.key] = b.dataset.val;
                Array.prototype.forEach.call(b.parentNode.children, function (x) { x.setAttribute('aria-pressed', String(x === b)); });
            }
            apply();
        });
        box.querySelector('select').addEventListener('change', function () { state.sort = this.value; apply(); });
        new MutationObserver(apply).observe(grid, { childList: true });
        apply();
    }
    document.addEventListener('DOMContentLoaded', function () {
        var tries = 0, timer = setInterval(function () {
            var card = document.querySelector('.product-card[data-slug]'), data = window.BoseStoreData;
            if (card && data && data.products) { clearInterval(timer); start(card.parentNode, data.products); }
            else if (++tries > 150) clearInterval(timer);
        }, 200);
    });
})();
