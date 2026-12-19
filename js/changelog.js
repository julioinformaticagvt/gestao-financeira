// "O que há de novo": lista de versões em linguagem simples, da mais nova para a mais antiga.
// A cada versão aprovada, acrescente uma entrada AQUI (e em version.js, na tabela do CLAUDE.md e na etiqueta do Git).
window.CHANGELOG = [
  {version: '0.21.10', name: 'Parcelas sem limite', date: '18/12/2026', items: [
    'Venda, orçamento, OS e venda avulsa aceitam qualquer número de parcelas (acima de 60 o sistema pergunta antes de salvar).',
    'Configurações → Maquininha e juros: tabela até 24x. De 13x a 24x as taxas vêm preenchidas e marcadas "estimado" (taxa de 12x + a média entre o quanto a sua tabela sobe e o mercado, 0,9 ponto por parcela); digite para usar o seu valor.',
    'Acima de 24x o sistema continua a mesma conta sozinho; o juros do carnê acima de 12x sai dessa tabela.',
    'Crédito acima de 12x mostra o aviso para conferir se a maquininha parcela tanto.'
  ]},
  {version: '0.21.9', name: 'Ficha da venda', date: '17/12/2026', items: [
    'Vendas: a coluna Forma mostra a condição completa (ex.: "Carnê · 10x de R$ 150,00 · entrada R$ 200,00").',
    'Botão "Ver" em cada venda (em Vendas e nas Compras da tela do cliente): itens, condição, parcelas com a situação de cada uma, pagamentos (com Desfazer e Refazer) e custo, taxa e lucro.',
    'A entrada agora pode ser desfeita: o valor volta para as parcelas em aberto (as já pagas não mudam); o "Refazer" volta como era.',
    'Venda avulsa: "Pagamentos que o cliente já fez" aceitam data de antes da venda, com aviso.'
  ]},
  {version: '0.21.8', name: 'Refazer sem travar', date: '17/12/2026', items: [
    '"Refazer" não trava mais: se a parcela de antes já foi paga, o valor vai para as parcelas em aberto que vencem primeiro (multa e juros antes), com recibo novo; a janela mostra para onde foi cada parte.',
    '"Refazer todos deste mês" refaz do mais antigo para o mais novo e lista só o que não tinha para onde ir.',
    'Pagamento com data de antes da venda agora é aceito, com um aviso para confirmar (Receber, Registrar pagamento e Editar pagamento).'
  ]},
  {version: '0.21.7', name: 'Refazer recebimento', date: '17/12/2026', items: [
    'Botão "Refazer" nos recebimentos desfeitos (Financeiro → Recebimentos, Histórico do cliente e tela do cliente): o pagamento volta exatamente como era, e o recibo volta a valer.',
    '"Refazer todos deste mês" em Recebimentos, com confirmação mostrando quantos são e o total.',
    'O "Refazer" não deixa pagar a mais: se a parcela já foi paga de novo, ele avisa e não muda nada.',
    'Tela do cliente: lista "Recebimentos" com Desfazer e Refazer, e botões "Registrar pagamento", "Novo orçamento" e "Nova OS" já com o cliente escolhido.'
  ]},
  {version: '0.21.6', name: 'Extrato sem páginas em branco', date: '17/12/2026', items: [
    'Extrato em PDF: a caixa "Atenção: parcela em atraso" não pula mais para outra página deixando páginas em branco; ela continua na página seguinte, sem cortar uma parcela no meio.',
    'Na conta da parcela atrasada aparece "Multa e juros já pagos" quando o cliente já pagou parte, e a conta fecha com o "Valor atualizado hoje".',
    'Porcentagens com vírgula (1,5%) no extrato e no recibo.'
  ]},
  {version: '0.21.5', name: 'Venda avulsa mais simples', date: '17/12/2026', items: [
    'Venda avulsa mais simples: cliente, o que foi vendido, data, valor total e as parcelas. Duas caixas em branco, "Em quantas parcelas foi vendida" e "Quantas parcelas faltam": você preenche a que souber e o sistema calcula a outra (as duas em branco = 1 parcela).',
    'Venda antiga: "Pagamentos que o cliente já fez" (data e valor), inclusive o do dia da venda. Com "em quantas foi vendida", cada pagamento abate a parcela mais antiga, primeiro a multa e os juros dela, e a prévia mostra quantas parcelas faltam.',
    'Saíram "Entrada", "Forma da entrada", "Data do pagamento", "Valor recebido depois" e "Distribuir por mês". Na venda de hoje fica só "Pago agora" (com recibo).',
    'As parcelas vencem todo mês no mesmo dia da 1ª (que já vem 1 mês depois da venda). Corrigida a caixa "Valor recebido depois" que aparecia repetida.'
  ]},
  {version: '0.21.4', name: 'Parcelas desde a venda', date: '17/12/2026', items: [
    'Venda avulsa de antes de hoje em mais de 1 parcela: o sistema divide o total em parcelas iguais desde a venda ("Parcelas (no total)" e "1ª parcela vence em"), e os pagamentos que o cliente já fez abatem as parcelas mais antigas, pagando primeiro a multa e os juros da parcela atrasada (de Regras de cobrança).',
    'Prévia "Como as parcelas ficaram": cada parcela com o que foi pago (e quanto disso foi multa e juros) e a situação de hoje: paga, em dia ou atrasada com os juros de hoje.',
    'Botão "Preencher com as parcelas vencidas": monta a lista com um pagamento por parcela vencida, para você só corrigir os que foram diferentes.'
  ]},
  {version: '0.21.3', name: 'Orçamento sem mexer no cadastro', date: '27/11/2026', items: [
    'Orçamento e ordem de serviço não cadastram mais o produto digitado que não está no cadastro (antes ele entrava com estoque 0 e aparecia em "estoque baixo"). Ele só é cadastrado se o orçamento virar venda.',
    'No orçamento, o item que não está no cadastro mostra o aviso "Este item não está no cadastro", para você perceber se escreveu o nome diferente.',
    'Produtos: aviso com "Ver e apagar" para os produtos que os orçamentos cadastraram sozinhos (estoque 0, nunca comprados nem vendidos). Pede backup antes de apagar.'
  ]},
  {version: '0.21.2', name: 'Recebimentos agrupados', date: '05/11/2026', items: [
    'Financeiro → Recebimentos: um pagamento por linha. Quando o cliente paga um valor e o sistema divide entre parcelas (ex.: R$ 300 = R$ 99 numa parcela + R$ 201 em outra), aparece uma linha só com o valor pago e, na coluna "Para onde foi", quanto foi para cada parcela (e quanto disso foi multa e juros).',
    '"Desfazer" num pagamento dividido abre a lista das partes para você escolher qual desfazer.'
  ]},
  {version: '0.21.1', name: 'Prazo sem juros', date: '05/11/2026', items: [
    'Venda avulsa de antes de hoje com 1 parcela: o campo da data vira "Prazo para pagar tudo (sem juros até esta data)" e aceita data antiga. Os pagamentos da lista "Recebido depois da entrada" valem contra esse prazo: até ele, sem juros; depois dele, cada pagamento paga primeiro a multa e os juros (de Financeiro → Regras de cobrança) e o resto abate a dívida.',
    'Prévia "Como a conta foi feita" na janela: quanto foi pago até o prazo, a multa, o que cada pagamento atrasado pagou de multa e juros e quanto falta hoje.',
    '"Ajustar recebimentos" ganhou "Prazo sem juros até", para pôr o prazo numa venda avulsa já lançada (pede backup antes).',
    'Juros simples, contados por dia de atraso (sem juros sobre juros), como nas parcelas do carnê.'
  ]},
  {version: '0.21.0', name: 'Recebimentos', date: '04/11/2026', items: [
    'Financeiro → Recebimentos: todos os pagamentos recebidos, de todos os clientes, numa lista só. Filtre por mês (com "Todos os meses"), cliente, venda ou forma; veja o total do mês e de cada forma; abra o recibo, a venda ou desfaça um pagamento ali mesmo.',
    'Venda avulsa de antes de hoje: bloco "Recebido depois da entrada". Digite quanto o cliente pagou depois e clique em "Distribuir por mês": o sistema divide do mês seguinte à venda até este mês, e cada pagamento conta no mês dele (caixa, relatórios e MEI). Dá para mudar as datas e os valores à mão.',
    'O campo "Já recebido antes do sistema" saiu da janela (não contava em mês nenhum). Para as vendas avulsas antigas já lançadas, use o botão "Ajustar recebimentos" em Vendas: ele redistribui o que foi recebido pelos meses, sem mudar o total nem o que falta (pede um backup antes).'
  ]},
  {version: '0.20.0', name: 'Combo de vendas', date: '04/11/2026', items: [
    'Venda e orçamento: caixinha "Combo (preço fechado)". Você escolhe os itens, diz o preço do combo (ex.: R$ 4.000) e o sistema divide entre os itens, na proporção do preço de cadastro de cada um.',
    '"Parcela combinada" no crédito e no carnê: digite o valor da parcela (ex.: 10x de R$ 450) e o sistema calcula o total e os juros sozinho.',
    'Venda avulsa também em combo: vários itens, um por linha, com um preço total.',
    'Para o cliente (recibo, orçamento em PDF e mensagens), o combo aparece com a lista dos itens e só o valor total.'
  ]},
  {version: '0.19.12', name: 'Grupos de produtos', date: '04/11/2026', items: [
    'Produtos: campo "Grupo" para juntar produtos que se substituem, de qualquer marca (ex.: "Suporte articulado preto" = o da marca A + o da marca B).',
    'Com um grupo escolhido, o produto pede só o "Mínimo do grupo" (padrão 2). O estoque baixo passa a olhar a soma do grupo: se ainda tem um de outra marca, não avisa.',
    'Filtro "Grupos" na tela de Produtos: cada grupo com o total em estoque, o mínimo e os produtos.'
  ]},
  {version: '0.19.11', name: 'Venda antiga no mês certo', date: '04/11/2026', items: [
    'Venda avulsa: numa venda com data de antes de hoje, aparece o campo "Data do pagamento" (já vem com a data da venda). O dinheiro da entrada conta no mês dessa data (caixa, relatórios e limite do MEI), e o recibo sai com ela.',
    'O campo "Entrada paga agora" passou a se chamar "Entrada / valor pago".'
  ]},
  {version: '0.19.10', name: 'Serviço descrito e catálogo sozinho', date: '30/10/2026', items: [
    'Venda, orçamento e OS: em cada serviço aparece a caixa opcional "O que foi feito" (ex.: "limpeza interna e troca da pasta térmica"). Ela sai embaixo do serviço no recibo, no orçamento em PDF, no extrato e nas mensagens.',
    'Catálogo online atualizado sozinho: ao abrir o sistema e 1 minuto depois de cada mudança, se o site estiver diferente, o sistema manda sozinho e mostra um aviso pequeno no canto. Dá para desligar em Configurações → Catálogo online ("Atualizar o catálogo sozinho").'
  ]},
  {version: '0.19.9', name: 'Escolher itens e o que foi comprado', date: '28/10/2026', items: [
    'Colar pedido: caixinha "Lançar este item" e quantidade em cada item, para não lançar de novo o que já está no estoque. A compra fica só com os itens marcados ("lançando R$ X de R$ Y").',
    'Tela "Conferir o pedido" mais simples: janela mais larga e cada item em 2 linhas.',
    'Recibo, extrato e mensagens: embaixo de cada "Compra 1", "Compra 2"..., aparece o que foi comprado, para o cliente saber do que é a conta.'
  ]},
  {version: '0.19.8', name: 'Colar pedido corrigido', date: '28/10/2026', items: [
    'Compras → Colar pedido: o pedido colado direto da página da loja volta a ser reconhecido, mesmo quando a quantidade e o preço vêm em linhas separadas.'
  ]},
  {version: '0.19.7', name: 'Venda avulsa', date: '27/10/2026', items: [
    'Vendas: "+ Conta antiga" virou "+ Venda avulsa": venda sem cadastrar produto (item usado, peça única) ou conta antiga.',
    'Entrada paga agora, com a forma de pagamento: entra no caixa de hoje e sai o recibo na hora. Se pagar tudo, a venda já nasce paga.',
    '"Já recebido antes do sistema" só aparece para vendas de antes de hoje. Para o que já foi lançado assim, o botão "Gerar recibo da entrada" transforma o valor numa entrada com recibo.',
    'Os campos de valor da janela agora mostram R$ 1.234,56.'
  ]},
  {version: '0.19.6', name: 'Conta antiga', date: '27/10/2026', items: [
    'Vendas: botão "+ Conta antiga" para lançar uma venda feita antes do sistema que o cliente ainda paga (também na ficha do cliente).',
    'É só dizer o que foi vendido (texto livre), a data, o valor total, quanto já recebeu antes e as parcelas que faltam. Não cadastra produto nem mexe no estoque.',
    'As parcelas vão para Contas a receber, com recibo, mensagem, multa e juros. O que foi recebido antes do sistema não entra no caixa nem no limite do MEI.'
  ]},
  {version: '0.19.5', name: 'Nome do PDF e correções', date: '24/10/2026', items: [
    'Salvar PDF: o arquivo do orçamento agora sai com o nome certo ("Orcamento-O0003"), e não mais como "Recibo". Vale para todos os documentos.',
    'Backup e Google Drive: um apelido ou link de loja vindo do "Colar pedido" com aspas não faz mais o arquivo ser recusado (esses itens são descartados, com aviso).',
    'Venda e orçamento: cadastrar um cliente ou produto rápido não marca mais "Repassar a taxa" sozinho.',
    'Estorno de compra com o mesmo produto em duas linhas volta o custo certo; "Marcar como completo" só vale para aquele toque; medida no fim do título (ex.: 27") não é mais confundida com código da loja.'
  ]},
  {version: '0.19.4', name: 'Categorias do catálogo', date: '24/10/2026', items: [
    'Catálogo online: 3 categorias novas, iguais às do site: PC (computador montado), Console e Acessórios (itens não essenciais, como suportes e teclas diferentes).',
    'Quem já tinha a lista de categorias salva ganha as 3 sozinha, sem perder as próprias.',
    'No "Colar pedido", cabos, suportes, carregadores e parecidos já entram na categoria Acessórios.'
  ]},
  {version: '0.19.3', name: 'Parcela com entrada e mensagem do recibo', date: '23/10/2026', items: [
    'Venda no carnê com entrada: a linha "Parcela" da comparação desconta a entrada (ex.: R$ 4.860 com entrada de R$ 405 em 11x mostra R$ 405,00).',
    'Mensagem do recibo: mostra quanto ainda falta em cada compra (ex.: "ainda falta pagar R$ 4.455,00, em 11 parcelas de R$ 405,00"), as parcelas vencidas e o total que falta. Sem dívida: "Sem valores em aberto. Obrigado!".'
  ]},
  {version: '0.19.2', name: 'Taxa e produtos a completar', date: '23/10/2026', items: [
    'Venda e orçamento: agora, por padrão, VOCÊ paga a taxa da maquininha. O cliente paga o preço à vista (ex.: 3x de R$ 100,00) e a taxa sai do seu lucro.',
    'Para o cliente pagar os juros, marque "Repassar a taxa para o cliente". No carnê ela já vem marcada (os juros do carnê são seus).',
    'Recibo, PDF do orçamento e mensagem mostram "sem juros" para o cliente.',
    'Produtos e serviços: aba "A completar" com os produtos que vieram do "Colar pedido", mostrando o que falta (preço, foto, categoria, descrição). Eles já entram no catálogo, mas só vão para o site depois de completos (preço + 1 foto, ou "Marcar como completo").',
    'Aviso na Visão geral quando há produtos a completar.'
  ]},
  {version: '0.19.1', name: 'Orçamento em PDF', date: '22/10/2026', items: [
    'Orçamentos: botão "PDF" em cada orçamento e "Salvar e gerar PDF" na janela do orçamento, para mandar ao cliente pelo WhatsApp.',
    'O PDF mostra os itens, o total, a forma de pagamento com as parcelas (ex.: "Crédito em 3x de R$ 106,12"), a validade, as observações e a sua garantia. Nunca mostra custo nem lucro.'
  ]},
  {version: '0.19.0', name: 'Compras pelo pedido', date: '22/10/2026', items: [
    'Compras: botão "Colar pedido". Copie a página do pedido da loja e cole: o sistema monta a compra com os itens, as quantidades e o custo de cada peça (frete e desconto já divididos).',
    'Vários pedidos numa colagem só: cada um vira uma compra. Pedido já lançado não entra de novo; antigos, cancelados e não pagos vêm desmarcados.',
    'O sistema reconhece os produtos que você já tem e sugere um nome simples para os novos (ex.: "SSD 240GB 530MB/s"). Com o catálogo ligado, já preenche marca, categoria e especificações.',
    'Na ficha do produto: "Comprar de novo" abre a página da loja da última compra.',
    'Só itens, valores, data e número do pedido são lidos: nome, endereço e CPF que vierem junto são descartados.'
  ]},
  {version: '0.18.0', name: 'Novo visual', date: '20/10/2026', items: [
    'Visual novo "Bancada": letra nova (Bricolage Grotesque), botões grandes e redondos, cantos arredondados e o menu numa faixa só dele.',
    'Visão geral: os 4 números em blocos de cor (verde, azul, coral e âmbar), a rosca "Produtos e serviços" com vendido e lucro de cada tipo, avisos com ícones coloridos e próximos vencimentos em cartões.',
    'Contas a receber: cada parcela num cartão, com filtros Todas, Vencidas e A vencer.',
    'Limite do MEI também no topo de Financeiro > Relatórios, com marcas nos avisos (70% e 90%) e quanto falta.',
    'Recibo e extrato com duas versões: Resumido (este mês e o próximo em destaque, o resto numa linha) e Detalhado (todas as parcelas), com data e valor bem grandes.',
    'Segunda via de qualquer recibo, a qualquer momento: a tela do cliente lista todos os recibos dele.',
    'Ordenar listas: clique no título de qualquer coluna (Vendas, Clientes, Produtos, Compras...) para ordenar; clique de novo para inverter. No celular, Contas a receber e Orçamentos, use "Ordenar por".',
    'Configurações: botão "Apagar movimentações" para começar de verdade mantendo clientes e produtos (exige backup).',
    'Venda e orçamento: o custo de cada compra aparece separado (ex.: R$ 1.000 e R$ 1.100); vem o maior, e você escolhe outro com um toque. A peça sai da compra escolhida.',
  ]},
  {version: '0.17.0', name: 'Catálogo online', date: '20/10/2026', items: [
    'Catálogo online: o botão "Mandar para o catálogo" (em Produtos) atualiza o seu catálogo na internet com um clique. Preço, custo, quantidade e clientes nunca vão para o site.',
    'No cadastro do produto e do serviço: mostrar no catálogo, categoria, marca, descrição, especificações (com "Colar ficha técnica") e até 3 fotos, escolhidas de uma vez e na ordem que você quiser (a 1ª é a capa).',
    'Configurações → Catálogo online: repositório, categorias, chave do GitHub (fica só neste aparelho), "Testar conexão" e "Ver o arquivo para conferir".',
    'Os botões "Abrir no WhatsApp" ganharam o símbolo verde do WhatsApp.',
    'Estoque mínimo: o aviso para comprar vem quando o estoque fica abaixo do mínimo (mínimo 1 = avisa quando acabar).'
  ]},
  {version: '0.16.1', name: 'Conferência', date: '20/10/2026', items: [
    'Ao escolher um nome na lista de sugestões, a lista fecha (antes podia reabrir com nomes parecidos).',
    'No orçamento e na ordem de serviço, apertar Enter numa caixa não abre mais a pergunta de fechar venda.',
    'Sincronização: se o aparelho estiver sem espaço ao baixar dados do Drive, o sistema continua funcionando normalmente.'
  ]},
  {version: '0.16.0', name: 'Parcelas, recibo e revisão', date: '19/10/2026', items: [
    'Carnê: depois de escolher a data da 1ª parcela, dá para escolher a data de cada parcela seguinte (ou "usar este dia nas seguintes").',
    'Recibo: CNPJ ou CPF reconhecido sozinho, ícones coloridos do WhatsApp e da rede social (Instagram, Facebook, TikTok, YouTube, site) e sem campos entre colchetes.',
    'Nota fiscal: a caixa ficou mais clara ("Esta venda teve nota fiscal") e o número só aparece quando ela é marcada.',
    'Fechar venda de um orçamento usa a data de hoje; cancelar essa venda devolve o orçamento para "Aprovado".',
    'Revisão geral: nomes de produto com outras maiúsculas ou acentos são reconhecidos, Enter no orçamento não fecha venda sem perguntar, período "Personalizado" correto e outras correções.'
  ]},
  {version: '0.15.1', name: 'Segurança', date: '17/10/2026', items: [
    'Revisão de segurança: arquivos de backup ou do Drive com conteúdo suspeito agora são recusados.',
    'A logo e os códigos de vendas e orçamentos ficaram protegidos contra código escondido.',
    'Nada muda no uso do dia a dia.'
  ]},
  {version: '0.15.0', name: 'Valores em reais e conforto no celular', date: '16/10/2026', items: [
    'Os campos de valor mostram R$ 1.234,56 enquanto você digita (como aplicativo de banco: digite só os números).',
    'As sugestões de nomes (cliente, produto, fornecedor, categoria) abrem logo abaixo da caixa, também no celular.',
    'No celular, o recibo e o extrato aparecem inteiros na tela, sem cortar e sem rolar para o lado.',
    'Aviso no alto quando o aparelho ainda não está sincronizado com o Google (com o botão Sincronizar agora).'
  ]},
  {version: '0.14.1', name: 'Correções gerais', date: '16/10/2026', items: [
    'Celular: as caixas das taxas da maquininha (Configurações) não passam mais da borda do cartão, e a Visão geral não fica mais mais larga que a tela.',
    'Celular pequeno: o filtro de mês das Contas a pagar e os botões da exportação (CSV) cabem na tela.',
    'Computador: o menu de cima agora cabe em telas de 1280 px (Configurações vira só a engrenagem) e, se faltar espaço, passa para uma segunda linha em vez de ficar escondido.',
    'Tamanho geral da tela: as janelas não ficam mais maiores que a tela e o botão de fechar continua visível; o PDF sai no tamanho certo.'
  ]},
  {version: '0.14.0', name: 'Fluidez', date: '16/10/2026', items: [
    'Animações em 5 níveis (0 desligado a 4 muita animação), escolhidos por você em Configurações, no alto. O nível vale só para o aparelho.',
    'Títulos das telas maiores, em negrito e com ícone (o mesmo estilo da barra de baixo do celular). A logo do topo ficou maior.',
    'O menu de cima ganhou ícones e texto em negrito. A logo do topo ficou ainda maior.',
    'Novo: dá para mostrar só a logo, sem o nome escrito, e escolher o tamanho da logo do topo (Configurações > Dados do negócio).',
    'Barra de cima fixa ao rolar a tela. Dá para escolher o tamanho do texto e dos ícones da barra e o tamanho geral da tela (para quem enxerga mal).',
    'O estado da sincronização aparece na barra de cima também no computador.',
    'Reconectar ao Google: tocar em "Reconectar" reconecta na hora, e o sistema tenta reconectar sozinho ao abrir.'
  ]},
  {version: '0.13.3', name: 'Gráficos coloridos e faixa discreta', date: '16/10/2026', items: [
    'Visão geral: "Recebimentos por forma" agora tem uma cor para cada forma de pagamento (as mesmas dos Relatórios), e "Contas a receber por mês" ficou azul.',
    'Relatórios: "Recebido no mês" ficou verde.',
    'No celular, o aviso "Os dados ficam só neste aparelho" ganhou o botão "Entendi" (some de vez) e não aparece com a sincronização ligada nem num sistema vazio.'
  ]},
  {version: '0.13.2', name: 'Reconectar sem escolher a conta', date: '16/10/2026', items: [
    'Ao reconectar ao Google, o sistema lembra qual conta você usa (só neste aparelho) e o Google não pergunta a conta de novo.'
  ]},
  {version: '0.13.1', name: 'Passe do Google na aba', date: '16/10/2026', items: [
    'No celular, puxar a tela para atualizar não pede mais para reconectar ao Google: o login continua valendo (cerca de 1 hora) enquanto o aplicativo estiver aberto.'
  ]},
  {version: '0.13.0', name: 'Sincronização', date: '16/10/2026', items: [
    'Novo: sincronizar o computador e o celular pelo seu Google Drive (opcional, vem desligado). Configurações > Sincronizar com o Google Drive, com passo a passo.',
    'Os dados vão para uma pasta privada do aplicativo no SEU Drive. O autor do sistema não recebe nada.',
    'Se os dois aparelhos mudarem, o sistema pergunta qual usar e nunca apaga nada: guarda cópias de segurança.',
    'O rodapé mostra o estado: Sincronizado, Pendente, Reconectar ou Conflito.'
  ]},
  {version: '0.12.0', name: 'Publicação', date: '14/10/2026', items: [
    'O sistema pode ser instalado como aplicativo e funciona sem internet depois da primeira abertura.',
    'Termos de uso, Privacidade e Licença dentro do sistema (Configurações > Sobre).',
    'Avisa quando há uma versão nova, sem recarregar sozinho.'
  ]},
  {version: '0.11.0', name: 'Sistema no celular', date: '14/10/2026', items: [
    'O sistema agora funciona bem no celular: barra de baixo, botão "+", tabelas em cartões e janelas em tela cheia.',
    'No computador nada mudou.',
    'Os dados ficam só no aparelho: o computador e o celular têm dados separados.'
  ]},
  {version: '0.10.0', name: 'Relatórios e rotina', date: '14/10/2026', items: [
    'Receitas do mês (comércio e serviços, com e sem nota fiscal) e Resumo do ano, com PDF e CSV.',
    'Fechamento do dia e produtos parados; margem mínima opcional.',
    'Atividades do negócio, editáveis (nada é classificado sozinho).',
    'CSV para Excel com mais listas; "Abrir no WhatsApp" e modelos de mensagem editáveis.'
  ]},
  {version: '0.9.0', name: 'Primeiro uso e ajuda', date: '14/10/2026', items: [
    'Assistente de primeira abertura (para quem usa pela primeira vez): negócio, MEI, maquininha e backup.',
    'Modo demonstração com dados de exemplo, separado dos seus dados.',
    'Telas vazias explicam o que fazer, e o cartão "Comece por aqui".',
    'Guia "Como usar" (botão ? no topo) e janela "O que há de novo".',
    'Proteção: o sistema não abre nem altera dados criados por uma versão mais nova.',
    'Aviso de espaço do navegador e de navegador sem backup automático.'
  ]},
  {version: '0.8.0', name: 'Ordem de serviço', date: '14/10/2026', items: [
    'Ordem de serviço na mesma ficha do orçamento, com andamento e histórico.',
    'Comprovante de entrada, orçamento da OS e termo de garantia em PDF.',
    'Desconto em R$ ou em % e linha de desconto no recibo.',
    'Avisos de OS parada e garantias a vencer.'
  ]},
  {version: '0.7.0', name: 'Sistema neutro, MEI e ids internos', date: '10/10/2026', items: [
    'Sistema serve para qualquer negócio (nome, CNPJ ou CPF e maquininha editáveis).',
    'Chave "Sou MEI" com os medidores de Receita e Vendas e o lembrete do DAS.',
    'Financeiro com um quadro por mês; faixa de backup e "Verificar meu último backup".'
  ]},
  {version: '0.6.0', name: 'Compras e origem do produto', date: '09/10/2026', items: [
    'Estoque mínimo padrão, compras por mês e origem do produto no histórico do cliente.'
  ]},
  {version: '0.5.3', name: 'Correções da auditoria', date: '08/10/2026', items: [
    'Proteção dos dados (duas janelas, espaço cheio, dados corrompidos) e várias correções.'
  ]},
  {version: '0.5.0', name: 'Recibo e extrato', date: '08/10/2026', items: [
    'Recibo e Extrato em PDF, tela do cliente e pagamento de visita com divisão sugerida.'
  ]},
  {version: '0.2.0', name: 'Cobrar e controlar o caixa', date: '08/10/2026', items: [
    'Multa e juros por atraso, contas a pagar, despesas fixas, CSV para o contador e avisos.'
  ]},
  {version: '0.1.0', name: 'Vender e receber', date: '07/10/2026', items: [
    'Formas de pagamento, taxa da maquininha, lucro líquido, recibo em PDF e ficha do cliente.'
  ]}
];
