# Histórico de versões

## v1.12.1 — Revisão geral: enquadramento dos personagens nas molduras

- **Pedido do autor:** "Faça uma revisão geral agora, reveja e arrume incoerências, enquadre melhor os personagens nas molduras, busque referências na net".
- **Referências usadas** (enquadramento de retrato e arte de carta):
  - Olhos perto da linha do terço de cima.
  - Pouco espaço acima da cabeça em recortes fechados. Em close, pode cortar o alto da cabeça, mas nunca o queixo.
  - Sem linhas cruzando a cabeça; espaço para o lado do olhar quando a arte deixa.
  - Foco da carta dentro da área segura, longe das bordas.
- **Auditoria** (capturas de cada personagem em cada moldura, fora do repositório):
  - Painel do jogador, fila de vez, cartas da arena e vagas da seleção.
  - As vagas da seleção (enquadradas na v0.99.1) e as cartas da arena estavam certas.
- **Painel do jogador** (`js/penxy/interface.js`):
  - Saiu `HERO_WINDOWS`, a janela fixa (318, 198, lado 444) usada em todas as cartas virgens. Ela deixava rostos na borda e mostrava a moldura da carta (o losango do topo em y≈198–215, o cristal da direita, a faixa creme e a estrela em y>648).
  - **Janela por arte** em `HERO_JANELAS`, com chave pelo arquivo da imagem (o WOHS e o Cavaleiro ULTRA trocam de carta em campo): [x, y, largura] em px da imagem.
  - Padrão `HERO_PADRAO` (385, 215, 380). A altura segue a proporção da arte no painel, `HERO_CAIXA` = 246/216.
  - `HERO_AREAS` guarda a área limpa: carta virgem x 305–765, y 215–648; Rayyb (carta antiga) 300–1240 × 230–1040; Stally (arte da arena, 609 × 1017) 170–545 × 90–500.
  - `heroWindow`/`heroArea` usam o tamanho real da imagem. A Stally saía certa por acaso com a conta de 1536 × 2048.
- **Fila de vez** (`js/penxy/art.js`, `js/penxy/interface.js`, `css/arena-theme.css`):
  - `ArenaArt.ribbon` só devolve `queueArt` quando é faixa da fila (`turn-order-v050`, `isRibbon`). Antes, a arte inteira do Dabby e as cartas dos deuses entravam como faixa e vazavam da caixa.
  - A carta sem faixa (`queueCut`) é posicionada pela janela do painel: rosto com 52% da largura da cunha e centro em 65% × 50%.
  - A carta é recortada na área limpa (`clip-path`), sem os ícones, o nome e os números impressos. A estrela da habilidade (`.q-estrela`) entra à esquerda, como nas faixas.
- **Incoerências de dados:**
  - Conferidos vida, ataque, golpes, velocidade, fôlego, ataque e descrição de cada ficha, entre o motor, o catálogo (Loja/DECK), os tributos de classe e a carta do Dabby.
  - Conferidas as cartas impressas da Petra (Lazer Descharge) e do Eletric (ficha nova do autor da v0.90.1).
  - Nenhum número de personagem mudou.
- **Versões:**
  - Com `?v=1.12.1`: `interface.js`, `art.js` e `arena-theme.css`.
  - `G.CONFIG.version` e `package.json` 1.12.1.

## v1.12.0 — Dabby Edy jogável no Multiplayer local

- **Pedido do autor:** "Deixe Babby Edy disponivel tbm no multiplayer".
- **Regra vigente** (ficha e arquivo de efeitos do autor da v1.10.0): Suporte · VODU (passivo), 350 PV, 50 ATQ (1 Pin, 1 golpe), VEL 7, FÔL 1. "Crava seu alfinete vodu em um oponente, redirecionando a ele 80% de todo o dano que receber. Sempre que o alvo marcado morrer, poderá escolher um novo oponente."
- **Perfil** (`js/penxy/profiles.js`):
  - Nova linha do Dabby com `redirect:0.8`, a carta virgem `assets/em-breve-v1100/dabby-edy-virgem.webp` e `multiplayerOnly:true`.
  - `MULTIPLAYER_ONLY=['Dabby Edy']`. `deck(characters)` continua com 31 personagens (placar, catálogo, Loja); `deck(characters,{multiplayer:true})` é o baralho da arena, com o Dabby no índice 31.
- **Motor** (`js/penxy/battle.js`):
  - `start` recusa o Dabby fora do Multiplayer local (1 Jogador, Desafio, sorteios). `recruitPool` só o traz com `s.local`.
  - VODU usa a marca da Escrita Mortal (`requestMark`/`applyMark`/`targetPrompt`/`chooseTarget`): na abertura e no começo da vez dele, sem marcado vivo, ele marca. O bot crava no rival com mais vida (dica do autor: "Bom contra oponentes com alto HP").
  - Em `hit()`: com marcado vivo, 80% do dano (depois da redução) vai para o marcado por `voduRedirect`, direto (sem escudo, esquiva ou reação), e o Dabby sofre o resto. O golpe no Dabby não para na vida que resta dele, então o dano inteiro é dividido. Execuções e a Presença do Zeneerian não passam pela linha.
  - Em `eliminate`: quando o marcado cai (por qualquer golpe), o alfinete solta e o Dabby escolhe um novo oponente na hora, depois do registro da queda. Quando o Dabby cai, o alfinete sai do marcado.
  - O lance guarda `move.vodu` (Dabby, marcado, quem bateu, dano total, parte do marcado e do Dabby, queda) e o registro diz "Dabby Edy redirecionou N de dano para X."
- **Arena** (`js/penxy/interface.js`, `js/penxy/dabby-efeitos.js`, `js/penxy/ability-icons.js`):
  - O arquivo de efeitos do autor entra na arena, adaptado às cartas SVG como o do DD-X (`arteDe`/`carregaArtes`).
  - Ataque "1 Pin" com o dano do ensaio; a marca com `Efeitos.dabby.vodu`; o redirecionamento (`redirecionar`) depois da animação do golpe; `soltar` e a queda quando o marcado cai. O marcado que cai pelo alfinete continua à vista até o VODU chegar nele.
  - `syncVodu` mantém o alfinete na carta marcada (rodada nova, Dabby fora, recarga).
  - Diálogo de alvo com o número do jogador: "Jogador N · VODU · Dabby Edy crava o alfinete em quem?".
  - Estrela do VODU enviada pelo autor (`dabby-edy-vodu.webp`) no painel e na ficha.
- **Seleção** (`js/selecao/modelo.js`, `js/selecao/tela.js`, `css/selecao.css`):
  - Novo estado `soon`: no 1 Jogador e no Desafio o Dabby fica na grade com o selo EM BREVE e "2 Jogadores", sem escolha. Ao clicar, o Líder avisa "Dabby Edy chega em breve! Por enquanto, só no Multiplayer local (2 Jogadores)." Ele não aparece como "bloqueado na coleção".
  - No Coop e no VS ele é uma faixa normal, com a arte inteira do autor na vaga (cabeça medida na arte).
  - A faixa separada "Em breve" da v1.10.0 saiu da grade: o Dabby passou a ser a última faixa.
- **Sem mudança:** Loja, DECK e catálogo (Dabby Em breve, sem preço, sem raridade e fora dos Boosters); placar e bots de fundo.
- **Correção de teste:** `check-v1111` numerava o jogador pela ordem em que cada pessoa montou o deck (sorteada); agora usa o assento da partida e escolhe a primeira opção quando aparece um diálogo de alvo.
- **Versões:**
  - Com `?v=1.12.0`: `battle.js`, `interface.js`, `profiles.js`, `ability-icons.js`, `dabby-efeitos.js` (novo na arena), `tela.js`, `modelo.js` e `selecao.css`.
  - `G.CONFIG.version` e `package.json` 1.12.0.

## v1.11.1 — Cartas de apoio de cada jogador no Multiplayer local

- **Pedido do autor:** "Arrume as cartas de apoio para cada equipe no multiplayer, porque só tem um pack de cartas de apoio disponível para usar."
- **Causa:** no 2 Jogadores Coop as duas pessoas ficam na mesma equipe, e a mão de apoios era por equipe (`s.supports.blue`). As duas dividiam 3 cartas, e o deck que o Jogador 2 montava na seleção era descartado (a equipe usava o do primeiro jogador).
- **Motor** (`js/penxy/battle.js`):
  - Numa equipe com duas pessoas, `dealDecks` dá a cada pessoa a própria mão (`s.supports[lugar]`), com o deck dela (`s.seatSupports[lugar]`). A mão da equipe fica vazia, como numa equipe só de bots.
  - Carga, uso por rodada, Lendária por partida e intervalo entre apoios já contavam por mão (`handKey`), então valem separados.
  - Novos `M.handOwner(s)` e `M.hand(s)`: a mão de quem joga agora (a própria no Coop; senão, a da equipe).
  - O registro diz "Deck do Jogador 1 (…) na mão" e "Deck do Jogador 2 (…) na mão".
- **Seleção** (`js/selecao/tela.js`): fora do 1 Jogador, cada pessoa manda o deck que montou em `apoiosLiberados[lugar]`.
- **Arena** (`js/penxy/interface.js`): `renderHand` usa `M.handOwner`. Com duas pessoas, a etiqueta da mão vira "APOIOS · JOGADOR N".
- **Sem mudança:** o VS (cada equipe com uma pessoa e a mão dela), o 1 Jogador, o desafio e as mãos dos bots.
- **Versões:**
  - Com `?v=1.11.1`: `battle.js`, `interface.js` e `tela.js`.
  - `G.CONFIG.version` e `package.json` 1.11.1.

## v1.11.0 — Multiplayer local livre e amistoso; apoios carregam +2 turnos

- **Pedidos do autor:**
  - "Aumente a contagem para +2 turnos para todos os apoios".
  - "Deixe o modo Multiplayer local com todos personagens livres porém sem ganhar nem perder pontos, e bots não jogam partidas de fundo".
- **Carga dos apoios** (`js/penxy/battle.js`): `SUPPORT_CHARGE` passou de 3/5/7/10 para 5/7/9/12. Os textos acompanham: tela DECK (`js/ui/deck.js`, regra do deck e ficha da carta) e dica da tela de carregamento (`js/ui/recarregamento.js`). O registro "Deck na mão: Bandeide (5)…" e o selo da carta já usam o valor do motor. O intervalo entre dois apoios (`SUPPORT_INTERVAL`) não mudou.
- **Multiplayer local, com 2 Jogadores Coop e VS:**
  - **Seleção** (`js/selecao/tela.js`): nos modos `mesmo` e `separados`, nenhum lugar recebe coleção (`colecao:()=>null`), então nenhum personagem tem cadeado e os bots também escolhem qualquer um. Sem coleção, o Recruta também traz qualquer personagem.
  - **Ranked** (`js/selecao/modelo.js`): `RANKED_MODES` agora é só `['solo']`.
  - **Tela de modos** (`js/selecao/modos.js`, `css/modos.css`): selo fixo "Todos livres · sem pontos" no Coop e no VS. Com Ranked marcado, aparece "Só Casual" acima dele.
  - **Motor** (`js/penxy/battle.js`):
    - `s.local` vale para duas pessoas fora do desafio.
    - Sem `leaderboardMatch`, a série não entra no placar.
    - `fila` fica sempre Casual, e o Ranked pedido não é conferido na conta.
    - O registro da série avisa "Multiplayer local: todos os personagens liberados. Partida amistosa: não vale troféus nem pontos."
  - **Estatísticas** (`js/ui/estatisticas.js`, `css/estatisticas.css`):
    - `resumo` devolve `local:true`, `botMatch:null` e `bots:[]`. Cada jogador recebe `semPontos()`, sem missões e sem rank.
    - `mostrar` não chama `guardar` (`registrarPartida`).
    - A tela troca moedas, XP e troféus pelo selo AMISTOSO e pelo aviso "Multiplayer local · sem troféus, pontos, XP nem missões".
    - `GoghosPlacar.register` recusa o resumo sem série, então os bots da partida não recebem nada e os outros não jogam a série de fundo.
- **Versões:**
  - Com `?v=1.11.0`: `battle.js`, `recarregamento.js`, `deck.js`, `estatisticas.js`, `estatisticas.css`, `tela.js`, `modelo.js`, `modos.js` e `modos.css`.
  - `G.CONFIG.version` e `package.json` 1.11.0.

## v1.10.0 — Efeitos novos do DD-X e Dabby Edy "Em breve"

- **Pedido do autor:** "Você vai atualizar os efeitos de DDX e vai adicionar esse novo personagem Dabby edymas ele será um personagem que vai aparecer como em breve." Vieram 4 imagens (carta virgem, ficha, carta pronta e arte inteira do Dabby) e 2 arquivos (`ddx-efeitos.js` e `dabby-efeitos.js`).
- **DD-X** (`js/penxy/ddx-efeitos.js`): o arquivo do autor, com o patch da arena:
  - `arteDe(card)` lê a arte do `<image>` das cartas SVG, e `carregaArtes` espera a arte carregar (até 600 ms).
  - `danos` por peixada: `null` vira respingo sem número, sem empurrão e sem estouro.
  - `compat()` liga `DdxFX.attack/cardume` (`damages`, `hits`, `onImpact` no 1º golpe e `onHit(i)` em cada golpe) ao `Efeitos.ddx`.
  - `DdxFX.version` 2.0.0.
  - A arena carrega `ddx-efeitos.js?v=1.10.0` no lugar do `ddx-fx.js?v=1.0.0`; o arquivo antigo foi mantido.
- **Arena** (`js/penxy/interface.js`): o dano no DD-X usa `Efeitos.ddx.dano` (gelatina). A derrota usa `Efeitos.ddx.derrota` (disco voador), menos quando a morte é do Oni. Ao voltar à vida, a carta reaparece pelo `FX.restore`, como nas outras.
- **Dabby Edy** (`js/ui/catalogo.js`, `EM_BREVE`). Números conferidos na carta e na ficha:
  - VEL 7, fôlego 1, ataque "1 Pin" de 50, vida 350.
  - Classe Suporte; passiva VODU, que redireciona 80%.
  - Informações "Mecânica++" e "Suporte+"; dica "Bom contra oponentes com alto HP"; dificuldade Average.
  - Sem raridade, sem preço e `emBreve:true`. `porNome` não acha o Dabby, e ele fica fora da coleção, da compra, dos Boosters, de `characters` e de `profiles`.
- **Telas:**
  - **Seleção** (`js/selecao/tela.js`, `css/selecao.css`): faixa `.sel-breve` com o selo EM BREVE, fora das escolhas; a ficha aparece ao apontar ou focar.
  - **Loja** (`js/ui/loja.js`, `css/loja.css`): ficha "Em breve" sem o botão de compra. Fica escondida com filtro de raridade, e `comprarHeroi` recusa a compra.
  - **DECK** (`js/ui/deck.js`, `css/deck.css`): ficha com tributo de Suporte, história, dica e dificuldade, sem o botão da Loja.
- **Artes novas** (`assets/em-breve-v1100/`): `dabby-edy-carta.webp`, `dabby-edy-virgem.webp`, `dabby-edy-inteira.webp` e `dabby-edy-vodu.webp` (estrela recortada da carta virgem). Nenhuma arte existente foi trocada.
- **Efeitos do Dabby** (`js/penxy/dabby-efeitos.js`): o arquivo do autor, guardado sem carregar na arena. Falta o patch SVG e a ligação ao motor, para quando o Dabby for liberado.
- **Versões:**
  - `interface.js`, `tela.js`, `selecao.css`, `catalogo.js`, `loja.js`, `loja.css`, `deck.js` e `deck.css` com `?v=1.10.0`.
  - `G.CONFIG.version` e `package.json` 1.10.0.

## v1.9.0 — Prêmio do pódio no fim da temporada

- **Pedido do autor:** "agora crie uma recompensa geneerosa para os jogadors que terminarem a temporada que estao estiverem nos podios 1 2 e 3".
- **Economia** (`js/ui/economia.js`): `PODIO` (temporada `s1`). Valores de balanceamento meus, até o autor mandar uma tabela:
  - 1º: 15.000 moedas + Ultimate Booster.
  - 2º: 10.000 moedas + Premium Booster.
  - 3º: 7.000 moedas + Premium Booster.
  - Seis cosméticos exclusivos com `podio:'s1'`, sem preço: os títulos Campeão, Vice-campeão e 3º lugar, e as molduras do Campeão (prisma dourado), de Prata (prisma) e de Bronze.
- **Conta** (`js/ui/conta.js`):
  - `entregarPodio(conta, lugar)` entrega moedas, cosméticos e um personagem novo sorteado pelo Booster (ou o preço do Booster em moedas, se a coleção dele estiver completa) e anota no histórico.
  - `statusPodio` fornece os prêmios, o prazo, o pódio final, o lugar e se dá para resgatar.
  - `gravarPodio` grava o pódio uma vez por temporada.
  - `resgatarPodio` / `GoghosConta.resgatarPodio()` permite um resgate só.
  - `podium` foi incluído na conta normalizada, e `statusCosmetico` devolve `podio` para os exclusivos.
- **Placar** (`js/ui/placar.js`):
  - `fecharTemporada()`: com a temporada do Passe encerrada, congela o `standings()` daquele momento, grava o pódio final na conta de quem joga e paga na hora os bots do pódio. `podios` nos dados dos bots impede pagar duas vezes. Chamadas simultâneas compartilham a mesma promessa.
  - `register()` e o fim da série (`js/ui/estatisticas.js`) fecham a temporada antes de somar a série nova.
- **Ranking** (`js/ui/rank.js`, `css/rank.css`):
  - O botão da temporada mostra o prazo, os prêmios, o pódio final e o resgate, e o degrau do pódio mostra a etiqueta do prêmio.
  - O painel dos prêmios (2º, 1º e 3º, como no pódio) mostra moedas, Booster, título e moldura e, depois do fim, quem ficou em cada lugar e o botão "Resgatar prêmio".
  - A revelação mostra medalha, raios, moedas contando, o personagem novo, o título e a moldura, com o botão "Equipar título e moldura".
  - Com prêmio para resgatar, o painel abre sozinho.
- **Menu** (`js/ui/cosmos_menu.js`): aviso "!" no botão Ranked com prêmio para resgatar; ao abrir, fecha a temporada que terminou.
- **Loja e DECK:** os exclusivos do pódio não aparecem na Loja. No DECK, mostram "Bloqueado · Nº lugar no pódio da Temporada 1" e o botão "Ver o Ranking".
- **Versões:** `economia.js`, `conta.js`, `placar.js`, `loja.js`, `deck.js`, `rank.js`, `rank.css`, `cosmos_menu.js` e `estatisticas.js` com `?v=1.9.0`; `G.CONFIG.version` e `package.json` 1.9.0.

## v1.8.1 — Efeitos de habilidade ajustados à carta (Jonh principalmente)

- **Pedido do autor:** "Agora você vai rever alguns efeitos das habilidades, porque algumas, como a do John principalmente, elas não estão coerentes contornando a carta corretamente, nem o desenho da guitarra está muito grande. Então tente balancear melhor e colocar conforme a carta, coerente."
- **Molde da carta** (`js/penxy/card-shape.js`): `rect(el)` devolve a moldura pintada como um DOMRect, e `clip(g, el, pad)` recorta o canvas na silhueta. Fora de uma carta desenhada, os dois caem para a caixa do elemento.
- **Jonh** (`js/penxy/john-fx.js`, JohnFX 1.1.0):
  - **Medida:** `rectOf` mede a moldura (`GoghosCardShape.bounds`) e guarda a caixa do botão em `box`.
  - **Tamanho da guitarra:** na mão, `sizeIn` = 40% da altura da moldura (46–150 px); no alvo, `sizeOn` = 50% (50–160 px). Ela cresce de uma medida para a outra no voo e na guitarrada, e encolhe ao voltar. A guitarra levantada gira para ficar na tela (`fitRaised`).
  - **Guitarra cravada:** a ponta crava em `stuck {0.4, 0.64}` e aponta para o lado livre (`freeSide`). A aura segue a silhueta (`cardPath`). Rachaduras, buraco e brasas ficam recortados na carta, tudo atrás das cartas da frente (`behind`). O selo -65% fica na borda livre (`badgeAt`).
  - **Escala:** impactos, cortes, ondas, crânio e chamas da derrota seguem a carta. As chamas e a fuligem ficam na silhueta e na faixa de vida.
  - **Arte:** `artOf` acha a arte em `<image class="card-art">` (SVG), então os fantasmas e a falha voltam a aparecer na arena.
- **Cura padrão** (`efeito-cura-v0.1.0.js`): mede a moldura; as colunas e a faixa de luz ficam dentro da silhueta e atrás das cartas da frente.
- **Moldura em vez do botão** (`caixaCarta`): `efeito-zuri-v0.1.0`, `petra-laser`, `efeito-eletric-v0.1.0`, `efeito-linix-v0.1.1`, `efeito-sam-v0.1.1`, `efeito-striker`, `fonior-fx`, `pullys-fx`, `fighter-parry` e `sarck-jumpscare`.
- **Sem mudança de regra:** atributos, dano e condições das habilidades ficam iguais; só o desenho mudou.
- **Versões:** os 13 scripts acima com `?v=1.8.1` em `arena-batalha.html`; `G.CONFIG.version` e `package.json` 1.8.1.

## v1.8.0 — Booster ULTRA e todos os boosters numa página só da Loja

- **Pedido do autor:** "Do mesmo jeito que você criou boosters dos personagens e dos apoios, cria um agora para as cartas ultra. Elas devem ser desbloqueadas para usar os personagens. O jogador que comprar o bot não precisa ter necessariamente o personagem para ter o ultra. Ele pode sim ganhar a carta ultra, porém fica bloqueado, porque ele não tem o personagem para poder usar durante a partida, entendeu? E junta todos os boosters e coloca em uma loja só, porém organizado por scroll e também é tudo em uma página só." ("bot" lido como "booster".)
- **Economia** (`js/ui/economia.js`): `ULTRAS` (Cavaleiro ULTRA com a arte `assets/ultra-v172/cavaleiro-ultra.webp` e os números da carta: 1220, 100, 3) e `BOOSTERS_ULTRA.ultra` a **4.500** moedas, valor de balanceamento meu (igual ao Premium Booster) até o autor mandar uma tabela.
- **Conta** (`js/ui/conta.js`): `ultras` e `seenUltras` na conta; `statusUltra` (na coleção, usável, falta o personagem), `statusBoosterUltra` (pendente, coleção completa, moedas), `abrirBoosterUltra` (sorteia só entre as que faltam; pacote pendente retoma sem cobrar de novo), `ultrasUsaveis` (carta + personagem), `confirmarUltra`. O histórico anota "Booster ULTRA: Cavaleiro ULTRA (bloqueada até liberar Cavaleiro)."
- **Bots** (`js/ui/placar.js`): compram o Booster ULTRA só com o personagem; `collectionOf` devolve `ultras` (só as usáveis).
- **Seleção** (`js/selecao/tela.js`): `result.ultras` por lugar (jogador: `Conta.ultrasLiberadas()`; bot: a coleção dele).
- **Motor** (`js/penxy/battle.js`): `ULTRA.card`, `s.ultraCards`, `ultraUnlocked` e `ultraLock` (exportados). Sem a carta, a opção ULTRA some e `useSkill` recusa; sem lista (laboratório e testes antigos) continua liberado. O Recruta herda a coleção de quem recrutou (`ultraOwner`).
- **Arena** (`js/penxy/interface.js`): tocar na habilidade sem a carta mostra o motivo na faixa de mensagens.
- **Loja** (`js/ui/loja.js`, `css/loja.css`): abas Personagens, **Boosters** e Cosméticos. A aba Boosters é uma página com rolagem (`.loja-rolagem`) com as seções Personagens, Apoio e ULTRA e os atalhos "Ir para" com aviso por seção; `?aba=apoio` e `?aba=ultra` abrem a seção certa. Vitrine do Booster ULTRA (pacote arco-íris, chance por carta), coleção ULTRA com cadeado, faixa "BLOQUEADA", números e o botão "Ver <personagem>". Revelação própria ("NOVA CARTA ULTRA" ou "CARTA ULTRA · BLOQUEADA (falta o Cavaleiro)", selo "ULTRA!!") e a carta voa para a vaga dela na coleção.
- **DECK** (`js/ui/deck.js`, `css/deck.css`): estado da carta ULTRA na ficha do personagem, contador "Cartas ULTRA" no inventário (4 colunas) e o Booster ULTRA na lista de pacotes esperando.
- **Correção:** o palco da Loja rolava 36 px para cima ao focar ou clicar perto da borda (já acontecia na v1.7.5); agora a rolagem do palco volta a zero.
- **Versões:** `economia.js`, `conta.js`, `placar.js`, `loja.js`, `loja.css`, `deck.js`, `deck.css`, `selecao/tela.js`, `penxy/battle.js` e `penxy/interface.js` com `?v=1.8.0`; `G.CONFIG.version` e `package.json` 1.8.0.

## v1.7.5 — Com 3 personagens ou menos em campo, os apoios param de carregar

- **Pedido do autor:** "Quando houver apenas 3 personagens no campo inteiro, 3 ou menos, as cartas de apoio não se recarregam mais."
- **Motor** (`js/penxy/battle.js`): `SUPPORT_FREEZE = 3` e `chargeFrozen(s)` (exportados); `chargeSupports` não carrega nenhuma mão quando os vivos das duas equipes somam 3 ou menos. Registro uma vez por rodada ("Só restam 3 personagens em campo: as cartas de apoio param de carregar.") e, se voltar a ter mais de 3 na mesma rodada, "4 personagens em campo de novo: as cartas de apoio voltam a carregar." O motivo da carta em carga ganha "Carga parada: 3 personagens ou menos em campo." As cartas já carregadas continuam usáveis.
- **Arena** (`js/penxy/interface.js`, `css/penxy-hud.css`): classe `support-frozen` na mão e `support-paused` nas cartas em carga (ícone cinza, selo vermelho com sinal de pausa), rótulo de acessibilidade com "carga parada" e o aviso na faixa de anúncios quando a carga para.
- **Versões:** `penxy/battle.js`, `interface.js` e `penxy-hud.css` com `?v=1.7.5`; `G.CONFIG.version` e `package.json` 1.7.5.

## v1.7.4 — Recruta traz qualquer personagem liberado, mesmo repetido

- **Pedido do autor:** "O Recruta pode recrutar qualquer um que esteja liberado na conta do bot ou do jogador. Não precisa ser único, pode estar repetido na partida."
- **Motor** (`js/penxy/battle.js`): `recruitPool` não tira mais quem está em campo; tira só os deuses (`GOD_ARTS`) e os banidos (`s.draft.bans`). A coleção continua sendo a do dono da mão (`s.recruitPools[mão]`, com a da equipe como reserva). `recruitReason`: "Recruta: nenhum personagem liberado para recrutar." ou "Recruta: todos os N personagens da sua coleção (…) estão banidos nesta partida."
- **Carta** (`js/lab/supports.js`): "Recruta um aliado aleatório entre os personagens liberados na conta de quem usa (pode repetir quem já está na partida) para lutar nesta rodada." A arte ("+1 aliado em sua equipe") continua valendo.
- **Versões:** `penxy/battle.js?v=1.7.4`, `lab/supports.js?v=1.7.4` (arena, menu e pacotes); `G.CONFIG.version` e `package.json` 1.7.4.

## v1.7.3 — O Recruta explica por que não pode ser usado

- **Pergunta do autor:** "Não tô conseguindo utilizar o Recruta. Por quê?"
- **Causa:** o Recruta só traz personagens da coleção do dono do deck (v1.7.0) fora de campo e fora dos banidos. Numa conta nova (Mike, Stally e Elish) no Casual, os bots escolhem os mesmos três (com repetição) e o grupo fica vazio. Em 4 partidas reais com conta nova, as 4 ficaram sem ninguém para recrutar; com a coleção completa, o Recruta funcionou. Sem alvo, a mão mostrava só a descrição da carta.
- **Motor** (`js/penxy/battle.js`): `recruitReason(s, dono)` com o motivo (Desafio, outra dimensão, equipe já recrutou nesta rodada, coleção toda em campo ou banida com os nomes); `supportReason` usa esse motivo para o Recruta no lugar da descrição. A regra não mudou.
- **Versões:** `penxy/battle.js?v=1.7.3`; `G.CONFIG.version` e `package.json` 1.7.3.

## v1.7.2 — Carta ULTRA do Cavaleiro (100 de ataque, velocidade 3, +15 a cada 200 PV perdidos)

