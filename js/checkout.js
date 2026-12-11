(() => {
  const KEY = 'macedo_cart_v1';
  const API_BASE = 'https://crm-varejo-roupas-backend.vercel.app';
  const STORE_ID = 'macedo';
  const money = v => 'R$ ' + v.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  function read() {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
  }

  const items = read();
  const itemsEl = document.getElementById('ck-items');
  const subtotalEl = document.getElementById('ck-subtotal');
  const freteEl = document.getElementById('ck-frete');
  const totalEl = document.getElementById('ck-total');
  const emptyEl = document.getElementById('ck-empty');
  const summaryTotals = document.querySelector('.ck-summary__totals');
  const form = document.getElementById('checkout-form');
  const submitBtn = form.querySelector('.ck-submit');

  function render() {
    if (!items.length) {
      itemsEl.style.display = 'none';
      summaryTotals.style.display = 'none';
      emptyEl.style.display = 'block';
      submitBtn.disabled = true;
      return;
    }
    emptyEl.style.display = 'none';
    itemsEl.style.display = '';
    summaryTotals.style.display = '';

    itemsEl.innerHTML = items.map(i => {
      const meta = [i.tamanho ? 'Tam: ' + i.tamanho : '', 'Qtd: ' + i.qtd].filter(Boolean).join(' · ');
      return '<div class="ck-item">' +
        '<img class="ck-item__img" src="' + (i.imagem || '') + '" alt="">' +
        '<div class="ck-item__info">' +
          '<div class="ck-item__name">' + i.nome + '</div>' +
          '<div class="ck-item__meta">' + meta + '</div>' +
        '</div>' +
        '<div class="ck-item__price">' + money(i.preco * i.qtd) + '</div>' +
      '</div>';
    }).join('');

    const subtotal = items.reduce((s, i) => s + i.preco * i.qtd, 0);
    subtotalEl.textContent = money(subtotal);

    const frete = subtotal >= 499.99 ? 0 : -1;
    if (frete === 0) {
      freteEl.textContent = 'Grátis';
      freteEl.style.color = '#3dbf8a';
    } else {
      freteEl.textContent = 'A calcular';
      freteEl.style.color = '';
    }
    totalEl.textContent = money(subtotal);
  }

  render();

  const telInput = document.getElementById('telefone');
  telInput.addEventListener('input', function () {
    let v = this.value.replace(/\D/g, '').slice(0, 11);
    if (v.length > 6) v = '(' + v.slice(0, 2) + ') ' + v.slice(2, 7) + '-' + v.slice(7);
    else if (v.length > 2) v = '(' + v.slice(0, 2) + ') ' + v.slice(2);
    this.value = v;
  });

  const cpfInput = document.getElementById('cpf');
  cpfInput.addEventListener('input', function () {
    let v = this.value.replace(/\D/g, '').slice(0, 11);
    if (v.length > 9) v = v.slice(0, 3) + '.' + v.slice(3, 6) + '.' + v.slice(6, 9) + '-' + v.slice(9);
    else if (v.length > 6) v = v.slice(0, 3) + '.' + v.slice(3, 6) + '.' + v.slice(6);
    else if (v.length > 3) v = v.slice(0, 3) + '.' + v.slice(3);
    this.value = v;
  });

  const cepInput = document.getElementById('cep');
  cepInput.addEventListener('input', function () {
    let v = this.value.replace(/\D/g, '').slice(0, 8);
    if (v.length > 5) v = v.slice(0, 5) + '-' + v.slice(5);
    this.value = v;
  });

  document.getElementById('buscar-cep').addEventListener('click', function () {
    const cep = cepInput.value.replace(/\D/g, '');
    if (cep.length !== 8) {
      cepInput.classList.add('ck-error');
      setTimeout(() => cepInput.classList.remove('ck-error'), 1200);
      return;
    }
    this.textContent = '...';
    fetch('https://viacep.com.br/ws/' + cep + '/json/')
      .then(r => r.json())
      .then(data => {
        if (data.erro) {
          cepInput.classList.add('ck-error');
          setTimeout(() => cepInput.classList.remove('ck-error'), 1200);
          return;
        }
        document.getElementById('rua').value = data.logradouro || '';
        document.getElementById('bairro').value = data.bairro || '';
        document.getElementById('cidade').value = data.localidade || '';
        document.getElementById('uf').value = data.uf || '';
        document.getElementById('numero').focus();
      })
      .catch(() => {})
      .finally(() => { this.textContent = 'Buscar'; });
  });

  form.addEventListener('input', function () {
    const required = form.querySelectorAll('[required]');
    let valid = true;
    required.forEach(el => { if (!el.value.trim()) valid = false; });
    submitBtn.disabled = !valid || !items.length;
  });

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (submitBtn.disabled) return;

    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = '<svg class="ck-spinner" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10" stroke-dasharray="31.4 31.4" stroke-linecap="round"/></svg> Redirecionando...';
    submitBtn.disabled = true;

    const payload = {
      items: items.map(i => ({
        nome: i.nome, preco: i.preco, qtd: i.qtd,
        tamanho: i.tamanho || null, imagem: i.imagem || '',
      })),
      payer: {
        nome: document.getElementById('nome').value.trim(),
        email: document.getElementById('email').value.trim(),
        cpf: document.getElementById('cpf').value.trim(),
        telefone: document.getElementById('telefone').value.trim(),
      },
      endereco: {
        cep: document.getElementById('cep').value.trim(),
        rua: document.getElementById('rua').value.trim(),
        numero: document.getElementById('numero').value.trim(),
        complemento: document.getElementById('complemento').value.trim(),
        bairro: document.getElementById('bairro').value.trim(),
        cidade: document.getElementById('cidade').value.trim(),
        uf: document.getElementById('uf').value.trim(),
      },
    };

    try {
      const res = await fetch(API_BASE + '/shop/checkout/' + STORE_ID, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Erro ao criar pagamento.');
      }

      const data = await res.json();
      if (data.init_point) {
        window.location.href = data.init_point;
      } else {
        throw new Error('URL de pagamento não retornada.');
      }
    } catch (err) {
      submitBtn.innerHTML = originalText;
      submitBtn.disabled = false;
      alert(err.message || 'Erro ao processar. Tente novamente.');
    }
  });
})();
