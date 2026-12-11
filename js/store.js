(() => {
  const KEY = 'macedo_cart_v1';
  const money = v => 'R$ ' + v.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const lineKey = (id, tamanho) => `${id}__${tamanho || ''}`;

  function read() {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
  }
  function write(items) {
    localStorage.setItem(KEY, JSON.stringify(items));
    document.dispatchEvent(new CustomEvent('cart:change'));
  }

  const Cart = {
    getItems: read,
    getCount: () => read().reduce((n, i) => n + i.qtd, 0),
    getTotal: () => read().reduce((n, i) => n + i.qtd * i.preco, 0),
    addItem({ id, nome, preco, imagem, tamanho }) {
      const items = read();
      const existing = items.find(i => lineKey(i.id, i.tamanho) === lineKey(id, tamanho));
      if (existing) existing.qtd += 1;
      else items.push({ id, nome, preco, imagem, tamanho: tamanho || null, qtd: 1 });
      write(items);
    },
    updateQty(id, tamanho, qtd) {
      const items = read();
      const line = items.find(i => lineKey(i.id, i.tamanho) === lineKey(id, tamanho));
      if (!line) return;
      if (qtd <= 0) return Cart.removeItem(id, tamanho);
      line.qtd = qtd;
      write(items);
    },
    removeItem(id, tamanho) {
      write(read().filter(i => lineKey(i.id, i.tamanho) !== lineKey(id, tamanho)));
    },
    clear() { write([]); },
  };
  window.MacedoCart = Cart;

  if (!document.getElementById('macedo-cart-styles')) {
    const style = document.createElement('style');
    style.id = 'macedo-cart-styles';
    style.textContent = `
      .cart-toast{position:fixed;bottom:24px;left:50%;transform:translate(-50%,20px);background:var(--fg);color:var(--bg);padding:12px 22px;border-radius:8px;font-size:12.5px;font-weight:600;opacity:0;pointer-events:none;transition:.25s;z-index:9999}
      .cart-toast.show{opacity:1;transform:translate(-50%,0)}
      .cart-drawer-scrim{position:fixed;inset:0;background:rgba(0,0,0,.5);opacity:0;pointer-events:none;transition:.25s;z-index:9998}
      .cart-drawer-scrim.open{opacity:1;pointer-events:auto}
      .cart-drawer{position:fixed;top:0;right:0;bottom:0;width:min(420px,100vw);background:var(--bg);color:var(--fg);z-index:9999;display:flex;flex-direction:column;transform:translateX(100%);transition:.3s;border-left:1px solid var(--border)}
      .cart-drawer.open{transform:translateX(0)}
      .cart-drawer__head{display:flex;align-items:center;justify-content:space-between;padding:20px 22px;border-bottom:1px solid var(--border)}
      .cart-drawer__head h2{font-family:var(--f-disp);font-size:18px;margin:0}
      .cart-drawer__close{background:none;border:0;color:var(--fg);font-size:22px;cursor:pointer;line-height:1}
      .cart-drawer__body{flex:1;overflow-y:auto;padding:10px 22px}
      .cart-drawer__empty{color:var(--fg-soft);font-size:13px;padding:40px 0;text-align:center}
      .cart-line{display:flex;gap:12px;padding:14px 0;border-bottom:1px solid var(--border)}
      .cart-line img{width:60px;height:72px;object-fit:cover;border-radius:6px;flex:none;background:var(--surface)}
      .cart-line__info{flex:1;min-width:0}
      .cart-line__info h4{margin:0 0 4px;font-size:13px;font-weight:600}
      .cart-line__meta{color:var(--fg-soft);font-size:11.5px;margin-bottom:8px}
      .cart-line__qty{display:inline-flex;align-items:center;border:1px solid var(--border);border-radius:4px}
      .cart-line__qty button{width:26px;height:26px;border:0;background:none;color:var(--fg);cursor:pointer;font-size:14px}
      .cart-line__qty span{min-width:22px;text-align:center;font-size:12.5px}
      .cart-line__price{text-align:right;font-size:13px;font-weight:600;flex:none;display:flex;flex-direction:column;justify-content:space-between;align-items:flex-end}
      .cart-line__remove{background:none;border:0;color:var(--fg-soft);font-size:11px;cursor:pointer;text-decoration:underline}
      .cart-drawer__foot{padding:20px 22px;border-top:1px solid var(--border)}
      .cart-drawer__total{display:flex;justify-content:space-between;font-size:15px;font-weight:700;margin-bottom:14px}
      .cart-drawer__checkout{display:block;width:100%;padding:14px;background:var(--gold);color:#fff;border:0;border-radius:6px;font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;text-align:center;text-decoration:none;cursor:pointer;transition:.2s}
      .cart-drawer__checkout:hover{background:var(--gold-lt)}
    `;
    document.head.appendChild(style);
  }

  function toast(msg) {
    let el = document.querySelector('.cart-toast');
    if (!el) { el = document.createElement('div'); el.className = 'cart-toast'; document.body.appendChild(el); }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), 2000);
  }
  window.MacedoToast = toast;

  function updateBadge() {
    document.querySelectorAll('.cart-count').forEach(el => {
      const c = Cart.getCount();
      el.textContent = String(c);
      el.style.display = c > 0 ? '' : 'none';
    });
  }

  let scrim, drawer;
  function buildDrawer() {
    scrim = document.createElement('div');
    scrim.className = 'cart-drawer-scrim';
    drawer = document.createElement('aside');
    drawer.className = 'cart-drawer';
    drawer.innerHTML = `
      <div class="cart-drawer__head"><h2>Sua sacola</h2><button type="button" class="cart-drawer__close" aria-label="Fechar">×</button></div>
      <div class="cart-drawer__body"></div>
      <div class="cart-drawer__foot"></div>
    `;
    document.body.append(scrim, drawer);
    scrim.addEventListener('click', closeDrawer);
    drawer.querySelector('.cart-drawer__close').addEventListener('click', closeDrawer);
  }

  function renderDrawer() {
    const items = Cart.getItems();
    const body = drawer.querySelector('.cart-drawer__body');
    const foot = drawer.querySelector('.cart-drawer__foot');
    if (!items.length) {
      body.innerHTML = '<p class="cart-drawer__empty">Sua sacola está vazia.</p>';
      foot.innerHTML = '';
      return;
    }
    body.innerHTML = items.map(i => `
      <div class="cart-line" data-id="${i.id}" data-tamanho="${i.tamanho || ''}">
        <img src="${i.imagem}" alt="">
        <div class="cart-line__info">
          <h4>${i.nome}</h4>
          <div class="cart-line__meta">${i.tamanho ? 'Tamanho: ' + i.tamanho : ''}</div>
          <div class="cart-line__qty">
            <button type="button" data-action="dec">−</button>
            <span>${i.qtd}</span>
            <button type="button" data-action="inc">+</button>
          </div>
        </div>
        <div class="cart-line__price">
          <span>${money(i.preco * i.qtd)}</span>
          <button type="button" class="cart-line__remove">Remover</button>
        </div>
      </div>
    `).join('');
    foot.innerHTML = `
      <div class="cart-drawer__total"><span>Subtotal</span><span>${money(Cart.getTotal())}</span></div>
      <a href="/checkout/" class="cart-drawer__checkout">Finalizar compra</a>
    `;
    body.querySelectorAll('.cart-line').forEach(line => {
      const { id, tamanho } = line.dataset;
      line.querySelector('[data-action="inc"]').addEventListener('click', () => {
        const item = Cart.getItems().find(i => lineKey(i.id, i.tamanho) === lineKey(id, tamanho || null));
        Cart.updateQty(id, tamanho || null, (item?.qtd || 0) + 1);
      });
      line.querySelector('[data-action="dec"]').addEventListener('click', () => {
        const item = Cart.getItems().find(i => lineKey(i.id, i.tamanho) === lineKey(id, tamanho || null));
        Cart.updateQty(id, tamanho || null, (item?.qtd || 0) - 1);
      });
      line.querySelector('.cart-line__remove').addEventListener('click', () => Cart.removeItem(id, tamanho || null));
    });
  }

  function openDrawer() { renderDrawer(); scrim.classList.add('open'); drawer.classList.add('open'); }
  function closeDrawer() { scrim.classList.remove('open'); drawer.classList.remove('open'); }
  window.MacedoOpenCart = openDrawer;

  buildDrawer();
  document.addEventListener('cart:change', () => { updateBadge(); if (drawer.classList.contains('open')) renderDrawer(); });
  document.querySelectorAll('.nav-btn[aria-label="Sacola"]').forEach(btn => {
    btn.addEventListener('click', e => { e.preventDefault(); openDrawer(); });
  });
  updateBadge();
})();
