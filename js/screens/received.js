// Tela "Recebimentos" (Financeiro, SPECS 64 e 66): TODOS os pagamentos recebidos, de todos os clientes, numa lista só.
// Uma linha = um pagamento de verdade (o que o cliente entregou na mão). Quando o sistema dividiu esse valor entre parcelas,
// os pedaços (gravados um por parcela, por baixo) aparecem juntos na coluna "Para onde foi" (SPECS 66).
// Filtros: mês (padrão: este mês, com setas e "Todos os meses"), pesquisa por cliente ou código da venda, forma e "Mostrar desfeitos".
// Só mostra: nada é gravado aqui, a não ser o "Desfazer" (o mesmo do histórico da parcela) e o "Refazer" (SPECS 71).
// A mesma tabela aparece na tela do cliente, só com os recebimentos dele (SPECS 71).
// Analogia: é o caderno de entradas do caixa; cada linha é uma nota que entrou, com o "troco" anotado ao lado (para onde foi cada parte).
(() => {
  const App = (window.App = window.App || {});
  const {money, esc, dateLabel, today, normalize, monthLabel, shiftMonth, sum} = App.format;
  const {data} = App.store;
  const {byId, openModal} = App.ui;

  const ALL = 'all';
  const state = {month: '', query: '', method: '', voided: false};
  let groupsByKey = {};   // os grupos da última lista desenhada (para as janelinhas do "Desfazer" e do "Refazer")

  // Pedaços (pagamentos gravados) de todas as vendas, do mais novo para o mais antigo.
  function allParts() {
    return data.sales.flatMap(sale => (sale.payments || []).map((payment, index) => ({sale, payment, index})))
      .sort((a, b) => b.payment.date.localeCompare(a.payment.date) || b.sale.id.localeCompare(a.sale.id) || b.index - a.index);
  }
  const valid = ({sale, payment}) => !payment.voided && sale.status !== 'Cancelada';
  const redoable = ({sale, payment}) => payment.voided && !payment.redoneAt && sale.status !== 'Cancelada';   // desfeito que pode voltar (SPECS 71); "redoneAt" = já refeito em outras parcelas (SPECS 72)
  // entrada de parcelado (carnê ou venda avulsa): não tem "Desfazer" (o valor sairia das Contas a receber), como na ficha do cliente
  const isEntry = ({sale, payment}) => payment.installment === 0 && (sale.installments > 1 || (sale.legacy && !sale.paidAtSale));
  function kindOf({sale, payment}) {
    if (payment.note === 'Pagamento antigo') return payment.installment && sale.installments > 1 ? `parcela ${payment.installment} de ${sale.installments} · pagamento antigo` : 'pagamento antigo';   // SPECS 68
    if (payment.installment) return `parcela ${payment.installment}${sale.installments > 1 ? ` de ${sale.installments}` : ''}`;
    return isEntry({sale, payment}) ? 'entrada' : 'à vista';
  }
  // Quem fica junto (SPECS 66): o mesmo recibo ("um recibo por visita"); sem recibo em comum, o mesmo cliente + dia + forma.
  const keyOf = ({sale, payment}) => payment.receipt && data.settings.receiptMode !== 'each'
    ? `r${payment.receipt}` : `c|${sale.clientId || sale.client}|${payment.date}|${payment.method || ''}`;
  function groupsOf(parts) {
    const map = new Map();
    parts.forEach(part => { const key = keyOf(part); if (!map.has(key)) map.set(key, {key, parts: []}); map.get(key).parts.push(part); });
    return [...map.values()].map(g => {
      g.parts.sort((a, b) => a.sale.id.localeCompare(b.sale.id) || (a.payment.installment || 0) - (b.payment.installment || 0) || a.index - b.index);   // parcela 2 antes da 3
      const first = g.parts[0], ok = g.parts.filter(valid);
      return {...g, date: first.payment.date, client: first.sale.client, method: first.payment.method || '-', ok, back: g.parts.filter(redoable),
        amount: sum(ok, p => Number(p.payment.amount)), was: sum(g.parts, p => Number(p.payment.amount))};
    });
  }

  const partLabel = part => `${esc(part.sale.id)} · ${esc(kindOf(part))} <small class="muted">(${esc(App.documents.itemsText(part.sale))})</small>`;
  const partValue = ({payment}) => `<b>${money(payment.amount)}</b>${Number(payment.charges) > 0 ? ` <small class="muted">(dos quais ${money(payment.charges)} de multa e juros)</small>` : ''}`;
  const undoButton = part => isEntry(part)
    ? `<small class="muted">${part.sale.legacy ? 'para mudar: "Ajustar recebimentos" em Vendas' : 'entrada: para mudar, edite a venda'}</small>`
    : `<button class="secondary" data-action="undo-payment" data-sale="${esc(part.sale.id)}" data-payment-index="${part.index}" data-installment="${esc(part.payment.installment)}">Desfazer</button>`;

  // Uma linha da tabela (um recebimento). inClient = na tela do cliente (sem a coluna Cliente e sem o botão "Venda").
  function lineHtml(g, inClient = false) {
    const whole = g.ok.length === g.parts.length, none = !g.ok.length;
    const voidedPart = g.parts.find(p => !valid(p));
    const status = whole ? 'Valendo' : none ? (voidedPart.sale.status === 'Cancelada' ? 'Venda cancelada' : voidedPart.payment.redoneAt ? `Refeito em outras parcelas (${dateLabel(voidedPart.payment.redoneAt)})` : `Desfeito em ${dateLabel(voidedPart.payment.voidedAt)}`) : g.parts.filter(p => !valid(p)).every(p => p.payment.redoneAt) ? 'Parte refeita em outras parcelas' : 'Parte desfeita';
    const where = g.parts.map(p => `<div class="received-part${valid(p) ? '' : ' voided-part'}">${partLabel(p)}: ${partValue(p)}</div>`).join('');
    const receipts = [...new Set(g.parts.map(p => p.payment.receipt).filter(Boolean))];
    const undo = none ? '' : g.ok.length === 1 ? undoButton(g.ok[0]) : `<button class="secondary" data-action="received-parts" data-key="${esc(g.key)}">Desfazer</button>`;
    const redo = g.back.length ? ` <button class="secondary" data-action="redo-received" data-key="${esc(g.key)}">Refazer</button>` : '';
    const value = `${money(g.amount)}${!whole && !none ? ` <small class="muted">era ${money(g.was)}</small>` : ''}`;
    return `<tr class="${none ? 'voided' : ''}"><td>${dateLabel(g.date)}</td>${inClient ? '' : `<td>${esc(g.client)}</td>`}<td class="positive"><b>${none ? money(g.was) : value}</b></td><td>${esc(g.method)}</td><td>${where}</td><td>${status}</td><td>${receipts.map(n => `<button class="secondary" data-action="view-receipt" data-number="${n}">Recibo ${App.receipts.pad(n)}</button> `).join('')}${inClient ? '' : `<button class="secondary" data-action="open-client" data-client="${esc(g.client)}">Venda</button> `}${undo}${redo}</td></tr>`;
  }
  const tableHtml = (groups, inClient = false) => `<div class="table-wrap"><table><thead><tr><th>Data</th>${inClient ? '' : '<th>Cliente</th>'}<th>Valor pago</th><th>Forma</th><th>Para onde foi</th><th>Situação</th><th></th></tr></thead><tbody>${groups.map(g => lineHtml(g, inClient)).join('')}</tbody></table></div>`;

  function render() {
    const month = state.month || today().slice(0, 7);
    const parts = allParts();
    const methods = [...new Set(parts.map(r => r.payment.method).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    const monthText = month === ALL ? 'Todos os meses' : monthLabel(month);
    byId('app').innerHTML = `<section class="panel"><div class="panel-head"><h2>Recebimentos</h2></div><div class="toolbar received-toolbar"><span class="month-step"><button type="button" class="secondary" id="received-prev" aria-label="Mês anterior"${month === ALL ? ' disabled' : ''}>‹</button><b id="received-month">${esc(monthText)}</b><button type="button" class="secondary" id="received-next" aria-label="Próximo mês"${month === ALL ? ' disabled' : ''}>›</button></span><button type="button" class="secondary" id="received-all">${month === ALL ? 'Voltar para este mês' : 'Todos os meses'}</button><input id="received-search" placeholder="Buscar cliente ou venda..." value="${esc(state.query)}"><select id="received-method" aria-label="Forma"><option value="">Todas as formas</option>${methods.map(m => `<option${m === state.method ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select><label class="inline-check"><input type="checkbox" id="received-voided"${state.voided ? ' checked' : ''}> Mostrar desfeitos</label></div><div id="received-body"></div></section>`;

    const draw = () => {
      const query = normalize(state.query);
      const matches = g => !query || normalize(`${g.client} ${g.parts.map(p => p.sale.id).join(' ')}`).includes(query);
      const inFilter = parts.filter(r => (month === ALL || r.payment.date.slice(0, 7) === month) && (!state.method || r.payment.method === state.method));
      const groups = groupsOf(inFilter.filter(r => state.voided || valid(r))).filter(matches);
      // "Refazer todos deste mês" (SPECS 71): os desfeitos do mês escolhido, com a busca e a forma escolhidas (mesmo com "Mostrar desfeitos" desmarcado)
      const backGroups = month === ALL ? [] : groupsOf(inFilter.filter(redoable)).filter(matches);
      groupsByKey = Object.fromEntries(groups.map(g => [g.key, g]));
      groupsByKey['month-back'] = {back: backGroups.flatMap(g => g.back)};
      const backCount = backGroups.length, backTotal = sum(backGroups, g => sum(g.back, p => Number(p.payment.amount)));
      const counted = groups.filter(g => g.ok.length), total = sum(counted, g => g.amount);
      const byMethod = Object.entries(counted.reduce((all, g) => { all[g.method] = (all[g.method] || 0) + g.amount; return all; }, {}))
        .sort((a, b) => b[1] - a[1]).map(([m, v]) => `${esc(m)} ${money(v)}`).join(' · ');
      const bulk = backCount ? `<p class="received-redo-all"><button type="button" class="secondary" data-action="redo-received" data-key="month-back">Refazer todos deste mês</button> <span class="muted">${backCount === 1 ? '1 recebimento desfeito' : `${backCount} recebimentos desfeitos`} em ${esc(monthText)} (${money(backTotal)})</span></p>` : '';
      byId('received-body').innerHTML = `<div class="cards"><div class="card"><span class="label">${counted.length} recebimento${counted.length === 1 ? '' : 's'}</span><div class="metric positive">${money(total)}</div></div></div>${byMethod ? `<p class="muted received-methods">${byMethod}</p>` : ''}${bulk}${groups.length
        ? tableHtml(groups)
        : `<div class="empty">Nenhum recebimento ${month === ALL ? '' : `em ${esc(monthText)}`}${state.query || state.method ? ' com esses filtros' : ''}.</div>`}`;
    };
    draw();

    const moveTo = value => { state.month = value; render(); };
    byId('received-prev').onclick = () => moveTo(shiftMonth(month, -1));
    byId('received-next').onclick = () => moveTo(shiftMonth(month, 1));
    byId('received-all').onclick = () => moveTo(month === ALL ? '' : ALL);
    byId('received-search').oninput = event => { state.query = event.target.value; draw(); };
    byId('received-method').onchange = event => { state.method = event.target.value; draw(); };
    byId('received-voided').onchange = event => { state.voided = event.target.checked; draw(); };
  }

  // Tela do cliente (SPECS 71): os recebimentos dele, de todos os meses, com os desfeitos riscados.
  function clientSection(client) {
    const parts = allParts().filter(({sale}) => (client.uid && sale.clientId === client.uid) || sale.client === client.name);
    if (!parts.length) return '';
    const groups = groupsOf(parts);
    groups.forEach(g => { groupsByKey[g.key] = g; });
    return `<section class="block client-received"><h2>Recebimentos</h2>${tableHtml(groups, true)}</section>`;
  }

  // "Desfazer" numa linha com vários pedaços: escolher qual pedaço desfazer (cada um como no histórico da parcela).
  App.ui.registerAction('received-parts', element => {
    const g = groupsByKey[element.dataset.key];
    if (!g) return;
    openModal(`<h2>Desfazer qual parte?</h2><p>${esc(g.client)} pagou <b>${money(g.amount)}</b> em ${dateLabel(g.date)} (${esc(g.method)}). Esse valor foi dividido assim; escolha a parte que quer desfazer:</p><div class="table-wrap"><table><tbody>${g.ok.map(p => `<tr><td>${partLabel(p)}</td><td>${partValue(p)}</td><td>${undoButton(p)}</td></tr>`).join('')}</tbody></table></div><div class="actions"><button type="button" class="secondary" data-action="close-modal">Fechar</button></div>`);
  });

  // "Refazer" (SPECS 71): o recebimento inteiro (todas as partes desfeitas dele) ou todos os do mês.
  App.ui.registerAction('redo-received', element => {
    const key = element.dataset.key, g = groupsByKey[key];
    if (!g || !g.back.length) return;
    App.payments.redoConfirm(g.back, key === 'month-back' ? 'Refazer todos deste mês?' : 'Refazer este recebimento?');
  });
  // "Refazer" no Histórico do cliente: acha o recebimento a que o pagamento pertence e refaz ele inteiro.
  App.ui.registerAction('redo-payment', element => {
    const part = allParts().find(p => p.sale.id === element.dataset.sale && p.index === Number(element.dataset.paymentIndex));
    if (!part || !redoable(part)) return;
    const key = keyOf(part);
    App.payments.redoConfirm(allParts().filter(p => redoable(p) && keyOf(p) === key), 'Refazer este recebimento?');
  });

  App.ui.registerScreen('received', render);
  App.received = {clientSection};
})();
