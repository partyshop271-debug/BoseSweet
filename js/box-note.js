/* صفحة البوكس: إضافة للسلة مع تغيير نكهة (اختياري) */
(function () {
    var slug = new URLSearchParams(location.search).get('slug') || '';
    function mount() {
        if (document.getElementById('bose-box-note')) return;
        var data = window.BoseStoreData;
        var p = data && (data.products || []).find(function (x) { return x.slug === slug && x.category === 'taswaq-relax-box'; });
        if (!p || p.isAvailable === false) return;
        var add = Array.prototype.find.call(document.querySelectorAll('.bose-product-page-layout .btn-add-to-cart'), function (b) { return !b.closest('.bose-horizontal-suggestions-slider'); });
        if (!add) return;
        var free = p.id === 'relax-box';
        var d = document.createElement('details'); d.id = 'bose-box-note'; d.style.cssText = 'margin:10px 0;text-align:right;color:#603524';
        d.innerHTML = '<summary style="cursor:pointer;font-weight:800;color:#A63855">' + (free ? 'اكتبي النكهات اللي تحبيها' : 'عايزة تغيّري نكهة؟') + '</summary>'
            + '<textarea rows="2" maxlength="150" aria-label="النكهات المطلوبة" style="box-sizing:border-box;width:100%;font:inherit;border-radius:12px;border:1px solid #FF91A4;padding:8px;margin-top:6px"></textarea>'
            + '<small style="display:block">' + (free ? 'كل النكهات باختيارك، وحسب المتاح.' : 'التغيير من نفس الصنف وبنفس السعر، وحسب المتاح.') + '</small>'
            + '<button type="button" style="width:100%;margin-top:8px;font:inherit;font-weight:800;border:0;border-radius:999px;padding:11px;background:#A63855;color:#fff">ضيفي للسلة بالنكهات دي</button>';
        var btn = d.querySelector('button');
        d.addEventListener('click', function (e) { e.stopPropagation(); });
        btn.addEventListener('click', function () {
            var note = d.querySelector('textarea').value.trim();
            if (!note) { d.querySelector('textarea').focus(); return; }
            var item = window.createCartItem(p, { flavorName: (p.flavorName || p.title) + ' • النكهات المطلوبة: ' + note }, 1);
            if (!item) return;
            item.id = p.slug + '-' + Date.now();
            var cart = [];
            try { cart = JSON.parse(localStorage.getItem('bose_cart') || '[]'); } catch (e) {}
            if (!Array.isArray(cart)) cart = [];
            cart.push(item);
            localStorage.setItem('bose_cart', JSON.stringify(cart));
            if (window.updateGlobalCartCounter) window.updateGlobalCartCounter();
            btn.textContent = 'اتضاف للسلة ✓';
        });
        add.insertAdjacentElement('beforebegin', d);
    }
    var t = setInterval(mount, 700);
    setTimeout(function () { clearInterval(t); }, 60000);
})();
