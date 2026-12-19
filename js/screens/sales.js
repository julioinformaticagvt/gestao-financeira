// Tela "Vendas": lista de vendas, formulário "Registrar venda", editar venda e cancelamento de venda.
(() => {
  const App = (window.App = window.App || {});
  const {money, esc, dateLabel, today, normalize} = App.format;
  const {data, save} = App.store;
  const {openModal, closeModal, byId, go} = App.ui;
  const {paymentBlock} = App.components;
  const {activePayments, recalcSale, round2, totalsByType, itemType} = App.finance;
  const P = App.pricing;

  // ---------- lista ----------
  function render() {
    const rows = data.sales.slice().reverse().map(sale => {
      const canceled = sale.status === 'Cancelada';
      const status = (canceled ? '<span class="badge neutral">Cancelada</span>' : `<span class="badge ${sale.balance ? 'warn' : ''}">${sale.balance ? 'Em aberto' : 'Pago'}</span>`)
        + (sale.editedAt ? ` <span class="badge neutral" title="Editada em ${dateLabel(sale.editedAt)}">editada</span>` : '')
        + (sale.legacy ? (isOldAccount(sale) ? ' <span class="badge info" title="Venda feita antes do sistema">conta antiga</span>' : ' <span class="badge info" title="Venda sem produto cadastrado">avulsa</span>') : '');
      const view = `<button class="secondary" data-action="view-sale" data-sale="${esc(sale.id)}">Ver</button> `;   // ficha da venda (SPECS 73)
      const actions = canceled ? view : `${view}${sale.legacy && Number(sale.priorPaid) > 0 ? `<button class="secondary" data-action="prior-to-entry" data-sale="${esc(sale.id)}">Gerar recibo da entrada</button> ` : ''}${sale.legacy && !sale.fromStart && (isOldAccount(sale) || Number(sale.priorPaid) > 0) ? `<button class="secondary" data-action="adjust-payments" data-sale="${esc(sale.id)}" title="Distribuir pelos meses o que foi recebido">Ajustar recebimentos</button> ` : ''}<button class="secondary" data-action="edit-sale" data-sale="${esc(sale.id)}">Editar</button> <button class="secondary" data-action="cancel-sale" data-sale="${esc(sale.id)}">Cancelar</button>`;
      return `<tr class="${canceled ? 'voided' : ''}"><td>${esc(sale.id)}${sale.osId ? `<br><small class="muted">Origem: ${esc(sale.osId)}</small>` : ""}</td><td>${esc(sale.client)}</td><td>${dateLabel(sale.date)}</td><td>${esc(conditionText(sale))}</td><td>${money(sale.total)}</td><td class="positive">${money(sale.paid)}</td><td class="negative">${money(sale.balance)}</td><td>${status}</td><td>${actions}</td></tr>`;
    }).join('');
    byId('app').innerHTML = `<section class="panel"><div class="panel-head"><h2>Vendas realizadas</h2><div class="head-buttons"><button class="secondary" data-action="new-legacy">+ Venda avulsa</button><button class="primary" data-action="new-sale">+ Nova venda</button></div></div>${data.sales.length ? `<div class="table-wrap"><table><thead><tr><th>ID</th><th>Cliente</th><th>Data</th><th>Forma</th><th>Total</th><th>Pago</th><th>Saldo</th><th>Status</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : App.firstRun.emptyState({title: 'Você ainda não registrou vendas.', hint: 'Registre sua primeira venda.', action: 'new-sale', label: '+ Nova venda'})}</section>`;
  }

  // ---------- condições e ficha da venda (SPECS 73) ----------
  // Texto curto da condição: "Carnê · 10x de R$ 150,00 · entrada R$ 200,00", "Crédito · 3x sem juros", "PIX PJ · à vista".
  function conditionText(sale) {
    const pr = sale.pricing, n = Number(sale.installments) || 1;
    const entry = Number(sale.entry) > 0.004 ? ` · entrada ${money(sale.entry)}` : '';
    const parcels = () => {
      const list = App.finance.installmentsFor(sale), first = list[0] ? list[0].value : 0;
      return `${n}x de ${money(first)}${list.some(i => Math.abs(i.value - first) > 0.05) ? ' (com ajuste)' : ''}`;
    };
    if (sale.legacy) {
      if (n > 1) return `Avulsa · ${parcels()}${entry}`;
      if (sale.paidAtSale) return 'Avulsa · paga na venda';
      return `Avulsa · ${sale.deadline ? 'prazo sem juros até' : '1 parcela, vence'} ${dateLabel(sale.due || sale.date)}`;
    }
    if (n > 1) return `${sale.method || 'Carnê'} · ${parcels()}${entry}${pr && pr.noInterest ? ' · sem juros' : ''}`;
    if (pr && pr.installments > 1) return `${sale.method || 'Crédito'} · ${pr.installments}x${pr.noInterest ? ' sem juros' : ''}`;   // crédito na maquininha
    return `${sale.method || '-'} · à vista`;
  }

  // Ficha da venda: itens, condição, parcelas, pagamentos e (só para o dono) custo, taxa e lucro.
  function saleCard(saleId) {
    const sale = data.sales.find(s => s.id === saleId);
    if (!sale) return;
    const F = App.finance, canceled = sale.status === 'Cancelada', pr = sale.pricing, now = today();
    const items = (sale.items || []).map(i => `<tr><td>${esc(i.name || 'Item')}${i.type === 'Serviço' ? ' <small class="muted">(serviço)</small>' : ''}${i.note ? `<br><small class="muted">${esc(i.note)}</small>` : ''}</td><td>${i.qty || 1}</td><td>${sale.combo ? '-' : money(i.unit ?? i.amount)}</td><td>${sale.combo ? '-' : money(i.amount)}</td></tr>`).join('');
    const combo = sale.combo ? `<p>Combo: <b>${money(sale.comboPrice)}</b> (o cliente vê só o total)</p>` : '';
    const discount = Number(sale.discount) > 0 ? `<tr><td>Desconto</td><td>− ${money(sale.discount)}</td></tr>` : '';
    const rates = pr && Number(pr.totalRate) > 0 ? `<tr><td>Juros / acréscimo</td><td>${String(round2(pr.totalRate)).replace('.', ',')}% (preço ${money(pr.price)})</td></tr>` : '';
    const parcels = canceled ? [] : F.installmentsFor(sale);
    const parcelRows = parcels.map(i => {
      const late = i.balance > 0.004 && i.due < now, ch = late ? F.chargesFor(sale, i, now) : null;
      const state = i.balance <= 0.004 ? '<span class="badge">Paga</span>' : late ? `<span class="badge warn">Atrasada</span>${ch && ch.owed > 0.004 ? ` <small class="muted">+ ${money(ch.owed)} de multa e juros hoje</small>` : ''}` : (i.paid > 0.004 ? '<span class="badge info">Paga em parte</span>' : '<span class="badge neutral">Em aberto</span>');
      return `<tr><td>${parcels.length > 1 ? `${i.number} de ${parcels.length}` : 'Única'}</td><td>${dateLabel(i.due)}</td><td>${money(i.value)}</td><td>${money(i.paid)}</td><td>${state}</td></tr>`;
    }).join('');
    const pays = (sale.payments || []).map((p, index) => ({p, index})).sort((a, b) => a.p.date.localeCompare(b.p.date) || a.index - b.index);
    const payRows = pays.map(({p, index}) => {
      const which = p.installment ? `parcela ${p.installment}` : (sale.installments > 1 || (sale.legacy && !sale.paidAtSale) ? 'entrada' : 'à vista');
      const state = canceled ? 'Venda cancelada' : p.redoneAt ? `Refeito em outras parcelas (${dateLabel(p.redoneAt)})` : p.voided ? `Desfeito em ${dateLabel(p.voidedAt)}` : 'Valendo';
      const action = canceled ? '' : !p.voided ? `<button class="secondary" data-action="undo-payment" data-sale="${esc(sale.id)}" data-payment-index="${index}" data-installment="${esc(p.installment)}">Desfazer</button>` : !p.redoneAt ? `<button class="secondary" data-action="redo-payment" data-sale="${esc(sale.id)}" data-payment-index="${index}">Refazer</button>` : '';
      return `<tr class="${p.voided || canceled ? 'voided' : ''}"><td>${dateLabel(p.date)}</td><td>${money(p.amount)}${Number(p.charges) > 0 ? ` <small class="muted">(${money(p.charges)} de multa e juros)</small>` : ''}</td><td>${esc(p.method || '-')}</td><td>${which}${p.note === 'Pagamento antigo' ? ' · antigo' : ''}</td><td>${state}</td><td>${p.receipt ? `<button class="secondary" data-action="view-receipt" data-number="${p.receipt}">Recibo ${App.receipts.pad(p.receipt)}</button> ` : ''}${action}</td></tr>`;
    }).join('');
    const profit = F.saleProfit(sale), fee = F.saleFee(sale);
    const mine = `<div class="table-wrap"><table><tbody><tr><td>Custo</td><td>${sale.costInformed || Number(sale.cost) > 0 ? money(sale.cost) : 'não informado'}</td></tr>${fee > 0 ? `<tr><td>Taxa da maquininha</td><td>${money(fee)}</td></tr>` : ''}<tr><td>Lucro</td><td>${profit.known ? `<b class="${profit.value < 0 ? 'negative' : 'positive'}">${money(profit.value)}</b>` : 'não calculado (venda sem custo informado)'}</td></tr></tbody></table></div>`;
    const status = canceled ? '<span class="badge neutral">Cancelada</span>' : `<span class="badge ${sale.balance > 0.004 ? 'warn' : ''}">${sale.balance > 0.004 ? `Em aberto: ${money(sale.balance)}` : 'Paga'}</span>`;
    openModal(`<h2>Venda ${esc(sale.id)}</h2><p>${esc(sale.client)} · ${dateLabel(sale.date)} · ${status}${sale.editedAt ? ` <span class="badge neutral">editada em ${dateLabel(sale.editedAt)}</span>` : ''}</p>
<section class="sale-card-part g-product"><h3>Itens</h3>${items ? `<div class="table-wrap"><table><thead><tr><th>Item</th><th>Qtd.</th><th>Unitário</th><th>Valor</th></tr></thead><tbody>${items}</tbody></table></div>` : '<p class="muted">Sem itens.</p>'}${combo}</section>
<section class="sale-card-part g-pay"><h3>Condição</h3><div class="table-wrap"><table><tbody><tr><td>Forma</td><td><b>${esc(conditionText(sale))}</b></td></tr>${discount}${rates}${Number(sale.entry) > 0.004 ? `<tr><td>Entrada</td><td>${money(sale.entry)}</td></tr>` : ''}<tr><td>Total cobrado</td><td><b>${money(sale.total)}</b></td></tr><tr><td>Já pago</td><td>${money(sale.paid)}</td></tr></tbody></table></div></section>
${parcelRows ? `<section class="sale-card-part g-pay"><h3>Parcelas</h3><div class="table-wrap"><table><thead><tr><th>Parcela</th><th>Vencimento</th><th>Valor</th><th>Pago</th><th>Situação</th></tr></thead><tbody>${parcelRows}</tbody></table></div></section>` : ''}
<section class="sale-card-part g-pay"><h3>Pagamentos recebidos</h3>${payRows ? `<div class="table-wrap"><table><thead><tr><th>Data</th><th>Valor</th><th>Forma</th><th>Parte</th><th>Situação</th><th></th></tr></thead><tbody>${payRows}</tbody></table></div>` : '<p class="muted">Nenhum pagamento ainda.</p>'}</section>
<section class="sale-card-part g-other"><h3>Só para você</h3>${mine}</section>
<div class="actions">${canceled ? '' : `<button type="button" class="secondary" data-action="edit-sale" data-sale="${esc(sale.id)}">Editar</button>`}<button type="button" class="secondary" data-action="open-extract" data-client="${esc(sale.client)}">Extrato do cliente</button><button type="button" class="primary" data-action="close-modal">Fechar</button></div>`);
  }

  // ---------- registrar (ou editar) venda ----------
  // editing = a venda que está sendo editada (formulário já preenchido); sem ela, é uma venda nova.
  function saleForm(clientName, editing, prefill) {
    const clientOptions = data.clients.map(c => `<option value="${esc(c.name)}">`).join('');
    const productOptions = data.products.map(p => `<option value="${esc(p.name)}">`).join('');
    openModal(`<h2>${editing ? `Editar venda ${esc(editing.id)}` : 'Registrar venda'}</h2><form id="sale-form" class="form-grid"><div class="field full"><label>Cliente *</label><input id="sale-client" name="client" list="client-options" placeholder="Buscar cliente..." required><datalist id="client-options">${clientOptions}</datalist><button type="button" class="secondary" data-action="new-client-quick">+ Adicionar novo cliente</button></div>${paymentBlock.markup.items('product-options')}<datalist id="product-options">${productOptions}</datalist><div class="field full"><button type="button" class="secondary" data-action="new-product-quick">+ Adicionar novo produto ou serviço</button></div><div class="field"><label>Data da venda *</label><input name="date" type="date" value="${today()}" max="${today()}" required></div>${paymentBlock.markup.discount()}${paymentBlock.markup.payment({dues: true})}${editing ? '<p class="muted field full">Ao salvar, estoque e recibo são acertados.</p>' : ''}<p class="negative field full" id="sale-error" hidden></p><div class="actions field full"><button type="button" class="secondary" data-action="close-modal">Cancelar</button><button class="primary">${editing ? 'Salvar alterações' : 'Registrar venda'}</button></div></form>`);

    const form = byId('sale-form');
    let initial = {};
    if (editing) {
      const p = editing.pricing || {};
      form.elements.client.value = editing.client;
      form.elements.date.value = editing.date;
      form.elements.discount.value = editing.discountType === "percent" ? (editing.discountValue || 0) : (editing.discount || 0);
      form.elements.discountType.value = editing.discountType === "percent" ? "percent" : "money";
      form.elements.invoiceIssued.checked = !!(editing.invoice && editing.invoice.issued);
      form.elements.invoiceNumber.value = (editing.invoice && editing.invoice.number) || "";
      paymentBlock.fillItems(form, editing.items || []);
      initial = {modality: p.modality, installments: p.installments, account: p.account, entry: editing.entry || 0, firstDue: editing.firstDue || '', extraDues: editing.extraDues || [], feeRate: p.feeRate, baseRate: p.baseRate, extraRate: p.extraRate, noInterest: !!p.noInterest, combo: !!editing.combo, comboPrice: editing.comboPrice, parcelTarget: p.parcelTarget};
    }
    if (prefill) {   // volta do cadastro rápido: devolve o que já estava digitado
      App.ui.applyForm(form, prefill);
      initial = {modality: prefill.modality, installments: prefill.installments, account: prefill.account, entry: prefill.entry, firstDue: prefill.firstDue, feeRate: prefill.feeRate, baseRate: prefill.baseRate, extraRate: prefill.extraRate, noInterest: prefill.passFee === undefined ? undefined : !prefill.passFee};
    }
    const block = paymentBlock.bind(form, initial);
    App.ui.groupFields(form, [
      {kind: 'client', title: 'Cliente', items: ['client', '[data-action="new-product-quick"]']},
      {kind: 'product', title: 'Produto ou serviço', items: ['combo', 'comboPrice', '.item-block', '#add-item', '.items-help']},
      {kind: 'pay', title: 'Pagamento e datas', items: ['date', 'discount', 'modality', 'installments', 'parcelTarget', 'account', 'entry', 'firstDue', '#extra-dues-box', 'feeRate', 'baseRate', 'extraRate', '#pay-compare', '#pay-schedule', 'p[data-show="carne"]', 'invoiceIssued', 'invoiceNumber']}
    ]);
    const maxN = Math.round(Number(data.settings.maxInstallments)) || 0;   // SPECS 74: em branco = sem limite
    if (maxN >= 1) form.elements.installments.max = maxN;
    if (editing) form.querySelectorAll('[data-action="new-client-quick"], [data-action="new-product-quick"]').forEach(button => button.remove());   // o cadastro rápido reabriria uma venda nova
    else if (clientName) { form.elements.client.value = clientName; form.elements.client.dispatchEvent(new Event('change')); }   // vindo da tela do cliente

    form.onsubmit = event => {
      event.preventDefault();
      const pay = block.read();
      const error = message => { const box = byId('sale-error'); box.textContent = message; box.hidden = false; };
      if (!(pay.withExtra.total > 0)) return error('O valor da venda precisa ser maior que zero.');
      if (!App.ui.manyInstallmentsOk(pay.installments)) return;
      const client = App.clientApi.resolve(form.elements.client.value), date = form.elements.date.value;
      if (!client) return error('Escolha um cliente da lista ou cadastre o cliente novo.');
      if (date > today()) return error('A data da venda não pode ser no futuro.');
      if (editing) return applyEdit(editing, {client, date, pay});
      App.finance.ensureProducts(pay.items);
      const sale = App.saleBuilder.create({client, date, pay});
      data.sales.push(sale);
      const receipts = sale.payments.map(payment => App.receipts.issue(sale, payment));
      save();
      closeModal();
      go('sales');
      if (receipts.length) App.receipts.show(receipts[0].number);
    };
  }

  // ---------- editar venda ----------
  // Venda sem pagamento recebido, ou paga na hora (à vista): dá para mudar tudo. Carnê com pagamento (entrada ou parcela
  // paga) e vendas antigas: só cliente, data, nomes e custos dos itens (o valor, a forma e as parcelas ficam como estão).
  const isImmediate = sale => !!(sale.pricing && P.modality(sale.pricing.modality).immediate);
  const canEditAll = sale => !!sale.pricing && (isImmediate(sale) || !activePayments(sale).length);

  function editSale(saleId) {
    const sale = data.sales.find(s => s.id === saleId);
    if (!sale || sale.status === 'Cancelada') return;
    if (canEditAll(sale)) saleForm(null, sale); else limitedForm(sale);
  }

  // Troca a venda antiga pela nova (mesmo número), acerta estoque e recibos.
  function applyEdit(old, {client, date, pay}) {
    const receiptsOld = activePayments(old).map(p => p.receipt).filter(Boolean);
    if (isImmediate(old) && receiptsOld.length) {
      const before = `${money(old.total)} · ${old.method} · ${old.client} · ${dateLabel(old.date)}`, after = `${money(pay.withExtra.total)} · ${P.paymentLabel(pay.modality, pay.account)} · ${client} · ${dateLabel(date)}`;
      if (!confirm(`Editar a venda ${old.id}?\n\nAntes: ${before}\nDepois: ${after}\n\nO recibo nº ${[...new Set(receiptsOld)].map(App.receipts.pad).join(', ')} será cancelado e um recibo novo será emitido.`)) return;
    }
    App.finance.ensureProducts(pay.items);
    App.stock.restore(old);                                    // devolve o que a venda antiga tirou
    const sale = App.saleBuilder.create({client, date, quoteId: old.quoteId, osId: old.osId, warranty: old.warranty, pay, id: old.id});   // monta a venda nova (e dá a nova baixa), com o mesmo código
    sale.uid = old.uid;   // é a mesma venda: o id interno continua
    sale.editedAt = today();
    // pagamentos antigos ficam no histórico como "desfeitos" e os recibos deles são cancelados
    const history = (old.payments || []).map(p => { if (p.voided) return p; App.receipts.cancelFor(p); return {...p, voided: true, voidedAt: today(), note: p.note ? `${p.note} · venda editada` : 'venda editada'}; });
    sale.payments = [...history, ...sale.payments];
    recalcSale(sale);
    data.sales[data.sales.indexOf(old)] = sale;
    const receipts = sale.payments.filter(p => !p.voided && !p.receipt).map(payment => App.receipts.issue(sale, payment));
    save();
    closeModal();
    go('sales');
    if (receipts.length) App.receipts.show(receipts[0].number);
  }

  function limitedForm(sale) {
    const clientOptions = data.clients.map(c => `<option value="${esc(c.name)}">`).join('');
    const productOptions = data.products.map(p => `<option value="${esc(p.name)}">`).join('');
    const rows = (sale.items || []).map((item, i) => `<div class="item-block"><div class="field item-name"><label>Item ${i + 1}</label><input name="name${i}" list="limited-products" value="${esc(item.name || '')}"></div><div class="field"><label>Quantidade</label><input value="${item.qty || 1}" disabled></div><div class="field"><label>VENDA (R$) <small>cada</small></label><input value="${item.unit ?? round2(item.amount / (item.qty || 1))}" disabled></div><div class="field"><label>COMPRA (R$) <small>cada · eu pago</small></label><input name="cost${i}" type="number" min="0" step="0.01" value="${item.unitCost ?? (item.cost === undefined ? '' : round2(item.cost / (item.qty || 1)))}"></div></div>`).join('');
    openModal(`<h2>Editar venda ${esc(sale.id)}</h2><form id="limited-form" class="form-grid"><div class="field full"><label>Cliente *</label><input name="client" list="limited-clients" value="${esc(sale.client)}" required><datalist id="limited-clients">${clientOptions}</datalist></div>${rows}<datalist id="limited-products">${productOptions}</datalist><div class="field"><label>Data da venda *</label><input name="date" type="date" value="${sale.date}" max="${today()}" required></div><p class="muted field full">Esta venda ${sale.pricing ? 'já tem pagamentos recebidos' : 'é antiga (feita antes do formulário atual)'}, por isso <b>valor e parcelas não mudam aqui</b>. Para mudar, cancele e registre de novo.</p><p class="negative field full" id="limited-error" hidden></p><div class="actions field full"><button type="button" class="secondary" data-action="close-modal">Cancelar</button><button class="primary">Salvar alterações</button></div></form>`);
    const form = byId('limited-form');
    App.ui.groupFields(form, [
      {kind: 'client', title: 'Cliente', items: ['client']},
      {kind: 'product', title: 'Itens (nome e custo)', items: ['.item-block']},
      {kind: 'pay', title: 'Data', items: ['date']}
    ]);
    form.onsubmit = event => {
      event.preventDefault();
      const f = form.elements, client = App.clientApi.resolve(f.client.value);
      if (!client) { const box = byId('limited-error'); box.textContent = 'Escolha um cliente da lista ou cadastre o cliente novo.'; box.hidden = false; return; }
      const names = (sale.items || []).map((_, i) => f[`name${i}`].value.trim());
      if (names.some(name => !name)) { const box = byId('limited-error'); box.textContent = 'Todo item precisa de um nome.'; box.hidden = false; return; }
      if (!sale.legacy) App.finance.ensureProducts(names.map(name => ({name})));   // conta antiga: o item é só texto, não vira produto
      const hadStockOut = !!(sale.stockOut && sale.stockOut.length);   // venda antiga sem baixa registrada: não dá baixa agora
      App.stock.restore(sale);
      sale.items.forEach((item, i) => {
        const qty = item.qty || 1, cost = f[`cost${i}`].value === '' ? item.unitCost : Number(f[`cost${i}`].value) || 0;
        Object.assign(item, {name: names[i], type: itemType(names[i])});
        if (cost !== undefined) Object.assign(item, {unitCost: cost, cost: round2(qty * cost)});
      });
      const types = totalsByType(sale.items);
      Object.assign(sale, {client, date: f.date.value, product: sale.items[0].name, productTotal: types.product, serviceTotal: types.service, editedAt: today()});
      if (sale.pricing && sale.items.every(i => i.cost !== undefined)) {
        sale.cost = round2(sale.items.reduce((total, i) => total + i.cost, 0));
        sale.pricing.profit = round2(sale.pricing.net - sale.cost);
      }
      if (hadStockOut) App.stock.consume(sale);
      // recibos desta venda acompanham: cliente (se o recibo é só desta venda) e descrição dos itens
      for (const r of data.receipts) {
        const mine = r.lines ? r.lines.some(l => l.saleId === sale.id) : r.saleId === sale.id;
        if (!mine) continue;
        if (r.lines) r.lines.filter(l => l.saleId === sale.id).forEach(l => { l.itemsText = App.documents.itemsText(sale); l.saleDate = sale.date; l.items = sale.items.map(i => ({name: i.name, qty: i.qty || 1, amount: i.amount, ...(i.note ? {note: i.note} : {})})); });
        else r.items = sale.items.map(i => ({name: i.name, qty: i.qty || 1, amount: i.amount}));
        if (!r.lines || r.lines.every(l => l.saleId === sale.id)) { if (r.client !== client) delete r.clientId; r.client = client; }   // o id é refeito pelo nome ao salvar
      }
      save();
      closeModal();
      go('sales');
    };
  }

  // ---------- cadastro rápido de cliente / produto ou serviço, sem sair da venda (nem do orçamento) ----------
  // Antes de abrir a janelinha, guarda o que já estava digitado; depois de salvar, reabre o mesmo formulário com tudo no lugar.
  let quick = null;   // {kind: 'sale' | 'quote', snapshot}
  function captureQuick() {
    const form = byId('sale-form') || byId('quote-form');
    if (form) quick = {kind: form.id === 'quote-form' ? 'quote' : 'sale', snapshot: App.ui.snapshotForm(form)};
  }
  function reopenQuick() {
    if (quick && quick.kind === 'quote') App.quotes.reopen(quick.snapshot); else saleForm(null, null, quick && quick.snapshot);
    return byId('sale-form') || byId('quote-form');
  }
  // Coloca um produto no primeiro item livre (abrindo mais um item se for preciso) e dispara o preenchimento automático em azul.
  function selectProduct(form, name) {
    const field = n => form.elements[n === 1 ? 'product' : `product${n}`];
    let n = 1;
    while (n < paymentBlock.MAX_ITEMS && field(n).value) n++;
    const blocks = [...form.querySelectorAll('.item-block')];
    while (blocks[n - 1].hidden) form.querySelector('#add-item').click();
    field(n).value = name;
    field(n).dispatchEvent(new Event('input', {bubbles: true}));
  }

  // ---------- venda avulsa / conta antiga (SPECS 53 e 54) ----------
  // Venda sem cadastrar produto (item usado, peça única) ou feita ANTES do sistema: só o texto do que foi vendido (não cadastra produto
  // nem mexe no estoque), a data, o valor total e as parcelas que faltam, que vão para Contas a receber como as de um carnê.
  //  - "Entrada / valor pago": um pagamento de verdade, com recibo na hora; na venda de antes de hoje ele vale na "Data do pagamento"
  //    (vem com a data da venda), para o dinheiro contar no mês certo (SPECS 60);
  //  - "Recebido depois da entrada" (SPECS 63): só para venda de antes de hoje; uma lista de pagamentos antigos (data e valor), cada
  //    um contando no mês dele, sem recibo. "Distribuir por mês" divide um valor do mês seguinte à venda até este mês.
  //    (O antigo "Já recebido antes do sistema" / priorPaid saiu da janela; as vendas que já têm esse valor continuam valendo.)
  // Divide um valor em um pagamento por mês, do mês seguinte à venda até o mês de hoje, no mesmo dia do mês da venda
  // (se o dia ainda não chegou neste mês, fica hoje). Os centavos que sobram vão para o último. Ex.: venda 15/08, R$ 1.000 em 04/11
  // = 15/09 R$ 333,33 · 15/10 R$ 333,33 · 04/11 R$ 333,34.
  function spreadMonths(saleDate, amount, end = today()) {
    const day = Number(saleDate.slice(8, 10)), months = [];
    for (let m = App.format.shiftMonth(saleDate.slice(0, 7), 1); m <= end.slice(0, 7); m = App.format.shiftMonth(m, 1)) months.push(m);
    if (!months.length) months.push(end.slice(0, 7));   // venda deste mês: um pagamento só, hoje
    const cents = Math.round(amount * 100), each = Math.floor(cents / months.length);
    return months.map((m, i) => {
      let date = App.finance.monthDay(m, day);
      if (date > end) date = end;
      if (date < saleDate) date = saleDate;
      return {date, amount: (i === months.length - 1 ? cents - each * (months.length - 1) : each) / 100};
    });
  }
  // Lista editável de pagamentos (data + valor + apagar). rows: [{date, amount, ref?, receipt?}]; ref = índice do pagamento que já existe.
  function paymentRows(box, {min, onChange}) {
    let seq = 0;
    const rowHtml = r => `<div class="later-row" data-ref="${r.ref ?? ''}"><input type="date" name="laterDate${seq}" value="${esc(r.date || '')}" max="${today()}" aria-label="Data do pagamento"><input type="number" name="laterAmount${seq++}" min="0" step="0.01" value="${r.amount ? round2(r.amount) : ''}" aria-label="Valor"><span class="muted">${r.receipt ? `recibo ${App.receipts.pad(r.receipt)}` : ''}</span><button type="button" class="secondary" data-remove title="Tirar este pagamento">Tirar</button></div>`;
    box.addEventListener('click', event => { const b = event.target.closest('[data-remove]'); if (b) { b.closest('.later-row').remove(); onChange(); } });
    const api = {
      set(rows) { box.innerHTML = rows.map(rowHtml).join(''); onChange(); },
      add(row = {date: today(), amount: 0}) { box.insertAdjacentHTML('beforeend', rowHtml(row)); onChange(); },
      get: () => [...box.querySelectorAll('.later-row')].map(el => {
        const [date, amount] = el.querySelectorAll('input[type="date"], input[type="number"]');
        return {date: date.value, amount: round2(Number(amount.value) || 0), ref: el.dataset.ref === '' ? null : Number(el.dataset.ref)};
      }),
      setMin() {},   // SPECS 73: data de antes da venda é aceita (com aviso ao salvar)
    };
    return api;
  }
  const OLD_NOTE = 'Pagamento antigo';   // nota dos pagamentos do "Recebido depois da entrada" (sem recibo)
  const rowsTotal = rows => round2(rows.reduce((t, r) => t + r.amount, 0));
  const rowsProblem = (rows, saleDate) => rows.some(r => !(r.amount > 0)) ? 'Cada pagamento da lista precisa ter um valor (ou tire a linha).'
    : rows.some(r => !r.date || r.date > today()) ? 'A data de cada pagamento da lista não pode ficar em branco nem ser no futuro.' : '';   // antes da venda: aceito com aviso (SPECS 73)
  // Pagamento da lista com data de antes da venda (SPECS 73): pergunta antes de salvar.
  const earlyOk = (rows, saleDate) => { const early = rows.filter(r => r.date < saleDate); return !early.length || confirm(`${early.length === 1 ? `O pagamento de ${dateLabel(early[0].date)} é` : `${early.length} pagamentos da lista são`} de antes da venda (${dateLabel(saleDate)}).\n\nSalvar mesmo assim?`); };
  // Prazo sem juros (SPECS 65): numa venda avulsa de 1 parcela, os pagamentos antigos (sem recibo) valem contra o prazo.
  // Até o prazo abatem sem juros; depois dele, cada pagamento paga primeiro a multa e os juros acumulados até o seu dia
  // (regras de Financeiro > Regras de cobrança) e o resto abate a dívida, igual ao "Receber". Analogia: o taxímetro só liga no prazo.
  function chargeOldPayments(sale, list) {
    list.forEach(p => { delete p.charges; });
    const item = App.finance.installmentsFor(sale)[0];
    list.slice().sort((a, b) => a.date.localeCompare(b.date)).forEach(p => {
      const owed = App.finance.chargesFor(sale, item, p.date).owed, part = round2(Math.min(Number(p.amount), owed));
      if (part > 0) p.charges = part;
    });
    recalcSale(sale);
  }
  // "Como a conta foi feita": texto da prévia (venda avulsa e "Ajustar recebimentos").
  function deadlineReport(sale) {
    const item = App.finance.installmentsFor(sale)[0], due = item.due, rules = App.finance.chargeRules(sale, 1);
    const pays = App.finance.activePayments(sale).filter(p => p.installment === 1).sort((a, b) => a.date.localeCompare(b.date));
    const before = pays.filter(p => p.date <= due), after = pays.filter(p => p.date > due);
    const principalBefore = round2(before.reduce((t, p) => t + App.finance.principalOf(p), 0));
    const now = App.finance.chargesFor(sale, item, today()), left = round2(item.value - pays.reduce((t, p) => t + App.finance.principalOf(p), 0));
    const lines = [`<b>Como a conta foi feita</b> (multa ${rules.fine}% · juros ${rules.interest}% ao mês, de Regras de cobrança):`];
    lines.push(`Até ${dateLabel(due)} (sem juros): ${before.length ? `pagou ${money(principalBefore)}` : 'nenhum pagamento'}.`);
    if (due < today()) {
      lines.push(`Em ${dateLabel(due)} faltavam ${money(round2(item.value - principalBefore))}${now.fine ? `; multa = ${money(now.fine)}` : ''}.`);
      after.forEach(p => lines.push(`${dateLabel(p.date)}: pagou ${money(p.amount)}${p.charges ? ` → ${money(p.charges)} de multa e juros, abateu ${money(App.finance.principalOf(p))}` : ''}.`));
    }
    lines.push(`<b>Hoje falta ${money(Math.max(0, left))}${now.owed > 0.004 ? ` + ${money(now.owed)} de multa e juros = ${money(round2(Math.max(0, left) + now.owed))}` : ''}.</b>`);
    if (!(Number(rules.fine) || Number(rules.interest))) lines.push('<small>A multa e os juros estão em 0% em Financeiro → Regras de cobrança.</small>');
    return lines.join('<br>');
  }
  // Parcelas desde a venda (SPECS 68): cada pagamento antigo, na ordem das datas, vai para a parcela mais antiga em aberto;
  // se ela estava atrasada naquele dia, paga primeiro a multa e os juros dela (Regras de cobrança) e o resto abate a parcela;
  // o que sobra passa para a próxima. Analogia: pagar as contas da gaveta começando pela de baixo (a mais velha).
  // Devolve quanto sobrou sem parcela (> 0 = os pagamentos passam do que era devido).
  function allocateOld(sale, rows, method) {
    let over = 0;
    rows.slice().sort((a, b) => a.date.localeCompare(b.date)).forEach(r => {
      let left = round2(r.amount);
      for (const item of App.finance.installmentsFor(sale)) {
        if (left <= 0.004) break;
        if (item.balance <= 0.004) continue;
        const owed = App.finance.chargesFor(sale, item, r.date).owed;
        const part = round2(Math.min(left, owed + item.balance)), charges = round2(Math.min(part, owed));
        sale.payments.push({amount: part, date: r.date, method, installment: item.number, note: OLD_NOTE, ...(charges > 0 ? {charges} : {})});
        left = round2(left - part);
      }
      over = round2(over + Math.max(0, left));
    });
    recalcSale(sale);
    return over;
  }
  // "Como as parcelas ficaram" (prévia da venda avulsa parcelada desde a venda).
  function spreadReport(sale) {
    const rules = App.finance.chargeRules(sale, 1), pays = App.finance.activePayments(sale);
    let left = 0, owedNow = 0, open = 0;
    const rows = App.finance.installmentsFor(sale).map(item => {
      const mine = pays.filter(p => p.installment === item.number);
      const paid = round2(mine.reduce((t, p) => t + Number(p.amount), 0)), charges = round2(mine.reduce((t, p) => t + Number(p.charges || 0), 0));
      const ch = item.balance > 0.004 ? App.finance.chargesFor(sale, item, today()) : {owed: 0};
      left += item.balance; owedNow += ch.owed; if (item.balance > 0.004) open++;
      const status = item.balance <= 0.004 ? 'paga'
        : item.due >= today() ? (item.paid > 0.004 ? `em dia, falta ${money(item.balance)}` : 'em dia')
        : `<span class="negative">atrasada: falta ${money(item.balance)}${ch.owed > 0.004 ? ` + ${money(ch.owed)} de multa e juros` : ''}</span>`;
      return `<tr><td>${item.number}</td><td>${dateLabel(item.due)}</td><td>${money(item.value)}</td><td>${paid > 0 ? `${money(paid)}${charges > 0 ? ` <small class="muted">(${money(charges)} de multa e juros)</small>` : ''}` : '-'}</td><td>${status}</td></tr>`;
    });
    left = round2(left); owedNow = round2(owedNow);
    return `<p><b>Como as parcelas ficaram</b> <small class="muted">(multa ${rules.fine}% · juros ${rules.interest}% ao mês, de Regras de cobrança)</small></p><div class="table-wrap"><table><thead><tr><th>Parcela</th><th>Vence</th><th>Valor</th><th>Pago</th><th>Hoje</th></tr></thead><tbody>${rows.join('')}</tbody></table></div><p><b>Hoje falta ${money(left)}${open ? ` (${open} parcela${open > 1 ? "s" : ""})` : ""}${owedNow > 0.004 ? ` + ${money(owedNow)} de multa e juros = ${money(round2(left + owedNow))}` : ''}.</b></p>`;
  }
  const isOldAccount = sale =>sale.launchedAt ? sale.date < sale.launchedAt : sale.method === 'Conta antiga';   // lançada depois da data da venda = conta antiga
  // Combo da venda avulsa: o total dividido pela quantidade de cada item (em centavos; o que sobra vai para o 1º item).
  function splitLegacy(lines, type, total) {
    const units = lines.reduce((sum, l) => sum + l.qty, 0), cents = Math.round(total * 100);
    const parts = lines.map(l => Math.floor(cents * l.qty / units));
    parts[0] += cents - parts.reduce((a, b) => a + b, 0);
    return lines.map((l, i) => ({name: l.name, type, qty: l.qty, unit: round2(parts[i] / 100 / l.qty), amount: parts[i] / 100}));
  }
  // Venda avulsa (SPECS 69): só o que você sabe. Cliente, o que foi vendido, data, valor total, as parcelas (em quantas foi vendida
  // OU quantas faltam; em branco = 1), a 1ª data e, na venda antiga, os pagamentos que o cliente já fez. O sistema faz a conta.
  // Analogia: você conta a história ("vendi em 10x, ele pagou isso e aquilo") e o sistema monta o carnê e vê o que ficou para trás.
  const sameDay = (date, months) => App.finance.monthDay(App.format.shiftMonth(date.slice(0, 7), months), Number(date.slice(8, 10)));   // mesmo dia, N meses depois
  const legacyDues = (firstDue, count) => Array.from({length: count}, (_, i) => sameDay(firstDue, i));   // parcelas mensais no dia da 1ª
  function legacyForm(clientName) {
    const clientOptions = data.clients.map(c => `<option value="${esc(c.name)}">`).join('');
    const methods = App.finance.PAY_METHODS.map(m => `<option>${m}</option>`).join('');
    openModal(`<h2>Venda avulsa</h2><p class="muted">Venda sem cadastrar produto: item usado, peça única ou conta antiga. Não mexe no estoque.</p><form id="legacy-form" class="form-grid"><div class="field full"><label>Cliente *</label><input name="client" list="legacy-clients" value="${esc(clientName || '')}" autocomplete="off" required><datalist id="legacy-clients">${clientOptions}</datalist></div><div class="field full"><label class="inline-check"><input type="checkbox" name="combo"> <b>Combo (vários itens, preço fechado)</b></label></div><div class="field full" data-single><label>O que foi vendido *</label><input name="what" required autocomplete="off" placeholder="Ex.: Monitor 24 polegadas usado"></div><div class="field full" data-combo-list hidden><label>Itens do combo * <small>um por linha; "2x" na frente para quantidade</small></label><textarea name="comboItems" rows="4" maxlength="1000" placeholder="2x Memória RAM 8 GB&#10;Gabinete gamer&#10;Placa de vídeo"></textarea></div><div class="field"><label>Tipo</label><select name="type"><option>Produto</option><option>Serviço</option></select></div><div class="field"><label>Data da venda *</label><input name="date" type="date" value="${today()}" max="${today()}" required></div><div class="field"><label>Valor total da venda *</label><input name="price" type="number" min="0" step="0.01" required></div><div class="field" data-now><label>Pago agora <small>gera recibo</small></label><input name="entry" type="number" min="0" step="0.01"></div><div class="field" data-entry-method><label>Forma</label><select name="method">${methods}</select></div><div class="field" data-rest><label>Em quantas parcelas foi vendida</label><input name="count" type="number" min="1" step="1" placeholder="em branco = 1"></div><div class="field" data-rest><label>Quantas parcelas faltam</label><input name="left" type="number" min="1" step="1"></div><div class="field" data-rest><label id="legacy-due-label">Vence em *</label><input name="firstDue" type="date" value="${sameDay(today(), 1)}"></div><div class="field full" data-later hidden><label id="later-label">Pagamentos que o cliente já fez</label><div class="later-head"><select name="laterMethod" aria-label="Forma dos pagamentos">${methods}</select><button type="button" class="secondary" id="later-fill" hidden>Preencher com as parcelas vencidas</button></div><div id="later-rows" class="later-rows"></div><p class="later-foot"><button type="button" class="secondary" id="later-add">+ Adicionar pagamento</button> <span class="muted" id="later-sum"></span></p></div><p class="muted field full" id="legacy-preview"></p><div class="field full legacy-plan" id="legacy-plan" hidden></div><p class="negative field full" id="legacy-error" hidden></p><div class="actions field full"><button type="button" class="secondary" data-action="close-modal">Cancelar</button><button class="primary">Salvar venda</button></div></form>`);
    const form = byId('legacy-form'), f = form.elements;
    App.ui.groupFields(form, [{kind: 'client', title: 'Cliente', items: ['client']}, {kind: 'product', title: 'O que foi vendido', items: ['combo', 'what', 'comboItems', 'type']}, {kind: 'pay', title: 'Valores e parcelas', items: ['date', 'price', 'entry', 'method', 'count', 'left', 'firstDue', '[data-later]', '#legacy-preview', '#legacy-plan']}]);
    const later = paymentRows(byId('later-rows'), {min: () => f.date.value || today(), onChange: () => refresh()});
    const values = () => {
      const date = f.date.value || today(), old = date < today();
      const total = round2(Number(f.price.value) || 0), entry = old ? 0 : round2(Number(f.entry.value) || 0);   // "Pago agora" só na venda de hoje
      const rows = old ? later.get() : [], prior = rowsTotal(rows);   // pagamentos que o cliente já fez (venda antiga)
      const sold = Math.round(Number(f.count.value) || 0), left = Math.round(Number(f.left.value) || 0);
      const mode = sold > 0 ? 'sold' : left > 0 ? 'left' : 'none';   // a caixa que você preencheu
      const count = Math.max(1, Math.round(mode === 'sold' ? sold : mode === 'left' ? left : 1));
      // "Em quantas parcelas foi vendida" (SPECS 68/69): parcelas desde a venda; os pagamentos abatem as mais antigas, com multa e juros
      const spread = old && mode === 'sold' && count > 1;
      const remaining = round2(total - entry - (spread ? 0 : prior));
      // 1 parcela (em branco ou 1) em venda antiga: prazo sem juros (SPECS 65); "faltam N" divide o que falta, sem juros para trás
      const deadline = old && !spread && mode !== 'left' && remaining > 0.004;
      return {total, entry, prior, rows, mode, count, remaining, firstDue: f.firstDue.value, date, old, spread, deadline};
    };
    const scheduleOf = v => {   // parcelas iguais (em centavos; a última absorve o arredondamento), mensais no dia da 1ª
      const base = v.spread ? v.total : v.remaining, value = round2(base / v.count);
      return legacyDues(v.firstDue, v.count).map((due, i) => ({number: i + 1, due, value: i === v.count - 1 ? round2(base - value * i) : value}));
    };
    // Vendas de mentira para as prévias (a mesma conta que o salvar faz).
    const spreadSale = v => {
      const sale = {id: 'prévia', legacy: true, installments: v.count, total: v.total, entry: 0, date: v.date, firstDue: v.firstDue, dueDates: legacyDues(v.firstDue, v.count), payments: []};
      sale.over = allocateOld(sale, v.rows, f.laterMethod.value);
      return sale;
    };
    const deadlineSale = v => {
      const sale = {id: 'prévia', legacy: true, installments: 1, total: v.total, date: v.date, due: v.firstDue, payments: []};
      const list = v.rows.map(r => ({amount: r.amount, date: r.date, installment: 1}));
      sale.payments.push(...list);
      chargeOldPayments(sale, list);
      return sale;
    };
    // A 1ª data acompanha a data da venda (1 mês depois, no mesmo dia) até você mexer nela; com "faltam N", a próxima a partir de hoje.
    let dueTyped = false, lastAuto = f.firstDue.value;
    const autoDue = v => {
      if (v.mode !== 'left' || !v.old) return sameDay(v.date, 1);
      let k = 1; while (sameDay(v.date, k) < today() && k < 600) k++;
      return sameDay(v.date, k);
    };
    const refresh = () => {
      if (!dueTyped && f.firstDue.value === lastAuto) { lastAuto = autoDue(values()); f.firstDue.value = lastAuto; }   // só troca a data que o próprio sistema pôs
      const v = values();
      form.querySelectorAll('[data-now]').forEach(el => { el.hidden = v.old; });
      form.querySelector('[data-entry-method]').hidden = v.old || !(v.entry > 0);
      form.querySelector('[data-later]').hidden = !v.old;
      later.setMin(v.date);
      byId('later-fill').hidden = !v.spread;
      byId('later-label').innerHTML = `Pagamentos que o cliente já fez <small>${v.spread ? 'inclusive o do dia da venda; cada um abate a parcela mais antiga em aberto (primeiro a multa e os juros dela)'
        : v.mode === 'left' ? 'inclusive o do dia da venda; saem do total antes de dividir o que falta' : 'inclusive o do dia da venda; valem contra o prazo'}; sem recibo</small>`;
      byId('later-sum').textContent = v.rows.length ? `${v.rows.length} pagamento(s) · soma ${money(v.prior)}` : '';
      const many = v.count > 1;
      byId('legacy-due-label').innerHTML = v.deadline ? 'Prazo para pagar tudo * <small>sem juros até esta data</small>' : v.mode === 'left' && v.old ? `${many ? 'Próxima parcela' : 'A parcela que falta'} vence em *` : `${many ? '1ª parcela vence' : 'Vence'} em *`;
      f.count.placeholder = 'em branco = 1'; f.left.placeholder = '';
      const planBox = byId('legacy-plan'), box = byId('legacy-preview');
      planBox.hidden = true; box.textContent = '';
      form.querySelectorAll('[data-rest]').forEach(el => { el.hidden = !(v.spread || v.remaining > 0.004); });
      if (!(v.total > 0)) return;
      if (v.remaining < -0.004) { box.textContent = 'O que já foi pago passa do valor total.'; return; }
      if (!v.spread && v.remaining <= 0.004) { box.innerHTML = '<b>Paga toda:</b> sem parcelas a receber.'; return; }
      if (!v.firstDue) return;
      if (v.firstDue < v.date) { box.textContent = 'A data da 1ª parcela não pode ser antes da data da venda.'; return; }
      if (v.spread) {
        if (rowsProblem(v.rows, v.date)) return;
        const sale = spreadSale(v);
        if (sale.over > 0.004) { box.textContent = `Os pagamentos passam do que era devido (com multa e juros) em ${money(sale.over)}.`; return; }
        const open = App.finance.installmentsFor(sale).filter(i => i.balance > 0.004).length;
        f.left.placeholder = `${open} (calculado)`;
        planBox.innerHTML = spreadReport(sale);
        planBox.hidden = false;
        return;
      }
      if (v.deadline) {
        if (rowsProblem(v.rows, v.date)) return;
        const sale = deadlineSale(v);
        box.innerHTML = sale.paid > v.total + 0.004 ? 'Os pagamentos passam do que faltava pagar.' : deadlineReport(sale);
        return;
      }
      if (!v.old && v.mode !== 'none') (v.mode === 'sold' ? f.left : f.count).placeholder = `${v.count} (calculado)`;   // venda de hoje: as duas são iguais
      box.innerHTML = `<b>Falta receber ${money(v.remaining)}:</b> ${scheduleOf(v).map(p => `${dateLabel(p.due)} · ${money(p.value)}`).join(' &nbsp;|&nbsp; ')}`;
    };
    // Combo (SPECS 62): vários itens (só texto) com um preço total. "2x Memória" = 2 unidades.
    const comboLines = () => f.comboItems.value.split('\n').map(line => line.trim()).filter(Boolean).slice(0, 20).map(line => {
      const m = /^(\d{1,3})\s*[x×]\s+(.+)$/i.exec(line);
      return m ? {name: m[2].trim().slice(0, 120), qty: Math.max(1, Number(m[1]))} : {name: line.slice(0, 120), qty: 1};
    });
    const syncCombo = () => {
      const on = f.combo.checked;
      form.querySelector('[data-single]').hidden = on; f.what.required = !on;
      form.querySelector('[data-combo-list]').hidden = !on; f.comboItems.required = on;
    };
    f.combo.addEventListener('change', syncCombo);
    syncCombo();
    // as duas caixas de parcelas: você preenche uma; a outra se apaga e mostra a conta
    f.count.addEventListener('input', () => { if (f.count.value) f.left.value = ''; });
    f.left.addEventListener('input', () => { if (f.left.value) f.count.value = ''; });
    f.firstDue.addEventListener('input', () => { dueTyped = true; });
    byId('later-add').onclick = () => later.add();
    // "Preencher com as parcelas vencidas" (SPECS 68): um pagamento por parcela já vencida, na data e no valor dela, para corrigir.
    byId('later-fill').onclick = () => {
      const v = values();
      if (!v.firstDue) { f.firstDue.focus(); return; }
      later.set(scheduleOf(v).filter(p => p.due < today()).map(p => ({date: p.due, amount: p.value})));
    };
    form.addEventListener('input', refresh);
    form.addEventListener('change', refresh);
    refresh();
    form.onsubmit = event => {
      event.preventDefault();
      const v = values(), fail = message => { const box = byId('legacy-error'); box.textContent = message; box.hidden = false; };
      const combo = f.combo.checked, lines = combo ? comboLines() : [], what = combo ? (lines[0] || {}).name || '' : f.what.value.trim();
      if (combo && !lines.length) return fail('Escreva os itens do combo, um por linha (ex.: 2x Memória RAM).');
      if (!what) return fail('Diga o que foi vendido (ex.: Monitor 24 polegadas usado).');
      if (!(v.total > 0)) return fail('Informe o valor total da venda.');
      if (!App.ui.manyInstallmentsOk(v.count)) return;
      if (!f.date.value || f.date.value > today()) return fail('A data da venda não pode ficar em branco nem ser no futuro.');
      if (v.entry < 0) return fail('O valor pago não pode ser negativo.');
      if (v.remaining < -0.004) return fail('O que já foi pago não pode passar do valor total.');
      const rowsFail = rowsProblem(v.rows, v.date);
      if (rowsFail) return fail(rowsFail);
      const paidNow = !v.spread && v.remaining <= 0.004;
      if (!paidNow && !v.firstDue) return fail('Escolha a data da 1ª parcela.');
      if (!paidNow && v.firstDue < v.date) return fail('A data da 1ª parcela não pode ser antes da data da venda.');
      if (!earlyOk(v.rows, v.date)) return;
      const client = App.clientApi.resolve(f.client.value);
      if (!client) return fail('Escolha um cliente da lista ou digite o nome do cliente novo.');
      const type = f.type.value === 'Serviço' ? 'Serviço' : 'Produto', count = paidNow ? 1 : v.count;
      const sale = {id: App.store.nextCode('sale'), client, product: what, date: f.date.value, cost: 0, total: v.total, paid: 0, balance: v.total, installments: count,
        entry: round2(v.entry + (v.deadline || v.spread ? 0 : v.prior)),   // na venda de hoje, o "Pago agora"; com "faltam N", também os pagamentos da lista
        quantity: 1, unitPrice: v.total, discount: 0, method: v.old ? 'Conta antiga' : 'Venda avulsa', monthlyInterest: 0, productType: type,
        items: combo ? splitLegacy(lines, type, v.total) : [{name: what, type, qty: 1, unit: v.total, amount: v.total}], productTotal: type === 'Produto' ? v.total : 0, serviceTotal: type === 'Serviço' ? v.total : 0,
        payments: [], stockOut: [], legacy: true, launchedAt: today()};
      if (combo) { sale.combo = true; sale.comboPrice = v.total; }   // o cliente vê os itens e só o total
      if (paidNow) { if (!v.rows.length) sale.paidAtSale = true; sale.due = sale.date; }   // com pagamentos antigos não foi "paga toda na venda"
      else if (count > 1) { sale.firstDue = v.firstDue; sale.dueDates = legacyDues(v.firstDue, count); }   // datas congeladas, mensais no dia da 1ª
      else { sale.firstDue = v.firstDue; sale.due = v.firstDue; }
      // venda de hoje: o "Pago agora" é pagamento de verdade (caixa e MEI de hoje) e gera recibo na hora
      if (v.entry > 0) sale.payments.push({amount: v.entry, date: today(), method: f.method.value, installment: 0, note: paidNow ? 'Pagamento na venda' : 'Entrada'});
      const withReceipt = sale.payments.slice();
      // venda antiga: os pagamentos da lista são de verdade (contam no mês de cada um), sem recibo.
      //  - "faltam N" ou paga toda: saem do total antes de dividir (SPECS 63);
      //  - prazo sem juros (SPECS 65): valem contra o prazo (parcela 1) e o sistema separa multa e juros dos atrasados;
      //  - "em quantas foi vendida" (SPECS 68): abatem as parcelas mais antigas.
      const old = v.spread ? [] : v.rows.map(r => ({amount: r.amount, date: r.date, method: f.laterMethod.value, installment: v.deadline ? 1 : 0, note: OLD_NOTE}));
      sale.payments.push(...old);
      recalcSale(sale);
      if (v.spread) {
        sale.fromStart = true;
        if (allocateOld(sale, v.rows, f.laterMethod.value) > 0.004) return fail('Os pagamentos da lista passam do que era devido (com multa e juros).');
      }
      if (v.deadline) {
        sale.deadline = true;
        chargeOldPayments(sale, old);
        if (sale.paid > sale.total + 0.004) return fail('Os pagamentos da lista passam do que faltava pagar.');
      }
      data.sales.push(sale);
      const receipts = withReceipt.map(payment => App.receipts.issue(sale, payment));
      save();
      closeModal();
      go('sales');
      if (receipts.length) App.receipts.show(receipts[0].number);
    };
  }

  // Com prazo sem juros (SPECS 65) entram também os pagamentos antigos que já valem contra o prazo (parcela 1, sem recibo).
  const adjustable = sale => (sale.payments || []).map((payment, index) => ({payment, index}))
    .filter(({payment}) => !payment.voided && (!payment.installment || (payment.installment === 1 && payment.note === OLD_NOTE)));
  // Aplica a lista numa venda (a de verdade ou uma cópia para a prévia). real = mexe nos recibos.
  function applyAdjust(sale, rows, {method, deadline, real}) {
    const current = adjustable(sale), kept = new Set(), old = [];
    let upfront = 0;
    rows.forEach(r => {
      const payment = r.ref !== null && sale.payments[r.ref];
      const known = payment && current.some(c => c.index === r.ref) && !kept.has(r.ref);
      const target = known ? payment : {amount: r.amount, date: r.date, method, installment: 0, note: OLD_NOTE};
      if (known) {
        kept.add(r.ref);
        if (payment.date !== r.date || Number(payment.amount) !== r.amount) { payment.date = r.date; payment.amount = r.amount; if (real) App.receipts.sync(payment); }
      } else sale.payments.push(target);
      target.installment = deadline && !target.receipt ? 1 : 0;   // com prazo: o que não tem recibo vale contra o prazo; a entrada com recibo continua entrada
      if (target.installment) old.push(target); else { delete target.charges; upfront += r.amount; }
    });
    current.filter(({index}) => !kept.has(index)).forEach(({payment}) => { payment.voided = true; payment.voidedAt = today(); if (real) App.receipts.cancelFor(payment); });
    sale.priorPaid = 0;
    sale.entry = round2(upfront);
    if (deadline) {
      sale.deadline = true; sale.due = deadline; sale.firstDue = deadline;
      delete sale.paidAtSale;
      recalcSale(sale);
      chargeOldPayments(sale, old);
    } else {
      delete sale.deadline;
      if (sale.paidAtSale && rows.length > 1) delete sale.paidAtSale;
      recalcSale(sale);
    }
  }
  // "Ajustar recebimentos" (SPECS 63): numa venda avulsa de antes do sistema já lançada, redivide pelos meses o que foi recebido
  // fora das parcelas (a entrada, os pagamentos antigos e o antigo "já recebido antes do sistema"). A soma da lista tem que dar o
  // mesmo valor. Pagamentos que continuam são mudados no lugar (o recibo acompanha); os tirados ficam como desfeitos; os novos entram
  // sem recibo. Venda de 1 parcela: "Prazo sem juros até" (SPECS 65) faz os pagamentos depois do prazo pagarem multa e juros.
  // Pede um backup antes de salvar (dados reais).
  function adjustPayments(saleId) {
    const sale = data.sales.find(s => s.id === saleId);
    if (!sale || !sale.legacy || sale.status === 'Cancelada') return;
    const current = adjustable(sale), prior = round2(Number(sale.priorPaid) || 0);
    const target = round2(prior + current.reduce((t, {payment}) => t + Number(payment.amount), 0));
    const methods = App.finance.PAY_METHODS.map(m => `<option>${m}</option>`).join('');
    const canDeadline = sale.installments <= 1;
    const dueNow = sale.due && sale.due !== sale.date ? sale.due : '';
    const deadlineHtml = canDeadline ? `<div class="field full"><label class="inline-check"><input type="checkbox" name="useDeadline"${sale.deadline ? ' checked' : ''}> <b>Prazo sem juros até</b></label> <input type="date" name="deadline" value="${esc(dueNow)}" min="${esc(sale.date)}" aria-label="Prazo sem juros até"> <small class="muted">Até essa data, sem juros. Depois dela, cada pagamento paga primeiro a multa e os juros (de Regras de cobrança) e o resto abate a dívida.</small></div><p class="muted field full" id="adjust-preview"></p>` : '';
    let backedUp = false;
    openModal(`<h2>Ajustar recebimentos · ${esc(sale.id)}</h2><p>${esc(sale.client)} · venda de ${dateLabel(sale.date)} · total ${money(sale.total)}. O que foi recebido fora das parcelas soma <b>${money(target)}</b>. Mude as datas e a divisão para cada valor contar no mês em que você recebeu; a soma tem que continuar ${money(target)}.</p><form id="adjust-form" class="form-grid"><div class="field full"><div class="later-head"><select name="laterMethod" aria-label="Forma dos pagamentos novos">${methods}</select><button type="button" class="secondary" id="adjust-spread">Distribuir por mês</button></div><small class="muted">"Distribuir por mês" mantém o primeiro pagamento (a entrada) e divide o resto do mês seguinte à venda até este mês. A forma vale para os pagamentos novos.</small></div><div class="field full"><div id="adjust-rows" class="later-rows"></div><p class="later-foot"><button type="button" class="secondary" id="adjust-add">+ Adicionar pagamento</button> <span id="adjust-sum"></span></p></div>${deadlineHtml}<p class="field full"><b>Antes de salvar,</b> baixe um backup: <button type="button" class="secondary" id="adjust-backup">Baixar backup</button> <span id="adjust-backup-status" class="muted"></span></p><p class="negative field full" id="adjust-error" hidden></p><div class="actions field full"><button type="button" class="secondary" data-action="close-modal">Cancelar</button><button class="primary" id="adjust-save" disabled>Salvar recebimentos</button></div></form>`);
    const form = byId('adjust-form'), f = form.elements;
    const deadlineOf = () => (canDeadline && f.useDeadline.checked ? f.deadline.value : '');
    // tenta numa cópia: devolve a cópia ou um texto de problema
    const tryOn = rows => {
      const copy = JSON.parse(JSON.stringify(sale));
      applyAdjust(copy, rows, {method: f.laterMethod.value, deadline: deadlineOf(), real: false});
      return copy.paid > copy.total + 0.004 ? 'Os pagamentos passam do que faltava pagar.' : copy;
    };
    const sync = () => {
      const rows = list.get(), total = rowsTotal(rows), ok = Math.abs(total - target) < 0.005;
      byId('adjust-sum').innerHTML = `Soma: <b class="${ok ? 'positive' : 'negative'}">${money(total)}</b>${ok ? '' : ` (tem que ser ${money(target)}; ${total > target ? 'sobram' : 'faltam'} ${money(Math.abs(total - target))})`}`;
      byId('adjust-save').disabled = !(backedUp && ok);
      const box = byId('adjust-preview');
      if (!box) return;
      const deadline = deadlineOf();
      if (f.useDeadline.checked && !deadline) { box.textContent = 'Escolha a data do prazo.'; return; }
      if (!deadline || deadline < sale.date || rowsProblem(rows, sale.date)) { box.textContent = ''; return; }
      const copy = tryOn(rows);
      box.innerHTML = typeof copy === 'string' ? copy : deadlineReport(copy);
    };
    const list = paymentRows(byId('adjust-rows'), {min: () => sale.date, onChange: () => sync()});
    const start = current.map(({payment, index}) => ({date: payment.date, amount: Number(payment.amount), ref: index, receipt: payment.receipt}));
    if (prior > 0) start.push({date: sale.date, amount: prior});   // o antigo "já recebido antes do sistema" vira um pagamento (dá para dividir)
    list.set(start);
    form.addEventListener('input', sync);
    form.addEventListener('change', sync);
    byId('adjust-add').onclick = () => list.add();
    byId('adjust-spread').onclick = () => {
      const rows = list.get(), keep = rows.length > 1 ? [rows[0]] : [], rest = round2(target - rowsTotal(keep));
      list.set([...keep.map(r => ({...r, receipt: (sale.payments[r.ref] || {}).receipt})), ...(rest > 0 ? spreadMonths(sale.date, rest) : [])]);
    };
    byId('adjust-backup').onclick = () => { App.backup.exportBackup(); backedUp = true; byId('adjust-backup-status').textContent = 'Backup baixado ✓'; sync(); };
    form.onsubmit = event => {
      event.preventDefault();
      const rows = list.get(), fail = message => { const box = byId('adjust-error'); box.textContent = message; box.hidden = false; };
      const problem = rowsProblem(rows, sale.date);
      if (problem) return fail(problem);
      if (Math.abs(rowsTotal(rows) - target) >= 0.005) return fail(`A soma tem que continuar ${money(target)}.`);
      if (!earlyOk(rows, sale.date)) return;
      const deadline = deadlineOf();
      if (canDeadline && f.useDeadline.checked && (!deadline || deadline < sale.date)) return fail('Escolha a data do prazo (não pode ser antes da venda).');
      const tried = tryOn(rows);
      if (typeof tried === 'string') return fail(tried);
      applyAdjust(sale, rows, {method: f.laterMethod.value, deadline, real: true});
      sale.adjustedAt = today();
      save();
      closeModal();
      go('sales');
    };
  }

  // "Gerar recibo da entrada" (SPECS 54): o que foi lançado como "já recebido antes do sistema" vira uma entrada de verdade,
  // na data da venda, com a forma escolhida e recibo. O saldo e as parcelas não mudam (passa do priorPaid para a entrada).
  function priorToEntry(saleId) {
    const sale = data.sales.find(s => s.id === saleId);
    if (!sale || !(Number(sale.priorPaid) > 0)) return;
    openModal(`<h2>Gerar recibo da entrada · ${esc(sale.id)}</h2><p>Os <b>${money(sale.priorPaid)}</b> que estão como "recebido antes do sistema" viram uma <b>entrada</b> em ${dateLabel(sale.date)}, com recibo. O saldo e as parcelas não mudam. Esse valor passa a contar no caixa e no limite do MEI de ${dateLabel(sale.date)}.</p><form id="prior-form" class="form-grid"><div class="field"><label>Forma da entrada</label><select name="method">${App.finance.PAY_METHODS.map(m => `<option>${m}</option>`).join('')}</select></div><div class="actions field full"><button type="button" class="secondary" data-action="close-modal">Cancelar</button><button class="primary">Gerar recibo</button></div></form>`);
    byId('prior-form').onsubmit = event => {
      event.preventDefault();
      const amount = round2(Number(sale.priorPaid));
      const payment = {amount, date: sale.date, method: event.target.elements.method.value, installment: 0, note: 'Entrada'};
      sale.payments.push(payment);
      sale.entry = round2((Number(sale.entry) || 0) + amount);
      sale.priorPaid = 0;
      recalcSale(sale);
      const receipt = App.receipts.issue(sale, payment);
      save();
      closeModal();
      go('sales');
      App.receipts.show(receipt.number);
    };
  }

  function quickClient() {
    captureQuick();
    openModal(`<h2>Adicionar novo cliente</h2><form id="quick-client"><div class="field"><label>Nome completo *</label><input name="name" required autofocus></div><div class="field"><label>Telefone / WhatsApp</label><input name="phone"></div><div class="actions"><button type="button" class="secondary" data-action="quick-cancel">Cancelar</button><button class="primary">Salvar e selecionar</button></div></form>`);
    byId('quick-client').onsubmit = event => {
      event.preventDefault();
      const client = Object.fromEntries(new FormData(event.target));
      client.name = String(client.name || '').trim();
      const existing = App.store.findByName('clients', client.name);
      if (existing) client.name = existing.name;            // já cadastrado: usa o cadastro que existe (não duplica)
      else data.clients.push({...client, createdAt: today()});
      save();
      closeModal();
      const form = reopenQuick();
      form.elements.client.value = client.name;
      form.elements.client.dispatchEvent(new Event('change'));
    };
  }

  // Primeiro pergunta se é produto ou serviço; depois pede nome, custo e preço (sugerido com a margem padrão).
  function quickProduct(element) {
    if (!(element && element.dataset && element.dataset.back)) captureQuick();   // "Voltar" não recaptura (o formulário já foi trocado)
    openModal(`<h2>Adicionar novo produto ou serviço</h2><p class="muted">O que você quer cadastrar?</p><div class="type-choice"><button type="button" class="type-btn" data-type="Produto"><b>Produto</b><span>tem estoque e custo de compra</span></button><button type="button" class="type-btn" data-type="Serviço"><b>Serviço</b><span>sem estoque (formatação, mão de obra...)</span></button></div><div class="actions"><button type="button" class="secondary" data-action="quick-cancel">Cancelar</button></div>`);
    document.querySelectorAll('.type-btn').forEach(button => { button.onclick = () => quickProductForm(button.dataset.type); });
  }

  function quickProductForm(type) {
    const service = type === 'Serviço', margin = Number(data.settings.defaultMargin) || 0;
    openModal(`<h2>Novo ${service ? 'serviço' : 'produto'}</h2><form id="quick-product" class="form-grid"><div class="field full"><label>Nome ${service ? 'do serviço' : 'do produto'} *</label><input name="name" required autofocus></div>${service ? '' : '<div class="field"><label>Estoque atual</label><input name="stock" type="number" step="1" value="0"></div>'}<div class="field"><label>${service ? 'Custo do serviço (R$)' : 'Custo (R$)'} <small>quanto eu pago</small></label><input name="cost" type="number" min="0" step="0.01"></div><div class="field"><label>Preço de venda (R$) <small>sugerido: custo + ${String(margin).replace('.', ',')}%</small></label><input name="price" type="number" min="0" step="0.01"></div><p class="negative field full" id="quick-error" hidden></p><div class="actions field full"><button type="button" class="secondary" data-action="new-product-quick" data-back="1">← Voltar</button><button class="primary">Salvar e selecionar</button></div></form>`);
    const form = byId('quick-product');
    App.ui.groupFields(form, [{kind: 'product', title: service ? 'Serviço' : 'Produto', items: ['name', 'stock']}, {kind: 'pay', title: 'Custo e preço', items: ['cost', 'price']}]);
    let priceTouched = false;
    form.addEventListener('input', event => {
      if (event.target.name === 'price') { priceTouched = true; event.target.classList.remove('auto'); return; }
      if (event.target.name === 'cost' && !priceTouched) {
        const cost = Number(form.elements.cost.value) || 0, price = round2(cost * (1 + margin / 100));
        form.elements.price.value = price > 0 ? price : '';
        form.elements.price.classList.toggle('auto', price > 0);
      }
    });
    form.onsubmit = event => {
      event.preventDefault();
      const f = form.elements, name = f.name.value.trim();
      if (data.products.some(p => normalize(p.name) === normalize(name))) { const box = byId('quick-error'); box.textContent = 'Já existe um item com esse nome.'; box.hidden = false; return; }
      const product = {name, sku: '', type, cost: Number(f.cost.value) || 0, price: Number(f.price.value) || 0, margin, stock: service ? 0 : Math.round(Number(f.stock.value) || 0)};
      data.products.push(product);
      save();
      closeModal();
      selectProduct(reopenQuick(), name);
    };
  }

  // ---------- cancelar venda ----------
  function cancelConfirm(saleId) {
    const sale = data.sales.find(s => s.id === saleId);
    openModal(`<h2>Cancelar a venda ${sale.id}?</h2><p>Venda de <b>${esc(sale.client)}</b>, ${dateLabel(sale.date)}, no valor de <b>${money(sale.total)}</b>.</p><p>Ela deixa de contar em vendido, recebido, lucro e contas a receber. Os recibos dela são marcados como cancelados. Já foram recebidos <b>${money(sale.paid)}</b>: o sistema <b>não devolve</b> esse dinheiro; se for devolvido ao cliente, isso é feito por fora. A venda continua na lista, marcada como cancelada.</p><div class="actions"><button type="button" class="secondary" data-action="close-modal">Voltar</button><button type="button" class="danger" data-action="cancel-sale-confirm" data-sale="${sale.id}">Cancelar venda</button></div>`);
  }

  function cancelSale(saleId) {
    const sale = data.sales.find(s => s.id === saleId);
    sale.status = 'Cancelada';
    sale.canceledAt = today();
    App.stock.restore(sale);   // as peças vendidas voltam para o estoque
    (sale.payments || []).forEach(payment => App.receipts.cancelFor(payment));
    // orçamento que virou esta venda volta para "Aprovado" (pode ser fechado de novo); ordem de serviço não muda de andamento
    const quote = sale.quoteId && data.quotes.find(q => q.id === sale.quoteId);
    if (quote && quote.kind !== 'os' && quote.saleId === sale.id) { quote.status = 'Aprovado'; delete quote.saleId; }
    save();
    closeModal();
    go('sales');
  }

  App.ui.registerScreen('sales', render);
  App.ui.registerAction('new-sale', () => saleForm());
  App.ui.registerAction('new-legacy', () => legacyForm());
  App.ui.registerAction('new-legacy-for', element => legacyForm(element.dataset.client));
  App.ui.registerAction('prior-to-entry', element => priorToEntry(element.dataset.sale));
  App.ui.registerAction('adjust-payments', element => adjustPayments(element.dataset.sale));
  App.ui.registerAction('new-sale-for', element => saleForm(element.dataset.client));
  App.ui.registerAction('edit-sale', element => editSale(element.dataset.sale));
  App.ui.registerAction('view-sale', element => saleCard(element.dataset.sale));   // ficha da venda (SPECS 73)
  App.sales = {saleCard, conditionText};
  App.ui.registerAction('new-client-quick', quickClient);
  App.ui.registerAction('quick-cancel', () => reopenQuick());   // desistiu do cadastro rápido: volta ao formulário como estava
  App.ui.registerAction('new-product-quick', element => quickProduct(element));
  App.ui.registerAction('cancel-sale', element => cancelConfirm(element.dataset.sale));
  App.ui.registerAction('cancel-sale-confirm', element => cancelSale(element.dataset.sale));
})();