- **Pedido do autor** (com a carta ULTRA em branco e impressa: velocidade 2, fôlego 0, escudo "-", CAVALEIRO, "| Scalibur", 100 Atk, 1220 Life): "O dano vai ser de 100, a cada 200 PV perdidos ele ganha +15 pontos de ataque (fazer animação de aumento de ataque coerente com a animação da carta), velocidade é 3, não 2."
- **Arte:** `assets/ultra-v172/cavaleiro-ultra.webp` (arte em branco do autor, 960×1280). Os números saem do jogo, não da imagem, então a velocidade aparece 3 (a arte impressa dizia 2).
- **Perfil** (`js/penxy/profiles.js`): `ultraForms.Cavaleiro = {face, maxHp: 1220, baseAtk: 100, speed: 3, breath: 0, cardBadge: '-', damageReduction: 0}`, ligado ao perfil como `ultraForm`; a descrição do Cavaleiro termina com "o ataque fica 100 e a velocidade 3 até o fim da rodada; a cada 200 PV perdidos, +15 de ataque".
- **Motor** (`js/penxy/battle.js`):
  - `ULTRA = {fragments: 1, bonus: 500, atk: 100, speed: 3, step: 200, gain: 15}`;
  - `profileOf` usa o `ultraForm` enquanto a carta está em ULTRA (arte, fôlego e escudo da carta);
  - `case 'ultra'`: `ultraSteps = 0`, ataque base 100, velocidade 3 e `sortQueue` na hora; a nota diz "o ataque ficou 100 e a velocidade 3"; o coletor `ultras` leva o ataque e a velocidade de antes e de depois; em seguida `ultraGrowth` conta os PV que já faltavam;
  - `ultraGrowth(s, carta)`: faixas = ⌊(vida máxima − vida) / 200⌋; só as faixas novas somam 15 cada (`ultraSteps` guarda a maior, então a cura não tira); registro e coletor `ultraGains {id, gain, before, atk, steps}`. Chamado em `hit()` depois de cada dano numa carta em ULTRA viva;
  - no fim da rodada a carta volta aos números normais, como antes.
- **Arena** (`js/penxy/interface.js`):
  - a carta do Cavaleiro troca de face (`dataset.face` = `ultra`/`cavaleiro`) e é redesenhada com `ArenaArt.card` (a aura do autor é refeita);
  - `presentUltraGains`: depois da animação do golpe, anuncia "ULTRA · Cavaleiro · +15 de ataque (115 → 130)" e toca `Efeitos.cavaleiroForca` na carta; também roda quando o ganho vem fora de um ataque (`finishMove`).
