// Receber pagamentos: uma parcela (botão "Receber"), o pagamento de uma visita inteira (botão verde "Registrar pagamento",
// com a divisão sugerida entre parcelas), dispensar multa e juros, histórico da parcela e desfazer um pagamento.
(() => {
  const App = (window.App = window.App || {});
  const {money, esc, dateLabel, today} = App.format;
  const {data, save} = App.store;
  const {installmentsFor, recalcSale, chargesFor, chargeRules, round2, receivableItems} = App.finance;
  const {openModal, closeModal, byId, go} = App.ui;

  const METHODS = App.finance.PAY_METHODS;
  const near = (a, b) => Math.abs(a - b) < 0.005;
  // Número da parcela escrito no botão (0 = entrada; sem número = 1).
  const installmentOf = element => { const n = Number(element.dataset.installment); return Number.isNaN(n) ? 1 : n; };
  // Pagamento com data de antes da venda (SPECS 72): às vezes um pagamento esquecido é lançado depois. Aceito, com aviso.
  const confirmEarly = (date, sale) => confirm(`O pagamento é de ${dateLabel(date)}, antes da venda ${sale.id} (${dateLabel(sale.date)}).\n\nRegistrar mesmo assim?`);

  const findSale = id => data.sales.find(s => s.id === id);
  const findItem = (sale, number) => installmentsFor(sale).find(i => i.number === number) || {number, due: sale.due || sale.date, value: sale.total, balance: sale.balance};
  const isWaived = (sale, number) => { const w = (sale.waivers || {})[number]; return !!(w && w.fine && w.interest); };

  // ---------- receber uma parcela ----------
  function paymentForm(saleId, number = 1) {
    const sale = findSale(saleId), item = findItem(sale, number);
    const principal = round2(item.balance), standard = chargeRules(sale, number);
    openModal(`<h2>Receber pagamento</h2><p>${esc(sale.client)} · parcela ${number} · saldo da parcela <b>${money(principal)}</b></p><form id="payment-form" class="form-grid"><div class="field full" id="charges-box" hidden><p id="charges-text" class="negative" style="margin:0"></p><div class="form-grid" style="margin-top:8px"><div class="field"><label>Multa (%) <small>só desta cobrança</small></label><input name="fine" type="number" min="0" step="0.01" value="${standard.fine}"></div><div class="field"><label>Juros ao mês (%) <small>só desta cobrança</small></label><input name="interest" type="number" min="0" step="0.01" value="${standard.interest}"></div></div><div class="actions" style="justify-content:flex-start;margin-top:8px"><button type="button" class="secondary" id="waive-all">Dispensar multa e juros</button></div></div><div class="field"><label>Valor recebido (R$)</label><input name="amount" type="number" step="0.01" min="0" value="${principal}" required></div><div class="field"><label>Data do pagamento *</label><input name="date" type="date" value="${today()}" max="${today()}" required></div><div class="field"><label>Forma de pagamento</label><select name="method">${METHODS.map(m => `<option>${m}</option>`).join('')}</select></div><p class="negative field full" id="payment-error" hidden></p><div class="actions field full"><button type="button" class="secondary" data-action="close-modal">Cancelar</button><button class="primary">Confirmar recebimento</button></div></form>`);

    const form = byId('payment-form'), f = form.elements;
    App.ui.groupFields(form, [{kind: 'pay', title: 'Pagamento', items: ['#charges-box', 'amount', 'date', 'method']}]);
    let amountTouched = false, current = {owed: 0, due: principal};

    // Refaz as contas (multa e juros) com a data e os percentuais que estão na tela.
    const refresh = () => {
      const rules = {fine: Number(f.fine.value) || 0, interest: Number(f.interest.value) || 0};
      const overdue = item.due < f.date.value;
      const ch = overdue ? chargesFor(sale, item, f.date.value, rules) : {fine: 0, interest: 0, collected: 0, owed: 0};
      current = {owed: ch.owed, due: round2(principal + ch.owed), rules, ch};
      byId('charges-box').hidden = !overdue;
      const waived = (sale.waivers || {})[number] || {};
      byId('charges-text').textContent = overdue
        ? `Parcela ${money(principal)} + multa ${money(ch.fine)}${waived.fine ? ' (dispensada)' : ''} + juros ${money(ch.interest)}${waived.interest ? ' (dispensados)' : ''}${ch.collected ? ` − já pagos de multa e juros ${money(ch.collected)}` : ''} = ${money(current.due)}`
        : '';
      f.amount.max = current.due;
      if (!amountTouched) f.amount.value = current.due;
    };
    form.addEventListener('input', event => { if (event.target.name === 'amount') amountTouched = true; refresh(); });
    refresh();

    byId('waive-all').onclick = () => waiveConfirm(sale.id, number, current.ch);

    const showError = message => { const box = byId('payment-error'); box.textContent = message; box.hidden = false; };
    form.onsubmit = event => {
      event.preventDefault();
      const amount = Number(f.amount.value), date = f.date.value, method = f.method.value;
      if (date > today()) return showError('A data do pagamento não pode ser no futuro.');
      if (!(amount > 0)) return showError('Digite um valor maior que zero.');
      if (amount > current.due + 0.004) return showError(`O valor é maior que o saldo (${money(current.due)}).`);
      if (date < sale.date && !confirmEarly(date, sale)) return;   // pagamento de antes da venda: aceito com aviso (SPECS 72)
      const charges = Math.min(amount, current.owed);                         // abate primeiro multa e juros
      const payment = {amount, date, method, installment: number, ...(charges > 0 ? {charges: round2(charges)} : {})};
      const rules = current.rules, standard = chargeRules(sale, number);
      const changedRules = rules.fine !== standard.fine || rules.interest !== standard.interest;
      const info = {ch: current.ch, rules, waived: isWaived(sale, number)};
      if (info.waived) payment.dispensed = true;   // se o pagamento for desfeito, a dispensa volta junto
      if (!near(amount, current.due)) return confirmPartial(sale, number, current.due, payment, changedRules ? rules : null, info);
      record(sale, number, payment, changedRules ? rules : null, info);
    };
  }

  // Valor menor que o saldo da parcela: pergunta antes de registrar.
  function confirmPartial(sale, number, totalDue, payment, rules, info) {
    const rest = round2(totalDue - payment.amount);
    openModal(`<h2>Confirmar pagamento parcial</h2><p>Você está recebendo <b>${money(payment.amount)}</b> de <b>${money(totalDue)}</b>. Restarão <b>${money(rest)}</b> em aberto nesta parcela. Confirmar?</p><div class="actions"><button type="button" class="secondary" id="partial-back">Voltar</button><button type="button" class="primary" id="partial-confirm">Confirmar recebimento</button></div>`);
    byId('partial-back').onclick = () => paymentForm(sale.id, number);
    byId('partial-confirm').onclick = () => record(sale, number, payment, rules, info);
  }

  // Grava o pagamento, emite o recibo e mostra o recibo.
  function record(sale, number, payment, rules, info) {
    sale.payments = sale.payments || [];
    sale.payments.push(payment);
    if (rules) { sale.chargeRules = sale.chargeRules || {}; sale.chargeRules[number] = rules; }  // as regras mudadas valem para esta parcela
    recalcSale(sale);
    const [receipt] = App.receipts.issueVisit([{sale, payment, info}]);
    save();
    closeModal();
    App.ui.back('receivables');
    App.receipts.show(receipt.number);
  }

  // ---------- dispensar multa e juros (com motivo) ----------
  function waiveConfirm(saleId, number, ch) {
    const value = ch ? round2(ch.fine + ch.interest) : 0;
    openModal(`<h2>Dispensar multa e juros?</h2><p>Dispensar a multa e os juros da parcela ${number} de ${saleId}${value ? ` (hoje ${money(value)})` : ''}. O cliente paga só o valor da parcela e o recibo mostra "Dispensados". Vale daqui em diante para esta parcela.</p><div class="field"><label>Por que você está dispensando a multa e os juros? <small>opcional</small></label><input id="waive-motive" placeholder="Ex.: cliente avisou antes · combinado por mensagem · cliente antigo"><small class="muted">Só você vê (não vai no recibo).</small></div><div class="actions"><button type="button" class="secondary" id="waive-back">Voltar</button><button type="button" class="danger" id="waive-ok">Dispensar</button></div>`);
    byId('waive-back').onclick = () => paymentForm(saleId, number);
    byId('waive-ok').onclick = () => {
      const sale = findSale(saleId);
      sale.waivers = sale.waivers || {};
      sale.waivers[number] = {fine: true, interest: true, date: today(), motive: byId('waive-motive').value.trim()};
      save();
      paymentForm(saleId, number);
    };
  }

  // ---------- histórico de pagamentos de uma parcela ----------
  function installmentHistory(saleId, number) {
    const sale = findSale(saleId);
    const rows = (sale.payments || []).map((payment, index) => ({payment, index})).filter(({payment}) => (sale.installments <= 1 && !sale.legacy) || payment.installment === number);
    const body = rows.map(({payment, index}) => `<tr class="${payment.voided ? 'voided' : ''}"><td>${dateLabel(payment.date)}</td><td>${money(payment.amount)}${payment.charges ? ` <small class="muted">(inclui ${money(payment.charges)} de multa e juros)</small>` : ''}</td><td>${esc(payment.method)}</td><td>${payment.voided ? `Desfeito em ${dateLabel(payment.voidedAt)}` : 'Valendo'}</td><td>${payment.receipt ? `<button class="secondary" data-action="view-receipt" data-number="${payment.receipt}">Recibo ${App.receipts.pad(payment.receipt)}</button>` : ''}${payment.voided ? '' : ` <button class="secondary" data-action="undo-payment" data-sale="${sale.id}" data-payment-index="${index}" data-installment="${number}">Desfazer</button>`}</td></tr>`).join('');
    const waiver = (sale.waivers || {})[number];
    const waiverNote = waiver && waiver.fine && waiver.interest ? `<p class="muted">Multa e juros desta parcela foram dispensados em ${dateLabel(waiver.date)}${waiver.motive ? ` · motivo: ${esc(waiver.motive)}` : ''}.</p>` : '';
    openModal(`<h2>Pagamentos · ${esc(sale.client)} · ${sale.id} / ${number}</h2>${rows.length ? `<div class="table-wrap"><table><thead><tr><th>Data</th><th>Valor</th><th>Forma</th><th>Situação</th><th></th></tr></thead><tbody>${body}</tbody></table></div>` : '<div class="empty">Nenhum pagamento nesta parcela.</div>'}${waiverNote}`);
  }

  // ---------- desfazer ----------
  // Entrada de venda parcelada (SPECS 73): ao desfazer, a entrada diminui e o valor vai para as parcelas em aberto
  // (dividido igual; as já pagas não mudam). Fica anotado no pagamento (entryMoved) para o "Refazer" desfazer o caminho.
  const isEntryPayment = (sale, payment) => payment.installment === 0 && sale.installments > 1;
  function entryTargets(sale, amount) {
    const open = installmentsFor(sale).filter(i => i.balance > 0.004).map(i => i.number);
    const targets = open.length ? open : [sale.installments];
    const each = round2(amount / targets.length);
    return Object.fromEntries(targets.map((n, k) => [n, k === targets.length - 1 ? round2(amount - each * k) : each]));
  }
  function moveEntry(sale, payment) {
    const amount = round2(App.finance.principalOf(payment));
    const moved = entryTargets(sale, amount);
    sale.entry = round2((Number(sale.entry) || 0) - amount);
    sale.parcelAdjust = sale.parcelAdjust || {};
    Object.entries(moved).forEach(([n, v]) => { sale.parcelAdjust[n] = round2((Number(sale.parcelAdjust[n]) || 0) + v); });
    payment.entryMoved = moved;
  }
  function unmoveEntry(sale, payment) {
    const moved = payment.entryMoved || {};
    sale.parcelAdjust = sale.parcelAdjust || {};
    const amount = round2(Object.values(moved).reduce((t, v) => t + Number(v), 0));
    sale.entry = round2((Number(sale.entry) || 0) + amount);
    Object.entries(moved).forEach(([n, v]) => {
      const left = round2((Number((sale.parcelAdjust || {})[n]) || 0) - v);
      if (Math.abs(left) < 0.005) delete sale.parcelAdjust[n]; else sale.parcelAdjust[n] = left;
    });
    if (sale.parcelAdjust && !Object.keys(sale.parcelAdjust).length) delete sale.parcelAdjust;
    delete payment.entryMoved;
  }

  function undoConfirm(saleId, index, number) {
    const sale = findSale(saleId), payment = sale.payments[index];
    if (isEntryPayment(sale, payment)) {   // entrada (SPECS 73)
      const moved = entryTargets(sale, round2(App.finance.principalOf(payment))), list = Object.entries(moved);
      openModal(`<h2>Desfazer a entrada?</h2><p>Desfazer a entrada de <b>${money(payment.amount)}</b> do dia <b>${dateLabel(payment.date)}</b> (${esc(payment.method)}) da venda ${sale.id}? Esse valor volta a ser devido e vai para ${list.length === 1 ? `a parcela ${list[0][0]}` : `as ${list.length} parcelas em aberto`} (${list.map(([n, v]) => `parcela ${n}: + ${money(v)}`).join(' · ')}). As parcelas já pagas não mudam. O pagamento fica no histórico como "desfeito"${payment.receipt ? ' e o recibo dele é cancelado' : ''}; dá para "Refazer" depois.</p><div class="actions"><button type="button" class="secondary" data-action="close-modal">Voltar</button><button type="button" class="danger" data-action="undo-confirm" data-sale="${sale.id}" data-payment-index="${index}" data-installment="0">Desfazer a entrada</button></div>`);
      return;
    }
    openModal(`<h2>Desfazer pagamento?</h2><p>Desfazer o pagamento de <b>${money(payment.amount)}</b> do dia <b>${dateLabel(payment.date)}</b> (${esc(payment.method)}) na parcela ${number} de ${sale.id}? O saldo desta parcela aumentará <b>${money(payment.amount - Number(payment.charges || 0))}</b>${payment.charges ? ` e a multa e os juros de ${money(payment.charges)} voltam a ser devidos` : ''}.${payment.dispensed ? ' A dispensa de multa e juros dada neste pagamento também é desfeita.' : ''} O pagamento fica no histórico como "desfeito" e o recibo dele é cancelado.</p><div class="actions"><button type="button" class="secondary" data-action="installment-history" data-sale="${sale.id}" data-installment="${number}">Voltar</button><button type="button" class="danger" data-action="undo-confirm" data-sale="${sale.id}" data-payment-index="${index}" data-installment="${number}">Desfazer pagamento</button></div>`);
  }

  function undo(saleId, index, number) {
    const sale = findSale(saleId), payment = sale.payments[index];
    if (isEntryPayment(sale, payment)) moveEntry(sale, payment);   // antes de marcar: as parcelas "em aberto" são as de agora
    payment.voided = true;
    payment.voidedAt = today();
    // a dispensa de multa e juros dada neste pagamento volta junto (a parcela volta ao estado anterior)
    if (payment.dispensed && !sale.payments.some(p => p !== payment && !p.voided && p.installment === payment.installment && p.dispensed) && sale.waivers) {
      if (sale.waivers[payment.installment]) payment.undoneWaiver = sale.waivers[payment.installment];   // guardada para o "Refazer" (SPECS 71)
      delete sale.waivers[payment.installment];
    }
    recalcSale(sale);
    const receipt = App.receipts.cancelFor(payment);
    save();
    App.ui.back('receivables');
    // recibo com vários pagamentos: os outros continuam valendo e podem ganhar um recibo novo
    const others = receipt ? App.receipts.paymentsOf(receipt.number) : [];
    if (others.length) {
      openModal(`<h2>Recibo nº ${App.receipts.pad(receipt.number)} cancelado</h2><p>Esse recibo também cobria ${others.length === 1 ? 'outro pagamento, que continua valendo' : `outros ${others.length} pagamentos, que continuam valendo`}. Quer emitir um <b>recibo novo</b> (com número novo) só com ${others.length === 1 ? 'ele' : 'eles'}?</p><div class="actions"><button type="button" class="secondary" data-action="installment-history" data-sale="${saleId}" data-installment="${number}">Agora não</button><button type="button" class="primary" data-action="reissue-receipt" data-number="${receipt.number}">Emitir recibo novo</button></div>`);
      return;
    }
    if (App.ui.current === "sales" && App.sales) { App.sales.saleCard(saleId); return; }   // desfeito pela ficha da venda: a ficha reabre atualizada (SPECS 73)
    if (App.ui.current === "received" || App.ui.current === "client" || number === 0) { closeModal(); return; }   // desfeito pela lista "Recebimentos", pela tela do cliente ou pela ficha da venda: fica nela (SPECS 64, 71 e 73)
    installmentHistory(saleId, number);
  }

  // ---------- botão verde "Registrar pagamento" (topo): o cliente paga um valor e o sistema sugere a divisão ----------
  // Ordem sugerida: parcelas atrasadas primeiro (da mais antiga), depois as que vencem mais perto. Dentro de cada parcela,
  // multa e juros são quitados antes do valor da parcela.
  function visitWindow(selected, keep = {}) {
    const all = receivableItems();
    const clients = [...new Set(all.map(i => i.sale.client))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const client = selected && clients.includes(selected) ? selected : '';
    const date = keep.date || today(), method = keep.method || METHODS[0];
    const situation = client ? App.documents.situation(client, date) : null;
    const rows = !client ? [] : all.filter(i => i.sale.client === client).map(item => {
      const late = item.due < date, ch = late ? chargesFor(item.sale, item, date) : {fine: 0, interest: 0, collected: 0, owed: 0};
      return {item, sale: item.sale, number: item.number, late, ch, balance: round2(item.balance), owed: ch.owed};
    }).sort((a, b) => (b.late - a.late) || a.item.due.localeCompare(b.item.due) || a.sale.id.localeCompare(b.sale.id) || a.number - b.number);
    const label = sale => { const n = situation ? situation.purchases.findIndex(p => p.saleId === sale.id) + 1 : 0; return n ? App.documents.pill(n, sale.date) : ''; };

    const tableRows = rows.map((r, i) => `<tr data-row="${i}"><td>${label(r.sale)}</td><td>${r.sale.installments > 1 ? `parcela ${r.number} de ${r.sale.installments}` : 'à vista'}</td><td>${dateLabel(r.item.due)}${r.late ? ' <span class="badge warn">atrasada</span>' : ''}</td><td data-due="${i}"></td><td><input name="alloc${i}" type="number" min="0" step="0.01" class="alloc"></td><td>${r.late && r.owed > 0 ? `<label class="inline-check" title="O cliente paga só o valor da parcela, sem multa e juros"><input type="checkbox" name="waive${i}"> dispensar multa e juros <span class="hint">?</span></label>` : ''}</td></tr>`).join('');
    openModal(`<h2>Registrar pagamento</h2>${clients.length ? `<form id="visit-form" class="form-grid"><div class="field full"><label>Cliente <small>digite o nome para pesquisar</small></label><input name="client" list="visit-clients" autocomplete="off" placeholder="Digite o nome do cliente..." value="${esc(client)}"><datalist id="visit-clients">${clients.map(c => `<option value="${esc(c)}">`).join('')}</datalist><small id="visit-hint" class="negative" hidden></small></div>${client ? `<div class="field"><label>Valor recebido (R$) *</label><input name="amount" type="number" min="0" step="0.01" required></div><div class="field"><label>Data do pagamento *</label><input name="date" type="date" value="${date}" max="${today()}" required></div><div class="field"><label>Forma de pagamento</label><select name="method">${METHODS.map(m => `<option ${m === method ? 'selected' : ''}>${m}</option>`).join('')}</select></div><div class="field full" id="visit-table"><p class="muted">Sugestão: atrasadas primeiro. Dá para ajustar.</p><div class="table-wrap"><table><thead><tr><th>Compra</th><th>Parcela</th><th>Vencimento</th><th>Devido hoje</th><th>Aplicar (R$)</th><th></th></tr></thead><tbody>${tableRows}</tbody></table></div><p id="visit-sum" class="muted"></p></div><div class="field full motive-box" id="motive-box" hidden><label>Por que você está dispensando a multa e os juros? <small>opcional</small></label><input name="motive" placeholder="Ex.: cliente avisou antes · combinado por mensagem · cliente antigo"><small class="muted">Só você vê (não vai no recibo).</small></div><p class="negative field full" id="visit-error" hidden></p><div class="actions field full"><button type="button" class="secondary" data-action="close-modal">Cancelar</button><button class="primary">Confirmar recebimento</button></div>` : '<p class="muted full">Escolha um cliente para ver as parcelas em aberto.</p>'}</form>` : '<div class="empty">Nenhuma parcela em aberto.</div>'}`);
    const form = byId('visit-form');
    if (!form) return;
    form.elements.client.onchange = () => {
      const typed = form.elements.client.value.trim(), match = clients.find(c => c.toLowerCase() === typed.toLowerCase());
      if (match) { visitWindow(match); return; }
      const hint = byId('visit-hint');
      hint.textContent = typed ? 'Nenhum cliente com parcela em aberto com esse nome. Escolha um da lista.' : '';
      hint.hidden = !typed;
    };
    if (!client) { App.ui.groupFields(form, [{kind: 'client', title: 'Cliente', items: ['client']}]); form.elements.client.focus(); return; }
    App.ui.groupFields(form, [{kind: 'client', title: 'Cliente', items: ['client']}, {kind: 'pay', title: 'Pagamento e divisão', items: ['amount', 'date', 'method', '#visit-table', 'motive']}]);

    const f = form.elements;
    const dueOf = (r, waived) => round2(r.balance + (waived ? 0 : r.owed));
    // Divisão sugerida do valor recebido.
    const suggest = () => {
      byId('motive-box').hidden = !rows.some((r, i) => f[`waive${i}`] && f[`waive${i}`].checked);
      let left = round2(Number(f.amount.value) || 0);
      rows.forEach((r, i) => {
        const waived = !!(f[`waive${i}`] && f[`waive${i}`].checked), due = dueOf(r, waived);
        byId('visit-table').querySelector(`[data-due="${i}"]`).textContent = money(due);
        const apply = Math.min(left, due);
        f[`alloc${i}`].value = apply > 0 ? apply : '';
        left = round2(left - apply);
      });
      summary();
    };
    const summary = () => {
      const applied = round2(rows.reduce((total, r, i) => total + (Number(f[`alloc${i}`].value) || 0), 0)), amount = round2(Number(f.amount.value) || 0);
      const diff = round2(amount - applied);
      byId('visit-sum').innerHTML = `Aplicado <b>${money(applied)}</b> de <b>${money(amount)}</b> recebidos${near(diff, 0) ? ' ✓' : diff > 0 ? ` · <span class="negative">sobram ${money(diff)} sem parcela</span>` : ` · <span class="negative">faltam ${money(-diff)}</span>`}`;
    };
    form.addEventListener('input', event => {
      const name = event.target.name || '';
      if (name === 'amount' || name.startsWith('waive')) suggest();
      else if (name.startsWith('alloc')) summary();
    });
    form.elements.date.addEventListener('change', () => visitWindow(client, {date: f.date.value, method: f.method.value, amount: f.amount.value, motive: f.motive.value, waived: rows.filter((r, i) => f[`waive${i}`] && f[`waive${i}`].checked).map(r => `${r.sale.id}#${r.number}`)}));   // trocar a data não perde o que já foi marcado
    if (keep.amount) f.amount.value = keep.amount;
    if (keep.motive) f.motive.value = keep.motive;
    rows.forEach((r, i) => { if (f[`waive${i}`] && (keep.waived || []).includes(`${r.sale.id}#${r.number}`)) f[`waive${i}`].checked = true; });
    suggest();

    const showError = message => { const box = byId('visit-error'); box.textContent = message; box.hidden = false; };
    form.onsubmit = event => {
      event.preventDefault();
      const amount = round2(Number(f.amount.value) || 0), motive = f.motive.value.trim();
      if (!(amount > 0)) return showError('Digite um valor maior que zero.');
      if (f.date.value > today()) return showError('A data do pagamento não pode ser no futuro.');
      const parts = rows.map((r, i) => ({r, i, alloc: round2(Number(f[`alloc${i}`].value) || 0), waived: !!(f[`waive${i}`] && f[`waive${i}`].checked)})).filter(p => p.alloc > 0);
      const applied = round2(parts.reduce((total, p) => total + p.alloc, 0));
      if (!near(applied, amount)) return showError(`A divisão não bate: aplicado ${money(applied)} de ${money(amount)} recebidos.`);
      const early = parts.find(p => f.date.value < p.r.sale.date);
      const over = parts.find(p => p.alloc > dueOf(p.r, p.waived) + 0.004);
      if (over) return showError(`O valor aplicado na ${over.r.sale.id} (parcela ${over.r.number}) é maior que o devido (${money(dueOf(over.r, over.waived))}).`);
      if (early && !confirmEarly(f.date.value, early.r.sale)) return;   // pagamento de antes da venda: aceito com aviso (SPECS 72)
      const entries = parts.map(p => {
        const {r, alloc, waived} = p, charges = waived ? 0 : Math.min(alloc, r.owed);
        const payment = {amount: alloc, date: f.date.value, method: f.method.value, installment: r.number, ...(charges > 0 ? {charges: round2(charges)} : {})};
        if (waived) payment.dispensed = true;
        return {sale: r.sale, payment, info: {ch: r.ch, rules: chargeRules(r.sale, r.number), waived}, number: r.number};
      });
      for (const e of entries) {
        e.sale.payments = e.sale.payments || [];
        e.sale.payments.push(e.payment);
        if (e.info.waived) { e.sale.waivers = e.sale.waivers || {}; e.sale.waivers[e.number] = {fine: true, interest: true, date: today(), motive}; }
        recalcSale(e.sale);
      }
      const receipts = App.receipts.issueVisit(entries);
      save();
      closeModal();
      App.ui.back('receivables');
      App.receipts.show(receipts[0].number);
    };
  }
  App.ui.registerAction('new-payment', () => visitWindow(''));
  App.ui.registerAction('reissue-receipt', element => {
    const receipts = App.receipts.reissueRemaining(Number(element.dataset.number));
    closeModal();
    if (receipts.length) App.receipts.show(receipts[0].number);
  });

  // Botões "Receber" (data-pay="V0001" data-installment="2")
  App.ui.onClick('[data-pay]', element => paymentForm(element.dataset.pay, installmentOf(element)));
  App.ui.registerAction('installment-history', element => installmentHistory(element.dataset.sale, installmentOf(element)));
  App.ui.registerAction('undo-payment', element => undoConfirm(element.dataset.sale, Number(element.dataset.paymentIndex), installmentOf(element)));
  App.ui.registerAction('undo-confirm', element => undo(element.dataset.sale, Number(element.dataset.paymentIndex), installmentOf(element)));

  // ---------- refazer (SPECS 71 e 72) ----------
  // O recebimento desfeito volta com a mesma data, valor e forma. Se as parcelas de antes ainda estão em aberto, volta IGUAL
  // (mesmas parcelas, mesmo recibo). Se não (outra pessoa/outro pagamento já cobriu), o valor é redistribuído como no
  // "Registrar pagamento": a parcela que vence primeiro leva primeiro (multa e juros antes), juntando todas as compras do cliente.
  // Analogia: é devolver a nota ao caixa; se a gaveta de antes já está cheia, ela vai para a próxima gaveta da fila.
  const TOLERANCE = 0.05;   // centavos de arredondamento da multa e juros não travam (SPECS 72)
  const redoable = ({sale, payment}) => payment.voided && !payment.redoneAt && sale.status !== 'Cancelada';
  // Os pedaços de um mesmo recebimento (igual à tela Recebimentos): mesmo recibo, ou mesmo cliente + dia + forma.
  const redoKey = ({sale, payment}) => payment.receipt && data.settings.receiptMode !== 'each'
    ? `r${payment.receipt}` : `c|${sale.clientId || sale.client}|${payment.date}|${payment.method || ''}`;

  // true se, com estes pedaços de volta, alguma parcela (ou a venda) ficaria paga a mais.
  function overpaid(parts) {
    const was = parts.map(p => p.payment.voided);
    // entrada desfeita (SPECS 73): por um instante a entrada volta e as parcelas encolhem, para conferir; depois tudo volta como estava
    const saved = [...new Set(parts.map(p => p.sale))].map(sale => ({sale, entry: sale.entry, adjust: sale.parcelAdjust ? {...sale.parcelAdjust} : null}));
    const moves = parts.map(p => p.payment.entryMoved || null);
    parts.forEach(p => { if (p.payment.entryMoved) unmoveEntry(p.sale, p.payment); delete p.payment.voided; });
    const principal = App.finance.principalOf;
    const over = [...new Set(parts.map(p => p.sale))].some(sale => {
      const pays = App.finance.activePayments(sale);
      if (pays.reduce((total, p) => total + principal(p), 0) + (Number(sale.priorPaid) || 0) > Number(sale.total) + TOLERANCE) return true;
      if (sale.installments <= 1) return false;
      const by = pays.reduce((all, p) => { if (p.installment) all[p.installment] = (all[p.installment] || 0) + principal(p); return all; }, {});
      return installmentsFor(sale).some(i => (by[i.number] || 0) > i.value + TOLERANCE);
    });
    parts.forEach((p, i) => { p.payment.voided = was[i]; if (moves[i]) p.payment.entryMoved = moves[i]; });
    saved.forEach(({sale, entry, adjust}) => { sale.entry = entry; if (adjust) sale.parcelAdjust = adjust; else delete sale.parcelAdjust; });
    return over;
  }

  // Divide o valor do recebimento entre as parcelas em aberto do cliente, na ordem do vencimento (SPECS 72).
  function allocate(group) {
    const first = group[0], date = first.payment.date, method = first.payment.method;
    const mine = sale => (first.sale.clientId && sale.clientId === first.sale.clientId) || sale.client === first.sale.client;
    let left = round2(group.reduce((total, p) => total + Number(p.payment.amount), 0));
    const entries = [];
    receivableItems().filter(i => mine(i.sale))
      .sort((a, b) => a.due.localeCompare(b.due) || a.sale.date.localeCompare(b.sale.date) || a.sale.id.localeCompare(b.sale.id) || a.number - b.number)
      .forEach(item => {
        if (left <= 0.004) return;
        const owed = item.due < date ? chargesFor(item.sale, item, date).owed : 0;
        const apply = round2(Math.min(left, round2(item.balance + owed)));
        if (!(apply > 0)) return;
        const charges = round2(Math.min(apply, owed));
        entries.push({sale: item.sale, payment: {amount: apply, date, method, installment: item.number, ...(charges > 0 ? {charges} : {})}});
        left = round2(left - apply);
      });
    return {entries, left};
  }

  // O recibo antigo volta a valer se TODOS os pagamentos dele estão valendo de novo e ainda apontam para ele;
  // senão, os que voltaram ganham um recibo novo (um por cliente + dia).
  function receiptsAfterRedo(parts) {
    const paymentAt = ref => { const sale = data.sales.find(s => s.id === ref.saleId); return sale && sale.status !== 'Cancelada' ? sale.payments[ref.index] : null; };
    const revived = [], fresh = [];
    [...new Set(parts.map(p => p.payment.receipt).filter(Boolean))].forEach(number => {
      const receipt = App.receipts.find(number);
      const mine = parts.filter(p => p.payment.receipt === number);
      const pointing = data.sales.filter(s => s.status !== 'Cancelada').flatMap(s => (s.payments || []).filter(p => p.receipt === number));
      const lines = receipt && receipt.lines ? receipt.lines.filter(l => l.ref) : [];
      const whole = receipt && pointing.every(p => !p.voided) && lines.every(l => { const p = paymentAt(l.ref); return p && !p.voided && p.receipt === number; });
      if (whole) { if (receipt.canceled) { receipt.canceled = false; revived.push(number); } }
      else mine.forEach(p => { delete p.payment.receipt; fresh.push(p); });
    });
    const groups = fresh.reduce((all, p) => { const key = `${p.sale.client}|${p.payment.date}`; (all[key] ||= []).push(p); return all; }, {});
    const issued = Object.values(groups).flatMap(entries => App.receipts.issueVisit(entries).map(r => r.number));
    return {revived, issued};
  }

  // Refaz os recebimentos, do mais antigo para o mais novo (assim os primeiros abatem as parcelas que vencem primeiro).
  function redo(parts) {
    parts = parts.filter(redoable);
    const byKey = parts.reduce((all, p) => { (all[redoKey(p)] ||= []).push(p); return all; }, {});
    const groups = Object.values(byKey).sort((a, b) => a[0].payment.date.localeCompare(b[0].payment.date));
    const result = {back: [], moved: [], skipped: [], revived: [], issued: [], lostWaiver: false};
    groups.forEach(group => {
      const amount = round2(group.reduce((total, p) => total + Number(p.payment.amount), 0));
      const info = {date: group[0].payment.date, client: group[0].sale.client, amount};
      if (!overpaid(group)) {   // as parcelas de antes ainda cabem: volta igual
        group.forEach(({sale, payment}) => {
          if (payment.entryMoved) unmoveEntry(sale, payment);   // entrada: volta a entrada e as parcelas encolhem (SPECS 73)
          delete payment.voided; delete payment.voidedAt;
          if (payment.undoneWaiver) { sale.waivers = sale.waivers || {}; sale.waivers[payment.installment] = payment.undoneWaiver; delete payment.undoneWaiver; }
          else if (payment.dispensed && !(sale.waivers || {})[payment.installment]) result.lostWaiver = true;   // desfeito antes da 0.21.7: a dispensa não foi guardada
        });
        [...new Set(group.map(p => p.sale))].forEach(recalcSale);
        const receipts = receiptsAfterRedo(group);
        result.revived.push(...receipts.revived); result.issued.push(...receipts.issued);
        result.back.push(info);
        return;
      }
      const {entries, left} = allocate(group);   // redistribui pelas parcelas em aberto
      if (left > TOLERANCE) { result.skipped.push({...info, reason: `nessa data o cliente devia só ${money(round2(amount - left))}`}); return; }
      entries.forEach(e => { e.sale.payments.push(e.payment); recalcSale(e.sale); });
      group.forEach(p => { p.payment.redoneAt = today(); });   // o desfeito fica riscado como "Refeito em outras parcelas"
      result.issued.push(...App.receipts.issueVisit(entries).map(r => r.number));
      result.moved.push({...info, to: entries.map(e => ({saleId: e.sale.id, installment: e.payment.installment, of: e.sale.installments, amount: e.payment.amount, early: info.date < e.sale.date}))});
    });
    save();
    return result;
  }

  // Janela de confirmação do "Refazer" (um recebimento ou "todos deste mês") e, depois, para onde foi cada um.
  function redoConfirm(parts, title) {
    parts = parts.filter(redoable);
    if (!parts.length) return;
    const amount = parts.reduce((t, p) => t + Number(p.payment.amount), 0);
    const clients = new Set(parts.map(p => p.sale.client)).size;
    const list = parts.slice().sort((a, b) => a.payment.date.localeCompare(b.payment.date)).map(p => `<tr><td>${dateLabel(p.payment.date)}</td><td>${esc(p.sale.client)}</td><td>${esc(p.sale.id)}${p.payment.installment ? ` / ${p.payment.installment}` : ''}</td><td>${money(p.payment.amount)}</td><td>${esc(p.payment.method || '-')}</td></tr>`).join('');
    openModal(`<h2>${esc(title)}</h2><p>${parts.length === 1 ? 'Este pagamento volta' : `Estes <b>${parts.length}</b> pagamentos voltam`} com a mesma data, valor e forma${clients > 1 ? `, de ${clients} clientes` : ''}: <b>${money(amount)}</b> no total. Se a parcela de antes ainda estiver em aberto, volta igual; se ela já foi paga, o valor vai para as parcelas em aberto que vencem primeiro.</p><div class="table-wrap"><table><thead><tr><th>Data</th><th>Cliente</th><th>Era da venda / parcela</th><th>Valor</th><th>Forma</th></tr></thead><tbody>${list}</tbody></table></div><div class="actions"><button type="button" class="secondary" data-action="close-modal">Cancelar</button><button type="button" class="primary" id="redo-ok">Refazer</button></div>`);
    byId('redo-ok').onclick = () => {
      const r = redo(parts);
      go(App.ui.current);
      const head = i => `${dateLabel(i.date)} · ${esc(i.client)} · <b>${money(i.amount)}</b>`;
      const where = t => `${esc(t.saleId)} ${t.of > 1 ? `parcela ${t.installment}` : ''}: ${money(t.amount)}${t.early ? ' <span class="badge warn">venda de depois desta data</span>' : ''}`;
      const receipts = [...new Set([...r.revived, ...r.issued])];
      openModal(`<h2>Pronto</h2>${r.back.length ? `<p>${r.back.length === 1 ? '1 recebimento voltou igual a antes' : `${r.back.length} recebimentos voltaram iguais a antes`}.</p>` : ''}${r.moved.length ? `<p><b>Foram para outras parcelas</b> (as de antes já estavam pagas):</p><ul>${r.moved.map(m => `<li>${head(m)} → ${m.to.map(where).join(' · ')}</li>`).join('')}</ul>` : ''}${r.skipped.length ? `<p class="negative"><b>Ficaram de fora</b> (nada mudou neles):</p><ul>${r.skipped.map(s => `<li>${head(s)}: ${esc(s.reason)}</li>`).join('')}</ul>` : ''}${r.revived.length ? `<p>${r.revived.map(n => `O recibo nº ${App.receipts.pad(n)} voltou a valer`).join('; ')}.</p>` : ''}${receipts.length ? `<p>${receipts.map(n => `<button class="secondary" data-action="view-receipt" data-number="${n}">Recibo ${App.receipts.pad(n)}</button>`).join(' ')}</p>` : ''}${r.lostWaiver ? '<p class="muted">Algum desses pagamentos tinha dispensa de multa e juros, desfeita antes da versão 0.21.7: a dispensa não voltou. Se quiser, dispense de novo na parcela.</p>' : ''}<p class="muted">Se não gostar de alguma divisão, é só "Desfazer" o recebimento novo.</p><div class="actions"><button type="button" class="primary" data-action="close-modal">OK</button></div>`);
    };
  }


  App.payments = {paymentForm, installmentHistory, visitWindow, redo, redoConfirm, redoable};
})();