- **Efeito novo** (`js/penxy/cavaleiro-forca.js`): `Efeitos.cavaleiroForca(carta, {de, para, ganho, …})` no estilo do `cavaleiro-efeitos.js` (tinta, contorno roxo #5a2bb0, dourado): brilho no ataque impresso que conta de `de` até `para`, anéis, faíscas de quatro pontas, gotas de tinta, carimbo "+N ATK!", linha da Scalibur acesa e som (afiar + dois sinos). Respeita pausa, cancelamento e movimento reduzido.
- **Versões:** `profiles.js`, `penxy/battle.js` e `interface.js` com `?v=1.7.2`, `cavaleiro-forca.js?v=1.7.2` novo; `G.CONFIG.version` e `package.json` 1.7.2.

## v1.7.1 — Cada bot com os próprios apoios

- **Pedido do autor:** os bots da equipe aliada devem ter os próprios apoios e usá-los conforme o necessário na partida.
- **Motor** (`js/penxy/battle.js`):
  - mão por lugar: `dealDecks` dá a cada bot `s.supports[id da carta]` com o deck da conta dele (`s.seatSupports[lugar]`, que a seleção já mandava em `apoiosLiberados`); sem o deck do lugar, numa equipe só de bots vale o deck da equipe (o do Líder) e numa equipe com pessoa, 3 cartas sorteadas (no máximo 1 Lendária); `s.deckHands` lista equipes e lugares;
  - a mão da equipe (`s.supports[equipe]`) fica para quem joga; numa equipe só de bots ela fica vazia; sem bots nem pessoas (laboratório) continua como antes;
  - `handKey(s, dono)` (exportado) escolhe a mão: a do bot, se ele tiver, senão a da equipe. `supportSlot`, `supportBlocked`, `supportUses`, o intervalo entre apoios (`lastSupportTurnByTeam`) e o Recruta (`recruitPool(s, equipe, mão)`) contam por mão;
  - `chargeSupports` carrega todas as mãos; registros "Deck de Mike (azul) na mão: …" e "… carregou: pronta para usar (Mike (azul))."
- **Regras base** (`js/lab/battle.js`): `handOf(s, dono)` no lugar de `s.supports[dono.team]` em `supportTargets`, `supportReason` e `activateSupport` (sem mãos de bot, igual a antes).
- **IA** (`js/penxy/ia.js`): `chooseSupport` usa a mão do próprio bot; um bot sem mão própria numa equipe com pessoa continua sem gastar a mão de quem joga. A pontuação de necessidade é a mesma dos rivais (cura só com aliado ferido, Escudo com pouca vida, Papakill num rival abaixo de 40 PV…).
- **Seleção** (`js/selecao/tela.js`): `recrutaveis[lugar]` com a coleção de cada bot, para o Recruta dele; o motor aceita chaves de equipe e de lugar.
- **Arena:** sem mudança de código; a vez do bot aliado já passava por `chooseSupport` e o anúncio "X usou …".
- **Versões:** `lab/battle.js`, `penxy/battle.js`, `ia.js` e `selecao/tela.js` com `?v=1.7.1`; `G.CONFIG.version` e `package.json` 1.7.1.

## v1.7.0 — Deck de apoio na seleção, Recruta da coleção, Cardume 1 por rodada, stun em turnos corridos e Modo ULTRA do Cavaleiro

- **Pedidos do autor:** a Recruta só recruta personagens que o jogador (ou o bot) já tem liberados; escolher as 3 cartas de apoio logo depois de escolher o personagem, com as do deck já marcadas e podendo trocar uma, duas ou todas; o Cardume do DD-X uma vez por rodada; o Modo ULTRA do Cavaleiro com o arquivo de efeitos do autor (em teste); o atordoamento da Voadora do Stally em turnos corridos.
- **Recruta** (`js/penxy/battle.js`): `start()` aceita `recrutaveis {blue, red}` (índices do elenco) e guarda em `s.recruitPools`; `recruitPool(s, team)` filtra por essa lista (sem a lista, como antes). `supportTargets` e `applyExtraSupport` passam a equipe de quem usa a carta. Na seleção (`js/selecao/tela.js`, `begin()`), a lista sai de `st.colecoes` do dono do deck: o jogador humano da equipe, senão o Líder bot.
- **Deck de apoio na seleção** (`js/selecao/tela.js`, `css/selecao.css`):
  - `supportCollection()` lista as cartas de apoio liberadas na conta; `initialDeck()` lê o deck da conta (no máximo 1 Lendária); `deckLimit()` é o menor entre 3 e o que há para escolher;
  - `needsDeckStep(seat)`: só para o jogador, ainda sem deck escolhido, e só quando há carta fora do deck inicial; `perform` abre o passo depois da escolha do personagem (não no tempo esgotado);
  - `toggleSupport(id)` tira ou põe; Lendária nova troca a antiga ("Só 1 Lendária no deck: X saiu e Y entrou."); deck cheio avisa "O deck já tem N cartas: clique numa marcada para tirar.";
  - `chooseSupport('jogador'|'tempo')`: no tempo esgotado completa com o deck inicial e depois com a coleção; grava `decks[seat]` e anuncia "Seu deck de apoio: …";
  - painel "SEU DECK DE APOIO!", fase "CARTAS DE APOIO n/3 · clique para tirar ou pôr", selo com a ordem, "NO DECK" nas marcadas, "Do deck" nas do deck da conta, botão "Confirmar deck" ou "Falta(m) N carta(s)";
  - a mão da equipe na batalha sai de `decks[humano]` (bots: o deck do Líder); no desafio a Recruta não aparece; o deck salvo da conta não muda.
- **DD-X · Cardume:** `s.fishUsed` (zerado em `setupRound`); `options()` some com o Cardume de quem já usou na rodada. Texto da carta: "1 vez por rodada: lança quatro peixes de 70 de dano cada no mesmo alvo, com defesa separada."
- **Stally · stun em turnos corridos:** `stunTicks(s)` roda em `advance()` antes de `turnNumber++` e tira 1 de `ownTurns` de cada stun que não começou neste turno; em 0 o stun sai. `beginTurn` só bloqueia a vez ("Atordoado · faltam N turnos corridos"). A interface tira uma estrelinha por turno corrido (`stunTicks` no movimento). Textos da carta, do registro e da dica de carregamento com "3 turnos corridos".
- **Modo ULTRA do Cavaleiro** (em teste):
  - `js/penxy/cavaleiro-efeitos.js`: cópia do arquivo enviado pelo autor (`Efeitos.cavaleiro`: `ultra`, `ataque`, `aura`, `emUltra`, `remover`), carregado na arena depois de `stally-efeitos.js`;
  - motor: `ULTRA {fragments: 1, bonus: 500}`; opção "Modo ULTRA · gastar 1 Fragmento Primordial" na vez do Cavaleiro (fora do desafio e da escolha de deus); gasta 1 fragmento da equipe (volta ao monte), `ultra = true`, vida atual e máxima +500 até o fim da rodada; `hit()` não aplica a redução de 70% em carta ULTRA; ação livre (não passa a vez), como `celestial` e `protect`; registro "Modo ULTRA";
  - interface: o fragmento sai da bandeja (`.fragment-slot`) e entra na carta com `Efeitos.cavaleiro.ultra` (vida antes e depois, redução 70%); aura e selo ULTRA na carta (`syncUltra`), sem a aura da armadura; ataque com `Efeitos.cavaleiro.ataque` e o dano real do ensaio (sem número quando o golpe não entra: Parry, esquiva);
  - IA: a simulação conta a carta ULTRA sem redução; a IA clássica entra no ULTRA com metade da vida ou menos;
  - ATK continua 130 (o 100 do arquivo foi tratado como o exemplo da animação); ainda não há arte ULTRA do Cavaleiro, então a arte da carta não troca.
- **Versões:** `battle.js`, `interface.js`, `ia.js`, `profiles.js`, `selecao/tela.js`, `recarregamento.js` e `selecao.css` com `?v=1.7.0`; `cavaleiro-efeitos.js?v=1.7.0` novo na arena; `G.CONFIG.version` e `package.json` 1.7.0.

## v1.6.0 — Boosters de apoio mais caros, Passe de 15 dias e missões por tempo

- **Pedido do autor:** aumentar o custo dos Boosters de apoio e deixar as chances mais proporcionais à raridade; contagem de 15 dias do Passe; missões de moedas limitadas a 3 a cada 2 horas, com recompensa de 15 a no máximo 100 moedas, proporcional à dificuldade; 3 missões novas de XP do Passe a cada 5 horas. Os números que o pedido não trouxe (preços, chances, valores de cada missão, lista das missões novas) são escolhas de balanceamento e estão abaixo.
- **Economia** (`js/ui/economia.js`):
  - `BOOSTERS_APOIO`: Booster de Apoio 150 → **300** (o primeiro continua grátis), chances 45/35/16/4 → **60/27/10/3** (Comum/Rara/Épica/Lendária, cada raridade 2 a 3 vezes menos que a de baixo); Brilhante 400 → **800**, chances 85/15 → **90/10**. `PESOS_APOIO` (monte da arena) segue as chances do Booster de Apoio;
  - `PASSE.duracaoDias: 15` e `PASSE.rotativas` (`horas: 5`, `quantidade: 3` e 8 missões: Jogue 2 séries 40 XP, Vença 1 série 50, Série com a Unicorn 50, Seja MVP ou SVP 60, Jogue 1 série no Ranked 60, Jogue 4 séries 80, Seja MVP numa partida 80, Vença 2 séries 90);
  - `MISSOES.horas: 2`, iniciais `jogar-1`, `vencer-1`, `abates-3`, e as recompensas pela meta: Jogue 1 série 15; Jogue 2 séries, 3 abates e 1.500 de dano 30; Vença 1 série 35; MVP/SVP e Tier A 50; Jogue 4 séries 60; 8 abates e 4.000 de dano 70; Vença 3 séries 100.
- **Conta** (`js/ui/conta.js`):
  - relógio trocável (`agora`, `definirRelogio`) para as janelas e o fim do Passe; janelas pela hora do relógio (`floor(hora / duração)`), com o lote de cada janela sorteado pelo número dela (sempre o mesmo lote para a mesma janela, sem gravar nada só para mostrar);
  - **Passe:** `pass.inicio` gravado no primeiro acesso (conta de antes da v1.6.0: no primeiro acesso à versão nova); `statusPasse` devolve `termina`, `restanteMs` e `encerrado`. Encerrado, `ganharXpPasse` não soma, `contarMissoes` não conta, `resgatarMissao` e `comprarPasse` respondem `encerrado`; o que já foi alcançado continua resgatável;
  - **missões novas do Passe:** `pass.rotativas` (`janela`, `ids`, `base` com os contadores do começo da janela e `feitas`). O progresso é o quanto os contadores subiram dentro da janela; ids `r:<janela>:<missão>` no resgate. `renovarPasse` vira a janela e paga sozinho o XP das completas e não resgatadas da janela que acabou (registro "janela encerrada, paga sozinha"); roda ao ler a conta, ao contar uma série e ao resgatar;
  - **missões de moedas:** `quests.janela`; cada missão tem `feita`. A que fecha paga na hora e fica marcada até a janela virar (não entra outra no lugar); na virada entra o lote novo de 3. `statusMissoes` devolve `renovaEm`, `restanteMs`, `limite` e `feitas`; a prévia do fim da série não promete moedas de missão já paga. Contas antigas ficam com as missões e o progresso que tinham até a primeira virada.
- **Tela do Passe** (`js/ui/passe.js`, `css/passe.css`): selo "Termina em 14 d 23 h" abaixo da carteira (vermelho nos 2 últimos dias, "Temporada encerrada" no fim); aba Missões em três blocos (Missões de moedas · 3 a cada 2 h, Novas do Passe · +3 a cada 5 h, Missões da temporada), cada um com "Novas em …"; missão de moedas paga fica marcada "Concluída · paga"; com a temporada encerrada, o Premium mostra "Encerrado" e as missões param. As contagens andam com a tela aberta (a cada 15 s) e a tela inteira só é redesenhada quando uma janela vira.
- **Fim da série** (`js/ui/estatisticas.js`): as moedas de missão contam só as missões que esta série fechou; com as 3 da janela já pagas, a legenda avisa.
- **Versões:** `economia.js`, `conta.js`, `pacotes-modelo.js`, `passe.js`, `passe.css` e `estatisticas.js` com `?v=1.6.0`; `G.CONFIG.version` 1.6.0.

## v1.5.0 — Cartas de apoio carregam com o tempo

- **Pedido do autor:** as cartas de apoio carregam com o tempo (Comuns 3 turnos corridos, Raros 5, Épicos 7, Lendários 10); os jogadores não escolhem apoio na seleção, os apoios já vêm do deck; os apoios não começam carregados; a contagem não zera de uma rodada para a outra; a Lendária continua limitada a 1 por partida.
- **Motor** (`js/penxy/battle.js`):
  - `SUPPORT_CHARGE={comum:3,raro:5,epico:7,lendario:10}` e `chargeNeed(id)` (exportados);
  - `dealDecks` no começo da série: cada equipe recebe na mão as cartas do deck (`supportPools`: o deck da conta para a equipe de quem joga, o do Líder para uma equipe de bots; sem deck, 3 cartas sorteadas com no máximo 1 Lendária). Cada vaga leva `deck:true`, `charge:0`, `need` e `uses`; o registro lista o deck de cada equipe;
  - `chargeSupports` em cada turno corrido (`advance`): +1 em cada carta pronta e descarregada; ao encher, o registro diz "X carregou: pronta para usar" e o coletor `charged` anota;
  - `supportReason`: carta descarregada responde "Carregando: faltam N turnos corridos." (a IA usa o mesmo motivo); Lendária gasta responde "só pode ser usada 1 vez por partida";
  - depois de usada, a carta volta descarregada (`charge:0`); a Lendária fica `spent` até o fim da partida. Um reforço/bloqueio armado (Na Moleira, Escudo Volátil) passa para os efeitos ativos, para valer no próximo ataque enquanto a carta recarrega;
  - as mãos não mudam entre as rodadas, então a carga segue; o "1 vez por rodada" da v1.3.0 deixa de valer para as cartas do deck;
  - com o deck na mão, a carta de apoio sorteada no monte não entra ("as cartas de apoio da equipe já estão na mão e carregam com o tempo"); o sorteio continua igual, então a chance dos Fragmentos Primordiais não muda;
  - o apoio inicial da seleção (`startingSupports`) não é mais chamado no começo da série.
- **Seleção** (`js/selecao/tela.js`, `css/selecao.css`): o passo do apoio inicial não abre (nem para os bots), o painel do personagem não sugere apoio e a gema da vaga some.
- **Arena** (`js/penxy/interface.js`, `css/penxy-hud.css`, `arena-batalha.html`): selo com os turnos corridos que faltam em cada carta, a carta descarregada apagada de baixo para cima conforme carrega, rótulo de leitura com a carga, e o contador "Apoios prontos" (cartas carregadas / 3).
- **Textos:** DECK (`js/ui/deck.js`) e a dica da tela de carregamento explicam a carga.
- **Versões:** `battle.js`, `interface.js`, `penxy-hud.css`, `selecao.css`, `tela.js`, `deck.js` e `recarregamento.js` com `?v=1.5.0`; `G.CONFIG.version` 1.5.0.

## v1.4.1 — Postura do Fighter: no máximo 3 Parry seguidos

- **Regra do autor:** o Fighter só dá Parry no máximo 3 vezes seguidas; depois a postura quebra, ele toma o dano e então pode dar Parry de novo.
- **Motor** (`js/penxy/battle.js`, `fighterParries`): `PARRY_STREAK=3` (exportado). Cada Parry bem-sucedido soma 1 em `parryStreak` da carta; com 3, o golpe seguinte quebra a postura (sem d6, o dano entra, a sequência zera e o registro diz "X quebrou a postura depois de 3 Parry seguidos e sofre o golpe de Y."). Um Parry que falha no d6 zera a sequência. Vale para ataques comuns, golpes de série (cada golpe conta), área, Kick/Voadora e demais caminhos que usam o Parry. As cartas voltam novas a cada rodada, então a contagem é por rodada. Só o papel Fighter conta: o Parry do Zeneerian (tributo de deus) segue como antes.
- **Arena** (`js/penxy/interface.js`): a faixa de mensagens mostra "Postura quebrada · X fez 3 Parry seguidos e sofre o golpe!"; o novo coletor `postures` não toca a animação do Parry.
- **Texto** (`js/ui/catalogo.js`): o tributo de Parry no catálogo explica o limite de 3 seguidos.
- **Versões:** `battle.js`, `interface.js` e `catalogo.js` com `?v=1.4.1`; `G.CONFIG.version` 1.4.1.

## v1.4.0 — Stally (Voadora) e Rayyb (Soninho) pelas referências do autor

- **Referências do autor:** `Stally___Voadora.html` (efeitos da Stally, demonstração jogável e a carta nova embutida) e `rayyb-efeitos.js` (efeitos da Rayyb). Pela regra do projeto, a referência mais recente vale para o combate, a carta e a descrição.
- **Stally** (`js/penxy/profiles.js`, `js/penxy/battle.js`, `js/penxy/art.js`):
  - carta nova `assets/arena/stally.webp` (arquivo novo, igual ao embutido na referência; nenhuma arte antiga foi trocada), desenhada na face revisada (molde da Chama: o jogo apaga e escreve o ataque e a vida; velocidade, fôlego, escudo e nome já vêm impressos);
  - valores da carta: 530 de vida (antes 230), 90 de ataque (Kick), 3 de velocidade (antes 2), fôlego 4 e escudo de Parry 4 (antes 5);
  - **Voadora** (`KICK = { lands: [1, 2], bonus: 80, turns: 3 }`): o d6 rola antes do golpe; 1 ou 2 acerta com ataque + 80 e atordoa por 3 vezes do alvo; 3 a 6 erra, sem dano e sem atordoamento (antes: o golpe sempre entrava com +40 e o dado depois atordoava por dois turnos corridos). Esquiva e Parry ainda valem no acerto; alvo que cai não fica atordoado;
  - o atordoamento conta as vezes do próprio alvo (`ownTurns`), não os turnos corridos: no começo de cada vez dele, perde a vez e o contador cai (2, 1, 0); no 0 o stun sai e ele joga na vez seguinte (3 vezes perdidas). O registro diz "Atordoado · faltam N turnos";
  - descrição nova: "O segundo ataque, a Voadora, causa +80 de dano. Antes do golpe, rola o d6: com 1 ou 2 acerta e atordoa o alvo por 3 turnos dele; de 3 a 6 erra (sem dano e sem atordoamento)."
- **Rayyb** (`js/penxy/battle.js`, `js/penxy/profiles.js`):
  - Soninho 1 vez por rodada (`s.sleepUsed`, limpo na rodada nova); o resto da regra continua (na vez do adormecido, o d6: 1 ou 2 acorda e joga);
  - descrição nova: "Uma vez por rodada, faz um rival dormir. Na vez dele, o adormecido rola o d6: com 1 ou 2 acorda e joga; senão, perde a vez.";
  - ataque mantido em 90, como na carta impressa (o efeito do autor mostra 80 por padrão; a arena passa o dano real).
- **Efeitos do autor na arena:** `js/penxy/stally-efeitos.js` (chute, Voadora, stun, passaTurno) e `js/penxy/rayyb-efeitos.js` (Sleeping Pill, Soninho, dormir, tentarAcordar), com os patches da arena marcados no cabeçalho:
  - arte SVG das cartas (`arteDe`, `carregaArtes`, caixa da tela pelo `<image>` principal);
  - `signal`, `encerrar()` e `pausado()` em toda cena (para junto com a série e congela na pausa) e trava de segurança de 6 s;
  - Stally: opção `selo: false` (sem o carimbo ATORDOADO! quando o jogo diz que o alvo não ficou atordoado: Parry, esquiva ou queda).
- **Interface** (`js/penxy/interface.js`):
  - Kick e Sleeping Pill com o dano real do ensaio; Voadora com o dado do jogo no dado 3D, o dano real e o selo só com stun de verdade; Soninho com a cena do autor;
  - `syncSleepStun`: o "Zzz" e as estrelinhas com o contador ficam na camada sobre a arte (`ArenaCardEffects.artHost`) enquanto o estado existir;
  - começo da vez (`wakes` e `stunTicks`, recolhidos pelo motor): o dado de acordar (`tentarAcordar`) e a estrelinha que vai embora (`passaTurno`), depois da animação do golpe e da queda.
- Dicas novas no carregamento (Stally e Rayyb). Chaves `?v=1.4.0` em `battle.js`, `profiles.js`, `art.js`, `interface.js`, `recarregamento.js` e nos dois efeitos novos; versão 1.4.0.

## v1.3.0 — Deck de apoios: 3 cartas escolhidas no DECK

- **Pedido do autor:** as cartas de apoio são escolhidas antes, na área DECK; o jogador escolhe 3 das que possui e, na partida, só elas saem; cada uma pode ser usada 1 vez por rodada; as Lendárias, 1 vez por partida; o deck não pode ter 2 ou mais Lendárias.
- **Conta** (`js/ui/conta.js`):
  - campo novo `supportDeck` (até 3 cartas, sem repetir, só cartas da coleção com efeito; a Máscara, ainda sem efeito, fica fora); `DECK_APOIOS=3`, `MAX_LENDARIAS=1`;
  - conta nova: as duas iniciais (Bandeide e Na Moleira); carta nova com vaga entra sozinha;
  - conta antiga: o deck sai do monte antigo (`supportsOff` deixa de existir): o apoio preferido primeiro, depois as cartas mais raras (Lendária, Épica, Rara, Comum), com 1 Lendária só;
  - `trocarApoioDeck(conta,entra,sai)` / `GoghosConta.trocarApoio(entra,sai)`: recusa carta bloqueada (`locked`), troca com carta fora do deck (`no-deck`/`fora`), deck cheio sem dizer quem sai (`cheio`) e a 2ª Lendária (`lendaria`); se a preferida sai, a preferência é limpa;
  - o apoio inicial preferido precisa estar no deck; `usarApoio` (antigo "pôr/tirar do monte") continua por compatibilidade, mas não deixa o deck com menos cartas.
- **Partida** (`js/penxy/battle.js`, `js/selecao/tela.js`):
  - o monte de cada equipe tem só as cartas do deck (mais os Fragmentos Primordiais); equipe com pessoa usa o deck da conta; equipe só de bots, o deck do Líder bot; cada bot sugere o apoio inicial do próprio deck;
  - `s.supportUses[equipe]` guarda as cartas usadas na rodada e as Lendárias usadas na partida; a rodada nova limpa só as da rodada;
  - carta usada na rodada, Lendária já usada ou carta que já está na mão não pode ser usada nem entra de novo; se o monte sortear uma delas, a equipe não recebe carta nova naquele reset e o registro diz por quê (os pesos do sorteio não mudam);
  - `supportReason` explica o bloqueio ("Esta carta já foi usada nesta rodada: volta na próxima." / "Carta Lendária: só pode ser usada 1 vez por partida."), e a IA respeita o mesmo motivo.
- **DECK** (`js/ui/deck.js`, `css/deck.css`): aba Cartas de apoio com a faixa **"Seu deck"** (3 vagas, "Máx. 1 Lendária") embaixo da ficha; selo DECK nas cartas escolhidas; filtros Todas / No deck / Fora do deck / Bloqueadas; troca em dois cliques (as cartas que podem entrar ou sair pulsam; Esc ou "Cancelar troca" desfaz).
- **Textos:** a mão de apoios diz "1 vez por rodada" ou "Lendária: 1 vez por partida"; dica nova no carregamento.
- Chaves `?v=1.3.0` em `conta.js`, `placar.js`, `deck.js`, `deck.css`, `selecao/tela.js`, `penxy/battle.js`, `penxy/interface.js` e `recarregamento.js`; versão 1.3.0.

## v1.2.1 — Ranked liberado com 1.200 troféus

- **Requisito do Ranked** (pedido do autor; `js/ui/economia.js` → `RANKED`, `js/ui/conta.js`):
  - o Ranked libera com **pelo menos 1.200 troféus** (antes, acima de 1.750, ou seja, 1.751) e os mesmos 7 personagens, os dois ao mesmo tempo;
  - a configuração passa de `trofeusAcimaDe:1750` para `trofeus:1200` (com 1.200 já libera; com 1.199, não);
  - a tela de modos mostra "Troféus: x/1.200", o DECK mostra "Troféus: x / 1.200" e a dica do Ranking diz "Ranked a partir de 1.200 troféus e 7 personagens"; o LEIA-ME do ZIP também;
  - os bots seguem a mesma regra (entram no Ranked e são sorteados para ele com 1.200 troféus).
- Chaves `?v=1.2.1` em `economia.js`, `conta.js`, `rank.js` e `modos.js`; versão 1.2.1.

## v1.2.0 — Ranks do Ranked: Madeira, Ferro, Prata, Ouro, Rubi, Daly Master 1 e Daly Master 2

- **Emblemas** (`assets/ranked-v120/*.svg`, gerados por `scripts/gerar-emblemas-ranked.py`; prévia em `previa.webp`):
  - seguem a referência do autor (moedas → pedras com moldura → pedras com asas), desenhados no estilo do jogo: contorno preto grosso, cores chapadas, sombra preta deslocada, brilhos brancos em diagonal e formas angulosas;
  - **Madeira**, **Ferro** (rebites), **Prata** (crista e cravos de diamante) e **Ouro** (coroa) são moedas com a pedra em losango da Dalycoin; **Rubi** tem moldura de ouro em losango, rubi lapidado e espinhos; **Daly Master 1** tem moldura hexagonal, asas angulosas, pedra violeta e placa com 1 estrela; **Daly Master 2** tem estrela de 8 pontas, coroa, asas de cristal em arco-íris, pedra prismática e placa com 2 estrelas.
- **Regras** (`js/ui/economia.js` → `RANKS`, `js/ui/conta.js`):
  - pontos mínimos: Madeira 0 · Ferro 150 · Prata 350 · Ouro 600 · Rubi 900 · Daly Master 1 1.300 · Daly Master 2 1.800;
  - só a série Ranked mexe nos pontos: vitória +30 (MVP +5), derrota −20 (o SVP perde 5 a menos); nunca abaixo de 0; o rank sobe e cai com os pontos;
  - a conta ganha `rankedPoints` (conta antiga começa em 0, Madeira); o histórico registra "+30 pontos de Ranked (subiu para Ferro)";
  - os bots ganham e perdem pontos nas séries Ranked (jogadas ou de fundo);
  - os pontos e os patamares são balanceamento (não vieram de tabela do autor).
- **Telas (computador):**
  - **Ranking:** coluna Rank em cada linha; o seu emblema ao lado do título abre a escada dos 7 ranks (o atual brilha, os próximos ficam apagados), com a barra até o próximo e a regra dos pontos; a ficha do bot mostra o rank e os pontos;
  - **Escolha do modo:** o botão Ranked mostra o seu emblema e "Rank · pontos";
  - **Fim da série Ranked:** prêmio novo com o emblema, os pontos ganhos ou perdidos e "Subiu para…", "Caiu para…" ou "Rank · pontos";
  - **DECK, aba Inventário:** com o Ranked liberado, mostra o emblema, o rank e quanto falta para o próximo.
  - O celular não muda.
- O ZIP da batalha leva os 7 emblemas. Chaves `?v=1.2.0` nos arquivos alterados; versão 1.2.0.

## v1.1.1 — Moedas por missões aleatórias, Casual com 2 vitórias e Menu direto do fim da partida

- **Botão Menu do fim da partida vai direto ao menu** (`arena-batalha.html`, `vitoria.html`, `js/ui/menu_shell.js`):
  - o Menu da tela de estatísticas e o da comemoração abrem `index.html?menu=1&volta=1`;
  - com `volta=1`, o menu monta na hora, sem a abertura, e o endereço volta a `?menu=1` (recarregar passa pela abertura de novo);
  - abrir o jogo continua passando pela abertura obrigatória. No ZIP, os links continuam levando à batalha.
- **Casual com 2 vitórias** (`js/penxy/battle.js`, regra do autor):
  - no Casual, vence a primeira equipe com 2 pontos (melhor de 3). O Ranked continua com 3 e o desafio de Zeneerian com 1 contra 3;
  - o placar mostra "PRIMEIRO A 2 VITÓRIAS" (ou 3 no Ranked), e o registro, a ajuda e a dica da tela de carregamento dizem a regra;
  - a comemoração mostra o placar real da série (2 no Casual, 3 no Ranked).
- **Série sem moedas; moedas pelas missões aleatórias** (`js/ui/economia.js` → `MISSOES`, `js/ui/conta.js`):
  - a série não dá mais moedas, nem o bônus de moedas do Ranked. XP e troféus continuam como antes;
  - quem joga tem **3 missões ao mesmo tempo**, sorteadas de uma lista de 10: Jogue 2 séries (40) · Jogue 4 séries (80) · Vença 1 série (40) · Vença 3 séries (100) · Faça 3 abates (50) · Faça 8 abates (100) · Cause 1.500 de dano (50) · Cause 4.000 de dano (100) · Seja MVP ou SVP de uma série (60) · Termine uma série com Tier A ou melhor (60);
  - cada série soma no progresso. A missão que fecha **paga as moedas na hora** (no histórico: "Missão concluída") e dá lugar a outra sorteada entre as que não estão ativas. A conta nova começa com Jogue 2 séries, Vença 1 série e Faça 3 abates;
  - **tela de estatísticas:** a linha de moedas mostra as moedas das missões que a série completou, com a legenda "Missão: …" (ou a missão mais perto de fechar, com o progresso);
  - **Passe, aba Missões:** as 3 missões de moedas aparecem em cima (valor, texto e barra, sem botão, porque pagam sozinhas); as missões do Passe ficam logo abaixo, um pouco mais baixas;
  - **bots:** a série também não dá moedas a eles; em cada série, cada uma das 3 vagas tem 35% de chance de fechar uma missão sorteada (cerca de 70 moedas por série, em média);
  - os valores das missões e a chance dos bots são balanceamento (não vieram de tabela do autor): cerca de 60 moedas por série para quem joga.
- Chaves `?v=1.1.1` nos arquivos alterados (incluindo o `menu_shell.js`, que não tinha chave); versão 1.1.1.

## v1.1.0 — Passe da Temporada 1 (Unicorn), menu repaginado e tabela de troféus do autor

- **Passe da Temporada 1 — "Sonho de Unicórnio"** (`js/ui/passe.js`, `css/passe.css`; regras em `js/ui/economia.js` e `js/ui/conta.js`):
  - abre pelo botão **S1** do menu no computador. A tela é própria do jogo (inspirada na referência, sem copiar): céu de algodão-doce, arte inteira da Unicorn com halo de arco-íris, trilha horizontal de 30 níveis com a fileira **Premium** em cima e a **Grátis** embaixo, régua de progresso, selo de nível, barra de XP, abas **Recompensas** e **Missões**, carteira, setas, roda do mouse, arrasto e teclado;
  - **30 níveis, 80 XP por nível** (2.320 XP até o 30). O XP de cada partida (o mesmo do perfil) sobe o Passe; as **8 missões** somam mais 850 XP (jogar 5 e 15 séries, vencer 3 e 10, ser MVP/SVP 1 vez, MVP 5 vezes, 3 séries com a Unicorn, 3 séries no Ranked);
  - **Premium: 2.400 moedas**, compra com confirmação (dois cliques), cobrada uma vez (número de pedido). A **Unicorn chega na hora** com uma revelação (raios e confete), e os níveis já alcançados da trilha Premium ficam liberados;
  - **trilha Grátis:** 1.600 moedas, título Sonhador, Moldura de Nuvem e as cartas Brisa, Escudo Volátil e Papakill;
  - **trilha Premium:** Unicorn (nível 1), 4.060 moedas, títulos Arco-Íris Noturno e Guardião do Unicórnio, Moldura Algodão-Doce, Moldura Arco-Íris (nível 30) e as cartas Sortudo, Recruta e Uma mãozinha;
  - os 6 cosméticos do Passe são exclusivos (não aparecem à venda). Carta ou personagem que já era seu vira moedas (a Unicorn repetida vale 1.500);
  - "Resgatar tudo", aviso de recompensas pendentes no botão S1 e nas abas, sons sintetizados, Esc fecha e o foco fica preso na tela.
- **Unicorn só pelo Passe pago:**
  - continua **Rara** (lista do autor), mas sai da compra direta da Loja: a vitrine mostra "PASSE S1" e a ficha leva ao Passe;
  - não cai em nenhum Booster de personagem, e a coleção completa de um Booster não conta com ela;
  - os bots nunca a compram (o Passe é só de quem joga);
  - na seleção, a carta bloqueada diz "exclusiva do Passe S1"; no DECK, a ficha leva ao Passe.
- **Tabela de troféus do autor** (troféus ganhos e perdidos por série):
  - Iniciante (0–149) +30/−2 · Lutador (150–299) +28/−10 · Habilidoso (300–599) +24/−18 · Pro (600–1199) +18/−24 · Mestre (1200–2399) +10/−28 · Intocável (2400+) +2/−30. No limite vale o patamar de cima (150 já é Lutador);
  - **MVP +15%** (o melhor desempenho da equipe vencedora ganha 15% a mais) e **SVP +5%** (o melhor da equipe derrotada perde 5% a menos);
  - **Ranked +35%** no ganho e na perda;
  - os troféus não dependem mais do desempenho, e o teto de troféus do Casual (1.751) saiu, porque a tabela já freia a subida;
  - a tela de estatísticas mostra o patamar, o selo **MVP** (dourado) ou **SVP** (prata) e os bônus aplicados. Os bots usam a mesma tabela, com os próprios troféus.
- **Menu principal repaginado, só no computador** (`js/ui/cosmos_menu.js`, `css/menu-v110.css`; no celular, em retrato ou paisagem, o menu continua exatamente como na v1.0.1):
  - perfil com avatar, apelido, nível e barra de XP; pílula de troféus com o patamar;
  - botão S1 virou o atalho do Passe, com a placa "Sonho de Unicórnio", a barra do nível e o aviso de pendentes;
  - novo atalho **Personagens** (abre o DECK na aba de personagens, com a contagem N/29); Loja com aviso de Booster grátis ou pendente; Deck abre nos apoios;
  - painel do personagem com novo degradê, raios e pontos, e um filete de arco-íris no divisor.
- Chaves `?v=1.1.0` nos arquivos alterados; versão 1.1.0.

## v1.0.1 — Raridades do autor, Booster de Apoio balanceado e personagem repetido no Casual

- **Raridades dos personagens** (lista do autor, `js/ui/economia.js`):
  - **Inicial** (nova raridade, sem preço e fora dos Boosters): Mike, Stally e Elish.
  - **Raro:** DD-X, Eletric e Unicorn.
  - **Épico:** Striker e Jonh.
  - **Mítico:** Endrik, Barn, Chama, Fonior, Sheriff e Draktar.
  - **Lendário:** P.ULLYS, Rayyb, Sam, Linix, Cavaleiro, Petra, Rayvilin, Nully, Z-Zus, Dashow Only, Sarck e Penxy.
  - **Secreto:** Zuri, Daztirry e Vaglar.
  - Os preços seguem a raridade (Raro 1.500 … Secreto 30.000).
  - Nenhum personagem ficou Comum, então o filtro Comum sai da Loja e do DECK. O Basic Booster (65/30/5) passa a sortear Raro 86% e Épico 14%, e a loja mostra essas chances.
- **Booster de Apoio balanceado:**
  - **Antes:** pesos 55/26/14/5, redistribuídos só entre as raridades com carta bloqueada. Como as duas Comuns já vêm na conta e 4 das 7 cartas restantes são Lendárias, a conta nova via 11% de Lendária no de Apoio e 26% no Brilhante. Depois de 3 ou 4 pacotes só sobravam Lendárias (100%).
  - **Agora:** as chances são fixas. Booster de Apoio: Comum 45, Raro 35, Épico 16, Lendário 4. Brilhante: Épico 85, Lendário 15.
  - Quando a raridade sorteada já está completa, vem uma **carta repetida**, que devolve moedas: Comum 40, Raro 60, Épico 120, Lendário 200. A loja marca essa raridade como "repetida +N", e a abertura mostra "REPETIDA · +N moedas".
  - O primeiro pacote, grátis, sempre traz carta nova.
  - Em 10 Boosters de Apoio saem em média 0,45 Lendária; antes saíam as 4.
- **Seleção — personagem repetido:**
  - **Casual:** quem joga pode escolher um personagem que outro lugar já escolheu. A carta continua clicável, com a marca ESCOLHIDO. Os bots e a escolha automática do tempo esgotado continuam preferindo personagens livres.
  - **Ranked:** ninguém repete. Um bot cuja coleção não tem mais personagem livre joga, só naquela partida, com um personagem livre de fora dela. Quem joga só repete se a coleção inteira dele já tiver sido escolhida, para a seleção não travar.
  - A Penxy nunca se repete.
- Chaves `?v=1.0.1` nos arquivos alterados; versão 1.0.1.

## v1.0.0 — Conta, Loja, DECK, Casual e Ranked, bots com conta própria e tributos sincronizados

- **Conta central** (`js/ui/conta.js`) e **economia central** (`js/ui/economia.js`, só leitura):
  - perfil `goghos.sanctuary.v1` com versão dos dados (`dataVersion: 1`, `reset: 'v1.0.0'`): moedas, XP, troféus, partidas, vitórias, derrotas, personagens, cartas de apoio, cosméticos (comprados e equipados), monte de apoios, Boosters pendentes, histórico e pedidos já processados;
  - **reset único**: perfil sem a versão nova recomeça uma vez com 0 moedas, 0 troféus, Mike, Stally e Elish, Bandeide e Na Moleira (o Escudo Volátil deixou de ser inicial). Preferências (som, movimento, apelido) ficam em outras chaves e não são apagadas. Recarregar, abrir de novo e jogar não repetem o reset;
  - compras dentro de uma trava (`navigator.locks` quando existe), com saldo conferido antes de cobrar, nada cobrado se a gravação falhar e número de pedido: o mesmo pedido nunca cobra duas vezes;
  - as regras são funções sobre uma conta qualquer; as contas dos bots usam as mesmas.
- **Economia (antes → agora)**, tudo em `js/ui/economia.js`:
  - personagens (novo, tabela do autor): Comum 700, Raro 1.500, Épico 3.500, Mítico 6.500, Lendário 12.500, Secreto 30.000;
  - Boosters de personagem (novo, tabela do autor): Basic 1.000 (Comum 65 %, Raro 30 %, Épico 5 %), Premium 4.500 (Raro 40 %, Épico 35 %, Mítico 20 %, Lendário 5 %), Ultimate 10.000 (Épico 45 %, Mítico 30 %, Lendário 22 %, Secreto 3 %). Só sorteiam personagens bloqueados; as chances se redistribuem entre as raridades que ainda têm personagem;
  - Boosters de apoio: Apoio 100 → 150 (o primeiro continua grátis); Brilhante 250 → 400;
  - cosméticos: não existiam à venda; o catálogo novo vai de 900 a 7.500 (Vigilante e a Moldura Clássica são grátis e iniciais);
  - recompensa por partida (D = desempenho de 0 a 100):
    - até a v0.99.13: vitória 60 + 0,9·D moedas, 25 + 0,45·D XP, +(20 + D/5) troféus; derrota 20 + 0,5·D moedas, 5 + 0,2·D XP, −(45 − D/3) troféus;
    - Casual: vitória 45 + 0,6·D moedas, +(30 + D/4) troféus; derrota 15 + 0,35·D moedas, −max(2, 12 − D/10) troféus; teto de 1.751 troféus no Casual;
    - Ranked: moedas do Casual × 1,25; vitória +(20 + D/5); derrota −(34 − D/5);
    - XP igual nas duas filas. Com D = 50: vitória Casual +75 moedas (antes +105), derrota Casual +33 (antes +45).
- **Loja no menu principal** (`js/ui/loja.js`, `css/loja.css`, `js/ui/catalogo.js`): abas Personagens (filtros por raridade e situação, ficha com classe, habilidade e atributos da mesma ficha do combate, compra direta), Boosters de personagens (abertura animada; o personagem entra na coleção na compra e a revelação pendente volta sem cobrar), Boosters de apoio e Cosméticos (prévia, compra, equipar). O atalho Loja saiu da tela de modos; `pacotes.html` continua abrindo a Loja sozinha.
- **DECK** (`js/ui/deck.js`, `css/deck.css`): Personagens (liberados e bloqueados, filtros por raridade, classe e situação, ordem por raridade ou A–Z), Cartas de apoio (favorita e monte da partida, no mínimo 2), Cosméticos e Inventário (moedas, XP, troféus, partidas, Ranked, Boosters esperando, histórico).
- **Menu** (`js/ui/cosmos_menu.js`): Loja, Deck e Ranking abrem as telas da conta; o perfil mostra o título e a moldura equipados; moedas e contadores vêm da conta e atualizam a cada compra.
- **Casual e Ranked** (`js/selecao/modos.js`, `js/selecao/modelo.js`, `js/selecao/tela.js`, `js/penxy/battle.js`):
  - "Pular banimentos" deu lugar a CASUAL e RANKED. Casual vale sempre e não tem banimentos;
  - Ranked exige mais de 1.750 troféus **e** 7 personagens; fica visível com cadeado e o progresso dos dois requisitos. É conferido na tela de modos, na seleção e de novo no início da batalha (`M.start` recusa uma série Ranked sem os requisitos);
  - Ranked só em 1 Jogador e 2 Jogadores Coop; o VS local e o desafio são sempre Casual;
  - banimentos só no Ranked e só dos Líderes: 2 cada, alternando (a equipe que bane por último escolhe primeiro), sem repetir; um banimento só vale se todo lugar continuar com pelo menos 2 personagens da coleção (ou a coleção inteira, se for menor);
  - os Líderes bots banem pela ameaça (força, quantos rivais têm o personagem, respostas às classes da própria equipe, e evitando banir o que só os aliados têm);
  - cada lugar escolhe só da própria coleção; na grade, os personagens que quem joga não tem levam cadeado. Repetição vale só quando a coleção não tem outra opção (primeiro da equipe adversária); a Penxy nunca se repete;
  - só as cartas de apoio do monte de quem joga entram no apoio inicial e na mão; o favorito do DECK vira a sugestão.
- **Bots com conta própria** (`js/ui/placar.js`, `goghos.bots.v1` com a versão dos dados): 20 contas persistentes que começam do zero, recebem a recompensa da partida que jogaram, jogam uma série de fundo quando não estavam na partida e gastam as moedas como uma pessoa (primeiro até 7 personagens, depois apoios e raridades altas, com compra direta ou Booster). A experiência (0,2 a 1, por partidas e troféus) define só a qualidade das decisões na seleção e na batalha (`js/penxy/ia.js`: menos simulações, menos turnos à frente e às vezes a segunda melhor opção); atributos e dados não mudam. No Ranked, os bots que cumprem os requisitos são sorteados primeiro.
- **Tributos de combate** (`js/penxy/interface.js`, `js/penxy/assassino-esquiva.js`, `js/penxy/fighter-parry.js`):
  - a animação da Esquiva voltou ao combate e começa no instante do contato do golpe (sem repetir o avanço do atacante); o Parry também toca no contato;
  - a carta que esquivou ou deu Parry não sofre tremor, recuo nem clarão de dano: os estilos que o efeito do atacante tentaria aplicar ficam retidos e são devolvidos ao estado certo quando a defesa e o ataque terminam;
  - golpes em série: cada golpe tem a própria esquiva ou Parry, com animação curta no ritmo do golpe; uma nova defesa encerra a anterior na mesma carta;
  - a vez só passa quando a animação do ataque e da defesa terminam;
  - os efeitos de Daztirry, Fonior, Zuri, Linix e Sam mostram o dano real devolvido pelo motor: num golpe esquivado ou defendido, nenhum número aparece (antes aparecia "−150");
  - regras mantidas: Destroyer ignora o Parry; Mago não sofre esquiva; o Sheriff usa o Duelista.
- **Estatísticas** (`js/ui/estatisticas.js`): recompensas pela fila, soma na conta uma vez por série; o Casual mostra os troféus já com o teto.
- **Versão** 1.0.0 em `package.json`, `js/config.js`, na arena e nas chaves `?v=1.0.0`.
- **Pendências do autor**: a raridade de cada personagem (a lista em `js/ui/economia.js` é provisória) e a regra de compensação de personagem repetido nos Boosters (por enquanto o Booster só traz personagens bloqueados).

## v0.99.13 — Ranking e Loja de Boosters no estilo do jogo; revisão da v0.99.12

Esta versão parte da atualização v0.99.12 (feita fora do repositório, com o Jonh), revisa tudo o que ela mudou e refaz as telas de Ranking e de Boosters.

- **Ranking refeito** (`js/ui/rank.js`, `css/rank.css`), no lugar do painel simples da v0.99.12:
  - céu e raios da tela de modos, estrelas piscando e o título na German Beauty;
  - **pódio** com os três primeiros: avatares recortados das artes inteiras, degraus subindo um a um, coroa e faíscas no 1º, troféus contando;
  - **lista** com posição, avatar, Tier (ícones da tela de estatísticas), troféus, vitórias, derrotas e aproveitamento; a sua linha fica destacada e a lista rola até ela;
  - **seu painel**: posição, Tier, a barra até o próximo Tier ("Faltam N troféus para o Tier X") e o **apelido**, editável no lápis (Enter salva, Esc cancela);
  - Esc fecha, o foco fica preso na tela e volta ao botão ao fechar; com movimento reduzido, nada anima.
- **Placar** (`js/ui/placar.js`):
  - o apelido do jogador deixou de ser fixo no código (a v0.99.12 trazia um nome pessoal escrito à mão). Sem apelido, "Jogador", ou "Jogador 1" e "Jogador 2" com duas pessoas;
  - os 20 bots começam a temporada com um retrospecto próprio (sempre o mesmo para cada bot) e um personagem favorito, em vez de 21 linhas zeradas;
  - Tiers do ranking: F (0), D (120), C (300), B (520), A (800), S (1150), SS (1550) e SSS (2000);
  - cada série solo soma uma vez só (a mesma série não conta duas vezes, mesmo com duas abas).
- **Loja de Boosters refeita** (`js/ui/loja.js`, `css/loja.css`, `js/ui/pacotes-modelo.js`), no lugar de `pacotes.js`/`pacotes.css`:
  - dois pacotes: **Booster de Apoio** (100 moedas, qualquer raridade; o primeiro é grátis) e **Booster Brilhante** (250 moedas, só Épicas ou Lendárias);
  - cada vitrine mostra as chances de cada raridade (só das que ainda têm carta bloqueada), o preço da vez e o motivo quando não dá para comprar ("Faltam 70 moedas...", "Coleção completa");
  - **abertura**: o pacote treme; você rasga com um clique ou arrastando a aba; a carta sobe, carrega o brilho nas Épicas e Lendárias, gira e se revela com faíscas da cor da raridade, tremor de tela e confete na Lendária; o saldo desce contando;
  - a carta voa até o lugar dela na **coleção**, que mostra as bloqueadas como "???" e as novas com o selo NOVA! até serem vistas; clicar abre o detalhe da carta;
  - a carta aberta fica salva como pendente até ser guardada: se a página fechar no meio, ela é revelada na próxima visita, sem cobrar de novo;
  - atalhos **Loja** e **Ranking** na tela de modos (com a sua posição no botão do Ranking e um aviso de carta nova na Loja); a loja também abre sozinha em `pacotes.html`.
- **Bugs da v0.99.12 corrigidos:**
  - o bot do **Vaglar** marcava com a Escrita Mortal quem ela não elimina (Tanks resistem com 30% da vida, o Oni e Zédia não caem). Agora o bot marca quem a execução de fato derruba;
  - `katanaDamage` usava o índice do `map` como ataque base quando chamado por `map(katanaDamage)`; agora só aceita um ataque válido;
  - os golpes em série devolviam o resultado sem `fury`, `magnum` e `rayvilin`;
  - o registro do início com duas pessoas dizia "Jogador" em vez de "Jogador 1";
  - "VEZ DE JOGADOR" na seleção e na arena virou "VEZ DO JOGADOR" (com bots, "VEZ DE LUATORTA");
  - **os bots aliados gastavam os apoios da mão de quem joga**. Agora só os bots de uma equipe sem pessoa usam a mão de apoios dessa equipe;
  - `pacotes.html` apontava para `batalha.html`, que só existe no ZIP; no projeto aponta para `arena-batalha.html` (o ZIP reescreve);
  - a versão em `js/config.js` continuava antiga;
  - o botão "Guardar na coleção" só passava a ouvir o clique 0,9 s depois de aparecer; agora o primeiro clique vale.
- **Mantido da v0.99.12, por ser regra nova e coerente:**
  - Penxy: a fila de velocidade continua durante a Assombração; os dois só atacam um ao outro, e quem está fora não alcança os dois. Quem joga escolhe o alvo no começo da vez do Penxy;
  - marcas do Rayvilin e do Vaglar escolhidas por quem joga (os bots escolhem sozinhos);
  - deuses duram só a rodada e cada um só pode ser invocado uma vez por série;
  - cada reset da fila entrega uma carta do monte para cada equipe, inclusive a dos bots; a mão cheia continua deixando a carta no monte;
  - o peso de cada raridade é dividido entre as cartas dela (os Fragmentos continuam mais raros que toda a faixa Lendária);
  - cinco apoios novos: Brisa, Sortudo, Uma mãozinha, Última chance e Recruta. Só os apoios desbloqueados na coleção entram na escolha do apoio inicial;
  - Jonh (580 PV, 120 de ataque, VEL 3): a guitarra causa 30 na hora e 30 por turno, e ele pode recuperá-la e atacar na mesma ação;
  - atributos novos: Nully 230/50, Draktar 220 e VEL 9, Dashow 720/150, Barn 240/160 e VEL 4, DD-X 530/75, Endrik VEL 6.
- **Arquivos:** `js/ui/pacotes.js` e `css/pacotes.css` saíram. Chaves `?v=0.99.13` em todos os arquivos que mudaram.

## v0.99.6 — Endrik: Metal Shark, Devorador e a barbatana, com os efeitos do autor

- **Efeitos do Endrik** (`js/penxy/endrik-efeitos.js`, enviado pelo autor). Antes ele usava o ataque comum da arena e caía como qualquer carta:
  - **Metal Shark (ataque):** sonar, mira travando, cut-in do olho vermelho e da lente, faixa "METAL SHARK! ATK 250", o tubarão de metal nadando pelo ar, a mordida com hit-stop e o canhão da boca. O número da mordida é o **dano real** do golpe, vindo do ensaio; esquiva e Parry aparecem sem número;
  - **Devorador (ao cair):** o tubarão sai atrás de quem derrotou o Endrik, e o d6 aparece em 3D com **o mesmo número que o jogo tirou** (as faces 1 e 2 têm pontos vermelhos). Com 1 ou 2, a bocarra fecha sobre o oponente ("DEVORA!") e ele é eliminado; de 3 a 6, o oponente escapa e o tubarão vira sucata. O Devorador entra depois da animação do golpe e substitui a queda comum. A carta de quem foi devorado também some. Fora de um ataque (queimadura, habilidades), o Devorador aparece do mesmo jeito;
  - **aura:** enquanto o Endrik está vivo, uma barbatana circula na água em volta da carta dele, com o selo do Devorador. A aura sai quando ele cai ou quando a série recomeça.
- **Regras sem mudança:** os números do material do autor já eram os do jogo: 160 PV, Metal Shark 250, e o Devorador devora com 1 ou 2 no d6. A descrição da carta continua "Ao cair, o tubarão elimina quem derrotou Endrik se o dado mostrar 1 ou 2."
- **Motor:** o Devorador agora entrega à arena o dado, quem derrotou o Endrik e se foi devorado (`sharks` no registro do golpe). A regra e os registros ("Endrik tirou N no d6.", "X foi eliminado.") são os mesmos de antes.
- **Patches da arena no arquivo do autor**, marcados com "Patch da arena": a arte das cartas SVG, a aura na camada que fica exatamente sobre a arte pintada, `signal`, `encerrar()` e `pausado()`, e a mesma trava de segurança do Nully (o golpe encerra se passar 6 s do fim previsto).
- **Nully:** o efeito agora procura primeiro a arte SVG da carta, porque as cartas da arena podem ter outros `<img>` (as camadas de queimadura e de desgaste).

## v0.99.5 — Nully: Corte Preciso com o efeito novo do autor

- **Efeito novo do Corte Preciso** (`js/penxy/nully-efeitos.js`, enviado pelo autor). Ele substitui o `katana.js` na arena:
  - **estudo do golpe:** linhas de construção a lápis, o ângulo medido e a proporção áurea achando o ponto vital;
  - **o corte:** o avanço rápido demais para os olhos, a katana embainhada num mundo parado em preto e branco, e o corte como uma pincelada de nanquim assinada com o selo dele (×× ☹), com faixa, cut-in do olho, hit-stop, folhas de bordo e respingos de tinta;
  - **o dado:** um d6 em 3D que mostra **o mesmo número que o jogo tirou**;
  - **o número de dano:** é o dano real, vindo do ensaio do golpe; esquiva e Parry aparecem sem número;
  - **execução no 6:** uma rajada de riscos brancos atravessa o alvo de todos os lados (estrela de 8 pontas), três cortes passam pelo ponto vital, e a carta se desmonta em pedaços e vira "OBRA-PRIMA". A carta executada não volta e não repete a queda comum;
  - **som** de koto, taikô, lápis, bainha, aço e tinta, todo em Web Audio.
- **Regra pela referência do autor.** De 1 a 5 no d6, o corte causa **50 × o dado** (50, 100, 150, 200 ou 250); com **6**, executa o alvo. Antes eram valores de 45 a 220. A regra vale no combate (`katanaDamage` em `battle.js`), no efeito (`Efeitos.nully.regra`) e na descrição da carta: "Rola o d6: de 1 a 5, o corte causa 50 × o dado (50, 100, 150, 200 ou 250 de dano). Com 6, executa o alvo."
- **Patches da arena no arquivo do autor**, marcados com "Patch da arena":
  - **arte das cartas SVG:** a moldura vem do `<image>` principal da carta, e a arte é carregada antes do golpe para as margens, o cut-in e os rastros;
  - **pausa e cancelamento:** `signal`, `encerrar()` e `pausado()` fazem o golpe congelar com o jogo pausado e parar junto com a série;
  - **`Efeitos.prepararSom()`:** destrava o áudio no início da série, como fazia o `katana.js`. Sem isso, o início da batalha registrava um erro.
  - **trava de segurança:** se o golpe passar 6 s do fim previsto em tempo real (fora da pausa), ele encerra sozinho e a partida segue. Nos testes, o corte de execução às vezes congelava no meio, e a partida ficava parada.
- **Testes:**
  - `check-profile-effects` agora confere o Nully contra a Elish, porque o Mike anula ataques de Assassino com a Retaguarda;
  - `check-nully-browser.js` é novo: confere o dado 3, a execução no 6 e a pausa na arena;
  - `check-penxy` espera a arena liberar antes de mirar com o Nully.

## v0.99.4 — Desafio: uma vitória basta contra Zeneerian

- **Série de 1 contra 3.** No desafio, quem joga fecha a série vencendo **uma** rodada contra Zeneerian. Zeneerian precisa vencer **3**. Os outros modos continuam com 3 vitórias para cada lado.
- **Zeneerian não recupera vida na troca de rodada.** Ele começa a rodada seguinte com a vida com que terminou a anterior, enquanto os cinco voltam com vida cheia. Os efeitos (queimadura, atordoamento etc.) não passam de uma rodada para a outra, só a vida. Se os dois lados caírem juntos (empate), ele volta com 1 PV.
- **Na arena:**
  - o placar mostra "VOCÊ: 1 / ZENEERIAN: 3" no lugar de "PRIMEIRO A 3 VITÓRIAS";
  - há um marcador azul e três vermelhos;
  - a troca de rodada avisa "Os cinco voltam com vida cheia; Zeneerian continua com N PV. Zeneerian: X de 3 vitórias.";
  - o registro da batalha mostra a regra no começo e a vida dele a cada rodada nova.
- **Na seleção:** a carta do chefe ganhou a linha "Vença 1 rodada e o desafio acaba. Ele precisa de 3 e não recupera vida." A tela de carregamento do desafio tem duas dicas novas: a da regra da série e a da Presença.

## v0.99.3 — Zeneerian pela carta: Presença a cada turno corrido e os 3 tributos; sem a caixa de descrição ao clicar nas cartas

- **Presença a cada turno corrido.** O ataque de Zeneerian é a própria habilidade e não espera a vez dele. A cada turno corrido, isto é, cada vez que a vez passa de um personagem para outro, de qualquer lado, todos os oponentes vivos sofrem **100 de dano**, sem esquiva e sem Parry.
  - Na arena, cada pulso mostra a onda da Presença sobre os oponentes, com a mensagem "Presença · turno corrido · −100 em cada oponente", e entra no registro como "Zeneerian · Presença (turno corrido)".
  - A vez do próprio Zeneerian passa sozinha, com o aviso "não precisa da vez: a Presença atinge a cada turno corrido". A IA também passa a vez dele.
  - Vale no desafio e também quando Zeneerian é invocado pelos Fragmentos Primordiais no 4 contra 4.
  - Se estiver atordoado, congelado ou preso, ele não pulsa naquele turno.
- **Os 3 tributos da carta agora funcionam:**
  - **Ataque crítico** (ícone do coração com a mira, o tributo do Destroyer): a cada pulso ele joga o d6. Com 1 ou 2, o pulso faz **+15 em cada oponente** (115). O registro mostra "tirou N: ataque crítico, +15 em cada oponente", e a onda aparece com "CRÍTICO +15".
  - **Parry** (o escudo 5.5 da carta): quando um personagem ataca Zeneerian, ele joga o d6. De 1 a 5, bloqueia o ataque. Como no Parry do Fighter, ataques de Destroyer não podem ser bloqueados.
  - **Esquiva** (a espiral roxa, o tributo do Assassin): com VEL 7, ele escapa dos atacantes mais lentos pela mesma conta da esquiva do Assassin. Magos não são esquivados.
- **Texto da carta e da seleção:** a descrição de Zeneerian e a carta do chefe no desafio agora dizem "a cada turno corrido, 100 em todos os oponentes" e citam os três tributos.
- **Sem a caixa de descrição ao clicar nas cartas.** A caixa com a ficha que abria ao clicar num personagem (com a descrição, os atributos e o botão de fechar) saiu do jogo. O botão **Detalhes** do painel do jogador, que só abria essa caixa, saiu junto. Clicar numa carta continua escolhendo o alvo do ataque e da habilidade, e os painéis de apoio, as dicas e as janelas de aviso seguem como estavam.

## v0.99.2 — Desafio temporário: 5 contra Zeneerian

- **Novo botão na tela de modos:** embaixo dos três painéis aparece **Desafio: Zeneerian**, com o selo "Modo temporário", o rosto do deus e um brilho pulsando. Ao passar o mouse, os três painéis escurecem, como nos outros modos. O clique toca um acorde grave próprio. No teclado, as setas para os lados continuam passando só pelos três painéis; a seta para baixo desce até o desafio e a seta para cima volta ao painel de onde veio.
- **Seleção do desafio:**
  - Quem joga escolhe **5 personagens**, um de cada vez, nas vagas azuis (a 5ª vaga só existe no desafio). As vagas ficam um pouco menores para caberem as cinco no V.
  - Não há banimentos, bots nem outro jogador: as 5 escolhas são de quem joga, cada uma com os 30 s de sempre.
  - No lado vermelho, no lugar das vagas e do Líder, fica a **carta de Zeneerian** (a arte impressa do autor), flutuando com uma aura. Na grade, ele aparece com o selo **CHEFE** e não pode ser escolhido. A Zédia continua fora da seleção.
  - Não há apoio inicial no desafio. As cartas de apoio vêm só do monte, durante a batalha.
  - O botão final vira **Enfrentar Zeneerian**.
- **Batalha 5 contra 1:**
  - Os cinco personagens azuis são todos de quem joga. Na vez de cada um, o painel do jogador passa para ele.
  - Zeneerian entra com os valores da carta do autor: 999 PV, Presence 100 (um ataque atinge os cinco, sem esquiva e sem Parry) e VEL 7, e ignora as habilidades dos outros. Na arena, a carta dele é maior que as outras.
  - Durante o desafio não há Fragmentos Primordiais no monte, e nenhum deus é invocado.
  - A série continua em melhor de 5 rodadas, com a tela de estatísticas no fim.
- **Endereço direto:** `arena-batalha.html?desafio=zeneerian` (no pacote, `batalha.html?desafio=zeneerian`) abre a seleção do desafio sem passar pela tela de modos.
- **Sem mudança** nos três modos da referência (solo, mesmo computador e computadores separados): 4 contra 4, com banimentos e bots.

## v0.99.1 — Personagens de perto nas vagas da seleção

- **Antes:** a arte inteira aparecia toda dentro da vaga e do Líder, apoiada na base. Quem foi desenhado de corpo inteiro (Vaglar, Stally, Rayyb, Endrik, Petra, Zuri) ficava pequeno e longe, com o rosto miúdo.
- **Agora** o ponto de vista é fechado, como num retrato: a vaga mostra a cabeça e os ombros, grandes, e o resto da arte passa da moldura.
  - A cabeça de cada uma das 26 artes foi medida na imagem (centro, topo e queixo). Orelhas, chifres, auréola e antenas ficam de fora da medida e podem passar do alto da janela.
  - Todas as cabeças têm a mesma altura: 62 px na vaga e 66 px no Líder, numa janela de 104 px. O topo da cabeça fica perto do alto da janela e o centro dela, no meio da parte visível.
  - A arte nunca fica mais baixa que a janela, e a base dela, onde o corpo foi cortado, fica sempre abaixo da janela.
  - Quando a cabeça já é quase a arte toda (Barn, Striker, Elish, P.ULLYS), a arte só enche a altura da janela.
  - No Sheriff, a medida começa na aba do chapéu, e no Dashow Only ela fica no rosto (olho e boca). Assim a fita vermelha não cobre o rosto deles.
- **Lados cortados retos:** algumas artes foram cortadas retas pelo autor num lado: Sam dos dois lados, Petra dos dois lados, Zuri e Cavaleiro à esquerda, Mike, Unicorn, Penxy, Striker e Elish à direita. De perto, esse lado pode cair dentro da janela. Ali a arte some aos poucos, sem mostrar a linha reta.
- **Linix** entra no mesmo enquadramento. A arte dele é cortada reta no meio do rosto, e o rosto sai da sombra numa faixa mais larga. Ele continua sem saltar da vaga, porque o corte apareceria no salto.
- **Sem mudança:** o salto ao travar continua com a arte inteira, do mesmo tamanho. Zeneerian, Draktar, Zédia, Z-Zus e Eletric seguem com o rosto enquadrado.

## v0.99.0 — Mais 17 artes inteiras na seleção

- **Antes:** 11 personagens tinham a arte inteira na vaga e no Líder; os outros 20 apareciam com o rosto enquadrado.
- **Agora** são 26 de 31. Entraram Petra, Barn, Sheriff, Striker, Elish, Fonior, DD-X, Cavaleiro, P.ULLYS, Linix, Vaglar, Stally, Rayyb, Dashow Only e Endrik.
- **Rayvilin e Jonh** chegaram de novo, com a mesma arte num enquadramento mais fechado, e passam a usar a versão nova (a antiga saiu do projeto). A arte do Chama chegou igual à que já estava no jogo.
- **As artes** ficam em `assets/selecao-v099`, sem fundo, recortadas na área visível, com no máximo 640 px de altura. Três precisaram de limpeza:
  - **DD-X** veio em JPG com fundo preto. O fundo saiu e a arte ganhou o contorno preto das outras.
  - **Cavaleiro** trazia a paleta de cores do desenho ao lado do elmo. A paleta foi apagada.
  - **Barn** terminava numa linha com restos de contorno embaixo. A arte foi cortada logo acima da linha, e o corpo continua para fora da vaga.
- **Linix** vem cortado reto à direita, espiando da borda. O corte fica encostado no fim da janela e a borda inclinada da vaga o esconde em todas as alturas. Por isso ele aparece espiando e não salta da vaga ao travar.
- **Salto ao travar:** os outros 16 novos saltam da vaga com a arte inteira. A Petra troca o recorte da tela de modos pela arte inteira.
- **Com o rosto enquadrado** ficam só Zeneerian, Draktar, Zédia, Z-Zus e Eletric. O Eletric continua saltando com o recorte da tela de modos.
- **Correção na abertura da seleção:** quem escolhia o modo e marcava um personagem enquanto a tela de carregamento ainda sumia perdia a marcação. No fim do carregamento, a primeira vez recomeçava do zero. Isso só acontecia quando uma pessoa jogava primeiro, o que depende da ordem sorteada. Agora a marcação continua, e um apoio inicial já aberto segue aberto, com o relógio cheio.

## v0.98.0 — Artes inteiras nas vagas da seleção

- **Antes:** a vaga mostrava um recorte da arte da carta ou da faixa da fila, ampliado no rosto e com um holofote que apagava as bordas.
- **Agora**, quem tem a arte inteira enviada pelo autor aparece inteiro na vaga e no Líder. São 11: Sam, Zuri, Mike, Unicorn, Nully, Sarck, Penxy, Daztirry, Jonh, Rayvilin e Chama.
  - A arte ocupa a altura toda da janela, apoiada na base, sem aproximar o rosto e sem o holofote.
  - Só os cantos podem passar da ponta mais estreita do trapézio da janela, no máximo 10 px; as artes largas encolhem para isso.
  - No vermelho, a fita com o nome do lugar continua cobrindo a base da arte.
- **As artes:**
  - ficam em `assets/selecao-v098`, sem fundo, recortadas na área visível, com no máximo 640 px de altura;
  - a do Mike veio com fundo preto e usa a máscara do recorte da tela de modos (é a mesma arte, com metade do tamanho).
- **Salto ao travar:** a mesma arte inteira salta da vaga. Zuri, Daztirry, Jonh e Rayvilin passaram a saltar também.
- **Eletric e Petra** não usam o recorte da tela de modos na vaga, porque ele é cortado na borda da imagem. Eles seguem com o rosto enquadrado e saltam com esse recorte, como antes.
- **Os outros 20 personagens** seguem com o rosto enquadrado da v0.97.0 até chegarem as artes inteiras deles.

## v0.97.0 — Apoio inicial na seleção, fonte do jogo e rostos na moldura

- **Apoio inicial:**
  - Antes, a gema ao lado da estrela da habilidade só mostrava um "apoio parceiro" sugerido; os apoios vinham apenas do monte, durante a partida.
  - Agora, assim que você trava o personagem, a grade desce e sobem as cartas dos 4 apoios que funcionam na batalha: Bandeide, Na Moleira, Escudo Volátil e Papakill, com a raridade de cada um.
  - O Líder sugere um: o da referência, se funcionar na batalha, ou senão o da classe. A carta sugerida leva a etiqueta "Sugestão".
  - Um clique marca a carta ("Clique de novo para levar"). O segundo clique, ou o botão "Levar …", leva a carta.
  - A carta escolhida voa até a gema da sua vaga. A gema fica vazia com "?" e pulsa enquanto você escolhe, e estoura ao receber o ícone.
  - Você tem 15 s (metade da vez). Se o tempo acabar, vai a carta marcada; sem nenhuma marcada, vai a sugerida.
  - Se o tempo da escolha do personagem acabar, o apoio sugerido vai junto, sem abrir as cartas.
- **Na batalha:**
  - A carta escolhida começa pronta na mão de apoios da sua equipe e ocupa 1 dos 3 lugares. Ela é usada como qualquer outra carta.
  - O registro mostra "apoio inicial".
  - Com 2 jogadores, cada um escolhe o seu: na mesma equipe, as duas cartas vão para a mão azul; em equipes separadas, cada carta vai para a mão da sua equipe.
- **Bots:**
  - Os bots também recebem um apoio, mostrado na gema da vaga.
  - Como eles não usam a mão de apoios, o apoio já começa armado no próprio personagem, com o selo de apoio ativo na carta:
    - Na Moleira, para quem ataca: +50 no próximo ataque;
    - Escudo Volátil, para os outros: bloqueia até 80 do próximo ataque recebido.
- **Fonte original do jogo (German Beauty) em todas as placas da seleção:**
  - os nomes das faixas da grade agora são escritos na fonte do jogo. O nome que vinha pintado na arte foi recortado, o que também corrige os nomes errados dessas artes;
  - o "?" das vagas vazias;
  - os textos dos detalhes do personagem;
  - a estrela de quem não tem ícone;
  - a seta de "Nova sessão" e de "Menu": a fonte não tem a seta, então ela é desenhada e fica junto do texto.
- **Rostos na moldura:**
  - Antes, o recorte da vaga cortava os personagens ao acaso: rosto fora do quadro e bordas da carta ou da faixa aparecendo dentro da moldura.
  - Agora cada personagem tem o centro e a altura do rosto marcados. O rosto ocupa a mesma altura em todas as vagas e nos Líderes e se afasta da borda da arte quando ela entraria no quadro.
  - Um holofote suave centrado no rosto esconde o resto da arte nas pontas.
- Os detalhes do personagem mostram "Apoio sugerido" e, depois da escolha, "Apoio inicial".
- **Efeitos reduzidos:** as cartas aparecem e somem sem animação, e o ícone não voa até a gema.

## v0.96.0 — VS do autor e coisas do jogo na seleção

- **VS:** a arte enviada pelo autor (`assets/selecao-v096/vs.png`, recortada só nas letras) no lugar do VS desenhado em CSS. As cores giram devagar, um brilho passa só sobre as letras e, com as equipes prontas, ele pulsa com o vermelho e o azul das equipes.
- **Gemas com os ícones de apoio** (as cartas de apoio do projeto), como na referência:
  - os três da referência seguem a arte: Sam com Brisa (+30), Sheriff com Escudo Volátil (−80), Nully com Na Moleira (+50);
  - os outros pela classe, entre os apoios que já funcionam na batalha: Tank e Mago com Escudo Volátil, Fighter e Destroyer com Na Moleira, Assassin com Papakill, Suporte com Bandeide;
  - os detalhes do personagem mostram o "Apoio parceiro" com o ícone e o texto da carta;
  - é uma sugestão mostrada na seleção; os apoios continuam saindo do monte durante a partida. A velocidade continua nos detalhes (VEL).
- **Recorte saltando:** ao travar a escolha, quem tem arte recortada (as do painel do jogador e da tela de modos: Sam, Nully, Mike, Penxy, Unicorn, Sarck, Eletric, Petra e Chama) salta da vaga com um clarão e o brilho da equipe e volta para dentro dela.
- **Troféus na fita do jogador:** os troféus do perfil salvo pela tela de estatísticas aparecem ao lado do nome (no lugar do "Hardcore" da referência). Sem perfil (nenhuma partida), não aparece.
- **Fragmento Primordial** na faixa dos deuses (Zeneerian e Zédia), ao lado de "3 fragmentos".
- **Estrela holográfica do menu** nas faíscas do logo e nas explosões de escolha.
- **Trilha do menu** durante a seleção (começa no primeiro clique ou tecla); a batalha troca para a trilha da arena. O pacote passa a levar a música do menu.
- "EQUIPES PRONTAS!" ficou menor para não cobrir a gema da vaga do meio.
- **Efeitos reduzidos:** sem o salto do recorte e sem animações.

## v0.95.0 — Seleção de personagens refeita

- **Antes:** a seleção tinha as vagas em duas fileiras retas, as áreas de banidos nos cantos de baixo e 15 s por vez.
- **Agora a tela segue a referência nova enviada pelo autor:**
  - fundo de céu azul com nuvens e chão xadrez preto e branco pixelado;
  - o logo GOGHOS no topo, no centro;
  - os dois Líderes nos cantos de cima, com a aba amarela LIDER;
  - RED TEAM (vermelho) e BLUE TEAM (ciano) embaixo dos Líderes;
  - as três outras vagas de cada equipe em V, descendo em direção ao centro. Cada vaga é um paralelogramo com o número da posição na ordem de escolha (1 a 8; o do jogador em dourado). As vagas seguem a ordem sorteada de escolha da v0.93.0, de cima para baixo;
  - a vaga vazia mostra um "?" grande; a vaga escolhida mostra a gema da velocidade, a estrela da habilidade, a arte do personagem e o nome do lugar na fita;
  - VS holográfico em arco-íris no centro e a vez embaixo dele ("VEZ DE BOT1", "SUA VEZ!") em letras claras, com a fase ("BANIMENTO 3/8", "ESCOLHA 5/8");
  - o relógio fica ao lado da vaga da vez;
  - os personagens ficam numa grade de faixas embaixo (11 por fileira, 3 fileiras para os 31). Os banidos ficam vermelhos com BANNED e o nome de quem baniu;
  - os detalhes do personagem (vida, ataque, velocidade, fôlego e habilidade) aparecem num quadro acima da faixa ao passar o mouse.
- **Banimentos:** sem as áreas de banidos nos cantos. Na vez de banir, a vaga mostra o alvo em vermelho com "BANIR?". Ao banir, ela pisca o banido com o carimbo BANNED por 1,5 s e a faixa fica marcada na grade.
- **30 s por vez:** como o relógio da referência (antes 15 s). A fala de abertura diz "30 s por vez.".
- **Animações e efeitos:**
  - entrada: o céu aparece, o logo cai, os Líderes e as vagas deslizam dos lados, os nomes das equipes carimbam, o VS entra e a grade sobe faixa por faixa;
  - parado: o céu e as nuvens correm, o chão xadrez ondula, o logo flutua, brilha e solta faíscas, e o VS corre as cores e respira;
  - vez: a vaga da vez brilha, passa um reflexo, o número pulsa e o "?" balança; o nome da equipe da vez cresce e brilha;
  - escolha: flash na vaga, a arte desliza, a gema salta, a estrela gira, a fita entra, o nome do personagem aparece grande e saem faíscas com uma onda;
  - banimento: a faixa leva um tranco, solta lascas vermelhas e recebe o carimbo BANNED;
  - relógio: nos últimos 5 s fica vermelho e pulsa, com um tique a cada segundo na sua vez;
  - equipes prontas: a grade recua, o VS pulsa com o brilho das duas equipes, sai uma explosão de faíscas e aparece o botão Iniciar batalha.
- **Sons novos** (sintetizados): passar o mouse, marcar, escolher (um para cada equipe), banir, sua vez, tique do relógio e equipes prontas.
- **Efeitos reduzidos:** a tela fica parada, sem animações; o banido só fica marcado na grade.
- **Diferenças da referência:**
  - as gemas da referência são ícones de cartas de apoio. Os apoios não ficam presos a uma vaga na seleção, então a gema mostra a velocidade do personagem (verde rápida, 7 ou mais; azul média, 4 a 6; roxa lenta, até 3; cinza sem velocidade);
  - a fita mostra o nome do lugar (Bot1, Jogador…), não "Hard"/"Hardcore";
  - a grade tem 3 fileiras de 11 porque são 31 personagens (a referência mostra 2 de 7).

## v0.94.0 — Painel do jogador refeito

- **Antes:** o painel do canto de baixo mostrava a carta do personagem empurrada para a direita, cortada na borda da tela e com os números impressos repetidos. A vida só piscava entre vermelho e verde abaixo de 15%.
- **Agora o painel segue a referência enviada pelo autor:**
  - a arte do personagem fica centralizada sobre a barra, com a aura da equipe atrás (azul ou vermelha). Quem tem recorte sem fundo aparece solto: Penxy, Sarck (a mesma arte da referência), Unicorn, Sam, Nully, Mike, Eletric, Petra e Chama. Os outros aparecem numa janela com a arte da carta virgem, sem os números impressos;
  - barra de vida vermelha e inclinada, com o número e o coração na ponta;
  - faixa preta embaixo com o dano e a espada;
  - gema de velocidade (estrela holográfica de quatro pontas) sobre a barra, com a velocidade atual. Some para quem não tem velocidade (Sarck);
  - a estrela da habilidade fica na ponta esquerda da barra, com um brilho branco atrás;
  - o nome e o botão Detalhes ficam embaixo da barra;
  - os ícones dos apoios ativos (Escudo Volátil, Na Moleira) continuam no retrato, à esquerda da arte.
- **Animações:**
  - entrada: a arte sobe, a aura cresce e a gema gira para o lugar;
  - parado: a arte flutua, a aura respira e gira um brilho, sobem faíscas, um brilho passa pela barra e a gema muda de cor;
  - golpe: o personagem treme e pisca, a barra treme e mostra o pedaço perdido em amarelo;
  - cura: brilho verde no personagem e na barra;
  - o número da vida corre até o valor novo.
- **Vida crítica a partir de 30%:** com menos de 30% da vida total, a vida pisca entre vermelho e verde (antes só abaixo de 15%). Vale no painel, nas fitas de vida das cartas no campo e no painel de toque. No painel, a barra inteira brilha alternando vermelho e verde, a aura fica vermelha e pulsa mais rápido e o coração bate mais depressa.
  - Exemplo: a Elish tem 450 PV. Com 135 PV (30%) ainda não pisca; com 134 já pisca. Antes só piscaria com 67 ou menos.
- **Efeitos reduzidos:** o painel fica parado (sem flutuar, tremer ou piscar) e o número troca na hora. O estado crítico continua visível, com a aura vermelha.
- A arte de referência é do Sarck, mas os números dela (350 de vida, 120 de dano, velocidade 3 e o raio na estrela) não são os do Sarck (260 de vida, sem ataque e sem velocidade). Ela foi usada como modelo do painel; os valores do Sarck não mudaram.

## v0.93.0 — Ordem da seleção sorteada

- **Antes:** a ordem da seleção era sempre a mesma. O jogador (lugar `blue-2`) era o 6º a banir e o 5º a escolher, nunca o primeiro nem o último.
- **Agora a ordem é sorteada a cada seleção:**
  - sorteia qual equipe escolhe primeiro;
  - sorteia a ordem dos quatro lugares dentro de cada equipe;
  - o jogador (e qualquer outro lugar) pode escolher em qualquer posição, do 1º ao 8º, com a mesma chance (1 em 8). Pode ser o primeiro ou o último.
- **As regras de ordem continuam:**
  - escolhas em serpente 1-2-2-2-1;
  - banimentos alternando as equipes, e a equipe que bane por último escolhe primeiro;
  - dentro de cada equipe, a ordem de banir é a mesma de escolher;
  - o lugar de cada um na equipe, inclusive o Líder, não muda. Muda só a vez.
- **Na tela:**
  - cada lugar das equipes mostra a sua posição de escolha (1º a 8º). A do jogador fica em dourado (a do Jogador 2 em laranja), a da vez pulsa e a de quem já escolheu fica apagada;
  - na abertura, o Líder da equipe que começa diz quem começa (“Bot2 começa banindo!” ou “Eu começo banindo!”), e o Líder azul diz em que lugar você escolhe (“Ordem sorteada: você escolhe em 8º.”). Com dois jogadores, diz o lugar de cada um;
  - a área de banidos segue a ordem sorteada, e o leitor de tela anuncia a posição de cada lugar.
- Com movimento reduzido, a posição da vez não pulsa.

## v0.92.1 — Ícone do apoio ativo menor

- **Menor na arte:** o ícone do apoio ativo passou de 34% para 24% da largura da carta (cerca de 70% do tamanho anterior). Com dois ícones no mesmo personagem, o espaço entre eles diminuiu na mesma proporção. Continuam na lateral que fica à mostra (direita na equipe azul, esquerda na vermelha).
- **Retrato do jogador corrigido:**
  - As regras da imagem do retrato (posição −68 px, sombra e animação de entrada) também pegavam as camadas do ícone, que subiam e saíam cortadas no alto. Agora o ícone não herda essas regras.
  - A moldura usada pelos ícones passou a ser a do desenho da carta, que no retrato é maior que a caixa recortada. Os dois ícones aparecem inteiros, na lateral esquerda.
- **Cartas vermelhas na altura certa:** a camada dos ícones guardava a medida de quando a carta tinha outro tamanho e ficava alta demais. Agora a posição é recalculada sempre que a carta (ou o desenho do retrato) muda de tamanho, e a moldura usa só medidas de layout, que não mudam com as animações das cartas.
- Nenhuma regra mudou.

## v0.92.0 — Identificação dos apoios ativos

- **Ícone do apoio ativo no personagem:** seguindo a referência do autor (o Cavaleiro com o Escudo Volátil), a carta de apoio que está armada num personagem aparece em cima da carta dele.
  - Usa o ícone da própria carta de apoio, com o valor impresso: −80 no Escudo Volátil e +50 na Na Moleira.
  - O ícone tem espessura 3D (camadas empilhadas), um brilho branco e balança de leve.
  - Ao entrar, cai girando; quando o efeito é gasto, brilha, cresce e some.
- **Posição:** das duas posições da referência (canto superior esquerdo ou lateral direita, na meia altura), foi escolhida a lateral, porque o canto superior esquerdo fica escondido atrás da carta da frente nas fileiras do campo.
  - Equipe azul: na lateral direita, a que fica à mostra.
  - Equipe vermelha: espelhado, na lateral esquerda.
  - Retrato do jogador: na lateral esquerda.
  - Com dois apoios no mesmo personagem (Na Moleira e Escudo), os ícones ficam um embaixo do outro. O mesmo efeito repetido aparece uma vez, porque não acumula no jogo.
- **Quais apoios aparecem:** só os que ficam armados até o próximo ataque, isto é, Na Moleira (+50 no próximo ataque) e Escudo Volátil (bloqueia até 80 do próximo ataque recebido). Também valem os efeitos que continuam armados depois de a carta sair da mão. Cartas prontas na mão e apoios instantâneos (Bandeide, Papakill) não deixam ícone.
- **Quando somem:** a Na Moleira some depois do ataque do personagem e o Escudo depois do primeiro ataque que ele recebe. Personagem caído não mostra ícone.
- O painel da carta passou a listar “Apoio ativo · Escudo Volátil: …”, e o leitor de tela anuncia “apoio ativo: Escudo Volátil”.
- Com movimento reduzido, os ícones aparecem parados, sem as animações de entrada, saída e balanço.
- Nenhuma regra mudou: os valores (+50 e −80) e o momento em que o efeito é gasto continuam os mesmos.

## v0.91.0 — Monte de cartas e Elish curando aliados

- **Monte de cartas:** uma lista escondida (não aparece na partida) com todas as cartas que o jogador pode ganhar: cartas de apoio, de habilidade especial, de itens e os Fragmentos Primordiais. Por enquanto ele só tem as cartas de apoio que já funcionam e os 3 fragmentos; não foram criadas cartas provisórias de item nem de habilidade especial.
- **Uma carta por reset da contagem de velocidade:** sempre que a fila chega ao último e volta ao mais rápido, cada equipe com jogador ganha uma carta do monte, sorteada pela raridade. Os bots não ganham cartas, como antes.
- **Raridade (quanto mais rara, mais difícil):**
  - pesos do sorteio: Comum 16, Raro 8, Épico 6, Lendário 4 e Primordial (Fragmento) 1;
  - a raridade de cada carta de apoio vem da cor da carta, como nas medalhas do projeto: Azul = Comum (Bandeide e Na Moleira), Verde = Raro (Escudo Volátil e Brisa), Roxa = Épico (Sortudo), Holográfica = Lendário (Papakill, Uma mãozinha, Última chance e Recruta);
  - no começo da série, cada sorteio dá: Bandeide 34%, Na Moleira 34%, Escudo Volátil 17%, Papakill 8,5% e cada Fragmento Primordial 2,1% (6,4% para qualquer um dos 3, menos que a carta Lendária);
  - as cartas de apoio voltam ao monte (há cópias à vontade); os fragmentos são só 3 na série: saem do monte quando entram na linha inferior e só voltam se o deus cair.
- **Mãos com limite, sem pergunta:**
  - a mão de apoios guarda até 3 cartas;
  - a linha inferior, no meio embaixo da tela, guarda até 5 cartas (itens, habilidades especiais e fragmentos, juntos) e agora mostra 5 espaços com o contador (“Fragmentos 1/3 · 1/5”);
  - sem vaga na mão daquela carta, ela simplesmente não entra: não há pergunta de troca nem de descarte, e a carta continua no monte. Um apoio já usado libera a vaga.
- **Fragmentos Primordiais** deixam de vir junto com as cartas de apoio: agora são cartas do monte (as mais raras). Com os 3, continua a escolha do deus.
- **Mudança na regra antiga:** antes só havia carta com os 4 personagens da equipe em campo. A nova descrição só tem a mão cheia como exceção, então a carta chega mesmo com aliados caídos.
- O aviso da carta recebida mostra a raridade (“+ Bandeide · Comum”).
- **Elish (“Def ou Atk?”):** a habilidade cura um aliado ferido pelo valor do ataque básico (100). Antes a cura aparecia nos oponentes. Agora ela ataca um oponente ou cura um aliado; o oponente nunca recebe cura. Na arena, tocar num oponente mostra só ATACAR e tocar num aliado ferido mostra a Habilidade. O texto da carta passou a “Atk: ataca um oponente. Def: gasta a ação para curar um aliado pelo valor do ataque básico.”

## v0.90.1 — Eletric com os valores da ficha do autor

- **Eletric segue a ficha enviada pelo autor** (Mago, Power “3000W”, Passivo, Dano em área), no combate, na carta, no painel e nos textos:
  - **carta:** 5 de velocidade (losango de cima), fôlego 1 (losango com brilho), 3 de mana no círculo do Mago, “| 3000w” com **200 de ataque** e **200 de vida**;
  - antes estava com 220 de vida, 100 de ataque, fôlego 4 e velocidade 3 (valores antigos do kit).
- **Combate:** o 3000W continua passivo. Cada ataque da Eletric eletrocuta todos os oponentes em campo de uma vez, agora com 200 de dano em cada um (Magos ignoram a esquiva dos Assassins; Fighters ainda podem dar Parry e o Imune não é atingido, como antes). O golpe gasta 1 de mana, e cada mana a mais soma +10% no alvo, como nos outros Magos.
- **Painel da carta:** “3000W · Passivo · Dano em área: eletrocuta todos os oponentes em um só golpe.” e o link **Ver ficha ilustrada**, com a ficha do autor (`assets/arena/character-sheets/eletric.webp`).
- Textos da arena e da tela de carregamento com o novo golpe: “3000W · Eletric eletrocuta toda a equipe adversária.” e “Eletric eletrocuta todos os oponentes em um só golpe: 200 de dano em cada um.”
- Os mesmos números no laboratório (`js/lab/characters.js`), no manifesto do kit e na tabela de `docs/CARTAS_KIT.md`.

## v0.90.0 — Tela de estatísticas no fim das partidas

- **Toda série termina na tela de estatísticas**, montada sobre a referência do autor (1920 × 1080), na vitória e na derrota:
  - **à esquerda**, sobre o céu escurecido: o resultado (VITÓRIA em dourado ou DERROTA em vermelho), **Abates**, **Dano**, **Aproveitamento** e **Tempo total em batalha**, e embaixo o **Tier** com os ícones enviados (SSS, SS, S, A, B, C, D e F);
  - **no meio**: as recompensas, com a moeda e o troféu enviados (**+ moedas**, **+ XP** em magenta e **± troféus**);
  - **à direita**: a arte do personagem que o jogador usou, presa ao canto da tela. O Penxy foi recortado da própria referência. Mike, Sam, Nully, Unicorn, Eletric, Petra e Chama usam os recortes da tela de modos, e os outros personagens mostram a carta, inclinada e flutuando.
- **Contadores da série no motor:** dano causado e sofrido, abates, quedas, cura, ataques, habilidades e vezes passadas por escolha, por carta, somados em todas as rodadas.
- **Desempenho (0 a 100) e Tier** (improviso, como pedido):
  - o desempenho junta 35% da participação no dano da equipe (cura conta 80%), 25% dos abates, 15% da sobrevivência, 10% das ações (contra vezes passadas por escolha) e 15% dos pontos da equipe na série;
  - Tier: SSS a partir de 92, SS 84, S 75, A 63, B 50, C 38, D 25 e F abaixo disso;
  - o aproveitamento acompanha o Tier: LENDÁRIO, INCRÍVEL, EXCELENTE, ÓTIMO, BOM, REGULAR, RUIM e PÉSSIMO.
- **Recompensas crescem por igual com o desempenho (D) e dependem do resultado:**
  - vitória: 60 + 0,9·D moedas, 25 + 0,45·D de XP e +(20 + D/5) troféus (de 60 a 150 moedas, 25 a 70 XP e +20 a +40 troféus);
  - derrota: 20 + 0,5·D moedas, 5 + 0,2·D de XP e −(45 − D/3) troféus (de 20 a 70 moedas, 5 a 25 XP e −45 a −12 troféus);
  - o exemplo da referência confere: derrota com Tier D e aproveitamento ruim (desempenho 30) dá +35 moedas, +11 XP e −35 troféus.
- **Perfil salvo no navegador:** moedas, XP, troféus e partidas somam no mesmo perfil do menu, então as moedas e as partidas do menu mudam depois de cada série. O nível do menu (Lv) passou a seguir o XP (1 nível a cada 100). Com dois jogadores, o perfil recebe as recompensas do Jogador 1.
- **Botões:** na vitória, **Continuar** leva à comemoração (`vitoria.html`), como antes; na derrota, **Jogar de novo** ou **Menu**. Com dois jogadores, botões “Jogador 1” e “Jogador 2” mostram as estatísticas de cada um (começa pelo vencedor).
- **Animação:** o painel escuro entra pela esquerda; o título cai com um tremor; as linhas entram uma a uma com os números subindo; as recompensas saltam (a moeda gira, o XP pulsa, o troféu sobe ou cai balançando); o Tier bate na tela com um clarão e um anel de luz e depois fica brilhando. As nuvens andam devagar, a arte respira (Penxy, Chama e cartas flutuam) e, na vitória, estrelinhas piscam em volta da arte.
- **Sons sintetizados**, sem arquivos, seguindo o mudo e o volume do jogo: entrada, acorde de vitória ou queda de derrota, um toque por linha, moeda, XP, troféu ganho ou perdido, a batida do Tier (mais brilhante quanto melhor o Tier) e os botões.
- Clicar ou apertar Enter durante a entrada mostra tudo de uma vez. Com movimento reduzido, a tela aparece pronta, sem animação. O foco fica preso na tela e vai para o botão no fim da entrada.
- **ZIP:** passa a levar a tela de estatísticas e a comemoração (`vitoria.html`, que faltava). No ZIP, o botão Menu some (não há menu) e a comemoração volta para `batalha.html`.

## v0.89.2 — Sons de interação na tela de modos

- **A tela de modos ganhou sons**, sintetizados na hora (Web Audio), sem arquivos de áudio:
  - **passar o mouse num painel:** sininho com um sopro de brilho; cada painel tem o seu tom (1 Jogador mais grave, VS mais agudo);
  - **setas do teclado:** um toque curto a cada painel;
  - **escolher o modo:** batida grave, sopro e estrelinhas, com a melodia de cada modo (1 Jogador: arpejo; Coop: o arpejo em dueto; VS: acorde de choque com tinido metálico);
  - **“Pular banimentos”:** dois toques subindo ao marcar e descendo ao desmarcar, e um tique ao passar o mouse;
  - **extra entrando num painel:** um puf de brilho com estrelinhas e um “boing”, bem baixinho, porque acontece sozinho.
- Os sons seguem as preferências do jogo: com o som desligado, nada toca, e o volume é o mesmo do resto do jogo.
- O navegador só libera o áudio depois do primeiro clique ou tecla na página. Antes disso, passar o mouse não faz som; o clique que escolhe o modo já toca.
- Arquivo novo: `js/selecao/modos-sons.js`. Sem ele, a tela funciona em silêncio.

## v0.89.1 — Extras no lugar dos personagens da tela de modos

- **Os mascotes não voam mais pela tela.** Eletric, Unicorn, Petra, o personagem de pedra e o Chama agora entram **de vez em quando dentro dos painéis, no lugar dos personagens** (Mike, Sam, Nully e os demônios), como pedido pelo autor.
- **Como acontece:**
  - ao abrir a tela, cada painel tem 30% de chance de já começar com um extra;
  - depois, cada painel, no seu ritmo, chama um extra para o lugar de um personagem por 5 a 8 segundos e devolve o personagem;
  - há no máximo dois extras em cena, nunca o mesmo em dois painéis, e o painel em foco (mouse ou setas) não troca.
- **Animação da troca:** quem sai afunda clareando; quem entra sobe com mola num clarão, com um anel de luz e estrelinhas no lugar. Cada etapa termina no fim da própria animação.
- **Encaixe:** as artes extras vêm cortadas embaixo e à direita.
  - O corte fica fora do recorte do painel: a base abaixo da borda de baixo e o lado cortado além da borda inclinada.
  - Nas vagas da esquerda (Nully e o demônio roxo), o extra entra espelhado, olhando para o parceiro, com o corte para fora da borda esquerda.
  - A Petra, cortada também à esquerda, tem esse lado esmaecido. O Chama, inteiro, flutua.
- Com movimento reduzido, o sorteio do começo continua, mas não há trocas sozinhas nem animação.

## v0.89.0 — Tela de modos de jogo nova

- **A pergunta do modo virou a tela da referência do autor:** três painéis inclinados lado a lado, cada um com a arte de fundo, os personagens e a faixa escura do título no alto:
  - **1 Jogador** (“Batalhe em uma arena sozinho vs bots!”): o Mike no campo;
  - **2 Jogadores Coop** (“Você e seu amigo em uma equipe vs bots!”): Sam e Nully diante da árvore vermelha;
  - **2 Jogadores VS** (“Desafie seu amigo em uma batalha!”): os dois demônios nas ruínas.
- As posições, a escala de cada arte e o tamanho dos títulos foram medidos na própria referência (1920 × 1080) e convertidos para o palco da arena (1600 × 900).
- **Fundo animado:** o céu estrelado e os pilares de cristal se alternam devagar, com raios de luz girando e estrelas piscando.
- **Mascotes (improviso com as artes enviadas):** o Eletric, o Unicorn e a Petra espiam por trás dos painéis; o personagem de pedra fica no canto e o Chama flutua no alto, à esquerda. Eles balançam e reagem ao painel em foco: o mascote daquele painel sobe e os outros se abaixam.
- **Animações de espera:**
  - os painéis entram em sequência;
  - os personagens respiram (os demônios do VS se encaram, inclinando-se);
  - o fundo de cada painel se move devagar;
  - um brilho cruza cada painel de tempos em tempos e estrelinhas piscam sobre a arte.
- **Interação:**
  - ao passar o mouse, o painel sobe, ganha um contorno de luz e aproxima a arte, o título fica dourado e os outros painéis escurecem;
  - as setas do teclado passam o foco entre os painéis, e Enter escolhe;
  - ao escolher, há um clarão no painel, estrelas saem do ponto do clique e os outros painéis se afastam antes de a seleção aparecer.
  - Só a área do paralelogramo responde ao mouse.
- **Pular banimentos** continua na mesma tela, numa caixa própria no canto inferior esquerdo, como na referência.
- Com movimento reduzido ligado no sistema, as animações param e a tela some na hora da escolha.
- Arquivos novos: `js/selecao/modos.js`, `css/modos.css` e as artes em `assets/modos-v089/`. As regras antigas da pergunta saíram de `css/selecao.css`.
- Testes novos: `tests/modos.test.js` e `scripts/check-modos-browser.js` (`npm run test:modos`).

## v0.88.0 — Deuses primordiais e Fragmentos Primordiais

- **Zeneerian e Zédia agora são os deuses do jogo.** Não aparecem na seleção (a grade mostra os dois com o selo **DEUS**, “3 fragmentos”) e só entram na batalha quando uma equipe junta os **3 Fragmentos Primordiais**.
- **Fragmentos:** existem só 3 em toda a série. Eles chegam ao acaso **junto com as cartas de apoio**, com 1 chance em 3 por carta entregue. Por isso só a equipe de um jogador recebe fragmentos (os bots não ganham cartas de apoio). Os fragmentos ficam na **bandeja no meio, embaixo da tela**, com a arte nova do Fragmento Primordial. Cada fragmento novo toca o efeito do Zeneerian na carta da bandeja.
- **Escolha do deus:** com os 3 juntos, a partida pausa numa janela no centro da tela com as duas cartas impressas, e o jogador escolhe **Invocar Zeneerian** ou **Invocar Zédia**. Não dá para fechar a janela sem escolher. O deus entra como **5ª carta da equipe**, no fundo da fila (controlado pelo bot), com o efeito de invocação. Ele continua nas rodadas seguintes, restaurado como os outros. Só há um deus em campo por vez, e enquanto ele estiver vivo não aparecem fragmentos novos. **Se o deus cair, os 3 fragmentos voltam ao vazio** e podem ser encontrados de novo.
- **Zeneerian** (números da carta impressa: 999 de vida, 100 de ataque, velocidade 7, fôlego 12): a **Presença** atinge todos os oponentes de uma vez, sem esquiva, sem Parry e sem redução de dano. Ela também ignora proteção, Retaguarda, Duelista, fogo, Sarck e o tubarão; a interface mostra quais habilidades foram ignoradas.
- **Zédia** (999 de vida, sem ataque, sem velocidade e fôlego 0, como na carta impressa): não age. Enquanto ela estiver viva, **os aliados, exceto Sarck, não podem ser eliminados**: o golpe fatal os deixa com 1 PV, com o efeito **VIVA!**. Ela é **imune a eliminação instantânea** (execução da katana, Magnum do Sheriff), mas cai com dano comum.
- **Pular banimentos** deixou de banir Zeneerian e Zédia automaticamente, porque agora eles já ficam fora da seleção.
- A fila da perspectiva ganhou a 5ª posição (gerada por `scripts/perspectiva-filas.py`) para a carta do deus.
- Testes novos: `tests/deuses.test.js` e `scripts/check-deuses-browser.js` (`npm run test:deuses`).

## v0.87.0 — Hipnose do Barn

- **Efeitos novos do Barn (Hipnose)**, no estilo mangá: cut-in com o rosto do Barn, pêndulo, espirais e olhos hipnotizados no alvo, que fica com as espirais e o emblema de hipnose enquanto estiver preso. Desfazer a hipnose ou trocar de alvo faz o antigo acordar com o efeito de libertação.
- **Regra nova (da referência do autor):** o hipnotizado sofre **120 de dano fixo a cada vez do Barn**. O valor é o ataque impresso na carta do Barn (“120 Atk | Hypnosis”); o 160 do arquivo de efeitos era só um exemplo. O dano é fixo: não sofre redução de dano (Z-Zus leva 120, não 96). Hipnotizar não causa dano na hora; o dano começa na vez seguinte do Barn. Se o Barn estiver imobilizado (petrificado, por exemplo), não há dano.
- A descrição da carta foi atualizada: “Barn hipnotiza um oponente e nenhum dos dois age. Na própria vez, Barn pode trocar o alvo ou desfazer a hipnose, e o hipnotizado sofre 120 de dano fixo a cada vez do Barn.”
- Integração com a arena: o efeito congela na pausa, para se a partida for cancelada e fica preso a uma camada sobre a arte pintada da carta (as cartas da arena são SVG); os estados somem quando a hipnose acaba ou a carta sai de campo.
- Testes novos: `tests/barn.test.js` e `scripts/check-barn-browser.js` (`npm run test:barn`).

## v0.86.0 — Contorno da queimadura do Chama

- **O fogo da queimadura agora contorna a carta por igual.** Antes, o efeito seguia o contorno da arte do personagem, esticada numa caixa que não tinha o formato nem o tamanho da moldura visível; por isso o fogo saía torto, mais grosso de um lado e fora das pontas. Agora a queimadura tem uma camada própria, colocada exatamente sobre a moldura pintada e com a silhueta dela (a mesma que os outros efeitos usam), e o fogo nasce em toda a borda, inclusive nas pontas de cima e de baixo.
- O desgaste da Petra continua na arte, sem mudança.
- Teste novo: `tests/v086.test.js`; `scripts/check-chama-v3-browser.js` confere que a camada do fogo fica alinhada à moldura (diferença menor que 2 px).

## v0.85.0 — Chama v3.1

- **Efeitos do Chama atualizados para a v3.1:** o fogo volta a ser o da animação original (luzes macias somadas e línguas de fogo esticadas para cima), no lugar do fogo de contorno de nanquim da v3. A encenação de mangá continua: cut-in com o rosto do Chama, faixa com o nome do golpe, linhas de velocidade, quadros de impacto, câmera lenta e “BOOOM!!”.
- **Queimadura:** as chamas nascem em toda a borda externa da arte e contornam a carta inteira; o miolo da carta continua à vista. O emblema de fogo segue mostrando os turnos que faltam.
- Os mesmos ajustes da arena da v0.83.0 foram reaplicados: pausa, cancelamento, mira na arte pintada, queimadura na camada da carta e arte do Chama pré-carregada para o cut-in. O laboratório do Chama também usa a v3.1.

## v0.84.0 — Seleção sem banimentos (modo temporário)

- **Pular banimentos:** na pergunta do modo de jogo, a caixa **“Pular banimentos (vai direto às escolhas)”** faz a seleção começar nas oito escolhas, com **Zeneerian e Zédia já banidos** automaticamente (aparecem como “banido por Automático” e o registro da partida mostra “Banidos: Zeneerian, Zédia.”). Vale para 1 jogador e para os dois modos de 2 jogadores. As áreas de banidos ficam ocultas e os Líderes avisam “Sem banimentos: direto às escolhas!”.
- Pelo endereço: `?banimentos=0` (por exemplo, `?jogadores=1&banimentos=0`).
- Sem a opção, nada muda: a seleção continua com os banimentos.
- É um modo temporário, feito para ser fácil de remover depois.
- Testes novos: `tests/sem_banimentos.test.js` e `scripts/check-sem-banimentos-browser.js` (`npm run test:sem-banimentos`).

## v0.83.0 — Efeitos do Chama v3

- **Chama com os efeitos novos (v3), em estilo anime/mangá:** fogo com contorno de nanquim, linhas de velocidade, faixa com o nome do golpe, quadros de impacto, onomatopeias, tremor e câmera lenta no acerto. O som continua sintetizado e segue o volume e o mudo da arena.
  - **Fire Ball:** carga com o cut-in do rosto do Chama, a faixa “FIRE BALL! · Queima 6 turnos”, a bola em arco e o “BOOOM!!” no alvo, que fica queimando por 6 turnos (50 por pulso).
  - **Esquentadinho (revide):** quem ataca o Chama leva a veia de raiva, o vapor e o jato de chamas, e queima por 3 turnos (35 por pulso).
  - **Queimadura:** as chamas saem do contorno da carta, com o emblema de fogo mostrando os turnos que faltam; cada pulso explode o fogo e, no último, a carta solta fumaça.
- Integração com a arena mantida: o golpe congela na pausa, para se a partida for cancelada, mira na arte pintada da carta e a queimadura fica na camada da carta (some quando ela sai de campo). As cartas da arena são desenhadas em SVG, então a arte do Chama vai pré-carregada para o cut-in.
- O laboratório do Chama (`laboratorio-chama.html`) também usa a v3.
- Testes novos: `tests/v083.test.js` e `scripts/check-chama-v3-browser.js` (`npm run test:chama`).

## v0.82.1 — Mapa sorteado a cada série

- A batalha agora tem **dois mapas**: **Cristais** (o cenário de antes, com o piso xadrez rosa) e **Caverna do Trono** (lava e piso de pedra). Cada série sorteia um deles ao começar, com a mesma chance; uma nova série sorteia de novo.
- O cenário só aparece na batalha: menu, seleção e as outras páginas não mudam.
- Para fixar um mapa (testes ou preferência): `?mapa=cristais` ou `?mapa=caverna` no endereço.

## v0.82.0 — Cenário Caverna do Trono

- **Fundo novo, animado em loop:** a arena agora acontece numa caverna vulcânica criada a partir da referência enviada — estalactites e estalagmites com contorno de lava, uma cascata de lava descendo até um portal circular abraçado por dois chifres e asas de espinhos, um trono no alto e a escadaria de pedra que desce até a arena.
  - Animações: a lava da cascata e do portal escorre sem parar, o brilho da lava pulsa, os contornos das rochas tremulam como fogo, brasas sobem e gotas de lava pingam das pontas perto da cascata.
  - Desenhado em vetor (nítido em qualquer tamanho) e embutido no código, então funciona também aberto direto do arquivo (ZIP).
- **Piso coerente com a cena:** o xadrez que corre continua, agora em lajes de pedra vulcânica (o cinza da escadaria) com rejunte de lava, brilho pulsando perto do horizonte e a linha do horizonte em tons de fogo.
- Com **Movimento reduzido** (opção da arena ou do sistema), o cenário fica parado.
- Testes novos: `tests/v082.test.js` e `scripts/check-cenario-browser.js` (`npm run test:cenario`).

## v0.81.0 — Modo de 2 jogadores locais

- **2 jogadores na mesma tela:** antes da seleção, a arena pergunta o modo: **1 Jogador**, **2 Jogadores · mesmo time** ou **2 Jogadores · times separados**. Cada pessoa controla um personagem; os outros seis lugares continuam com bots.
  - Mesmo time: Jogador 1 e Jogador 2 na equipe azul, contra quatro bots.
  - Times separados: Jogador 1 na equipe azul e Jogador 2 na vermelha, cada um com três bots aliados.
  - O endereço também escolhe o modo: `?jogadores=2&times=mesmo`, `?jogadores=2&times=separados` ou `?jogadores=1`.
- **Seleção:** o Jogador 2 bane e escolhe na própria vez (o título mostra “VEZ DO JOGADOR 2!”); os lugares mostram “Jogador 1” e “Jogador 2” com cores próprias (azul-claro e laranja). O Líder da equipe de cada pessoa sugere e comenta.
- **Batalha revezando:** a vez segue a velocidade, como sempre. Quando chega a vez da outra pessoa, aparece o aviso grande “VEZ DO JOGADOR N” com o personagem e a equipe; a mensagem mostra “Jogador N · sua vez”, o topo mostra “JOGADOR N” e o painel da direita passa para o personagem dela. As cartas das pessoas têm as marcas J1 e J2.
- **Apoios:** nos times separados, cada equipe com uma pessoa tem a própria mão e recebe a própria carta a cada reset de velocidade (com as mesmas regras: só com 4 personagens em campo e só com vaga). A mão mostrada é a da equipe da vez. Com 1 jogador ou no mesmo time, nada muda.
- **Vitória:** nos times separados, a tela de vitória é a da pessoa da equipe vencedora.
- **Estátua da Rayvilin:** o efeito usava a primeira imagem dentro da carta, que é o emblema da habilidade, como se fosse a arte. Se o emblema ainda não tivesse carregado (ou falhasse), o efeito podia esperar para sempre. Agora usa a arte da carta e nunca espera mais de 1,5 s pela imagem.
- **Proteção contra efeitos sem fim:** se uma ação passar de 45 s de jogo (sem contar pausa e diálogos), a arena a libera em vez de ficar presa em “Ataque em andamento…”. Se o golpe ainda não tinha acontecido, a vez continua.
- Testes novos: `tests/dois_jogadores.test.js`, `tests/v081.test.js` e `scripts/check-dois-jogadores-browser.js` (`npm run test:dois-jogadores`).

## v0.80.0 — Efeitos do DD-X, da Elish e Mike v0.4.0

- **DD-X:** o ataque básico usa o efeito **Fish** (duas peixadas, uma de cada mão) e a habilidade **Cardume** usa os quatro braços (quatro peixes e o cardume fechando sobre o alvo). Os números de cada golpe somam o dano real (por exemplo, 45 + 45 no Fish e 22 + 22 + 22 + 24 no Cardume), já com armadura, esquiva ou Parry. O Duelista do Sheriff continua saindo antes do Cardume.
- **Elish:** o ataque básico mostra “Def ou Atk?”, escolhe ATK e dispara a **Lazer Gun** com o dano real (100). A cura (Def) usa o mesmo efeito em azul e mostra o valor de fato recuperado. Quando o golpe não tira vida, o efeito não mostra número.
- **Mike:** efeito atualizado para a v0.4.0 (AK-47, Retaguarda e aura). O som segue o volume e o mudo da arena.
- Os três efeitos miram na moldura pintada da carta, param quando a partida é cancelada e (Elish) congelam na pausa.
- **Retrato do jogador:** o canto inferior direito mostrava a imagem antiga com números impressos (a Elish aparecia com 80 ATK e 240 PV). Agora mostra a carta viva, com os valores atuais.
- Testes novos: `tests/v080.test.js` e `scripts/check-v080-browser.js` (`npm run test:v080`).

## v0.79.0 — Queda de forma do Dashow Only

- Quando a forma do Dashow Only em campo cai (por dano, execução ou Duelista) e a outra forma tem vida na reserva, a outra **assume o lugar** com essa vida e **perde a habilidade de troca** até o fim da rodada. A segunda queda elimina a carta.
- A forma que entra chega sem os estados da que caiu (pedra, sono, atordoamento, hipnose, livro, guitarra, queimadura).
- Na arena, a carta passa a ser a da forma que entrou, a aura TROCA some e a ficha mostra “Troca perdida”. O registro e a mensagem mostram, por exemplo, “Dashow Only caiu · WOHS assume o lugar e perde a troca”.
- Teste novo: `tests/dashow_queda.test.js`, que cobre a queda do Dashow, a do WOHS, a execução do I Magnum e a segunda queda.

## v0.78.0 — Tributo dos Destroyers e balanceamento

- **Tributo dos Destroyers (Fúria):** ele não existia no jogo. Agora, ao atacar, o Destroyer rola um d6; com 1 ou 2, o golpe causa +15 de dano. Isso acontece em cerca de 1/3 dos ataques: 33,7% em 3.000 ataques simulados. Não vale quando o golpe é esquivado, bloqueado ou é uma execução. A ficha mostra “Tributo · Fúria”, e a mensagem do ataque mostra “Fúria (+15)” quando sai.
- **Buffs:**
  - Linix: Afiação de 35% para 45% da vida máxima do alvo;
  - Elish: ataque de 90 para 100 (a cura dela usa o ataque, então também passa a 100).
- **Nerfs:**
  - Fonior: bônus de ataque por alma de +15 para +5 (no jogo estava +15, não +10; a vida por alma continua +40);
  - Rayvilin: Oxtail de 130 para 110.
- As cartas, as descrições e os efeitos (Afiação, Oxtail, Alma Tomada) usam os valores novos.
- Teste novo: `tests/v078.test.js`.

## v0.77.0 — Imobilizados, apoios, mana dos Magos e correções visuais

- **Paralisados e imobilizados** (petrificado, dormindo, atordoado ou hipnotizado, os estados que fazem perder a vez):
  - não usam tributos de classe: a cura do Suporte, a mana do Mago, a esquiva do Assassin e o Parry do Fighter;
  - não mantêm habilidades ativas: a proteção do Z-Zus deixa de desviar o golpe, a guitarra do Jonh não causa dano e a hipnose do Barn não segura o alvo.
  - Passivas, como o Duelista do Sheriff e as reações, continuam.
- **Cartas de apoio:**
  - uma carta a cada reset de velocidade;
  - com 3 personagens ou menos da equipe em campo, nenhuma carta nova;
  - com a mão cheia, nada é entregue até abrir uma vaga, e a pergunta de troca saiu.
- **Magos:**
  - só atacam com pelo menos 1 de mana, e o ataque gasta essa mana;
  - cada mana adicional dá +10% (2 de mana = +10%, 3 = +20%);
  - na escolha de mana, as opções vão de 1 a 3; com só 1 de mana, o ataque sai direto;
  - sem mana, a dica explica que é preciso esperar a mana voltar (a cada dois turnos), usar uma habilidade ou passar;
  - a IA dos bots segue a mesma regra.
- **Cartas pálidas:** a animação de morte termina clara e segurava esse último quadro. Agora as animações terminadas são retiradas das cartas vivas ao fim de cada ação, e uma carta que volta na rodada nova chega limpa.
- **Cartas uma por cima das outras na rodada nova:** as cartas caídas guardavam o lugar antigo e dividiam a posição com a carta que tinha avançado. Agora a carta caída sai da fila, e no começo de cada rodada todas vão direto para o lugar, sem deslizar umas sobre as outras.
- Testes:
  - novos: `tests/v077.test.js` e `scripts/check-v077-browser.js`; a versão anterior falha nele por causa do lugar duplicado;
  - atualizados: `tests/support_hand.test.js` (regra nova dos apoios), `tests/speed_cycles.test.js` e `tests/ia.test.js`.

## v0.76.0 — Tributo dos Suportes em 7%

- O Tributo de cura dos Suportes passou de 15% para **7% da própria vida máxima a cada dois turnos corridos** (Zuri 460 → +32, Elish 450 → +32, Unicorn 390 → +27). O valor fica numa constante da regra (`SUPPORT_TRIBUTE` em `js/penxy/battle.js`), e a ficha da carta lê a porcentagem dela.
- Teste novo: `tests/tributo_suporte.test.js`. Ele confere os 7%, o intervalo de dois turnos, que só os Suportes recuperam, que a cura não passa da vida máxima e que a ficha mostra 7%.

## v0.75.0 — IA das batalhas

Os bots (aliados e adversários) passaram a decidir com uma IA nova (`js/penxy/ia.js`), no lugar da lista fixa de regras (“bater no de menor vida, usar a primeira habilidade possível e gastar toda a mana”).

- **Como decide:** na vez do bot, a IA lista tudo o que ele pode fazer: atacar cada alvo (no caso dos Magos, com cada quantidade de mana), usar cada habilidade ou passar. Cada opção é simulada 24 vezes com as regras reais do jogo e os dados sorteados. Depois da jogada, as duas equipes seguem até a próxima vez do bot (até 14 vezes), e o campo é avaliado.
- **O que a avaliação considera:**
  - cartas vivas e a ameaça de cada uma (dano por vez e o peso das habilidades, como execuções, controle, cura e proteção);
  - a vida efetiva (escudos como os 70% do Cavaleiro, a reserva do Dashow/WOHS e a imortalidade da Oni);
  - estados (petrificado, dormindo, atordoado, hipnotizado, marcado pelo livro, queimando);
  - a mana guardada;
  - vencer a rodada, e quanto antes, melhor.
  Todas as opções usam a mesma sequência de dados, para a comparação ser justa.
- **Na prática:**
  - dá o golpe final em vez de esperar os aliados;
  - elimina a ameaça que está ao alcance antes de bater no tanque;
  - usa a Cura Vitalícia quando os aliados estão caindo;
  - nunca cura um inimigo;
  - pesa o risco do Duelista do Sheriff, do revide da Chama, do tubarão do Endrik e do Jumpscare do Sarck;
  - gasta só a mana que garante a eliminação.
- **Intenção na tela:** enquanto o bot pensa, a mensagem mostra o que ele vai fazer (“Endrik · bot da equipe Vermelha · pode eliminar Petra”), e a jogada é essa.
- **Desempenho:**
  - cerca de 15 ms por decisão;
  - num torneio de 200 séries com as mesmas equipes nos dois lados, a IA nova venceu 60% das séries e 58% das rodadas contra a regra anterior;
  - contra jogadas aleatórias, a IA nova vence 75% e a regra anterior, 68%: a sorte pesa bastante neste jogo.
- A Assombração da Penxy continua com a regra própria (a mente tem trocas e saída). A regra anterior fica como reserva, se a IA falhar.
- Testes novos:
  - `tests/ia.test.js`: cenários com a decisão certa, sem mexer na partida real, reproduzível e uma série inteira;
  - `scripts/check-ia-browser.js` (`npm run test:ia`): intenção na mensagem igual à jogada;
  - `scripts/ia-torneio.js` (`npm run test:ia-torneio`): torneio sem navegador contra a regra anterior.

## v0.74.0 — WOHS, a segunda forma do Dashow Only

A habilidade do Dashow Only trocava pela mesma carta. Agora ela troca pelo **WOHS**, com a carta enviada pelo autor e os valores impressos nela.

- **Carta do WOHS** (`assets/cartas-virgens-v066/wohs.webp`): a arte enviada, com a velocidade, o ataque, a vida e os rótulos “Atk” e “Life” apagados (o fundo foi reconstruído e a divisa do painel redesenhada em linha reta). O jogo escreve esses valores durante a partida, como nas outras cartas virgens. O nome “WOHS”, o “I Heart Attack” e o fôlego 10 continuam impressos na arte.
- **Valores da carta:** 160 de vida, 130 de ataque (Heart Attack), 7 de velocidade, fôlego 10 e losango de Assassin. Como Assassin, o WOHS esquiva pela velocidade e é anulado pela Retaguarda do Mike. Ele não tem o escudo de −5% do Dashow.
- **Troca:** cada forma tem a própria vida. O WOHS começa na reserva com a vida cheia (160). A forma que sai leva a vida e os bônus que tinha e recupera 15 PV por turno corrido, até a vida máxima da carta dela. A fila de velocidade se reorganiza com os 7 de velocidade do WOHS.
- **Na arena:** a carta em campo, o painel do jogador (nome, retrato, vida e ataque), a ficha e o registro (“Player 2 · Dashow Only → WOHS”) mostram a forma em campo. Na animação da troca, a carta que entra é a do WOHS, e a arte só muda quando a animação termina. A alma do Heart Attack e o fantasma da troca são recortados da arte do WOHS.
- Testes novos: `tests/wohs.test.js`. `test:sheriff-dashow` confere a carta do WOHS em campo (7, 130, 160) e o Heart Attack com 130.

## v0.73.0 — Filas alinhadas e a Rayvilin Górgona

- **Filas alinhadas:** as cartas de cada equipe estavam tortas. O topo e a base das molduras dobravam na segunda carta, e a escala diminuía de forma irregular. A equipe vermelha também parecia flutuar mais ao fundo que a azul. Agora as duas equipes estão no mesmo chão, com um horizonte comum no topo do piso. Em cada fila, o topo e a base das molduras seguem retas que convergem para um ponto de fuga, e as cartas diminuem por igual: a de trás tem 60% da altura da da frente.
  - A equipe do jogador subiu cerca de 40 px na perspectiva (base da carta da frente de 702 para 660) e ficou um pouco menor, como quem foi para trás no campo.
  - As duas filas se espelham, com a mesma inclinação. As cartas da frente das duas equipes ficam com o centro na mesma altura.
  - Cada carta de trás continua com uma boa parte à mostra: 88%, 72% e 61% na azul; 91%, 74% e 63% na vermelha.
  - A geometria sai de `scripts/perspectiva-filas.py`: ajuste os números lá e rode com `--gravar`.
- **Rayvilin, a Górgona:** efeitos novos enviados pelo autor (`rayvilin-efeitos.js`), agora em `js/penxy/efeito-rayvilin.js`, com a mesma API.
  - **Oxtail:** o açoite do rabo de serpente, com quadros de vaso grego de figuras negras e a placa de mármore com o nome do golpe. O número mostrado é o dano real (antes aparecia 130 mesmo contra a armadura do Cavaleiro), e só uma vez.
  - **Estátua:** templo com colunas jônicas, a cabeleira de serpentes, o olhar petrificante e o dado das Moiras. Com 1, 2 ou 3, a carta vira mármore no contorno real da arte, com o medalhão da Górgona no lado que fica à mostra. Com 4, 5 ou 6, o escudo de bronze de Perseu devolve o olhar.
  - **Libertação e execução:** rachaduras douradas e “LIBERTO!” quando um aliado quebra a pedra. Quando não quebram a tempo, o açoite inevitável despedaça a estátua.
  - Integração: cancelamento e pausa da arena, pontos da arte (olhos, serpente, rabo, estrela) medidos na moldura pintada e contorno real da carta. A estátua é recortada na arte da carta em SVG; a versão anterior virava um retângulo. A execução e a remoção da estátua sempre terminam, mesmo se a ação for cancelada no meio, e não prendem o turno.
- Testes novos: `tests/v073.test.js` (retas, espelho e chão comum lidos do CSS, gerador em dia e ganchos da Rayvilin) e `scripts/check-rayvilin-browser.js` (`npm run test:rayvilin`). `test:perspectiva` agora confere as retas e o alinhamento.

## v0.72.0 — Sheriff verde e Dashow × WOHS

Efeitos enviados pelo autor (`sheriff-efeitos.js` e a nova versão de `dashow-efeitos.js`), agora em `js/penxy/sheriff-fx.js` e `js/penxy/dashow-fx.js`. Os valores numéricos continuam os da versão atual.

- **Sheriff verde (novo, Assassin):** 190 PV, 5 VEL, 3 de fôlego, carta virgem e estrela própria (×1). Não tem ataque fixo: a carta mostra “—”.
  - **I Magnum:** o Sheriff rola um d6. Com 1, 2 ou 3 o alvo é eliminado na hora; com 4, 5 ou 6 o tiro passa raspando. Tela em sépia, dado 3D, mira, BANG, buraco de bala e o carimbo “ELIMINADO”. Retaguarda do Mike, imunidade do Zeneerian e a proteção do Z-Zus continuam valendo; nesses casos o efeito mostra “FALHOU”.
  - **Duelista (no lugar da esquiva do Assassin):** quem ataca o Sheriff rola um d6. Com 1, 2 ou 3 o ataque acerta; com 4, 5 ou 6 o Sheriff saca primeiro, elimina o atacante e o ataque não acontece. Vale para o ataque básico, o Chute e o Cardume. Zeneerian ignora o Duelista.
- **Dashow Only × WOHS:** a segunda forma é o WOHS.
  - **Heart Attack:** o ataque do WOHS. A alma sai da carta, arranca o coração do alvo, morde e o monitor cardíaco zera. Se o alvo sobrevive, volta a bater fraco; com o golpe fatal, a linha fica reta. O número mostrado é o dano real.
  - **Aura de troca:** na vez do jogador com Dashow, a carta ganha o contorno “TROCA”, com os símbolos de quem vai entrar. Clicar na carta troca de forma.
  - A carta escreve o ataque da forma em campo (“Lazer Descharge” ou “Heart Attack”). Na troca, quem entra pousa com a assinatura dele: o WOHS espirra nanquim e o fantasma faz “BOO!”; o Dashow acende o olho e solta faíscas.
- **Resultado real nos efeitos:** antes da animação, a arena ensaia o ataque numa cópia da partida com os mesmos sorteios. Assim o Magnum, o Duelista e o Heart Attack mostram exatamente o que vai acontecer (quem cai, quem resiste, o dano).
- **Seleção com 31 personagens:** a grade passou a ter 7 personagens por fileira, em 5 fileiras, acima do aviso de vez. A última fileira fica centrada no painel.
- Tocar na tela durante um efeito do Sheriff ou do Dashow acelera a animação 3×.
- Testes novos: `tests/sheriff.test.js`, `tests/efeitos_v072.test.js` e `scripts/check-sheriff-dashow-browser.js` (`npm run test:sheriff-dashow`).

## v0.71.0 — Efeitos coerentes com a perspectiva

Verificação dos efeitos depois da perspectiva da v0.70.0. As marcas de uma carta de trás eram desenhadas numa camada acima de todas as cartas e pintavam sobre a carta da frente: de 2% a 13% da carta da frente, conforme o efeito.

- **Marcas atrás das cartas da frente:** o desenho de cada marca é recortado pela silhueta das cartas à frente (moldura e faixa de vida), com a mesma ordem de camadas do CSS (`GoghosCardShape.behind`). Vale para:
  - presa do Draktar (inclusive a mira que trava);
  - livro do Vaglar (inclusive o selo que se forma);
  - Estrela Celeste da Unicorn;
  - aura e lentidão da Penxy;
  - moldura do aliado protegido pelo Z-Zus (o fio de luz continua por cima, ligando as cartas);
  - aura da Adrenalina Oni.
- **Selos no lado visível:** a mira do Draktar, o selo do Vaglar, a estrela da Penxy, o selo da Unicorn e o escudo do Z-Zus vão para o lado da carta que a carta da frente não cobre. Pelo mesmo motivo, os selos de Mike e Cavaleiro nas cartas de trás vermelhas, as bolinhas de buff/nerf nas cartas de trás azuis e os rótulos de marca com efeitos reduzidos também mudam de lado.
- Golpes, projéteis e explosões de ataque continuam à frente de tudo, como ação do momento.
- Teste novo: `scripts/check-sobreposicao-browser.js` (`npm run test:sobreposicao`). Em 14 casos (sete efeitos, nas duas equipes), ele mede pixel a pixel, com e sem as camadas de efeito, que nada pinta sobre as cartas da frente e que a marca continua visível na parte descoberta da carta.

## v0.70.0 — Perspectiva do campo e nova mão de apoios

Feito a partir da referência enviada pelo autor. Só mudaram a disposição das cartas e a área dos apoios (`css/arena-perspectiva.css`).

- **Perspectiva:** cada equipe forma uma fila em profundidade. A carta da frente é a maior e as três seguintes diminuem, sobem rumo ao horizonte e ficam atrás da anterior, como na referência. A equipe azul tem a frente à esquerda. A vermelha é espelhada, com a frente à direita, e fica um pouco menor e mais alta, para parecer mais distante. As duas filas convergem para o centro.
- A profundidade é a ordem entre as cartas vivas. Quando uma cai, as de trás avançam e crescem até o lugar vago, com animação.
- Ao apontar ou escolher uma carta como alvo, ela sai da fila e fica à frente das vizinhas. A sua carta continua no lugar dela na fila.
- A área de clique segue a moldura da carta, para que a caixa retangular da carta da frente não roube o clique da carta de trás.
- Os tamanhos mudam por largura e altura, não por `transform`. Assim os efeitos e contornos medem a carta como ela aparece. As auras de Mike e Cavaleiro passaram a usar porcentagem e acompanham a carta quando ela muda de tamanho. O pulso da passiva da Penxy também segue a moldura.
- **Mão de apoios:** os três losangos ficam em zigue-zague sobre a faixa preta, com o do meio mais alto, contorno escuro e destaque ao apontar. A faixa ficou com o tamanho da referência. O contador aparece só como “3/3”; o título “Vagas de apoio” continua para leitores de tela. O aviso de recebimento subiu para não cobrir os losangos.
- Teste novo: `scripts/check-perspectiva-browser.js` (`npm run test:perspectiva`).

## v0.69.0 — Estrelas de habilidade com arte própria para todos

- A estrela da habilidade agora usa sempre a arte individual, nunca o recorte da carta: no botão de habilidade, no painel, na ficha e na seleção.
- Conferi cada estrela enviada com a estrela impressa na carta e corrigi três trocas da v0.66.0:
  - o golpe de katana é do Nully (estava no Stally);
  - a órbita com estrelas é do Stally (Voadora);
  - a seta de troca é do Karma, não do Dashow.
- Cinco estrelas enviadas são de personagens que não estão na arena e ficaram guardadas com o nome deles: Zikssy, Alex, Sheriff · verde, Trucc e Karma.
- Unicorn, Sam, Eletric, Petra, Dashow Only e Zeneerian não tinham estrela avulsa. As estrelas deles usam a moldura de uma estrela enviada com o símbolo impresso na própria carta (escudo com flor, soco, raio, bateria, lua e mariposa). A montagem foi conferida refazendo a do DD-X e comparando com a estrela enviada.
- Só Zédia, que ainda não tem carta, continua com a marcação “?”.
- A estrela de Penxy foi recortada só na estrela: o arquivo enviado tem uma marca solta abaixo dela, que a deixava menor que as outras.

## v0.68.0 — Transição automática entre rodadas

- Não há mais a janela com **Próxima rodada**. Quando uma rodada termina, o centro da arena mostra o troféu, quem fez o ponto (ou o empate) e o placar, com o ponto novo pulsando na cor da equipe.
- Em seguida aparece “Rodada N” e a contagem regressiva 3, 2, 1, com um bipe a cada número, e depois “LUTE!”. A nova rodada começa sozinha no “LUTE!”, com as equipes de vida cheia. Ao todo são cerca de 5,5 s.
- A contagem para enquanto uma janela está aberta (Registro, Como jogar) ou a aba está oculta, e continua de onde parou. **Reiniciar** durante a contagem cancela a transição.
- O fim da série continua como antes: tela de vitória ou janela com **Nova série**.
- Com “Efeitos” desligado ou movimento reduzido, a contagem acontece sem animações.
- Teste novo: `scripts/check-rodadas-browser.js` (`npm run test:rodadas`). `scripts/check-arena-music.js` passou a esperar a contagem e a tela de vitória e voltou a passar.

## v0.67.0 — Efeitos de Dashow, Daztirry v3 e esquiva do Assassin

Integrados os três arquivos de efeitos enviados. Os números continuam os da versão atual do jogo: os efeitos só exibem os valores, como dizem os próprios arquivos.

- **Dashow Only** (`js/penxy/dashow-fx.js`):
  - **Lazer Descharge:** o laser sai do olho do Dashow e acerta o alvo com descarga elétrica. O ataque passa a se chamar Lazer Descharge, com os 140 de dano atuais.
  - **Troca:** ao ativar Player 2 ou voltar à primeira forma, a forma em reserva aparece acima da carta e as duas trocam de lugar em arcos de luar.
  - **Regeneração:** quando a forma que estava na reserva volta, a lua sobe sobre a carta e mostra quanto ela recuperou, com os 15 PV por turno corrido atuais.
- **Daztirry v3** (`js/penxy/daztirry-fx.js`, mesma API): câmera lenta em preto e branco no Espeto do Medo, monitor cardíaco, coluna e chifres de fogo na Adrenalina Oni e brasas na morte. Continuam os 4 turnos de imortalidade e +30 ATQ da arena.
- **Esquiva do Assassin** (`js/penxy/assassino-esquiva.js`): quando um Assassin esquiva pela vantagem de velocidade, o olho dele brilha, ele some numa sombra e o golpe atravessa a imagem que ficou ("ERROU"). O modelo agora registra a esquiva entre as defesas da jogada.
- Ajustes da arena nos três arquivos:
  - os efeitos param quando a ação é cancelada ou os efeitos são desligados, e esperam enquanto o jogo está pausado ou com uma janela aberta;
  - olho, estrela e contornos usam a moldura real da carta;
  - o Daztirry também vira pó com a arte em SVG.
- Teste novo: `tests/efeitos_v067.test.js`.

## v0.66.1 — Valores da versão atual nas cartas virgens

O autor confirmou que as cartas virgens usam os valores que já estão na versão atual. Nada é tirado das cartas impressas antigas, como os 1250 PV de Daztirry. O teste confere PV, ATQ, VEL e fôlego escritos nas cartas contra o catálogo.

- O que não existe na versão atual não é inventado. O fôlego de Dashow Only aparece como “—”, como já aparecia na ficha da arena, e a seleção faz o mesmo. O espaço de Rank de Daztirry fica em branco.
- O ZIP da arena foi gerado de novo com esta versão.

## v0.66.0 — Cartas virgens, contornos na forma da carta e ícones exclusivos

- **Cartas virgens:** 23 das 24 cartas recebidas entram na arena; a Sheriff · verde fica guardada, porque não está no elenco da arena. Os arquivos ficam em `assets/cartas-virgens-v066/`, com o hash de cada original no manifesto. Todas usam a mesma moldura, recortada por uma silhueta comum, sem sobras nem fundo. O jogo escreve velocidade, fôlego, parry, mana, nome, ataque e vida no lugar e no estilo das cartas impressas: nome à esquerda, nome do ataque com “|”, multiplicador e “Atk” menores e vida grande com “Life”. Não há mais retângulos tapando os números antigos.
- **Classes pelo losango inferior:** Vaglar · preto e Eletric passam a Mago (lua), Endrik a Destroyer (mira) e Dashow Only a Tank (raio). Dashow recebe o escudo de −5% impresso na carta; Z-Zus mantém −20%.
- **Contornos das habilidades:** auras e marcas usavam a caixa inteira do botão da carta, faixa de vida incluída, e desenhavam um retângulo arredondado. Agora usam o formato real da moldura (`js/penxy/card-shape.js`). Isso vale para as auras de Mike e Cavaleiro, a mente de Penxy, a estrela da Unicorn, as marcas de Draktar e Vaglar, o vínculo de Z-Zus, a barreira e as rachaduras de Daztirry e o brilho recortado de Mike e Cavaleiro.
- **Ícones exclusivos:** 23 estrelas de habilidade substituem o recorte da carta no painel, no botão de habilidade e na ficha. A seleção mostra a estrela, o coração (PV), a espada (ATQ) e o fôlego. A faixa vazia com “?” enviada substitui as silhuetas desenhadas na seleção e na fila.
- **Cenários:** o céu de cristais fica atrás do piso da arena e o céu azul atrás das ruínas provisórias da seleção.

## v0.65.0 — Tela de recarregamento e transições em fade

- Nova tela de recarregamento com a arte enviada pelo autor (`assets/recarregamento-v065/tela.png`, hash no manifesto). A faixa de dica impressa é coberta por uma faixa viva com a mesma forma, a fonte German Beauty e um círculo girando; dicas longas alongam a faixa.
- Fade para a recarga e de volta: Play do menu → arena, abertura da arena (até as faixas da seleção carregarem), seleção → batalha (até as cartas das oito escolhas carregarem, no mínimo 1,6 s), Reiniciar/Nova série e ← Menu/← Nova sessão. Voltar ao menu mostra a recarga e depois a abertura obrigatória, que continua igual.
- Dicas conferidas com as fichas atuais. Antes da batalha, a dica escolhida fala de um personagem da partida quando houver; elas trocam a cada 4,5 s se o carregamento demorar.
- O relógio da seleção só começa depois que a recarga termina de sair.
- Fora de 16:9, a própria arte desfocada preenche as bordas; no celular em pé, a dica se repete embaixo em tamanho legível.
- Efeitos reduzidos e a preferência do sistema desligam o zoom da arte, encurtam o fade e deixam o círculo mais lento.

## v0.64.1 — Seleção mais viva

Improvisos sobre a referência da v0.64.0, sem mudar a ordem, o tempo ou as regras da seleção.

- Os bots “pensam” à vista: durante a vez, uma marca na cor da equipe passa por dois personagens fortes e depois trava na escolha, com o nome do bot.
- Um balão de fala para cada equipe: o vermelho à esquerda e o azul à direita, como na referência. Os bots comentam o que baniram ou escolheram com falas variadas.
- Na sua vez, o Líder azul (Bot5) sugere um personagem no balão e o marca com **DICA**; a sugestão não é selecionada sozinha.
- BANNED cai sobre a faixa com impacto; o título salta a cada troca de vez; com as equipes prontas, a grade recua, as equipes brilham e o VS ganha cor.
- Setas do teclado percorrem a grade.
- Cenário provisório refeito com aqueduto, torre, viga com trepadeiras, muro com janelas, nuvens e aves. A marcação “? CENÁRIO DA SELEÇÃO” foi para o centro inferior; a arte definitiva continua pendente.
- Efeitos reduzidos e a preferência do sistema desligam as novas animações.
- O ZIP da arena passa a incluir `assets/arena/fonior.webp`, que faltava desde a carta revisada de Fonior e gerava erro quando ele entrava em campo.

## v0.64.0 — Seleção com banimentos antes da batalha

Nova tela de seleção, feita a partir da referência enviada pelo autor. Ela abre antes de cada série da arena (arena-batalha.html, Play do menu e Reiniciar) e substitui a lista com sorteio dos sete bots.

- Layout da referência: escudo central com as faixas dos personagens e linha divisória, “VEZ DE BotN!” no topo e o contador de 15 s, “Área banidos” nos cantos superiores, Líder acima de cada equipe, RED TEAM à esquerda, BLUE TEAM à direita, VS no centro e um balão de fala com os anúncios.
- Oito participantes: o jogador e Bot1–Bot7. A equipe vermelha tem Bot1 (Líder), Bot2, Bot3 e Bot4. A equipe azul tem Bot5 (Líder), Bot6, Jogador e Bot7.
- Banimentos: os oito banem um personagem cada, alternando as equipes e começando pelos Líderes. Escolhas: ordem em serpente (azul, vermelho, vermelho, azul, azul, vermelho, vermelho, azul), com o Líder azul escolhendo primeiro.
- Cada vez dura 15 s. Os bots preferem os personagens com mais PV, ataque e velocidade impressos, com sorteio entre os primeiros. Se o tempo do jogador acabar, o banimento ou a escolha é sorteado entre os disponíveis.
- Personagens banidos ficam vermelhos com BANNED; os escolhidos ficam amarelados com ESCOLHIDO e o nome de quem escolheu. A faixa CC é usada quando existe; os demais aparecem com a carta recortada no mesmo formato, como na fila da arena.
- No seu turno, clique em uma faixa e confirme em Banir/Escolher, ou clique duas vezes na mesma faixa. Fora do seu turno, o clique mostra PV, ATQ, VEL, classe e habilidade.
- Ao final, Iniciar batalha leva as equipes exatamente como foram escolhidas para a arena, cada uma na posição que tinha na seleção. Se ninguém clicar, a batalha começa sozinha após 15 s. O registro da série lista os banidos.
- O fundo de ruínas da referência ainda não foi enviado como arquivo separado. Até lá, a tela usa um cenário provisório desenhado em CSS, marcado com “? CENÁRIO DA SELEÇÃO”.
- Testes: tests/selecao.test.js e scripts/check-selecao-browser.js (npm run test:selecao). Os testes de efeitos abrem a lista antiga com `?selecao=lista`. Também foi corrigida a interceptação de `js/penxy/battle.js?v=…` nesses testes.

## v0.63.0 — Acabamento visual da arena e do menu

Somente apresentação: regras, cartas, efeitos enviados e o celular ficam como estavam. A nova camada `css/arena-theme.css` é carregada por último em arena-batalha.html.

- Arena: German Beauty em todos os painéis, janelas, dicas e botões, inclusive ATACAR. Moldura de tinta com faixa holográfica; seleção de personagem com lista estilizada.
- Fila de turnos com a cunha completa e identificação ao lado. Personagens sem faixa própria mostram a arte da carta recortada na mesma cunha.
- Rótulo da equipe azul equivalente ao da vermelha; mensagem da vez em faixa com a cor de quem age; contador com barra do tempo restante e alerta nos últimos cinco segundos.
- Apoios, vagas e item inteiros na tela. Painel do jogador, fila e mão aparecem somente depois da escolha do personagem.
- Animações: entrada das cartas, brilho no piso da carta da vez, resposta ao ponteiro, janelas e avisos com entrada elástica, apoios balançando quando a mão está cheia, troféu e placar animados no resultado e pausa com faixa central. Efeitos reduzidos e a preferência do sistema desligam tudo.
- Menu de computador: Play com contorno legível, brilho e resposta ao clique; avatar pendente com silhueta e “?”; rodapé junto da versão; fundo do céu fora de 16:9.
- Tela Toque para iniciar no computador com o céu do menu, brilho no botão e barra de carregamento estilizada.
- Integrado à edição mobile-oni4 (Mike, parry, Oni de quatro turnos e demais efeitos), que passou a abrir a arena também no celular. Os novos avisos de alvo de apoio, marcas passivas e ficha ilustrada seguem o mesmo estilo.

## v0.59.0 — Arena Penxy

Integração de GOGHOS-Arena-Penxy.html no Play do computador. Penxy chega com Garra Fantasma, Assombração, retrato, faixa da fila e efeitos sonoros e visuais. A arena usa a katana enviada para Nully, a mão com três indicadores de vaga, o painel fixo do jogador e a indicação de dano e vida crítica do arquivo.

## v0.58.0 — Um jogador e sete bots

Na arena de computador, o personagem escolhido continua pertencendo ao jogador entre rodadas. Os demais têm turnos automáticos, inclusive após a eliminação do jogador. A vida de cada carta também aparece em uma faixa angular sob sua ponta, com valor atual e coração original.

## v0.57.0 — Consultas dentro do campo

No computador, cartas e fila atualizam o inspetor existente. Apoios, item e habilidade usam notas curtas. Ajuda e registro ficam na lateral, com acesso por teclado. A montagem das equipes e o resultado ocupam uma faixa compacta com o cenário visível.

## v0.56.0 — Arena enviada com artes originais

A arena de computador usa a estrutura, o modelo de turnos e os três modos de controle do ZIP recebido. Placar, cinco cartas, faixas da fila e ícones do inspetor usam os arquivos originais do GOGHOS. O Play abre essa arena.

## v0.55.0 — valores ao vivo nas artes das cartas

- Vida atual sobre a própria carta após dano, cura, eliminação e início de rodada, com encaixes específicos para as 32 artes.
- Ataque considera o bônus ativo, inclusive multiplicadores e efeito preservado após troca do apoio; volta ao normal após o consumo. Mesma informação no campo, inspeção, CardTouch e painel.
- Fonte original do jogo, PNGs e valores de base preservados. Catálogo e celular mantêm a apresentação anterior; sem novas regras de fôlego, velocidade ou habilidade.
- Prévia isolada em batalha-v0.55.0.zip e projeto completo na mesma versão.

## v0.54.0 — Play abre a batalha

- Play do computador convertido em botão nativo, com clique, Enter e Espaço, após a abertura obrigatória. Abre a seleção da arena 4×4 existente.
- Indicação do modo atualizada para 4×4 no computador. Os demais ícones permanecem decorativos; celular preservado.
- Acesso pelo menu oferece ← Menu na arena; acesso direto pelo laboratório preserva seu retorno anterior.
- Prévia completa do fluxo em menu-batalha-v0.54.0.zip, com abertura, menu, batalha e recursos locais. Regras da batalha, apoios e artes mantidos.

## v0.53.0 — recebimento discreto e mão de três apoios

- Substituída a tela automática de obtenção por aviso compacto junto aos apoios. Com vaga, entrada automática e aviso temporário; carta completa somente por clique.
- Mão cheia oferece Trocar e escolha de um dos três ícones, ou Descartar nova. Removida a reserva de excedentes; uma única oferta aguarda a decisão antes do próximo turno.
- Cada cópia continua com uso único. Trocar uma carta ativada preserva seu efeito até o ataque correspondente, sem duplicação.
- Bancada com Simular fim do ciclo para testar os dois caminhos, teclado e Escape. Mantidos celular, menu, velocidade, atributos, placar, painel e PNGs originais.

## v0.52.0 — velocidade das cartas e apoio por reset

- Ordem de computador baseada nas 31 velocidades impressas, da maior para a menor, com eliminados ignorados e desempate estável por equipe/posição. Sarck permanece consultável, aguardando sua regra especial.
- Cada ciclo completo volta ao mais rápido vivo e concede exatamente uma carta de apoio com efeito definido. Início de rodada e diálogos não concedem cartas extras.
- Carta completa na obtenção, fila de recebidos quando não houver espaço e até três ícones na UI. Cada cópia tem um uso; cartas gastas não recarregam.
- Velocidades e ciclo visíveis na fila; bancada de apoios ganha Simular fim do ciclo para testar o recebimento.
- Preservados celular, menu, áudio, artes originais, vida/dano/fôlego e dimensões aprovadas da UI.

## v0.51.0 — cartas de apoio e efeitos definidos

- Incorporados 9 PNGs de cartas completas e 10 ícones originais, com correspondência e hashes registrados. Carta completa na obtenção; ícone menor persistente na UI.
- Preparação de até três apoios antes da série. Uso único por carta na série, na vez do jogador e sem gastar o ataque, conforme resposta do usuário.
- Aplicados Bandeide (+70 de cura limitada ao máximo), Na Moleira (+50 no próximo ataque completo), Escudo Volátil (até 80 de bloqueio no próximo ataque recebido) e Papakill (eliminação com menos de 40 PV).
- Seis apoios aguardam definições, sem ativação fictícia; a máscara ainda não tem carta completa.
- Prévia exclusiva em apoios.html, com controles de vida e ataques para testar efeitos. Modelos e componentes compartilhados com a arena.
- Preservados celular, menu, áudio, atributos impressos e dimensões aprovadas do placar e painel.

## v0.50.0 — faixas CC originais dos personagens

- Incorporadas as 18 faixas enviadas, com arquivos originais, correspondência por personagem e hashes registrados.
- Fila de próximo, vez atual e último ataque usa as faixas completas no computador, incluindo seus nomes e estrelas impressos. Clique e teclado continuam abrindo a inspeção.
- Personagens sem faixa usam silhueta com “?” e nome; a lista de 14 artes pendentes foi atualizada.
- Mantidos o placar e o painel compactos, a composição de celular, os atributos das cartas, as habilidades pendentes, os turnos e o menu.
- Prévia da arena e projeto completo na mesma versão.

## v0.49.1 — interface mais compacta

- Placar e painel do jogador reduzidos em 22% na largura e altura no computador, liberando área para a batalha.
- Placar ancorado no centro superior; painel, personagem e ícones reduzidos juntos e ancorados na quina inferior direita.
- Ajustados os textos secundários para preservar a leitura e centralizadas as prévias individuais.
- Preservados celular, artes originais, cliques, animações e regras da série. Prévia da arena e projeto completo atualizados.

## v0.49.0 — placar original do jogo

- Arte do placar recebida no ZIP incorporada sem alterar o PNG, com origem e SHA-256 registrados. Margens transparentes enquadradas por CSS.
- Pontos reais nas faixas azul e vermelha, cronômetro crescente abaixo e destaque breve ao pontuar. A primeira equipe a três vitórias encerra a série.
- Prévia isolada em placar.html para simular pontos, testar o relógio e reiniciar. Componente visual compartilhado com a arena.
- Composição anterior do placar de celular preservada; removida a indicação de arte pendente no computador.
- Mantidos o painel ampliado, as regras da batalha, as cartas, o menu, a abertura e o áudio.

## v0.48.1 — personagem e ícones maiores

- Retrato do jogador 25% maior no painel do computador, incluindo as cartas usadas como retrato.
- Coração, espada, estrela principal e losango de fôlego cerca de 12% maiores, com pequenos ajustes de posição.
- Mantidos o espaço da fila de turnos, os cliques, a estrela estática, as artes originais e a composição de celular.
- Prévia isolada e projeto completo atualizados; regras e balanceamento preservados.

## v0.48.0 — painel do jogador e fôlego

- Painel montado com base preta, faixa de vida, coração e espada recebidos, mantendo os PNGs originais e registrando seus hashes.
- Retrato atrás do painel, números atuais de vida/dano, multiplicadores e estrela principal fixa com consulta por clique.
- Losango identificado pelo usuário como fôlego; aplicados os valores impressos das 32 cartas, sem inventar consumo ou recuperação.
- Prévia exclusiva em painel.html com escolha de personagem, dano, cura e controles visuais de fôlego. O mesmo componente é usado na arena.
- Mantidos o balanceamento, um jogador e sete bots, turnos de 3,2 segundos, menu, abertura, áudio e celular do jogo.
- Downloads da prévia e do projeto completo na mesma versão; arquivo completo omite ZIPs duplicados de versões anteriores.

## v0.47.0 — kit de 32 cartas

- Incorporadas as 32 artes originais dos dois RARs, sem redesenho, recorte ou recompressão; manifesto com origem e hashes.
- Seleção visual com busca, prévia ampliada e identidade separada para as duas cartas Sheriff e as duas Vaglar.
- Cartas completas substituem as silhuetas. Vida atual aparece em barra externa, preservando os números da ilustração.
- Vida e dano impressos aplicados por pedido do usuário, incluindo multiplicadores. Ataques com “—” aguardam regras e passam a vez, sem dano inventado.
- Mantidos um jogador, sete bots, espera de 3,2 segundos, estrela fixa e série até três vitórias.
- Habilidades e atributos de classe aguardam regras; menu, abertura, áudio e celular do jogo preservados.

## v0.46.0 — personagem único e artes pendentes

- Estrela original da habilidade principal fixa junto ao painel do jogador; descrição somente ao clicar. Removido o espaço de habilidade adicional.
- Cartas retas, com o piso ajustado para não encobrir a equipe azul e os controles.
- Escolha de um personagem; três aliados e quatro adversários controlados por bots. Controle mantido no personagem escolhido em todas as rodadas.
- Espera de 3,2 segundos para cada bot. A rodada continua automaticamente entre bots após a eliminação do jogador.
- Artes faltantes indicadas por silhuetas com “?” e explicação ao clicar. Arquivos originais preservados; sem habilidades, itens ou efeitos de apoio inventados.
- Prévia da batalha e projeto completo com a mesma versão. Menu, abertura, áudio e versão de celular do jogo preservados.

## v0.45.0 — nova arena 4×4

- Campo em perspectiva com piso, horizonte, iluminação, cartas em duas profundidades e efeitos leves de ataque.
- Série até 3 pontos, pontuação única por eliminação completa de equipe, restauração entre rodadas e cronômetro crescente até a vitória final.
- Fila com próximo, atual e último atacante; inspeção lateral, ataque básico, espaço de habilidade/item e até três apoios.
- CardTouch integrado ao alvo inimigo. Sem criação de habilidades pessoais ou efeitos de itens/apoios. Atributos provisórios iguais para testar a estrutura.
- Equipes configuráveis, controle manual/contra computador/automático, pausa, movimento reduzido, registro e exportação.
- Prévia independente em batalha.html, acessível também no laboratório. Menu principal e apresentação preservados.

## v0.44.0 — CardTouch no clique do oponente

- Base CardTouch v0.1.1 adaptada ao laboratório com seus quatro PNGs originais e fonte German Beauty do jogo.
- Ciclo de um/dois/três cliques na vez do jogador; fora da vez, somente informações. Painel de habilidade, buffs/nerfs, vida e dano.
- Ataque simulado de 25 pontos no alvo escolhido, encerramento de vez, alternância de turno e reinício independente. Eventos e estado do oponente incluídos na exportação JSON.
- Ajustados foco, rolagem automática, limites do painel, teclado e limpeza de listeners/animações. Menu e combate real não recebem essa mecânica ainda.
- Laboratório isolado e projeto completo publicados na mesma versão.

## v0.43.0 — laboratório independente

- Nova página laboratorio.html para experimentar cartas antes da integração ao jogo.
- Seleção por clique e teclado, detalhes por clique duplo/botão direito, movimento entre áreas, dano e cura com limites, reinício e registro exportável em JSON.
- Modelo de teste independente, sem armazenamento, progresso ou regras oficiais de combate.
- Entrega dupla: ZIP isolado do laboratório e projeto completo. Menu e versão móvel do jogo preservados.

## v0.42.0 — remoção do sistema de favorito

- Removidos seletor, botão de troca, nome/rótulo de favorito, preferência de escolha e animação de troca.
- Unicorn mantida como arte decorativa fixa, preservando tamanho, enquadramento e entrada única no computador. Preferências antigas deixam de ser consultadas.
- Mantidos os ícones da referência, a abertura obrigatória, o áudio contínuo e a vitória. Nenhum elemento do menu abre telas.
- Testes atualizados para verificar ausência de seletor e ignorar uma preferência antiga após recarregar.

## v0.41.0 — menu atualizado conforme a referência

- Composição de computador reorganizada com os quatro PNGs originais recebidos: temporada, progresso, deck e loja.
- Perfil e nível no alto, Ranked junto à divisão em zigue-zague, atalhos inferiores, base circular em degradê e Play amarelo.
- Elementos novos apenas decorativos. Mantidos o seletor de favorito, o tamanho aprovado dos personagens, a abertura e o áudio contínuo.
- Celular preservado; imagens e estilos novos ativados somente no layout de computador.

## v0.40.3 — fundo sem triângulo preto no computador

- Removido o triângulo preto decorativo sobre o cenário no computador; a imagem original fica visível nessa área.
- Mantidos a divisão do personagem, o enquadramento e as animações aprovadas na v0.40.2.
- A alteração de estilo é restrita ao computador com ponteiro preciso. A versão de celular permanece preservada.

## v0.40.2 — correção do tamanho dos personagens

- Removida a ampliação introduzida na v0.40.1: os cinco favoritos recuperam exatamente o tamanho e o enquadramento aprovados na v0.40.0.
- Suavizados os cortes das artes com transparência nas extremidades, aplicada apenas no computador. Os arquivos de imagem continuam originais e o personagem permanece atrás da linha de divisão.
- Entrada e escolha usam fade com deslocamento curto, sem zoom. Continuam com uma execução e repouso após o término.
- Validação de navegador verifica as dimensões também durante as animações, o enquadramento final e a transparência renderizada nas extremidades. O celular permanece preservado.

## v0.40.1 — pivôs e animações pontuais no computador

- Ajustadas posição e escala das cinco artes no computador para esconder as extremidades dos arquivos atrás das bordas do painel.
- Pivô das animações no rosto; aproximação e fade de entrada em 650 ms, escolha em 420 ms, sempre uma execução. Ao terminar, os efeitos são removidos e o personagem permanece em repouso.
- Escolher o favorito já ativo ou fechar o seletor não repete a animação. Trocas interrompem efeitos anteriores; movimento reduzido e saída do layout de computador cancelam os movimentos.
- Implementação isolada em módulo e CSS de computador, ativada com ponteiro preciso e janela em paisagem com largura mínima de 900 px. O celular mantém a versão anterior, inclusive em paisagem.
- Preferência de não alterar mais o celular registrada em CONTRIBUTING.md. Comparados os cinco personagens em três tamanhos móveis: geometria, recorte e ausência de animações iguais à v0.40.0.

## v0.40.0 — seletor de personagem favorito

- Personagem menor, com pontos de enquadramento específicos para o rosto de Unicorn, Sam, Sark, Nully e Mike. Mantidos o recorte pela divisão e a ausência de movimento.
- Clique ou toque no personagem abre uma aba com as cinco artes disponíveis para o menu e indicação do favorito atual. As miniaturas são decodificadas antes da abertura para aparecerem juntas, inclusive no celular.
- Selecionar um personagem atualiza a imagem e o nome imediatamente e salva a preferência local existente, sem alterar moedas ou coleção.
- Seletor acessível por teclado, foco contido na aba e retorno ao personagem após fechar; fechamento por ×, Escape ou clique fora. Uma falha no armazenamento mantém a escolha durante a sessão.
- Preservadas a abertura obrigatória, a música contínua e as animações do menu e de vitória. Os outros ícones continuam sem abrir telas ou partidas.
- Testes de navegador ampliados para trocar todos os favoritos, verificar recorte, salvamento após recarregar, cancelamento e armazenamento indisponível.

## v0.39.1 — personagem estático dentro da divisão

- O personagem usa o limite real do painel como recorte; a borda fica desenhada à sua frente. O recorte é recalculado ao redimensionar a janela, inclusive nas proporções do celular.
- Ajustado o enquadramento no celular para manter o rosto visível dentro da área recortada.
- Removidas a flutuação e a entrada animada do personagem. A divisão também permanece fixa para manter a borda alinhada desde a entrada no menu.
- Mantidos os demais efeitos do menu, a abertura obrigatória, a música contínua e os controles sem acessos internos.
- Validação de navegador inclui comparação de pixels com e sem o personagem para detectar qualquer desenho fora da divisão, além de conferir a ausência de movimento.

## v0.39.0 — somente abertura e menu

- Removidos os acessos de todos os elementos do menu, inclusive Play, loja, deck, ranked, perfil, moedas, configurações, modo, personagem e rodapé. As antigas áreas de botão são agora elementos decorativos, sem navegação ou foco de controle.
- Retirados os motores de combate, draft e IA, os catálogos de personagens, as telas internas e seus recursos exclusivos. A implementação anterior continua disponível na tag v0.38.0.
- Preservados o visual do menu, suas animações, a abertura obrigatória em duas etapas, as transições, a espera por tecla/toque e a música contínua entre apresentação e menu.
- Mantidos o módulo e os recursos da animação de vitória, sem acesso pelo menu. Seus comandos retornam ao menu, sem iniciar partida nem conceder recompensa.
- Conservados todos os 11 arquivos de áudio e os recursos originais de abertura, menu e vitória, verificados por SHA-256.
- Simplificados os estilos, a inicialização, as preferências e a documentação. Adicionada validação de navegador para computador e celular, incluindo cliques sem navegação.

As seções abaixo registram versões anteriores; suas regras e telas não integram a edição 0.39.0.

# Origem e integração do projeto

Os arquivos `goghos-v0_12_0.zip` e `goghos-v0_14_0.zip` foram comparados por nome e conteúdo. Todos os 40 arquivos da 0.12 estão presentes na 0.14; 10 deles mudaram e a 0.14 acrescentou 2 testes. Não havia um terceiro conjunto de arquivos exclusivos da 0.12 a transplantar. Os commits de importação preservam cada versão separadamente no histórico do Git.

| Área | v0.12.0 | v0.14.0, base das regras atuais |
| --- | --- | --- |
| Partida | Seleção de Comuns, cinco montes, Daly, Daly Mãe, recuperação, eliminação, IA e Esquiva | Mantém essas mecânicas e adapta a formação e o espaço disponível |
| Formação | Retaguarda de qualquer classe e sem limite fixo | Até 3 na frente e até 2 Supports na retaguarda |
| Apoio | Três cartas equipadas desde o início em painel lateral | Cartas de Apoio são compradas do monte principal e usadas da mão |
| Mão | Sem limite | Limite de 5; jogador escolhe substituição ou descarte, IA substitui a mais antiga |
| Mago | Mana inicial por raridade, sem regeneração | 3 pontos para todos os Magos; recupera 1 após cada ação resolvida |
| Personagens | Atributos de protótipo | Vida e Dano calculados por faixa de raridade e perfil de classe |
| Interface | Painel lateral de Apoio e mão à direita | Leque da mão, registro visual de eventos e animações de batalha |

As regras acima são incompatíveis entre as versões. A versão mais recente define o comportamento atual. Os testes antigos da 0.12 foram preservados no commit de importação; parte das expectativas deles se refere a regras substituídas. A suíte corrente verifica as regras da 0.14 e as mecânicas da 0.12 que permanecem em vigor.

Para consultar as versões recebidas sem duplicar arquivos no projeto:

```sh
git show 1243c0f:README.md  # v0.12.0
git show e6af3aa:README.md  # v0.14.0
```

## v0.15.0 — artes e personagens

O arquivo `kikiy.zip` trouxe 48 imagens. Sam recebeu a arte da carta de referência; Eletric entrou como Mago Raro, com 220 de Vida e 130 de Dano conforme a carta; Sarck entrou como Tank Épico, com 530 de Vida. O Dano e a Velocidade de Sarck, as classes/raridades atribuídas e os efeitos especiais “3000W” e “Steel Jaw” ainda dependem de confirmação. A interface usa a área ilustrada das cartas completas e mostra os atributos atuais calculados pelo jogo. As três cartas de Apoio e o logotipo foram atualizados. As demais artes foram preservadas como conceitos e catalogadas em `docs/ARTES.md`.

## v0.15.1 — composição das cartas e recuperação

As três cartas prontas foram separadas como referência. Eletric e Sarck usam suas ilustrações avulsas; Sam usa o retrato do banner recebido, com enquadramento próprio. Moldura, nome, vida, dano, mana e fôlego são camadas independentes. Os símbolos das habilidades também são enquadrados sem duplicar a estrela.

A recuperação agora recebe até 3 Comuns, 2 Raros ou 1 Épico, entregando as cartas restantes quando o monte tem menos. Montes vazios ficam bloqueados. A mão ocupa uma área própria para não cobrir as escolhas em telas pequenas. Decisões de mão cheia e cura da Brisa pausam a ordem antes de liberar o próximo personagem.

Validação: suíte de regras, catálogo, recuperação e interface, incluindo 100 partidas simuladas; revisão no Chromium em desktop e celular.

## v0.16.0 — estrutura base definida pelo criador

- Seleção com todos os Comuns, marcas de cada equipe e Play na mesma tela, após as quatro escolhas.
- Medalhas Azul/Verde/Roxa/Holográfica/Preta determinam Comum/Raro/Épico/Lendário/Secreto. Entram na mão e resgatam o topo do monte correspondente na própria vez; substituem o sorteio de raridade e a resolução imediata das Dalys.
- Avanço automático de um Suporte quando a frente esvazia; com dois, o dono escolhe qualquer um ou ambos. Trânsito e troca de Suportes respeitam vagas e a defesa mínima, sem o antigo custo provisório de fôlego.
- Arena com três vagas de frente e duas de retaguarda por equipe, monte principal, cinco montes de raridade, leque inferior esquerdo, registro e eliminados. O celular reserva uma área para a mão.
- Bot com 1,8 segundo para pensar e feedback de dano por 2,2 segundos, com pausa manual. Eliminação aparece antes de a carta deixar a arena.
- Recuperação parcial e limite de cinco cartas preservados, incluindo compras de medalhas com a mão cheia.

A descrição corrente está em REGRAS.md. Item, Habilidade Especial, Loja e parte dos personagens continuam provisórios.

## v0.17.0 — visual da arena inspirado na referência

O campo passou a ocupar o centro da tela, com as linhas de frente voltadas para o centro e os Suportes nas laterais da Daly Mãe. À esquerda ficam os cinco montes de raridade, o registro, os eliminados e o leque. À direita aparecem vez atual, próximo personagem, hierarquia, monte principal e atributos. O alto recebe o troféu e a rodada atual.

A arena reutiliza seis artes originais antes catalogadas como conceitos. As molduras vazias passam a marcar as vagas. As prévias são funções de leitura, sem avançar rodada ou comprar cartas. Regras, atributos, seleção, ritmo e controles da v0.16.0 foram preservados.

## v0.17.1 — continuidade da velocidade após recuperação

Os personagens recuperados após um ataque à Daly Mãe ficavam fora da fila até a rodada seguinte, deixando os oponentes restantes agirem antes deles independentemente da velocidade. Agora o núcleo registra a velocidade da última ação e inclui os recuperados na parte ainda válida da hierarquia. Após um ataque de velocidade 5, recuperados de 5 ou menos entram na sequência atual; velocidades já ultrapassadas aguardam o reset. O desempate existente vale para as duas equipes.

O resgate preserva ações gastas, rodada, compras e ritmo. A escolha informa como a hierarquia continua, e o registro identifica quem entra agora e quem aguarda. A entrada por medalha e o trânsito de Suportes mantêm suas regras anteriores.

## v0.18.0 — Sark e a primeira habilidade principal

Sark passa de Tank Épico provisório para Assassino Lendário oficial, com 530 de Vida, 5 de fôlego e sem ataque ou velocidade. Steel Jaw reage na mesma ação em que ele é atacado: elimina Comuns, Raros e Épicos e causa 390 em Lendários ou Secretos, inclusive quando o golpe é fatal para Sark. As duas perdas são registradas e resolvidas antes da continuação, preservando avanço de Suportes, Brisa e eliminação permanente.

O pacote SarckKit trouxe dois arquivos novos e três já recebidos. A carta é composta com retrato e símbolo separados, molduras e valores dinâmicos; a referência completa não é carregada pelo jogo. O menu Testar Sark permite experimentar a habilidade dos dois lados com formações prontas, sem alterar a seleção normal.

O criador definiu duas regras para a falta de atacantes: permitir avançar o ciclo e comprar, e declarar empate quando o monte acabar e não houver medalha utilizável em nenhuma das mãos. Compras mantêm a escolha de mão cheia; a retomada pelo primeiro atacante não provoca uma compra extra. A continuidade da recuperação da v0.17.1 foi preservada.

## v0.18.1 — base integral de cada personagem

O criador corrigiu a orientação visual: a base recebida deve representar o personagem literalmente, com acréscimo somente dos números nos espaços próprios. Sark passa a usar uma única imagem, `card_base_sark.png`, preservando pose, nome SARCK, rank, cores, estrela e valor 390. A reconstrução com outro retrato e moldura foi retirada desse caminho; somente Vida atual e fôlego são sobrepostos. O formato `cardBase` permite aplicar o mesmo padrão às bases dos próximos personagens. Regras, atributos e Steel Jaw não mudaram.

## v0.18.2 — Steel Jaw exige sobrevivência

O criador corrigiu a ordem da habilidade: Sark recebe o dano primeiro e só reage se permanecer vivo. Dano fatal, inclusive exatamente igual à Vida atual, o elimina sem retaliar. Com Vida positiva, continuam a eliminação instantânea de atacantes abaixo de Lendário e o dano de 390 em Lendários e Secretos.

A previsão de ataque considera a Vida atual, bônus e mana para informar se haverá reação. O registro explica quando Steel Jaw não ativa porque Sark morreu. A base integral da carta e as demais regras foram preservadas.

## v0.19.0 — Elétrica e John

Elétrica recebe os atributos confirmados e 3000W: 130 de dano em todos os adversários da frente, sem seleção individual, preservando aliados e retaguardas. Mana e bônus são gastos uma vez; defesa é resolvida por alvo. Reações ocorrem após os danos do golpe, respeitando a sobrevivência de Sark.

John entra com 270 de Vida, 80 de ataque, velocidade 2, fôlego 3 e Parry com defesa nos resultados 1 ou 2 de um d6. Sharp Guitar permite atacar normalmente ou cravar, imobilizando o alvo e causando 20 após cada ação a partir da seguinte. Manter consome a ação de John; retirar permite escolher outro ataque na mesma vez. Enquanto mantém, ele fica vulnerável e não usa Parry. A morte de qualquer um encerra o vínculo imediatamente.

As bases integrais de Elétrica e John passam a ser usadas com números dinâmicos; John também recebe seu nome no campo vazio. Os nove PNGs dos dois kits são preservados byte a byte. O menu ganha dois testes prontos, as cartas mostram os estados do machado, e o registro apresenta os impactos individuais de área, Parry e dano periódico. Múltiplas perdas enfileiram as escolhas de Brisa. Seleção, hierarquia após recuperação e eliminação permanente foram preservadas.

## v0.19.1 — Vida, dano e cura em múltiplos de 5

Conforme a orientação do criador, Vida e dano passam a terminar em 0 ou 5, sempre arredondando para cima. Isso vale para os atributos calculados, o total dos ataques com bônus e mana, a Vida restante, as curas, Steel Jaw e o machado de John. A previsão e os registros usam os mesmos valores do combate. Cura continua limitada à Vida máxima, personagens derrotados ficam em zero e a Daly Mãe mantém três vidas, com perda de uma por ataque.

## v0.20.0 — pré-batalha e primeiro grupo de seis personagens

Entram Penxy, Cavaleiro, Zikssy, Elysh, DD-X e Vaglar, conforme o pedido de implementar esse grupo antes dos demais. A pré-batalha resolve escolhas e dados de entrada sem consumir ação. Penxy cria um 1×1 isolado; Cavaleiro bloqueia 80% do dano; Zikssy rola um d6 por adversário, com sucesso em 1 ou 2 e bônus permanente; Elysh troca o ataque por cura de aliado; DD-X pode dobrar um ataque uma única vez; Vaglar marca e executa por raridade ou causa 200.

A Mítica retorna entre Épica e Lendária. Somente as faixas de Vida/Dano são transferidas: antiga Lendária → Mítica e antiga Secreta → Lendária. Secreta fica aproximadamente 10% acima. A medalha Vermelha e o monte Mítico são adicionados, preservando os identificadores das medalhas antigas. O monte principal passa a 26 cartas. Os valores já confirmados de Elétrica, John e Sark continuam preservados.

As seis cartas usam os PNGs originais com limpeza apenas dos campos numéricos e números dinâmicos. O menu recebe seis formações de teste; os 22 personagens restantes ficam documentados como pendentes. A IA retira o machado quando as curas anulam o progresso, evitando repetição infinita. As regras de recuperação, arredondamento e eliminação permanente continuam em vigor.

## v0.21.0 — elenco oficial e habilidades completas

Removidos os personagens provisórios. O catálogo reúne 30 oficiais e deixa Petra fora, por orientação do criador. A seleção muda para um Comum escolhido por equipe e um Raro sorteado automaticamente para cada lado, sem repetição; ambos começam na frente.

Implementadas as 21 habilidades registradas no guia: míssil de P. Ullys, paralisia de Stally, tubarão de Endrik, proteção de Striker, duelo do Sheriff, hipnose de Barn, almas de Fonior, combo de Sam, fogo de Chama, cura de Zuri, caça de Draktar, Oni de Daztirry, proteção de Mike, estrela de Unicorn, dado de Nully, sono de Rayyb, petrificação de Rayvilin, proteção de Z-Zus, Swarm de Alex, amizade de Karma e esquiva de Trucc. A IA usa as mesmas regras; vínculos, mortes, proteções, defesas e danos contínuos compartilham a resolução de eventos.

As 21 cartas completas recebidas foram preservadas byte a byte, com limpeza apenas das regiões numéricas na apresentação. Sam usa a carta completa mais recente. O catálogo e o laboratório permitem busca por nome. Os testes anteriores usam um catálogo congelado exclusivo de regressão, sem reintroduzir personagens provisórios no jogo.

## v0.22.0 — revisão de atributos e mão independente dos impedimentos

Mantidas as seis raridades e a transferência de faixas, após reconfirmação do criador. Os 30 personagens foram revisados e 22 receberam ajustes em Vida/dano conforme classe e habilidade. Sam passou a 100 por soco; Alex, a 120 de Swarm básico. Armadura, execução, esquiva, área, controle, revides, buffs e dano contínuo foram considerados no orçamento de atributos. As mecânicas e os dados das habilidades permanecem. A tabela completa e os resultados comparativos estão em `docs/BALANCEAMENTO.md`.

Apoios e medalhas podem ser usados na vez da equipe mesmo durante imobilização, sono, paralisia, petrificação, hipnose ou manutenção do machado. Não gastam a ação nem removem o estado; movimento, ataque e reação continuam respeitando o impedimento. A IA resgata medalhas antes de resolver a ação impedida. Corrigida a retomada da IA quando Burn acorda e precisa escolher outra hipnose antes de agir. Mana dos Magos permanece 3 inicial, +1 por ação e máximo 3.

## v0.23.0 — Apoios, invocação primordial e MAX

KitApoio integra 17 efeitos oficiais, substituindo os três nomes já existentes. O leque oferece alvos vivos ou eliminados, respeita um Apoio por turno e funciona durante impedimentos. Recruta abre a quarta vaga frontal; Morto Vivo volta com 1 de Vida e sem habilidade; Sortudo favorece o próximo dado; Eu Denovo e Combokill mantêm a hierarquia restante.

KitZenneriam acrescenta um Deus sem raridade, fora dos seis montes e da seleção, obtido apenas com os três fragmentos únicos da partida. Sua base original recebe os números 1700/700/7 e preserva fôlego 12, MAX e Presence. Presence ignora habilidades de personagens, mantendo Apoios válidos. MAX reúne Mana, Esquiva, Parry 1–2, resistência de Tanque, crítico de Destroyer e transição de Suporte.

Foram corrigidos bloqueios de IA ao surgir uma nova escolha dimensional após resgate, tentativa de quebrar maldição enquanto Burn mantinha hipnose e retomada sem atacante por invocação/ressurreição. Documentação em [APOIOS.md](APOIOS.md) e [DEUSES.md](DEUSES.md).

## v0.23.1 — Recuperação da Daly Mãe

Ao perder uma vida e sobreviver, a equipe escolhe até dois Épicos ou até três Raros. A opção de Comuns foi removida. Montes parciais entregam os disponíveis; vazios ficam bloqueados. Jogador e bot usam a mesma configuração. A recuperação continua a faixa de velocidade restante, sem compra, reset ou repetição de ações.


## v0.24.0 — interface cartoon e leitura direta

Arena, menu, seleção e galerias recebem contornos, formas arredondadas e uma paleta roxa com destaques menta/coral. O turno atual e o próximo personagem ficam acima do campo. As cartas destacam Vida, alvo e estados temporários; passivas e explicações completas ficam na ficha. Histórico, ordem de velocidade e habilidades podem ser expandidos sem perder suas posições a cada atualização.

Os resultados mostram dano, cura, defesa e revide por alvo, com Vida antes/depois e dados do combo. Os impactos de um mesmo efeito são somados apenas na apresentação: socos, testes e reações continuam separados no motor. A instrução da vez e os botões usam textos menores e específicos para a ação selecionada.

Ficha e registro ampliados suspendem o bot e o tempo de exibição, retomando ao fechar. Há seleção por teclado e fechamento por Escape. O celular mantém os comandos próximos do campo e reserva espaço para a mão. As regras, atributos, tempos de combate e imagens originais foram preservados. Detalhes em [UI.md](UI.md) e resultados em [VALIDACAO.md](VALIDACAO.md).


## v0.24.1 — conferência de classes e tributos

Conferidos os símbolos inferiores das 30 bases oficiais com a legenda do criador. Z-Zus passa de Support para Tank: recebe resistência natural de 10% a ataques e deixa de transitar ou ocupar a retaguarda. As outras 29 classes correspondem às bases. MAX continua reunindo todos os tributos. Os símbolos textuais de reserva da interface também seguem a legenda.

A previsão de esquiva passa a respeitar impedimentos e a substituição pelo duelo do Xerife, como a resolução já fazia. Hipnose é identificada como efeito fixo, preservando os 90 contra Tanks em vez de aplicar a redução reservada a ataques. Nenhum valor de Vida, dano, velocidade, fôlego, raridade ou limiar já definido foi alterado.

Os 16 testes novos verificam classes e interações por elenco. John e Zeenneriam mantêm Parry 1–2; os oito Fighters restantes aguardam valores nas novas cartas, conforme decisão do criador. Resultado completo em [CLASSES.md](CLASSES.md).


## v0.25.0 — primeiro grupo do balanceamento manual

Recebidas 29 imagens únicas em Kit1/Kit2, com originais e hashes preservados. Foram reconfirmados e aplicados Elysh (240/80), Stally (230/90), Mike (130/170), Alex (200/170) e Cavaleiro (920/130), com velocidades, fôlego, classes e raridades das novas cartas. Stally é a carta de Kick impressa como Vaglar; seu nome e sua raridade Comum seguem a correção do criador. Parry: Stally 1–5 e Alex 1. Cavaleiro passa a Tank Lendário com Armadura de 80%, sem tributo natural.

Elysh recebe sua vez na retaguarda para curar, sem atacar dali. Impedimentos, silêncio, ressurreição sem habilidade, uso da mão, hierarquia e movimentação continuam validados. A IA pode curar de trás ou avançar se houver vaga. A seleção volta a quatro escolhas alternadas de Comuns, dois por equipe, sem Raros automáticos. O laboratório foi desacoplado dessa opção de seleção para continuar funcionando.

As outras 24 imagens aguardam conferência. Sheriff Épico e Sheriff Raro continuam separados; Linx não entra sem habilidade definida. Detalhes em [BALANCEAMENTO_MANUAL.md](BALANCEAMENTO_MANUAL.md).


## v0.26.0 — todas as cartas balanceadas aplicadas

Conclui a aplicação das 29 cartas únicas de Kit1 e Kit2, além dos cinco primeiros personagens da v0.25.0. Atualiza Vida, dano, classe, raridade, velocidade, fôlego, Parry e resistências conforme as cartas; valores manuais prevalecem sobre as faixas antigas. O catálogo passa a 31 personagens de raridade mais Zeenneriam, sem Petra ou provisórios. John e Sark mantêm as cartas anteriores.

O criador confirmou que SHERIFF Épico/AWM é Striker e que Prototype de Linx causa 30% da Vida máxima do alvo. Ambos entram corretamente no jogo. Sam é Fighter: recebe apenas a correção local do ícone inferior. O combo mantém 70 por soco, Chama usa 55 por aplicação, DD-X mostra 45 × 2 e Draktar 90 × 2. As habilidades anteriores permanecem, usando novos atributos e limites de raridade.

Magos atualizados recebem Mana 3/3 com regeneração; Karma Destroyer testa crítico no revide; Rayvilin Fighter tem Parry; Z-Zus usa 20% de resistência e Cavaleiro continua sem tributo natural. A IA evita alvos com esquiva garantida quando há alternativa, respeita impedimentos restantes depois de acordar e pode testar sono de novo numa ação extra da mesma rodada.

Validação: 274 testes, 380 partidas simuladas e 72 cenários no Chromium em computador e celular. As 29 imagens originais conservam seus hashes. A [tabela manual](BALANCEAMENTO_MANUAL.md) reúne todos os valores ativos.


## v0.26.1 — multiplicadores são golpes separados

Conforme a nova regra do criador, DD-X deixa de aplicar um único golpe de 90: faz dois de 45. Sua habilidade de quatro braços faz quatro de 45, com uma única ativação enquanto viver. Draktar faz dois golpes de 90 e aplica o bônus da caça em cada um. Sam mantém até seis socos de 70, encerrados pelo dado repetido, e passa a mostrar cada soco no registro.

Parry, esquiva, resistência, arredondamento, escudos, proteção e reações são resolvidos a cada golpe. A sequência para se atacante ou alvo morrer. Continua sendo uma ação na hierarquia, sem regeneração ou dano periódico extra. O sistema usa a quantidade de golpes como atributo, separado do dano individual.

A interface informa o padrão antes do ataque, anima os impactos em sequência e lista os golpes e seus revides em ordem. As imagens originais e os limiares de defesa não mudaram.

Validação: 295 testes, 380 partidas completas simuladas e 26 cenários no Chromium em computador e celular.


## v0.26.2 — Penxy respeita a proteção de Striker

O criador esclareceu que Penxy não deve conseguir levar Striker para a dimensão quando a proteção de velocidade impedir essa interação. A escolha agora exclui Striker se Penxy for mais rápido e a habilidade de Striker estiver ativa. O bot e a validação final usam a mesma condição, inclusive se a velocidade mudar com a escolha aberta.

Sem alvo permitido, a pré-batalha continua sem criar o duelo. Penxy conserva a oportunidade de escolher um futuro adversário, inclusive após resgate ou encerramento de outro duelo. A correção também preserva essa oportunidade quando outra habilidade de entrada remove os últimos alvos válidos. Velocidades iguais/menores e Striker sem sua habilidade continuam permitindo a dimensão. A regra de esquiva e todos os atributos e arquivos de arte foram mantidos.

Validação: 307 testes, 380 partidas completas simuladas e 16 cenários no Chromium em computador e celular.


## v0.27.0 — o mundo GOGHOS ganha vida

Renova a apresentação com as artes de MasterKitUp e Ms1–Ms4: abertura, menu ilustrado, cenários, cartões maiores, nomes e atributos legíveis, ícones, estados de alvo e efeitos sonoros. Golpes característicos, defesas, revides e habilidades de entrada ganham animações que consultam os eventos existentes. Som, volume e movimento são configuráveis e persistentes.

Adiciona Santuário local com moedas, baús cosméticos, ambientes, molduras, títulos e crônicas. Todos os personagens continuam disponíveis. Partidas normais concluídas dão uma recompensa fixa uma única vez; testes e abandonos não dão moedas.

O motor, os valores, as probabilidades e os arquivos de cartas da v0.26.2 foram preservados. Os kits foram inventariados com hashes; números em referências antigas não foram aplicados como balanceamento.

Validação: 334 testes, 380 partidas simuladas, 109 cenários integrados de interface e 14 cenários isolados dos módulos. Fontes do motor e balanceamento anterior comparados integralmente.


## v0.27.1 — lobby, loja e escolha de modos

Reorganiza o menu com campeão em destaque, perfil, carteira, atalhos laterais e modo ao lado de Jogar. A galeria apresenta Arena, Treino de campeões, Mesa de Apoios e Invocação primordial como acessos às telas existentes. A Loja da noite ganha baú em destaque, filtros e prévias dos 12 cosméticos, com indicação de posse e equipamento.

A inspiração usa padrões gerais conhecidos de lobby/loja/seleção de modos solicitados pelo criador. O acesso às páginas oficiais de Brawl Stars foi bloqueado pelo ambiente; não houve inspeção da versão atual nem reutilização de recursos externos. A identidade e as ilustrações continuam sendo de GOGHOS.

Nenhuma mudança no motor, balanceamento, preços ou recompensas. O progresso anterior continua carregando. As bases das cartas permanecem intactas.

Validação: 340 testes, 380 partidas simuladas e 97 cenários de navegador em computador, celular e paisagem.


## v0.28.0 — GOGHOS Without Mercy e interface cartoon

Aplica a direção visual do protótipo HTML recebido: logo e Beta originais, menu de botões inclinados com relevo, ícones coloridos, fundo com profundidade e entradas em sequência. A abertura reinterpreta o ritmo do vídeo cosmos_intro com anel, partículas e reflexo. Loja, modos, coleção, preferências, resultados e controles da arena acompanham os contornos e cores dos anexos.

A ambiência tem ciclo próprio, respeita movimento reduzido, pausa com a aba oculta e limpa seus recursos ao trocar de tela. Os ícones e ornamentos SVG são próprios; logo, Beta e três JPGs de referência têm origem e hashes registrados. A fonte de títulos é distribuída localmente com sua licença.

Preserva todos os atributos, habilidades, regras, preços, recompensas, progressos salvos e arquivos das cartas. As ações do menu apontam para os destinos reais do projeto; os laboratórios continuam sem recompensa de partida.

Validação: 350 testes, 380 partidas completas simuladas e 123 verificações de navegador em cinco resoluções.


## v0.29.0 — direção cartoon no restante do jogo

Estende o trabalho visual ao campo de batalha, seleção, montes, turnos, alvos, mão, fichas, escolhas de recuperação/formação, catálogo, treinos, loja, crônicas, configurações e resultados. Painéis antes discretos dão lugar a tabuleiro por equipes, pilhas, peças de atributos, leque e pedestais. A proporção vertical das artes da mão também foi corrigida.

Os golpes passam a usar formas e contornos de quadrinhos, com luva, fogo angular, raios e feixes próprios, escudos, portais, preparação e trilhas. A apresentação continua lendo os eventos já resolvidos; ordem, duração, dados e resultados não foram alterados. Dez ícones SVG novos são locais e têm manifesto de origem.

Mantém seleção alternada de quatro Comuns, mão de cinco, recuperação parcial, velocidade, habilidades, economia, progresso e arquivos oficiais das cartas. O motor permanece idêntico à base anterior à renovação.

Validação: 354 testes, 380 partidas completas simuladas e 131 cenários integrados de navegador, com revisão visual em cinco resoluções.


## v0.29.1 — Arena sem roda do mouse e fonte original

A arena se ajusta à altura e largura disponíveis. Frente, Suportes, Daly Mães, montes, mão e comandos permanecem na tela. Em celulares ou janelas baixas, as cartas ficam proporcionais ao espaço; a Ficha apresenta arte ampliada e páginas de habilidades e tributos. Registro, ordem, eliminados, preferências e alvos de Apoio também usam navegação por botões. Mão cheia e recuperação têm decisões compactas. A fonte German Beauty original volta às telas e botões. Nenhuma regra, atributo, habilidade ou arte oficial foi alterada.


## v0.29.2 — Identidade oficial

Logo original GOGHOS — The Nightmare Is Coming restaurada no menu, abertura, modos, arena e brilho da marca. Without Mercy permanece somente como arquivo de referência do material recebido. Fonte original e arena sem rolagem preservadas.


## v0.30.0 — Gótico medieval com cartoon contido

A logo oficial guia a nova interface: ferro e pedra escuros, marfim, latão envelhecido e detalhes discretos de rosa, verde espectral e lavanda. Botões têm menos extrusão, contornos e brilho; arcos e pequenos losangos substituem o excesso de confete. O estilo ilustrado permanece nas cartas, nos ícones e nas animações, sem virar uma interface realista ou excessivamente sombria.

Menu, abertura, modos, seleção, arena, decisões, consultas, catálogo, treinos, preferências, loja, coleção, crônicas, baús e resultados recebem o acabamento. Fonte German Beauty, logo The Nightmare Is Coming, enquadramento sem rolagem, regras e balanceamento permanecem os mesmos. As artes e os números das cartas não recebem filtros nem alterações.


## v0.31.0 — Trilha instrumental e Destruidores contra Parry

Quatro composições instrumentais originais acompanham menu/navegação, combate, vitória e derrota. Harpa, cordas de nylon em estilo de alaúde, flauta, cordas suaves e violoncelo; o combate acrescenta trompa e percussão discreta. Sem vozes ou coros. Menu e combate repetem ciclos de 80 segundos; os finais de vitória (24 s) e derrota (28 s) tocam uma vez. Empates usam a trilha neutra de navegação.

A mudança de tela faz transição suave. Redesenhar a batalha não reinicia a música. Pausar a partida abaixa a trilha; ocultar a aba interrompe e voltar retoma a faixa atual. O áudio começa após o primeiro clique ou tecla. Configurações oferecem som geral, volume geral, música, volume da música e movimento, com preferências persistentes e cinco páginas na arena. A música pode ser desligada sem desligar os golpes.

Ataques de Destruidores ignoram Parry de Fighters em cada golpe, conforme a nova regra do criador. Estatísticas, bases e demais regras permanecem. Os créditos dos timbres, licença, composições e script de reconstrução acompanham `assets/music/` e `scripts/build-soundtrack.py`.


### Striker — ajuste da v0.31.0

Velocidade alterada de **2 para 3**, conforme o criador. A ordem de ação, os atributos exibidos e o número sobre a carta usam esse novo valor. A proteção continua impedindo ataques de oponentes mais rápidos: velocidade 3 pode atacá-lo; velocidade 4 é impedida enquanto a habilidade estiver ativa. Nenhum outro atributo ou arte original foi modificado.


## v0.32.0 — Balanceamento aprovado

- **Burn:** nenhuma alteração em números, hipnose ou possibilidade de fuga.
- **Rayvilin:** após petrificar na própria vez, precisa concluir uma ação sua antes de poder executar em outra vez. A tentativa continua gratuita e o ataque normal de 180 continua disponível. A petrificação de entrada permite execução na primeira vez dela. Ações gratuitas ou ações de outros personagens não antecipam essa execução; uma ação extra posterior pode contar como a próxima vez. Libertar o aliado ainda custa uma ação e causa 30; precisão, raridade e demais regras permanecem.
- **Unicorn:** estrela +150 de Vida máxima/atual, +50 de ataque e agora **+1 de velocidade**. Uso único e duração no beneficiado preservados.
- **Chama:** ataque inicial 55; queimadura ofensiva **40×5**; revide **35×3** preservado, inclusive quando morre. A carta deixa de mostrar o antigo 55×6, pois as parcelas passaram a ser diferentes; a ficha informa o efeito.
- **DD-X:** **55×2**, ou **55×4** uma vez. Cada golpe conserva sua própria defesa e reação.
- **Fonior:** Vida inicial/máxima **320**. Almas seguem aumentando somente o máximo em 20.
- **Linx:** **35%** da Vida máxima do alvo, com arredondamento para cima em múltiplos de 5 e as mesmas defesas.
- **Zuri:** pode agir na retaguarda para a cura total única, gastando ação. Não cura a si mesma, não ataca dali e perde essa ação traseira após usar o poder. A equipe pode movê-la pelas regras de Support. Impedimentos, silêncio e ressurreição sem habilidade continuam respeitados.
- **Esquiva natural de Assassin:** teto de **5/6**. Magos continuam ignorando a esquiva natural, Trucc mantém a esquiva própria e a proteção de Striker permanece ativa. UI, prévia e IA usam a mesma chance.
- **Daztirry:** Oni de **quatro ações globais**, inclusive em nova ativação por Poder Adicional. Continua com +30 de dano e é eliminado ao terminar. O prazo não representa quatro ações próprias e não garante uma ação adicional antes de expirar.

Striker continua em velocidade 3 e Destruidores continuam ignorando Parry. Sam, Stally, Mike, Alex, Elysh, Sark e Cavaleiro preservam seus atributos. Nenhuma regra de gasto de Fôlego foi criada. As imagens e os manifestos dos kits originais permanecem intactos; números e textos ativos são atualizados na apresentação.


## v0.33.0 — Interface em foco e identidade audiovisual

Campo reorganizado a partir da nova referência: interação ampliada entre personagem e alvo, Vida em barras, vínculos identificados e comandos Ataque/Habilidade/Apoio. Consultas completas ficam em painéis paginados. A atualização alcança menu, arquivo, treinos e loja, mantendo fonte, logo e cartas oficiais.

Movimentos das cartas, timbres por arma e habilidade, entradas progressivas das seis raridades e de Deus e eliminações personalizadas apresentam os resultados existentes do motor. Seleção usa realce discreto. Novos baús Comum, Pro, Plus e Plus+ são prévias sem regras de compra ou conteúdo; economia cosmética anterior preservada. Nenhum módulo do motor ou atributo de balanceamento foi alterado.


## v0.33.1 — Correção da interpretação da referência

O criador esclareceu que a melhoria deve acontecer na arena existente. Retirados o painel adicional com cartas repetidas, os novos grupos de abas e a divisão Campo/Ações. A formação permanece visível; habilidades e vínculos interagem diretamente com as cartas do campo e com os controles existentes. Mantidos o áudio, os movimentos, os efeitos de raridade, a loja e o balanceamento.


## v0.34.0 — Identidade visual de recortes de tinta

- Referências aplicadas proporcionalmente à abertura, menu, modos, seleção, arquivo, treinos, batalha, consultas, configurações, resultado, loja, coleção e Crônicas.
- 22 ícones e quatro baús em SVG original: contornos angulares, sombras deslocadas e pequenos acentos de cor.
- Abertura com Sam e Sark oficiais, progresso real de seis recursos e navegação por teclado preservada.
- Fonte German Beauty, logo, cartas, músicas, efeitos e estrutura da arena mantidos.
- Corrigido o nome do monte principal em paisagem baixa; botão de entrada com maior contraste.
- Resultado com recibo de recompensa e ações visíveis também em janelas curtas.
- Nenhuma mudança de balanceamento ou economia.


## v0.35.0 — Mesa ilustrada e emblemas facetados

- Menu de Jogar recomposto, com personagens oficiais, acesso principal próprio e atalhos grandes.
- Seleção em cartas soltas, conservando as escolhas alternadas e a equipe inicial.
- Campo de batalha aberto, retirando as grandes caixas por equipe e a ficha permanente da lateral.
- Duas composições originais de mesa, para computador e celular, e doze ícones baseados no novo kit de referência, com acabamento menos cartoon.
- Cartas maiores, montes físicos clicáveis, mão em leque e símbolos distintos para ações e habilidades.
- Enquadramento e espaço dos comandos estabilizados; regras, artes oficiais, fonte e sons preservados.


## v0.35.1 — Fundo preto

Removida a ilustração de fundo de Jogar, seleção, modos, batalha e abertura. Mantidos os personagens, cartas, ícones e organização aprovados na v0.35.0.


## v0.35.2 — Cura de Elysh

Corrigidas as seleções de movimento e Apoio que bloqueavam a cura. Aliado ferido pode ser escolhido diretamente; Modo cura e Curar têm rótulos distintos, e repetir o modo não apaga um alvo válido. Cura na frente e na retaguarda preservada, sem mudar regras ou visual.


## v0.35.3 — Cliques da mão e habilidades diretas

Corrigida a área transparente dos controles que bloqueava cartas do leque no computador. As habilidades ativas passam a ser preparadas por um toque na estrela ou no atalho junto do ataque; o jogador seleciona a carta no campo e confirma no mesmo botão principal. A cura total exige confirmação e as habilidades gratuitas mantêm a ação disponível. Nenhuma alteração de regras, balanceamento, artes ou fundo preto.

Incluído teste opcional de navegador para reproduzir a seleção das cinco cartas por mouse, toque e teclado, Apoio sob paralisia e todas as escolhas de substituição.


## v0.36.0 — Intro animada e menu cósmico

Integrados `GOGHOS, tela de carregamento.html` e `Cosmos — Menu Principal.html` ao jogo real, preservando os recursos recebidos e a marca GOGHOS. A abertura tem carregamento real, áudio sincronizado, pular, replay, passagem automática ao menu e alternativa de movimento reduzido. O novo menu conserva cenário, painel diagonal, favorito e ícones, com navegação, preferências e moedas existentes. A música do menu passa a usar a trilha enviada com esse HTML.

Os emblemas ganham pressão e assentamento, as telas entram com sequência curta e o alvo selecionado recebe um brilho discreto. Nenhuma alteração de balanceamento. Acrescentados testes da integração da abertura, limpeza de recursos, modo reduzido, áudio exclusivo e microinterações; mantidas as regressões das cartas da mão e das habilidades diretas.


## v0.36.1 — Trilhas enviadas e abertura sempre presente

Adicionados os MP3s originais `BattleMusic.mp3`, `WinMusic.mp3` e `DefeatMusicc.mp3`, associados à batalha, vitória e derrota. Menu e intro mantêm suas trilhas. Os arquivos recebidos possuem manifesto de integridade e não foram recodificados.

Removidos o bloqueio por abertura já vista, o botão Pular, a saída por Escape e a entrada antecipada. A conclusão da animação libera o menu; em caso de falha, Tentar novamente recupera os recursos mantendo a abertura obrigatória. A regressão de cliques da mão agora aguarda a apresentação antes de iniciar seus cenários.


## v0.36.2 — Título, música contínua e controles sem caixas

- Carregamento original seguido da nova tela de título; o menu aguarda uma tecla ou toque após a animação.
- Música do menu começa no título e continua sem reiniciar ao entrar no menu.
- Removidos fundos, sombras retangulares e contornos das áreas dos controles do menu em hover, clique e foco. O destaque por teclado acompanha a arte e o texto visíveis.
- Ícones, navegação, abertura obrigatória e balanceamento preservados.
- Versão sincronizada no jogo e no pacote; futuras entregas devem incrementar a versão e registrar as mudanças neste histórico.


## v0.37.0 — Draft e Arena 5×5 integrados

- UI dos anexos integrada em módulos e estilos locais, sem iframe, segundo menu ou servidor externo. O draft avulso fornecia o fluxo; a versão da arena traz sua evolução com 19 personagens oficiais, usada para evitar os slots provisórios. As origens e hashes dos anexos estão em `assets/arena-five/sources.json`.
- Modo 5×5: quatro banimentos, dez escolhas únicas, dois Apoios por participante, poderes ativos/passivos, IA, relógios, rodadas até cinco vitórias, estatísticas e placar.
- Ritmo Calmo por padrão, pausa real, velocidades ajustáveis, suspensão em aba oculta, destaques de alvos por teclado e disposição própria para celular sem girar a tela. A leitura das ações da Arena clássica também ganhou mais tempo, sem alterar os valores do motor.
- Corrigidas lacunas do motor da prévia: proteção do Striker sem alvo alternativo indevido, caça com bônus de velocidade temporário, proteção de Zédia contra execução, Estrela Celeste vinculada ao emissor, crédito de cura ao curador e validação de equipes e Apoios.
- Vitória do anexo ligada ao resultado real nos dois modos, com áudio existente e apenas as moedas realmente concedidas pelo Santuário. Corrigida a camada do canvas que interceptava cliques nos botões.
- Limpeza dos processos e animações ao sair ou reiniciar; prazos de decisões antigos não afetam turnos novos.
- Arena clássica, catálogo, balanceamento, progresso, menu, intro e trilhas anteriores preservados. O novo modo usa as regras próprias da prévia 5×5, documentadas separadamente.


## v0.38.0 — Habilidades individuais, eliminações reais e referências visuais

- Corrigido o fim da fila quando restavam personagens já eliminados: agora o próximo ciclo continua a rodada, sem reset indevido de Vida.
- Removidos Oni coletivo, proteção coletiva de Zédia e a segunda vida que se regenerava depois de esgotada. Só Daztirry entra no próprio Oni, uma vez, por quatro ações globais; depois é eliminado sem depender de sua própria vez.
- O elenco 5×5 passa a ler os dados oficiais do catálogo atual. Cavaleiro e Endrik entram no lugar de Zédia e Dashow, que eram provisórios e não pertenciam ao catálogo confirmado. Não houve alteração dos atributos da Arena clássica.
- Cada campeão possui sua habilidade própria e seu tributo: esquiva de Assassino, Parry individual de Lutador, resistência de Tanque, transição de Suporte, mana de Mago ou crítico de Destruidor. Os seis poderes extras de equipamentos e bônus aleatórios dos bots foram retirados.
- Corrigidas habilidades pessoais no modo 5×5: combo de Sam com dados sem repetição, morte de Sark sem revide, dano percentual de Linx, queimaduras de Chama, máximo de Vida sem cura pelas almas de Fonior e cura de Zuri excluindo a si mesma.
- Draft paginado em seis miniaturas, revisão de habilidade/classe e ficha ilustrada, seguindo a organização das referências enviadas no ZIP. Batalha com cartas oficiais, painel de personagem, fila identificada e leitura de dano separada dos controles.
- Animações de escolha, antecipação e rastro do ataque, esquiva/Parry e saída dos eliminados. Movimento reduzido, pausa e limpeza ao sair preservados.
- Testes: treze regressões do modo, 100 campeonatos (537 rodadas por eliminações reais), testes de ataque manual e eliminação no navegador e fluxo completo do draft à vitória, em desktop/celular.
