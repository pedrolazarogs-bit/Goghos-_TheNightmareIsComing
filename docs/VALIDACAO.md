# v1.12.1

- **Testes de unidade: 73 de 73 passam** (`npm test` agora inclui `v1121`).
  - **`v1121` (novo, enquadramento):**
    - Painel do jogador: cada personagem com janela usa o tamanho real da imagem, lido do PNG/WEBP. Isso vale para a Stally (609 × 1017) e o Rayyb (carta antiga).
    - A janela fica dentro da área limpa da carta (x 305–765, y 215–648 na virgem), num recorte fechado sem ampliar demais. A janela fixa `HERO_WINDOWS` saiu.
    - WOHS e Cavaleiro ULTRA têm janela pela imagem.
    - Fila: só a faixa `turn-order-v050` enche a cunha. Dabby Edy, Zeneerian e Zédia usam a carta virgem e o WOHS a carta dele.
    - A carta sem faixa é recortada na área limpa (`clip-path`), com a estrela da habilidade, e o rosto do Dabby fica com 52% da largura e o centro em 65%.
    - Versão, cache e docs.
  - **Testes ajustados:**
    - Chaves de cache 1.12.1 de `interface.js`, `art.js` e `arena-theme.css` nos testes que conferem o HTML.
    - `painel_jogador` usa a janela padrão nova da Elish (252.63%, 66.38%, 25.38%) e confere que todas as janelas ficam na área limpa.
    - `v1120` aceita versões mais novas.
- **Navegador** (porta 8301):
  - **`check-v1121` (novo):**
    - Painel do jogador: nas 23 artes com janela, a imagem carrega e o fundo ocupa a janela certa (medida no navegador), dentro da área limpa.
    - Numa partida, a fila só usa faixas da fila. As 16 cartas sem faixa saem com recorte e estrela, sem erros na página.
  - **Conferido nas capturas:**
    - Os 32 painéis do jogador, isolados, já não mostram a faixa creme, a estrela, o losango do topo nem o cristal. Os rostos estão centrados.
    - Na fila, as 33 caixas (com o WOHS) mostram o rosto na cunha e a estrela, sem números impressos. O Dabby e os deuses não vazam da caixa.
    - As vagas da seleção e as cartas da arena não mudaram.
  - **Também passam:** `check-painel-jogador`, `check-ultra` (a carta ULTRA do Cavaleiro na janela nova) e `check-deuses` (Zeneerian e Zédia na fila como 5ª carta).
  - **Não rodou:** `check-battle-browser`, script da v0.56.0 com o navegador fixo em `/usr/bin/chromium`, que não existe neste ambiente (falha antes de abrir a página).

# v1.12.0

- **Testes de unidade: 72 de 72 passam** (`npm test` agora inclui `v1120`).
  - **`v1120` (novo, Dabby Edy no Multiplayer local):**
    - Baralho: o de sempre continua com 31 (placar, catálogo); o da arena tem 32, com o Dabby no índice 31 e os números da carta do autor (350 PV, 50 ATQ "1 Pin", VEL 7, FÔL 1, Suporte, VODU 80%).
    - Início: o 1 Jogador recusa o Dabby (escolha, equipe ou rival bot) e os sorteios nunca o trazem; o Coop e o VS aceitam.
    - VODU: quem joga escolhe o alvo pelo diálogo (só oponentes, sem o camuflado); o bot crava no rival com mais vida.
    - 80% do dano vai para o marcado e o Dabby sofre o resto; o lance guarda `move.vodu` para a arena.
    - O marcado que cai pelo alfinete abre a escolha de um novo oponente (sem o anterior); o que cai por outro golpe faz o bot cravar na hora no de mais vida, depois do registro da queda.
    - Com o Dabby fora (o golpe não para na vida dele), o alfinete sai do marcado.
    - Recruta sem o Dabby fora do Multiplayer local; seleção com EM BREVE no 1 Jogador e no Desafio e livre no Coop e no VS; estrela do VODU; efeitos, cache e versão.
  - **Testes ajustados:**
    - Chaves de cache 1.12.0 (`battle.js`, `interface.js`, `profiles.js`, `tela.js`, `modelo.js`, `selecao.css`); `v1111`, `v172` e `v174` aceitam versões mais novas.
    - Contagens com o Dabby: `profile_skills` (31 habilidades), `selecao` (fora do 1 Jogador), `conta_ranked` (sem raridade), `penxy_arena` (não é escolha no 1 Jogador) e `selecao_tela` (27 artes inteiras).
    - `v1100`: o Dabby agora tem perfil só do Multiplayer local, os efeitos carregam na arena e a lista de Em breve da seleção tira quem já está no baralho.
    - `v080`, `nully` e `endrik`: a lista de ensaio do ataque inclui `vodu`.
- **Navegador** (porta 8301):
  - **`check-v1120` (novo):**
    - 1 Jogador: a faixa do Dabby tem o selo EM BREVE, não é escolha e a faixa separada da v1.10.0 saiu.
    - 2 Jogadores VS: uma pessoa escolhe o Dabby na grade, crava o alfinete pelo diálogo VODU e a partida segue até ele levar um golpe e redirecionar ao marcado, sem erros na página.
  - **Conferido nas capturas:** carta do Dabby na arena (350, 50, VEL 7), alfinete na carta marcada, linha do VODU até o marcado com "VODU! ×N", "FLOC!" quando o marcado cai e o marcado à vista até cair; ficha da seleção e aviso do Líder no 1 Jogador.
  - **Checks ajustados:**
    - `check-v1100`: a faixa EM BREVE agora é a última `.sel-pick` (status `soon`).
    - `check-v1111`: o número do Jogador vem do assento da partida (`humans`), não da ordem sorteada em que cada um montou o deck; diálogos de alvo escolhem a primeira opção.
    - `check-dois-jogadores`: o ataque tenta o próximo rival quando o primeiro não aceita (Retaguarda do Mike contra Assassino).
  - **Também passam:** `check-dois-jogadores` (as 3 partes), `check-v1111`, `check-v1110`, `check-deck-selecao`, `check-apoios-bots`, `check-apoios-ativos`, `check-selecao`, `check-selecao-tela` e `check-v1100`.

# v1.11.1

- **Testes de unidade: 71 de 71 passam** (`npm test` agora inclui `v1111`).
  - **`v1111` (novo, apoios por pessoa no Coop):**
    - Coop: o Jogador 1 e o Jogador 2 recebem a própria mão com o deck de cada um; a mão da equipe fica vazia e os bots continuam com a deles.
    - `M.handOwner` e `M.hand` seguem a pessoa da vez.
    - Uma carta usada pelo Jogador 2 recarrega do zero, e a mão do Jogador 1 não muda (uso contado só na mão do Jogador 2).
    - Sem deck por lugar, cada pessoa recebe o deck da equipe.
    - VS: cada equipe com a mão dela. 1 Jogador: mão da equipe como antes.
    - Também confere a seleção, a arena e as chaves de cache.
  - **Testes ajustados:** chaves de cache 1.11.1 e, em `v081`, a linha da mão na arena.
- **Navegador** (porta 8301):
  - **`check-v1111` (novo):**
    - Seleção Coop pela interface: cada pessoa troca uma carta do deck (Sortudo e Brisa), e cada uma leva a própria mão para a batalha.
    - Jogando a rodada, a mão mostrada e a etiqueta "APOIOS · JOGADOR N" acompanham a pessoa da vez.
  - **Também passam:** `check-dois-jogadores` (as 3 partes), `check-deck-selecao`, `check-v1110`, `check-apoios-bots` e `check-apoios-ativos`.

# v1.11.0

- **Testes de unidade: 70 de 70 passam** (`npm test` agora inclui `v1101` e `v1110`).
  - **`v1101` (novo, carga +2):**
    - `SUPPORT_CHARGE` é 5/7/9/12, e `chargeNeed` de cada carta é o valor antigo + 2.
    - Na partida, a carta nasce com 5/7/12. Com 4 turnos corridos a Comum não carrega, e no 5º carrega e avisa.
    - Usada, recomeça em 5.
    - Também confere os textos do DECK e da dica.
  - **`v1110` (novo, Multiplayer local):**
    - Ranked só no 1 Jogador: Coop e VS ficam Casual mesmo pedindo Ranked.
    - Sem coleção, nenhum lugar tem cadeado.
    - Motor: `local`, sem `leaderboardMatch`, Casual e o aviso no registro. O 1 Jogador e o desafio não mudam.
    - Resumo da série local: `semPontos()` para os dois jogadores, sem missões e sem rank. `register` devolve `false`, e a conta e os 20 bots ficam com os mesmos números.
    - No 1 Jogador, a série entra no placar e todos os bots jogam.
    - Também confere a carga, a versão e as chaves de cache.
  - **Testes ajustados:**
    - Carga 3/5/7/10 → 5/7/9/12 em `deck_apoios`, `apoio_inicial` e `v171`.
    - `conta_ranked`: o Coop é Casual.
    - Chaves de cache 1.11.0.
    - `v173` e `v174` aceitam `battle.js` 1.1x.
- **Navegador** (porta 8301), todos passaram:
  - **`check-v1110` (novo):**
    - O selo "Todos livres · sem pontos" aparece no Coop e no VS, não no 1 Jogador.
    - Conta nova no Coop: Casual e nenhum cadeado. No 1 Jogador, continuam 26 cadeados.
    - Série local (Jogador 2 no vermelho, pedindo Ranked) até o fim: Casual, tela AMISTOSO sem moedas, XP, troféus ou rank. Conta e bots iguais (0 séries gravadas).
  - **Carga nova:** `check-selecao` (deck na mão com 5) e `check-selecao-tela` (selo "5"); `check-monte` e `check-deck-selecao` também.
  - **Também passam:** `check-dois-jogadores`, `check-modos`, `check-estatisticas` e `check-sem-banimentos`.
  - **`check-dois-jogadores`:** numa primeira rodada, um clique esperou demais. Rodando sozinho, passou nas 3 partes.

# v1.10.0

- **Testes de unidade: 68 de 68 passam** (`npm test` agora inclui `v1100`).
  - **`v1100` (novo):**
    - A arena carrega `ddx-efeitos.js` e não carrega mais o `ddx-fx.js`.
    - Confere o patch SVG e o perfil do DD-X (530, 75 × 2, 70 × 4).
    - `compat()` testado com o `Efeitos.ddx` simulado: `[75, null]` vira 2 golpes com respingo, e os avisos saem na ordem impacto, golpe 0, golpe 1.
    - Dados do Dabby Edy conferidos. Ele fica fora da coleção, da compra, dos Boosters e do motor, e `dabby-efeitos.js` não é carregado.
    - Também confere as artes, os textos das telas, a versão e as chaves de cache.
  - **Testes ajustados:**
    - `v080` confere `ddx-efeitos.js?v=1.10.0`.
    - As chaves de cache de `interface.js`, `tela.js` e `selecao.css` passam para 1.10.0.
    - `v172` a `v181` aceitam a versão 1.10.x ou mais nova.
- **Navegador** (porta 8301), todos passaram:
  - **`check-v1100` (novo):**
    - Fish 75 + 75 = 150, com o dano real em cada peixada; o DD-X volta ao lugar quando a vez termina.
    - Cardume 70 × 4 = 280; gelatina e disco voador sem erros.
    - Seleção: faixa EM BREVE depois dos 31, com a ficha ao apontar e sem escolher.
    - Loja e DECK: ficha do Dabby (350 · 50 · 7 · 1), sem compra e sem cobrar moedas.
  - **`check-v080`:** estava falhando antes desta versão. O alvo do Cardume, o Endrik com 160 de vida, caía no 3º peixe, e a Elish tentava curar um inimigo (desde a v0.91.0 ela só cura aliados). Agora o alvo tem 900 de vida, a cura vai num aliado, e tudo passa.
  - **`check-rank-loja`:** conta 29 personagens e mais a ficha Em breve. Passa.
  - **Também passam:** `check-deck-selecao`, `check-selecao-tela` e `check-podio`.

# v1.9.0

- **Testes de unidade: 67 de 67 passam** (`npm test` agora inclui `v190`).
  - **`v190` (novo):**
    - Prêmios e cosméticos exclusivos (sem preço, fora da Loja).
    - Com a temporada aberta, nada fecha, nem um instante antes do fim.
    - No fim, o pódio congela: jogador em 2º, bots em 1º e 3º pagos na hora (moedas, personagem novo da raridade do Booster, título e moldura, histórico). Quem ficou fora do pódio não ganha nada.
    - Fechar de novo não paga duas vezes, e séries depois do fim não mudam o pódio.
    - O resgate dá 10.000 moedas, um personagem novo do Premium, título e moldura, uma vez só, e não equipa sozinho.
    - Fora do pódio, o pódio final aparece, mas não há prêmio.
    - Campeão com a coleção completa recebe 10.000 moedas no lugar do Ultimate.
    - Também confere textos das telas, versão e chaves de cache.
  - **Testes ajustados:** `conta_ranked` aceita os cosméticos do pódio sem preço; `v180` aceita chaves de cache 1.8.x ou mais novas; `estatisticas` confere `estatisticas.js?v=1.9.0`.
- **Navegador** (porta 8301, 1920 × 1080), todos passaram:
  - **`check-podio` (novo):**
    - Conta nova: o Ranking mostra "Temporada 1 · termina em 15d 0h", as etiquetas "15 mil + Ultimate", "10 mil + Premium" e "7 mil + Premium" e o painel dos prêmios.
    - Com a temporada encerrada (jogador com 3.000 troféus, bots com 3.500 e 2.900), o aviso "!" acende no botão Ranked e o pódio final abre sozinho.
    - O resgate mostra "Vice-campeão!" e soma as moedas, o personagem novo, o título e a moldura; equipar leva o título ao perfil do menu.
    - Um segundo resgate é recusado e o aviso some. O bot campeão recebe 15.000 moedas, título e moldura.
    - Os exclusivos não aparecem na Loja, e não há erros na página.
  - **`check-rank-loja`:** continua passando.

# v1.8.1

- **Testes de unidade: 66 de 66 passam** (`npm test` agora inclui `v181`).
  - `v181` (novo): `GoghosCardShape.rect` e `clip` com um SVG simulado. A moldura é menor que o botão, nada é recortado fora de uma carta e o polígono é traçado. Também confere:
    - a guitarra do Jonh em cartas de 200 e 300 px: até 40% na mão e até 50% no alvo, menor que a de antes;
    - a medida pela moldura, o lado livre, `behind`, a silhueta, o selo e a arte SVG;
    - a cura na silhueta e os 10 efeitos com `caixaCarta`;
    - a versão e as chaves de cache.
  - `v180`: a conferência de versão aceita 1.8.x.
- **Navegador** (porta 8301): o Jonh foi conferido com capturas quadro a quadro (guitarrada, Rebelde, tique, aviso -65%, recolher, dano e derrota) nas cartas red-1 (moldura 120 × 200) e blue-0 (180 × 300).
  - A guitarra na mão mede cerca de 80 px numa carta de 200; a cravada, cerca de 100 px dentro da moldura do alvo.
  - A aura segue a silhueta e fica atrás da carta da frente; o selo fica na borda livre.
  - Não houve erros na página.
  - A cura padrão sobe dentro da silhueta.
  - Recapturados após a troca para a moldura: Linix, P.ULLYS, Fonior, Petra, Sam, Eletric, Sarck, Striker e Zuri, sem regressão.
- **Observação:** na captura automática da habilidade do Sarck aparece um erro na página ("Cannot read properties of null (reading 'id')"). Ele já aparecia antes da troca para a moldura e ainda não foi investigado.

# v1.8.0

- **Testes de unidade: 65 de 65 passam** (`npm test` agora inclui `v180`).
  - `v180` (novo): catálogo e preço; números da carta iguais ao `ultraForm` do Cavaleiro; compra sem o personagem (carta bloqueada, moedas descontadas, coleção completa, sem repetir), pacote pendente retomado sem cobrar, carta liberada ao ganhar o personagem, normalização da conta; bots só compram com o personagem; seleção passa `ultras`; motor sem lista (liberado), sem a carta (sem opção, `useSkill` recusa, motivo), bot azul com a carta usa o ULTRA, bot vermelho sem a carta não usa, Recruta herda a coleção; textos da arena, Loja, CSS, DECK, versão e chaves de cache.
  - `placar_loja`: `collectionOf` devolve `ultras`. `v172` a `v175`: conferências de versão mais flexíveis; chaves `?v=1.8.0` nos testes que conferem o HTML.
- **Navegador** (porta 8301), todas passaram:
  - `check-rank-loja` (ampliado): 3 abas; a aba Boosters rola e tem as 3 seções e os atalhos; Booster ULTRA a 4.500 com "100% Cavaleiro"; com 5.000 moedas e sem o Cavaleiro, a compra revela "CARTA ULTRA · BLOQUEADA (falta o Cavaleiro)" e "ULTRA!!", sobram 500, a carta fica bloqueada, a vitrine diz "Coleção completa" e `ultrasLiberadas()` fica vazio; "Ver Cavaleiro" abre o personagem; com o Cavaleiro a carta fica pronta; `pacotes.html?aba=apoio` abre na seção Apoio.
  - `check-ultra-bloqueio` (novo): sem a carta, a habilidade mostra "Modo ULTRA bloqueado: falta a carta Cavaleiro ULTRA (Booster ULTRA na Loja)." e o fragmento fica; com a carta, o ULTRA entra e gasta o fragmento.
  - `check-ultra`: continua passando.
  - Partida real pela seleção: conta sem a carta → `ultraCards` do jogador vazio e ULTRA bloqueado; com a carta → `["cavaleiro-ultra"]` e liberado.
  - DECK: inventário "1 / 1 · 1 bloqueada", Booster ULTRA esperando; "Abrir na Loja" retoma a revelação na seção ULTRA sem cobrar; sem erros no console.
- **Observação:** o teste `v171` ("série completa") falha às vezes (2 em 30 agora, 5 em 30 na v1.7.5): numa série só de bots, o último vermelho vivo fica preso na Assombração do Penxy e a partida não termina. É anterior a esta versão; precisa de uma regra do autor.

# v1.7.5

- **Testes de unidade: 64 de 64 passam** (`npm test` agora inclui `v175`).
  - `v175` (novo): com 4 vivos ainda carrega (jogador e bot); com 3 vivos nada carrega em 4 turnos, o aviso sai uma vez e o motivo diz "Carga parada"; a carta já carregada é usada e, depois, não recarrega; com um quarto personagem de volta a carga continua e o registro avisa; com 2 vivos o aviso usa o número certo; na rodada seguinte, com todos de volta, carrega sem aviso de volta; textos da arena, CSS e chaves de cache.
  - `v172` e `v174`: conferências de versão mais flexíveis; chaves `?v=1.7.5` nos testes que conferem o HTML.
- **Navegador** (porta 8301): arena com 4 vivos e cartas em carga; ao cair o quarto (3 vivos), o turno passa e a carga fica igual (1/3, 3/3, 2/5); a mão ganha `support-frozen`, as duas cartas em carga ficam cinzas com o selo vermelho de pausa e o rótulo "carga parada: 3 personagens ou menos em campo"; a Na Moleira carregada continua pronta; registro "Só restam 3 personagens em campo: as cartas de apoio param de carregar."; sem erros no console.

# v1.7.4

- **Testes de unidade: 63 de 63 passam** (`npm test` agora inclui `v174`).
  - `v174` (novo): conta nova com Mike, Stally e Elish em campo → o Recruta traz um deles repetido (30 sorteios, ids únicos, carta viva na fila, texto "X entrou como aliado nesta rodada"); coleção completa sorteia vários e nunca um deus; banidos ficam de fora e a coleção toda banida mostra o motivo; bot com a própria mão recruta da coleção dele (Stally, já em campo); descrição da carta; chaves de cache e versão.
  - `v170` e `v173`: o Recruta com todos os liberados em campo agora funciona; coleção vazia mostra "nenhum personagem liberado".
- **Navegador** (porta 8301): partida real pela seleção com conta nova e o Recruta no deck; com a carta carregada, na vez do jogador, tocar no Recruta trouxe a Stally (repetida) para a equipe azul (5/5), com o anúncio "Recruta · Stally entrou como aliado nesta rodada." e a carta marcada como usada; sem erros no console.

# v1.7.3

- **Testes de unidade: 62 de 62 passam** (`npm test` agora inclui `v173`).
  - `v173` (novo): conta nova (Mike, Stally, Elish) com os três em campo → sem alvo e o motivo com os nomes; com o Sheriff na coleção, o Recruta traz o Sheriff; coleção de um personagem só; equipe que já recrutou na rodada; a carga continua na frente; HTML e versão.
  - `v170`: o caso "todos os liberados já estão em campo" confere o motivo novo.
  - Chaves `penxy/battle.js?v=1.7.3` nos testes que conferem o HTML.
- **Navegador** (porta 8301): partida real pela seleção com conta nova e o Recruta no deck. Com a carta carregada, na vez do jogador, tocar no Recruta mostra "Recruta: todos os 3 personagens da sua coleção (Mike, Elish, Stally) já estão em campo ou banidos. Libere mais personagens para ter quem recrutar."; sem erros no console.

# v1.7.2

- **Testes de unidade: 61 de 61 passam** (`npm test` agora inclui `v172`).
  - `v172` (novo): constante `ULTRA` (100, 3, 200, 15); `ultraForm` do Cavaleiro e a arte no disco; descrição; ULTRA com vida cheia → 1220/1220, 100 de ataque, velocidade 3, face ULTRA, fôlego 0, escudo "-", nota com "o ataque ficou 100 e a velocidade 3"; golpe da Petra que passa de 200 perdidos dá +15 com registro; cura não tira o ganho; entrar com 400 PV → 900 de 1220 e 115; com 100 PV → 600 e 145 (3 faixas); `resolveHits` devolve `ultraGains` no formato certo; no fim da rodada volta a 130 de ataque, velocidade 2 e 720 de vida; textos da arena, HTML e versão.
  - `v170`: o ULTRA aceita a frase nova ("…a vida subiu de X para Y PV, o ataque ficou 100 e a velocidade 3").
  - `stally_rayyb`, `v171` e os que conferem o HTML: chaves `?v=1.7.2`.
- **Checagens de navegador** (porta 8301), todas passaram:
  - `check-ultra` (ampliado): ao entrar no ULTRA com 400 PV, a carta troca para a arte ULTRA (`assets/ultra-v172/cavaleiro-ultra.webp`) e mostra velocidade 3, ataque 115, fôlego 0, escudo "-" e 900 de vida; a Scalibur na Petra tira os 115 mostrados; com o Cavaleiro em 830 PV, o golpe do bot vermelho passa de 400 perdidos e toca `Efeitos.cavaleiroForca` (115 → 130, com a tela da animação), e o ataque impresso termina em 130; sem erros no console.
  - `check-apoios-bots`, `check-painel-jogador`, `check-apoios-ativos` e `check-stally-rayyb`: sem mudança.

# v1.7.1

- **Testes de unidade: 60 de 60 passam** (`npm test` agora inclui `v171`).
  - `v171` (novo): mão do jogador com o deck da equipe e cada bot com o deck da conta dele (sem o deck do lugar: 3 sorteadas na equipe com pessoa, deck do Líder na equipe de bots); equipe de bots sem mão comum; `handKey`/`handOf`; registro "Deck de Mike (azul) na mão: …"; carga em todas as mãos; o Mike guarda a Bandeide com todos de vida cheia e cura a Elish ferida (+70) com a mão dele, sem tocar na mão do jogador; uso e intervalo por mão (o jogador usa logo depois; o Mike espera o dele); Recruta do Elish só com a coleção dele (Sheriff) e Lendária gasta só na mão dele; o rival cura com a mão dele; série inteira com bots decidindo termina e os bots aliados usam apoios.
  - `ia`: aliado sem carta não gasta a mão de quem joga; aliado com Bandeide pronta usa a dele; rival usa a dele.
  - `apoio_inicial` e `deck_apoios`: equipe de bots sem mão comum e cada bot com a própria mão (deck do Líder sem deck do lugar); 2 jogadores com mãos de bot nas duas equipes; deck do lugar vindo de `apoiosLiberados`.
  - `v170`: a conferência do dano sem a armadura no ULTRA usa a Petra (golpe único) no lugar do Sam, cuja série muda o dano a cada sorteio.
- **Checagens de navegador** (porta 8301), todas passaram:
  - `check-apoios-bots` (novo): na vez do Mike (bot aliado), com a Bandeide carregada na mão dele e a Elish ferida, ele cura a Elish (+70), a carta dele volta a carregar, a mão do jogador fica igual e o anúncio "Mike usou Bandeide" aparece; sem erros.
  - `check-monte`, `check-apoios-ativos`, `check-deck-selecao`, `check-selecao`, `check-dois-jogadores` e `check-painel-jogador`: sem mudança.

# v1.7.0

- **Testes de unidade: 59 de 59 passam** (`npm test` agora inclui `v170`).
  - `v170` (novo): Recruta só com os personagens da coleção do dono do deck (sem a lista, o elenco inteiro como antes); fontes da seleção (deck na hora, Lendária única, tempo esgotado, `recrutaveis`); Cardume 1 vez por rodada (volta na rodada seguinte); Modo ULTRA (opção com 1 fragmento, fragmento gasto e devolvido ao monte, vida 400 → 900 de 1220, a vez continua, com vida cheia 720 → 1220, sem a redução de 70% no dano recebido, sem opção repetida); arena com `cavaleiro-efeitos.js`.
  - `stally_rayyb`: o stun desce 1 por turno corrido (o turno da Voadora não conta) e acaba depois de 3; quem tiver a vez nesse meio perde a vez; textos com "turnos corridos".
  - `selecao_tela`, `desafio`, `apoio_inicial` e `deck_apoios`: o passo do deck abre depois da escolha do jogador quando há o que trocar; tempo esgotado; mão da equipe pelo deck escolhido.
  - Chaves de cache `?v=1.7.0` atualizadas nos testes que conferem o HTML.
  - `tests/deuses.test.js` (fora do `npm test`) já falhava na linha 153 antes desta versão; não mudou.
- **Checagens de navegador** (porta 8301), todas passaram:
  - `check-deck-selecao` (novo): depois da escolha do personagem o painel mostra a coleção com as 3 do deck marcadas; tirar e pôr cartas, troca da Lendária, "Falta 1 carta" desabilitado, "Confirmar deck"; tempo esgotado completa o deck ("Tempo esgotado! Seu deck de apoio: Bandeide, Brisa, Escudo Volátil."); a mão da batalha sai do deck escolhido.
  - `check-ultra` (novo): com 1 fragmento azul, a habilidade do Cavaleiro abre "Modo ULTRA · gastar 1 Fragmento Primordial"; o efeito recebe o fragmento da bandeja, vida 400 → 900, redução 70%; carta ULTRA com 1220 de vida máxima, fragmento gasto, a vez continua; aura e selo ULTRA sem a aura da armadura; a Scalibur ULTRA na Petra tira os 130 mostrados; sem erros no console.
  - `check-stally-rayyb`: estrelinhas do stun sobem na arte e uma some no fim do primeiro turno corrido (faltam 2); vez perdida com "turnos corridos"; o resto igual.
  - `check-selecao`, `check-selecao-tela`, `check-monte`, `check-desafio`, `check-sem-banimentos`, `check-apoios-ativos` e `check-painel-jogador`: sem mudança.

# v1.6.0

- **Testes de unidade: 58 de 58 passam** (`npm test` agora inclui `temporizadores`).
  - `temporizadores` (novo, relógio fixo da conta):
    - Boosters de apoio: 300 e 800 moedas, chances 60/27/10/3 e 90/10 (somam 100%, cada raridade de 2 a 3,5 vezes menos que a de baixo), primeiro grátis, `PESOS_APOIO` igual às chances; compra real cobra 300 (repetida devolve 40); odds do Brilhante 0,9/0,1;
    - Passe de 15 dias: `inicio`, `termina` e `restanteMs`; faltando 1 hora ainda sobe XP; no fim não sobe XP, não conta nas missões, não vende o Premium (`encerrado`), não paga missão (`encerrado`) e o nível já alcançado continua resgatável; a contagem não recomeça ao recarregar; conta sem `inicio` (antes da v1.6.0) grava o início no primeiro acesso;
    - missões novas do Passe: 3 a cada 5 horas, diferentes entre si e das da temporada, com `renovaEm`; contam só as séries da janela; resgate dá o XP uma vez (registro "nova da janela"); na virada, 3 novas do zero e as completas não resgatadas viram XP sozinhas (registro "janela encerrada, paga sozinha"), sem pagar duas vezes; missão de outra janela responde `invalid`; lotes variados entre as janelas;
    - telas: selo da contagem, blocos com "Novas em …", "3 a cada 2 h", "Concluída · paga" e o CSS novo.
  - `missoes`: recompensas de 15 a 100 (meta maior paga mais no mesmo tipo); conta nova com Jogue 1 série, Vença 1 série e Faça 3 abates; janela gravada; "faltam 25 min"; as 3 pagam (15 + 35 + 30) e ficam concluídas sem substituta; a 4ª série na mesma janela não paga; 2 horas depois entra um lote novo (o mesmo ao reabrir) e a série conta nele; série registrada paga 80.
  - `passe`: Passe novo com `inicio` e as 3 missões da janela; missões pendentes somam as novas do Passe.
  - `placar_loja` e `conta_ranked`: preços 300/800 e as chances novas (grátis: Lendária 3/40; repetida −260 líquido; Lendária ~10% no Brilhante).
  - `estatisticas`: a série de uma conta nova fecha "Jogue 1 série"; as moedas da tela não contam missão já paga.
- **Checagens de navegador** (porta 8301), todas passaram:
  - `check-passe`: selo "Termina em 15 d 0 h" sob a carteira; aba Missões com 3 blocos (Missões de moedas "Novas em …", Missões novas do Passe "Novas em …" e Missões da temporada) sem sobreposição e dentro dos 900 px; 3 cartas de moedas e 3 missões novas do Passe; missão de moedas paga aparece "Concluída"; com o início 16 dias atrás aparece "Temporada encerrada", sem missões novas e sem botão de resgatar missão; o resto do fluxo do Passe (Premium, Unicorn, resgatar tudo, Esc, celular) igual.
  - `check-rank-loja`: Booster de apoio grátis, depois 300; Brilhante 800 ("Faltam 500 moedas" com 300 na conta); chances 60% (Comum repetida +40), 27%, 10%, 3% e Brilhante 90/10.
  - `check-estatisticas`: vitória de conta nova fecha "Jogue 1 série" (+15) e "Vença 1 série" (+35): tela "+50" e "2 missões concluídas", perfil com 50 moedas e 2 missões; derrota, menu e dois jogadores iguais.
  - `check-modos`: sem mudança.

# v1.5.0

- **Testes de unidade: 57 de 57 passam** (`npm test`).
  - `apoio_inicial` (reescrito): sem passo de apoio inicial na seleção (nem `apoios` no início da partida); as 3 cartas do deck vão para a mão das duas equipes no começo da série, descarregadas (`charge` 0, `need` Comum 3, Rara 5, Épica 7, Lendária 10, `SUPPORT_CHARGE`); cada turno corrido (`advance`) carrega 1; cheia, o registro diz "… carregou: pronta para usar" e `charged` avisa a interface; carregando, `supportReason` diz "Carregando: faltam N turnos corridos." e a carta não é usada; a contagem continua de uma rodada para a outra; usada, a carta volta a carregar do zero; a Lendária só uma vez por partida ("Carta Lendária: só pode ser usada 1 vez por partida."); deck com no máximo 1 Lendária; a equipe de bots recebe o deck do Líder.
  - `deck_apoios`: a parte da batalha segue a carga (Escudo Volátil armado em `supportEffects` sem tirar a carta da mão; a carta de apoio que sai no reset do monte não entra: "as cartas de apoio da equipe já estão na mão e carregam com o tempo"; a chance do Fragmento não muda).
  - `monte`, `penxy_arena` e `dois_jogadores`: os testes da regra antiga da mão (carta do monte entrando, mão cheia) rodam sem o deck na mão (`deckHands` vazio), como antes.
  - `selecao_tela` e `desafio`: a seleção não abre mais o passo do apoio (`opensSupport=false`).
  - chaves `?v=1.5.0` de `battle.js`, `interface.js`, `penxy-hud.css`, `recarregamento.js`, `selecao.css`, `selecao/tela.js` e `ui/deck.js` nos testes que conferem as páginas.
- **Checagens de navegador** (porta 8000):
  - `check-selecao-tela`: travado o personagem, nenhum painel de apoio sobe e não há gema na vaga; na batalha o deck da conta nova (Bandeide e Na Moleira) está na mão azul, descarregado (0 de 3), com o selo da carga e "APOIOS PRONTOS 0/3".
  - `check-perspectiva`: mão com uma carta carregada e outra carregando ("1/3", selos "3" e vazio).
  - `check-monte`: o deck está na mão desde o início; no 1º reset a carta de apoio sorteada não entra, a mão continua igual e as cartas carregaram com os turnos corridos; sem aviso de carta recebida. A mão cheia (regra antiga, sem deck na mão) continua sem troca.
  - `check-selecao`: sem o passo do apoio; na batalha o deck da conta (Bandeide e Na Moleira) está na mão, carregando.
  - `check-stally-rayyb`: as mãos de apoio ficam vazias na partida fixa. Com o deck na mão, a equipe dos bots carregava e usava um escudo no meio do teste, e o Kick conferido dava 10 de dano em vez de 90. Com a correção, o check passa (duas rodadas seguidas).
  - também passam: `check-apoios-ativos`, `check-dois-jogadores` e `check-painel-jogador`.
  - `check-penxy` não foi rodado nesta versão (só a contagem "APOIOS PRONTOS 0/3" foi atualizada nele).
  - `check-arena-original` falha igual na v1.3.0: ele espera 8 personagens diferentes na partida, e o Casual aceita escolha repetida desde a v1.0.1. Não tem relação com esta versão.
- ZIP: `arena-original-v1.5.0.zip` com o motor, a interface, a seleção e o CSS da mão novos.

# v1.4.1

- **Testes de unidade: 57 de 57 passam** (`npm test` agora inclui `postura`).
  - `postura` (novo): Elish contra Stally com o d6 em 1 — três Parry seguidos (sem dano, `parryStreak` 1→3), o quarto golpe quebra a postura (sem rolar o d6, dano entra, `postures` com atacante e alvo, registro com o texto novo, sequência zera), o quinto volta a ser Parry; um Parry que falha no d6 (face 6) zera a sequência; Destroyer (Mike) não mexe na sequência; texto do catálogo e mensagem da arena.
  - chaves `?v=1.4.1` de `battle.js` e `interface.js` atualizadas nos testes que conferem as páginas.
- **Checagem de navegador:** `check-defesas` passa (Parry e esquiva no contato, uma por golpe, sem dano e a vez só depois da animação; Draktar → Sam com 2 Parry).

# v1.4.0

- **Testes de unidade: 56 de 56 passam** (`npm test` agora inclui `stally_rayyb`).
  - `stally_rayyb` (novo):
    - ficha da Stally: Voadora, Fighter, `kick`, 530 de vida, 90 de ataque (Kick), 3 VEL, fôlego 4, escudo 4, arte `assets/arena/stally.webp` (sha256 igual ao arquivo do autor) e a descrição nova; `KICK` = `{ lands: [1, 2], bonus: 80, turns: 3 }`; a Rayyb segue a carta impressa (240/90/VEL 5/fôlego 4, Sleeping Pill) com a descrição nova;
    - Voadora em cada face: 1 e 2 acertam (170 de dano, stun com `ownTurns` 3 e sem `turns`), 3 a 6 erram sem dano e sem stun, com o registro dizendo "acertou e atordoou por 3 turnos" ou "errou (sem dano e sem atordoamento)";
    - Parry: com 1 no dado a Voadora acerta, mas o DD-X (escudo 3) defende: sem dano e sem stun;
    - contagem do stun pelas vezes do alvo: `stunTicks` 2, 1 e 0 nas três primeiras vezes dele ("Atordoado…"), o stun sai na terceira e na quarta vez ele joga;
    - uma Voadora nova no alvo já atordoado renova o contador para 3 (não soma);
    - Soninho: 1 vez por rodada (`sleepUsed`; a opção some e `useSkill` recusa), dado de acordar na vez do adormecido (`wakes`: 6 continua dormindo e perde a vez; 1 acorda e joga) e a opção volta na rodada nova (`continueRound`);
    - arquivos dos efeitos: cabeçalho "Patches da arena GOGHOS (v1.4.0)", `rodar(…, ctl)` com `signal`, `pausado()` e a trava de 6 s em toda cena, arte SVG (`arteDe`, `carregaArtes`), sem `<script>`; regras do autor (`atordoa: [1, 2], turnos: 3, bonus: 80, base: 90` e `acorda: [1, 2]`) e o `selo` da Voadora; chaves `?v=1.4.0` e ligações da interface.
  - `profile_skills`: a Voadora com 1 causa 90 + 80 e deixa o stun de 3 vezes; com 3 erra; o teste da Voadora + Cardume usa 1 no dado (com 6 ela agora erra).
  - `v080`, `nully` e `endrik`: a lista de ataques que ensaiam o dano real ganhou `kick` e `sleep`; chaves `?v=1.4.0` nos testes que conferem `battle.js`, `interface.js`, `profiles.js`, `art.js` e `recarregamento.js`.
- **Checagens de navegador** (porta 8000):
  - `check-stally-rayyb` (novo): a carta da Stally usa a arte nova com 90 escrito; Voadora com 1 (dado 3D com 1, 170 mostrados e perdidos pela Unicorn, `selo`, `stun:false`, `signal`, `pausado` e canvas da arena); as estrelinhas com o contador ficam na camada sobre a arte da Unicorn e, na vez dela, uma estrelinha vai embora (faltam 2, "Unicorn · Atordoado · faltam 2 turnos"); Kick com 90; Voadora com 5 (erra, dano escondido, sem selo e sem estrelinhas). Rayyb: Soninho com `dormir:false` e o "Zzz" na arte da Unicorn; na vez dela o dado de acordar mostra 6 e ela continua dormindo; na vez seguinte da Rayyb o Soninho não aparece; Sleeping Pill com 90 e sem sono. Sem erros no console.
  - também passam (porta 8000): `check-endrik`, `check-barn`, `check-nully`, `check-ia`, `check-dois-jogadores`, `check-defesas`, `check-selecao`, `check-selecao-tela`, `check-monte`, `check-apoios-ativos`, `check-estatisticas`, `check-modos`, `check-sem-banimentos`, `check-painel-jogador` e `check-penxy`; e `check-rank-loja` (porta 8301).
  - `check-supports` (bancada antiga da v0.55) não foi rodado.
  - `check-penxy`: falhava às vezes também na v1.3.0, por sorteio (quando o Draktar marca outra presa, a Penxy abre a série; a partida fixa só definia o jogador depois do início, a vez expirava sem a escolha da Assombração e o Linix morria). Corrigidos a partida fixa (`tests/fixed-arena-matchups.js`), o `penxy_arena.test.js` e a espera da vez do Nully no check; a rodada final do check ainda estava em andamento na publicação.
  - `check-arena-music` falha igual na v1.3.0 (áudio no Chromium sem tela); sem relação com esta versão.
- **Conferência visual (1600×900):** carta nova da Stally com o ataque e a vida escritos nos lugares apagados; Voadora (cometa e impacto); estrelinhas com o contador 3 na cabeça da Unicorn; "Zzz" com o selo da lua na carta da Unicorn.
- ZIP: `arena-original-v1.4.0.zip` com os dois efeitos novos e a carta da Stally.

# v1.3.0

- **Testes de unidade: 55 de 55 passam** (`npm test` agora inclui `deck_apoios`).
  - `deck_apoios` (novo):
    - conta: `DECK_APOIOS` 3 e `MAX_LENDARIAS` 1; conta nova com Bandeide e Na Moleira; conta antiga migra do monte (preferida primeiro, depois a mais rara, 1 Lendária só); todo deck normalizado tem 3 cartas diferentes, da coleção, sem Máscara e com no máximo 1 Lendária; a 2ª Lendária sai e a vaga completa; carta nova com vaga entra sozinha;
    - troca: `locked` (carta que não tem ou sem efeito), `no-deck`, `fora`, `cheio` e `lendaria` sem mexer no deck; Lendária no lugar da Lendária; a preferida que sai é limpa; pela API salva `supportDeck` na conta, sem `supportsOff`; carta fora do deck não vira preferida; tirar sem pôr outra (`minimo`) e pôr com o deck cheio (`cheio`) são recusados;
    - bots: deck do bot com tudo (Papakill, Sortudo, Escudo Volátil), só com Lendárias (1 Lendária + as iniciais) e com deck salvo inválido; depois de 30 séries com compras, todo bot segue com até 3 cartas da coleção e no máximo 1 Lendária;
    - batalha: o monte da equipe azul tem só o deck e o da vermelha o deck do Líder bot; o apoio inicial vai para a mão e não sai outra cópia; Bandeide usada fica bloqueada na rodada ("Esta carta já foi usada nesta rodada: volta na próxima.") e não ativa de novo; Papakill fica bloqueada até o fim da partida ("Carta Lendária: só pode ser usada 1 vez por partida."); a rodada nova libera a Bandeide e mantém a Lendária bloqueada; com as 3 do deck bloqueadas, 6 resets não entregam nada e o registro diz "nenhuma carta nova neste reset"; a chance do Fragmento não muda; na rodada nova volta a sair carta do deck, nunca a Lendária usada; a IA usa o mesmo motivo;
    - telas: seleção (deck do Líder para equipe só de bots; cada bot com o próprio deck), DECK ("Seu deck", "Máx. 1 Lendária", troca, sem "monte"), CSS, dica do carregamento e texto da mão de apoios.
  - `monte`, `penxy_arena` e `dois_jogadores`: a mão enche com cartas diferentes (a carta repetida não entra e o registro explica); a mão cheia continua sem troca; "nenhuma carta oferecida" conta só a equipe azul.
  - `ia`: o teste dos apoios dos bots escolhe cartas que estão na fila (a Escrita Mortal do Vaglar podia tirar o rival da fila no início, por sorteio; falhava também antes desta versão).
  - `conta_ranked`, `placar_loja` e `selecao_tela`: deck de 3 no lugar do monte; chaves `?v=1.3.0`.
- **Checagens de navegador** (8301):
  - `check-rank-loja`: **novo:** DECK → Cartas de apoio com "Seu deck" (3 vagas, 3/3) e o selo DECK nas 3 cartas; Recruta mostra "Pôr no deck" e só a Papakill pulsa como alvo; tocar na Bandeide recusa ("Lendária") sem mexer no deck; tocar na Papakill troca e salva `supportDeck` = Bandeide, Escudo Volátil, Recruta ("Recruta entrou no deck no lugar de Papakill"); trocando o Escudo Volátil, a Papakill não é oferecida; o Esc cancela a troca sem fechar o DECK;
  - `check-monte` (carta por reset, mão cheia sem troca, fragmento e Elish), `check-apoios-ativos`, `check-selecao`, `check-selecao-tela` (apoio inicial marcado, levado e com tempo esgotado), `check-dois-jogadores`, `check-estatisticas`, `check-modos` e `check-sem-banimentos` passaram.
  - `check-supports` (bancada antiga da v0.55, porta 8000 e `/usr/bin/chromium`) não foi rodado.
- **Conferência visual (1600×900):** aba Cartas de apoio com a faixa "Seu deck" embaixo da ficha, sem texto sobreposto nas 9 cartas (vendo e trocando); cartas fora do deck esmaecidas e as do deck com o selo dourado.
- ZIP: `arena-original-v1.3.0.zip` com o LEIA-ME da regra nova (o deck se monta sozinho no pacote, que não tem o DECK).

# v1.2.1

- **Testes de unidade: 54 de 54 passam.**
  - `conta_ranked`: `RANKED` = 1.200 troféus e 7 personagens; 1.200 e 7 libera; 1.199 não; 1.750 (o limite antigo) libera; 6 personagens não bastam; o status traz `precisaTrofeus` 1.200 e marca os troféus como cumpridos já com 1.200;
  - `selecao`: com 1.199 troféus o Ranked não começa e a seleção vira Casual;
  - `modos`: o cadeado mostra "Troféus: 900/1.200"; chave `?v=1.2.1`.
- **Checagens de navegador** (8301): `check-sem-banimentos` (conta nova com "Troféus: 0/1.200"), `check-modos`, `check-rank-loja`, `check-selecao` e `check-estatisticas` (resultado registrado no commit).
- ZIP: o LEIA-ME diz "Ranked (1.200 troféus e 7 personagens…)" e a `economia.js` do pacote traz a regra nova.

# v1.2.0

- **Testes de unidade: 54 de 54 passam** (`npm test` agora inclui `ranks`).
  - `ranks` (novo):
    - configuração: os 7 ranks na ordem do autor (Madeira, Ferro, Prata, Ouro, Rubi, Daly Master 1, Daly Master 2), patamares crescentes 0/150/350/600/900/1.300/1.800, só de leitura; cada emblema é um SVG fechado, com viewBox, contorno escuro, sem script nem link externo e com as tags equilibradas;
    - regras: rank em cada limite (149 Madeira, 150 Ferro… 1.800 Daly Master 2), próximo rank, pontos por série (+30, MVP +35, −20, SVP −15; MVP só na vitória e SVP só na derrota; Casual 0), status com o que falta e a fração da barra;
    - conta: campo novo normalizado; 140 → +30 "subiu para Ferro"; −15; −20 "caiu para Madeira"; com 8 pontos, a derrota leva a 0 e o histórico guarda −8; Casual não mexe nem com o campo forçado; `registrarPartida` Ranked com MVP (590 → 625), uma vez por série;
    - bots: 12 vitórias Ranked levam a 360 (Prata); derrotas param em 0; o Ranking traz o `rankId` de cada linha; Casual não dá pontos;
    - telas: Ranking, escolha do modo, fim da série e DECK têm o rank; o CSS do menu do celular não muda.
  - `conta_ranked` e `estatisticas`: as recompensas do Ranked trazem `pontosRank`; chaves `?v=1.2.0`.
  - `modos`: chaves `?v=1.2.0`.
- **Checagens de navegador** (8301):
  - `check-rank-loja`: **novo:** 21 linhas com o emblema do rank, conta nova em Madeira, a escada abre pelo emblema do título com os 7 ranks na ordem, Madeira atual, "Faltam 150 pontos para Ferro", imagens carregadas e o Esc fecha só a escada;
  - `check-modos`, `check-estatisticas`, `check-passe`, `check-selecao`, `check-selecao-tela`, `check-dois-jogadores`, `check-rodadas`, `check-desafio`, `check-deuses`, `check-sem-banimentos` e `check-ordem-selecao` passaram.
- **Conferência visual (capturas a 1600×900):** Ranking com a coluna Rank e o emblema do título; escada dos 7 ranks; fim da série Ranked na vitória (+35, "Subiu para Ouro!") e na derrota (−15, "Ouro · 625 pontos"); botão Ranked com o emblema; DECK com "Rank Ouro · 640 pontos de Ranked · faltam 260 para Rubi".

# v1.1.1

- **Testes de unidade: 53 de 53 passam** (`npm test` agora inclui `missoes`).
  - `missoes` (novo):
    - a série não dá moedas no Casual nem no Ranked (o bônus de moedas do Ranked saiu); a lista de missões é só de leitura, com ids únicos, metas e moedas positivas;
    - conta nova com Jogue 2 séries, Vença 1 série e Faça 3 abates; conta antiga ganha as iniciais; id desconhecido, repetido ou progresso fora da meta é corrigido;
    - o que cada série soma em cada tipo; a prévia não mexe na conta; numa vitória com 2 abates, fecham as três missões (40 + 40 + 50), as substitutas são outras, sem repetir, e começam do zero; o histórico registra cada uma; o sorteio varia com a semente;
    - `registrarPartida` paga só as missões (90 moedas no exemplo), uma vez por série;
    - bots: sem sorte, nada; média por série perto de 3 × 35% × a média das missões; as moedas da série não contam;
    - Casual com 2 vitórias, Ranked com 3, desafio 1 contra 3; registro, placar, comemoração e dica de carregamento com a regra nova;
    - Menu: a tela de estatísticas e a comemoração levam a `index.html?menu=1&volta=1`; o `menu_shell` (rodado num contexto falso) passa pela abertura ao abrir ou recarregar e vai direto ao menu com `volta=1`, limpando o endereço.
  - `estatisticas`: recompensas sem moedas; Casual termina com 2; o resumo traz as 3 missões e as moedas das que fecham; `data-menu` com `volta=1`.
  - `conta_ranked`, `placar_loja`, `desafio` e `ia`: ajustados à série sem moedas e ao Casual com 2.
- **Checagens de navegador** (8301), todas passaram:
  - `check-estatisticas`: vitória em 2 rodadas, +40 moedas da missão "Vença 1 série" com a legenda, perfil com 40 moedas e 1 missão concluída, `vitorias=2` na comemoração; derrota com as moedas das missões; **novo:** o botão Menu leva ao menu sem a abertura e o endereço fica `?menu=1`;
  - `check-rodadas`: como um segundo ponto azul já fecha o Casual, a série recomeça para testar o reinício durante a contagem;
  - `check-passe`, `check-desafio`, `check-deuses`, `check-dois-jogadores`, `check-rank-loja`, `check-modos`.
  - `check-menu-only` não rodou neste ambiente (falta o pacote `pngjs`).

# v1.1.0

- **Testes de unidade: 52 de 52 passam** (`npm test` agora inclui `passe`).
  - `passe` (novo):
    - configuração da Temporada 1: 30 níveis, 80 XP por nível, Premium a 2.400; toda recompensa existe (cosmético do Passe sem preço, carta da coleção ou a Unicorn); moedas 1.600 (Grátis) e 4.060 (Premium);
    - a Unicorn fica sem preço; a Loja recusa a compra; nenhum Booster a sorteia em 40 sementes; 6 bots com 999.999 moedas compram outros personagens e nunca ela;
    - conta nova e normalização: o Passe de outra temporada recomeça;
    - resgates: travado, nível, inválido, repetido; resgatar tudo; histórico; cosmético do Passe equipável e não vendável;
    - compra do Premium: a Unicorn chega na hora; os níveis alcançados ficam liberados; o pedido repetido não cobra; faltando 1 moeda, recusa;
    - repetidos viram moedas (Unicorn 1.500, Brisa 150);
    - partidas: o XP sobe o Passe e cada série conta nas missões uma vez só (MVP, SVP, Ranked, Unicorn);
    - o menu repaginado só vale no computador: fora dele, a única regra do CSS esconde os elementos novos, e o Deck do celular abre como antes.
  - `conta_ranked`: a tabela de troféus do autor (patamares, limites 150/300/600/1200/2400, MVP +15%, SVP −5% na perda, Ranked +35%, sem teto no Casual) e a Unicorn exclusiva.
  - `estatisticas`: MVP é o melhor da equipe vencedora, SVP o melhor da derrotada, com as recompensas da tabela.
  - `menu_only`: 5 botões (Passe S1, Personagens, Loja, Deck, Ranking).
- **Checagens de navegador** (8301), todas passaram:
  - `check-passe` (novo):
    - menu do computador com os 5 atalhos; Personagens abre o DECK nos personagens, e Deck nos apoios;
    - no Passe: 30 níveis; sem moedas, o Premium é recusado com aviso; o nível 1 Grátis dá 100 moedas;
    - Premium: o primeiro clique só confirma, e o segundo cobra 2.400 uma vez e revela "Unicorn é sua!";
    - resgatar tudo (Grátis 3 e 5, Premium 1 a 5); a missão MVP/SVP dá +60 XP; Esc fecha; o menu mostra o nível novo e 4/29 personagens;
    - celular em retrato e paisagem igual à v1.0.1: só Loja, Deck e Ranked, sem troféus nem perfil novo, e a arte do Deck de antes.
  - `check-rank-loja`: a Unicorn aparece como "PASSE S1"; com 2.800 moedas a ficha mostra "Ver o Passe S1" e abre o Passe sem cobrar; a compra direta passou a ser a do DD-X (Raro, 1.500), uma vez só.
  - `check-estatisticas`: o vencedor sozinho é o MVP (+15%), com o selo na tela; na derrota, o SVP só aparece para o melhor da equipe derrotada.
  - `check-selecao`: o aviso de bloqueado comum; a Unicorn tem aviso próprio do Passe.
  - `check-modos`: ignora só o `favicon.ico` do servidor de teste.
  - `check-sem-banimentos`.

# v1.0.1

- **Testes de unidade: 52 de 52 passam.**
  - `conta_ranked`: lista de raridades do autor, os Iniciais sem preço e chances do Basic sem Comum (30:5). No Ranked, oito personagens diferentes; o bot só sai da coleção quando ela não tem opção livre.
  - `placar_loja`: chances fixas do Booster de Apoio, repetida com devolução de moedas, revelação retomada, histórico com o valor líquido e 2000 Brilhantes perto de 15% de Lendária.
  - `selecao`: no Casual, quem joga vê os personagens já escolhidos como opção e pode escolher o repetido; no Ranked não; os bots preferem livres.
- **Checagens de navegador** (8301), todas passaram:
  - `check-rank-loja`: filtros Inicial/Raro/Épico/Mítico/Lendário/Secreto, Sam Lendário a 12.500, Mike Inicial e compra do Unicorn (Raro, 1.500) uma vez. O Basic traz Raro ou Épico. As chances do Booster de Apoio (45/35/16/4, "Comum repetida +40") e do Brilhante (85/15) aparecem na loja.
  - `check-sem-banimentos`: no Casual, quem joga escolhe por último um personagem já escolhido, e a batalha começa com ele repetido. No Ranked, nenhum personagem já escolhido é clicável, e a partida tem oito personagens diferentes.
  - `check-selecao`.

# v1.0.0

- **Testes de unidade: 52 de 52 passam** (`npm test` agora inclui `conta_ranked` e `golpes_multiplos`).
- `node tests/conta_ranked.test.js` (novo):
  - **Economia:** a tabela central (`js/ui/economia.js`) tem os preços do autor: personagens Comum 700, Raro 1.500, Épico 3.500, Mítico 6.500, Lendário 12.500 e Secreto 30.000. Boosters Basic 1.000 (65/30/5), Premium 4.500 (40/35/20/5) e Ultimate 10.000 (45/30/22/3). Toda raridade cobre os personagens, menos Zeneerian e Zédia. Cosméticos mais caros.
  - **Recomeço único:** perfis antigos voltam a zero uma vez (`dataVersion:1`, `reset:'v1.0.0'`) e guardam só as preferências. O recomeço não se repete. Conta nova, perfil corrompido e armazenamento bloqueado funcionam.
  - **Compras:** compra direta com número de pedido (o mesmo pedido não cobra duas vezes). Booster Basic a 1.000, carta pendente retomada, chances somando 100%, coleção completa. Um sorteio de 4000 pacotes Basic fica perto da chance anunciada. Cosméticos: compra a 900, equipar e tirar. Monte de apoios com no mínimo 2 e favorito.
  - **Recompensas (mais baixas que antes):** vitória Casual com desempenho 50 = 75 moedas, 48 XP, +43 troféus; derrota Casual = 33, 15, −7. No Ranked a vitória dá 94, 48, +30 e a derrota 41, 15, −24. O Casual para de dar troféus em 1751.
  - **Ranked:** só abre com mais de 1750 troféus e 7 personagens. A conta sem os requisitos é recusada no modelo e na batalha. Em 60 seleções Ranked com coleções, só os Líderes banem, 2 cada, sem repetir. Os bans ficam a pelo menos 85% do melhor `banScore`, e ninguém fica com menos de 2 opções. A habilidade do bot não muda os atributos das cartas.
- `node tests/golpes_multiplos.test.js` (novo): o Draktar (2 golpes) contra o Sam (Parry de 1 a 5) rola o Parry em cada golpe; o golpe defendido não causa dano, e o outro causa. O DD-X contra a Penxy rola a esquiva em cada golpe. Cada defesa traz o `strikeIndex` do golpe. A marca da Caça-clisma fica fora do Sam, porque com ela o ataque vira um golpe único.
- **Testes reescritos:**
  - `placar_loja`: os 20 bots começam com conta nova (0 troféus, 0 moedas, Mike, Stally e Elish, Bandeide e Na Moleira). Em 60 partidas simuladas, nenhum fica com moedas negativas nem cartas repetidas, e pelo menos 15 compram algo. Os dados antigos dos bots recomeçam uma vez. O Booster de Apoio custa 150 e 400, o primeiro é grátis, e o pedido repetido devolve `repetido`. A Loja saiu da tela de modos e está no menu com o DECK e o Ranking.
  - `selecao`, `sem_banimentos`, `selecao_tela`: o Casual tem só as 8 escolhas. O Ranked tem 12 passos (4 bans dos Líderes antes). Com 1750 troféus, o Ranked vira Casual. A conta nova só leva Bandeide e Na Moleira.
- **Checagens de navegador** (projeto em 8301):
  - **novas ou reescritas, passaram:**
    - `check-defesas` (novo): a esquiva do Daztirry e as duas esquivas rápidas do DD-X contra o Nully, e os dois Parry do Sam contra o Draktar. A defesa acontece no contato, uma por golpe. A carta continua com 3000 PV e sem estilos presos, e a vez só passa depois da animação.
    - `check-sem-banimentos` (agora Casual e Ranked): na conta nova, o Ranked aparece bloqueado com "Troféus: 0/1.751" e "Personagens desbloqueados: 3/7", e o clique forçado mostra o aviso. A grade tem 26 cadeados, e o Sam aparece BLOQUEADO. Com os requisitos, o Ranked abre com "BANIMENTO DO LÍDER 1/4" e termina com 4 bans, 2 de cada Líder.
    - `check-rank-loja` (agora pelo menu): a conta nova tem 0 moedas. O Ranking tem 21 linhas. A Loja tem 4 abas e 29 personagens. Com 2000 moedas, o duplo clique no Sam compra uma vez só (sobram 1300). O Booster Basic abre (sobram 300). O primeiro pacote de apoio é grátis e o seguinte custa 150. O título cosmético custa 900. O DECK tem 4 abas. A tela de modos não tem mais a Loja.
  - **atualizadas, passaram:** `selecao` (Casual: o jogador só escolhe, o cadeado recusa o clique, e no tempo esgotado a escolha sai da coleção), `selecao-tela`, `ordem-selecao` (o jogador por último agora é no Ranked, com 4 bans dos Líderes), `modos`, `estatisticas` (a conta nova começa com 0 moedas), `desafio`.
  - **passaram sem mudança:** `apoios-ativos`, `painel-jogador`, `barn`, `cenario`, `chama-v3`, `perspectiva`, `rodadas`, `sheriff-dashow`, `deuses`, `dois-jogadores`, `eletric`, `endrik`, `ia`, `v077`, `monte`, `nully`, `scoreboard`, `laboratorio`.
  - **falham igual na v0.99.13** (rodei as mesmas checagens no commit `4901aba`):
    - `battle`, `player-panel`, `supports`, `opponent`: páginas antigas, na mesma linha.
    - `rayvilin` (linha 29), `v080` ("Quatro peixes 3 !== 4") e `zzus`: o `zzus` para na linha 53 e, às vezes, antes, na 42, quando o alvo esquiva.
    - `penxy`: na v1.0.0 vai mais longe (para na linha 85; na v0.99.13, na 58).
    - `sobreposicao` estoura o tempo. `menu-only` precisa do módulo `pngjs`, que não está instalado.
  - Seis checagens antigas apontam para `/usr/bin/chromium`. Rodei cópias com o Chromium do Playwright.
- **Pacote `downloads/arena-original-v1.0.0.zip`** (347 arquivos): entram `economia.js`, `conta.js`, `catalogo.js` e a moldura do menu. O empacotador agora confere se todo `src`/`href` de `batalha.html` e `pacotes.html` está no ZIP. As 3 músicas antigas (`assets/music-v0361/`) continuam de fora, como antes. Extraído numa pasta nova e servido em 8302, como `batalha.html`: `check-defesas` e `check-sem-banimentos` passaram.

# v0.99.13

- `node tests/placar_loja.test.js` (novo, na cadeia do `npm test` e em `npm run test:rank-loja`):
  - **Placar:** 20 bots com avatar existente; sem apelido, "Jogador" ("Jogador 1"/"Jogador 2" com duas pessoas); o apelido limpa tags e controles e corta em 16 letras; retrospecto inicial fixo por bot; Tiers F a SSS com os ícones; sorteio de bots sem repetir e respeitando os já atribuídos; classificação 1..21 por troféus; a mesma série não conta duas vezes; troféus do jogador vindos do perfil da tela de estatísticas; armazenamento bloqueado não quebra.
  - **Boosters:** três apoios iniciais; 180 moedas e o primeiro Booster de Apoio grátis; Brilhante a 250 e só Épica/Lendária; chances somam 100% e um sorteio de 4000 pacotes fica a menos de 3 pontos da chance anunciada; carta pendente retomada sem cobrar; selo de nova até ser vista; nunca repete carta; coleção completa não cobra; perfil corrompido não quebra.
  - **Telas:** sem documento, `abrir()` devolve `null`; pódio, lista, painel, lápis, coroa, vitrine, chances, coleção e abertura; diálogo modal; German Beauty sem fonte de sistema; `.calmo` desliga as animações; atalhos na tela de modos; a arena carrega os seis arquivos novos; `pacotes.html` aponta para `arena-batalha.html`; `pacotes.js`/`pacotes.css` removidos.
- `node scripts/check-rank-loja-browser.js` (novo): atalhos Loja e Ranking; pódio com coroa, 21 linhas, a sua linha marcada, barra "Faltam N troféus para o Tier D", imagens carregadas e título na fonte do jogo; apelido salvo com Enter (tags removidas) e cancelado com Esc; dois Boosters, o Brilhante bloqueado ("Faltam 70 moedas"), saldo 180, coleção 3/9; abertura do pacote grátis até "Guardar na coleção", carta deixa de ser pendente, saldo continua 180, coleção 4/9 com o selo NOVA!, o próximo custa 100; a seleção passa a oferecer 4 apoios; `pacotes.html` abre a loja. Sem erros no console. Passou no projeto (8301) e no ZIP extraído (8302).
- **Testes atualizados para as regras da v0.99.12** (valores conferidos no motor):
  - `penxy_arena`: a fila segue durante a Assombração; quem está fora não alcança os duelistas; o alvo da Assombração é pedido ao jogador antes de passar; a mão cheia deixa a carta no monte, e cada equipe compra por reset. O dado da esquiva do Penxy (1 VEL de vantagem) foi fixado. Passou 60 vezes seguidas.
  - `ia`: com o Unicorn 390/50, a busca pode preferir ferir o Suporte; o teste confere que a Petra ao alcance vem antes do tanque cheio. Novo: o bot aliado não usa a mão de quem joga; o bot rival usa a dele.
  - `selecao`, `selecao_tela`: bots com apelido do placar; troféus do placar nas oito plaquinhas; só apoios desbloqueados na escolha (sem o Papakill, o Assassin recebe Na Moleira).
  - Também: `apoio_inicial`, `apoios_ativos`, `arena_opening_passives`, `barn`, `battle_lab`, `speed_cycles`, `cartas_virgens`, `wohs`, `profile_skills`, `dashow_queda`, `deuses`, `dois_jogadores`, `efeitos_v067`, `efeitos_v072`, `estatisticas`, `nully`, `v073`, `v080`, `v081`, `endrik`, `sheriff`, `supports`, `live_card_values` e `monte`.
- **Testes de unidade: 50 de 50 passam** (incluindo os 5 que falhavam desde antes da v0.99.6).
- **Checagens de navegador** (projeto em 8301):
  - passaram: `selecao-tela` (perfil novo: os três apoios iniciais), `selecao`, `ordem-selecao`, `sem-banimentos`, `modos` (2 imagens a mais: os atalhos), `painel-jogador`, `estatisticas`, `rodadas`, `monte` (vale a compra da equipe azul), `dois-jogadores` ("VEZ DO JOGADOR 1"), `deuses` (o Eletric garante o golpe fatal que dispara o VIVA!), `apoios-ativos`, `desafio`, `eletric`, `nully`, `endrik` (o Devorador agora usa `attempt`), `barn` (Hipnose 160) e `rank-loja`;
  - `check-penxy`: escolhe o alvo da Assombração no diálogo e ataca dentro da outra dimensão; para no último passo, a arena de toque, como já acontecia na v0.99.6.
- **Pacote `downloads/arena-original-v0.99.13.zip`** (343 arquivos; os 12 novos são Ranking, Loja, `pacotes.html`, ícone da loja, cartas de Barn, Jonh e Nully e o efeito do Jonh). Todo `src`/`href` das páginas e todo asset citado em JS/CSS está no ZIP (menos as três músicas antigas do `soundtrack.js`, que já ficavam fora). `pacotes.html` no ZIP aponta para `batalha.html`. No ZIP extraído e servido (8302), `check-endrik`, `check-nully` e `check-rank-loja` passaram.

# v0.99.6

- `node tests/endrik.test.js` (novo, na cadeia do `npm test`):
  - **Carta:** 160 PV, Metal Shark 250 em 1 golpe, Devorador, Destroyer, e a descrição "Ao cair, o tubarão elimina quem derrotou Endrik se o dado mostrar 1 ou 2." Os números são os do material do autor.
  - **Devorador no motor:** a Petra derruba o Endrik. Com 1 e 2 no d6, ela também cai, e `sharks` traz `{endrik,killer,face,devoured:true}`. De 3 a 6, ela escapa (`devoured:false`). O registro mostra "Endrik tirou N no d6.". Sem Endrik caindo, `sharks` vem vazio, e a regra continua sem rolar contra quem é imune.
  - **Arquivo do autor com os patches da arena:** `endrik-efeitos.js?v=0.99.6` na página e a regra `devora: [1, 2]`, com a mordida mostrando 250 por padrão. Os patches são a arte SVG (`arteDe`, `carregaArtes`, o cut-in do ataque e do Devorador), `signal`, `encerrar()` e `pausado()`, e a trava de segurança.
  - **Ligação na arena:** o Metal Shark ensaia o golpe e passa o dano do ensaio; o número de dano é o do efeito. O Devorador entra depois da animação do golpe (`deferSharks`) ou pelo `presentMove`, recebe o dado do jogo e `restaurar:false`, e dispensa a queda comum. A aura usa `ArenaCardEffects.artHost` e sai no `cancelTimers`.
- `node scripts/check-endrik-browser.js` (novo, no `test:arena`): seleção pela lista, com quem joga em blue-0 e na vez. O dado do Devorador é forçado no motor.
  - **Metal Shark:** com o Endrik jogando, a barbatana (canvas) e o selo aparecem na carta. A mordida recebe o dano real (250, ou 265 com o crítico do Destroyer), a Elish perde exatamente esse número, e o registro bate. O canvas do efeito aparece, e a aura continua com o Endrik vivo.
  - **Devorador com 1:** o Mike derruba o Endrik (1 PV). O efeito recebe `resultado:1` e `restaurar:false` e devolve `{resultado:1,devorou:true}`. O Endrik e o Mike ficam com 0 PV, as duas cartas somem, e a aura sai.
  - **Devorador com 4:** devolve `{resultado:4,devorou:false}`. O Mike continua vivo e à vista, e só o Endrik some.
  - Sem erros na página. Os prints da aura, do Metal Shark e do Devorador foram conferidos.
- `tests/nully.test.js`, `tests/v080.test.js`: a lista de ensaio agora inclui `'shark'`.
- `scripts/check-penxy-browser.js`: a fileira vermelha desliza até o centro depois da queda, e o check agora espera o deslize em vez de medir no instante. Ele passou do Nully e do recentralizar, e para no último passo: a arena de toque (`arena-toque.html`) aberta numa página de celular não mostra `[data-lineup=blue]` a tempo (linha 89). Esse passo nunca tinha sido alcançado nas versões anteriores e não tem relação com o Endrik nem com o Nully.
- Chaves v0.99.6 de `battle.js`, `interface.js`, `nully-efeitos.js` e `endrik-efeitos.js`, e título v0.99.6, nos testes que as conferem.
- **Testes de unidade:** 43 dos 48 passam. Falham os 5 que já falhavam antes (`battle_lab`, `supports`, `live_card_values`, `penxy_arena` e `profile_skills`).
- **Pacote `downloads/arena-original-v0.99.6.zip`**, servido como `batalha.html`: `check-endrik` e `check-nully` passaram. `check-penxy` parou na arena de toque (linha 89), como descrito acima.

# v0.99.5

- `node tests/nully.test.js` (novo, na cadeia do `npm test`):
  - **Regra no combate:** `katanaDamage` dá 50, 100, 150, 200 e 250 para 1 a 5. Com o dado do jogo (`katana.face`), o corte tira exatamente 50 × o dado e registra "Nully tirou N no d6.". O 6 executa, e 250 derruba quem tem menos vida. `prepareKatana` não rola contra Zeneerian (imune).
  - **Carta:** a descrição é "Rola o d6: de 1 a 5, o corte causa 50 × o dado (50, 100, 150, 200 ou 250 de dano). Com 6, executa o alvo."
  - **Arquivo do autor com os patches da arena:** `nully-efeitos.js?v=0.99.5` entra no lugar do `katana.js`. A regra do efeito é `execucao: [6]` com `50 * n`. Os patches cobrem a arte das cartas SVG (`arteDe`, `carregaArtes`), `signal`, `encerrar()` e `pausado()` no laço do efeito, e `Efeitos.prepararSom()`. A chamada antiga `Efeitos.katana` continua existindo.
  - **Ligação na arena:** o corte ensaia o golpe; o número de dano é o do efeito; o dado do jogo vai em `resultado`, e o dano do ensaio em `dano`. A execução usa `restaurar:false` e dispensa a queda comum. A arena não chama mais `window.Efeitos.katana(`.
- `node scripts/check-nully-browser.js` (novo, no `test:arena`): seleção solo com o Nully, vermelhos sem esquiva nem Parry e com 2000 PV, e o dado forçado no motor.
  - **Dado 3:** o efeito recebe `resultado:3`, `dado:true`, `dano:150`, `restaurar:true`, `signal` e `pausado`, e devolve `{resultado:3,dano:150,executou:false}`. O canvas do efeito aparece por cima da arena e sai no fim. O alvo perde exatamente 150, e a carta volta visível.
  - **Dado 6:** `dano:null`, `restaurar:false` e `executou:true`. O alvo fica com 0 PV e a carta continua oculta.
  - **Pausa:** com o jogo pausado durante o corte, o efeito não termina em 5 s; ao retomar, ele termina.
  - Sem erros na página. Os prints do corte e da execução foram conferidos.
- `scripts/check-profile-effects.js` (atualizado): agora embrulha `Efeitos.nully.corte` e confere o dado e o `restaurar` dos casos 1/45 PV (cai), 5/300 PV (sobram 50) e 6/300 PV (execução). O alvo virou a Elish, porque o Mike anula ataques de Assassino com a Retaguarda e o trecho antigo nunca causava dano. O trecho do Nully passa sozinho. O check inteiro para antes, na queimadura da Chama contra a Petra (linha 85); isso já acontecia na v0.99.4, sem relação com o Nully.
- `tests/v080.test.js` (atualizado): a lista de ensaio agora inclui `'katana'`. `tests/profile_skills.test.js`: a conta do Nully virou `50*face`.
- **Erro corrigido no caminho:** o arquivo do autor não tinha `Efeitos.prepararSom`, que a arena chama ao começar a série. Sem ele, o início da batalha registrava "TypeError: window.Efeitos?.prepararSom is not a function". O patch devolve a função.
- Chaves v0.99.5 de `battle.js`, `interface.js`, `profiles.js` e `nully-efeitos.js`, e título v0.99.5, nos testes que as conferem.
- **Testes de unidade:** 42 dos 47 passam. Falham os 5 que já falhavam antes (`battle_lab`, `supports`, `live_card_values`, `penxy_arena` e `profile_skills`), conferidos também na v0.99.4.
- **Trava de segurança no efeito:** em duas de cerca de 25 execuções do `check-nully` com o Vaglar no time vermelho, o corte de execução congelou no "ZAN ZAN ZAN!!": os quadros continuavam rodando, mas o golpe não terminava e a partida ficava ocupada. Com o Vaglar fora, foram 15 execuções sem travar, e a causa exata não foi isolada. O efeito agora encerra sozinho se o tempo real (fora da pausa) passar 6 s do fim previsto, e a arena aplica o golpe pelo caminho de reserva. `nully.test.js` confere a trava. O teste da pausa (5 s pausado) continua passando, porque o tempo pausado não conta.
- `check-nully` (atualizado): a seleção é pela lista, com o Nully em blue-0. Na seleção comum, um bot podia pegar o Nully antes. Todos entram com vida alta, e o Vaglar ficou de fora, porque a Escrita Mortal dele pode eliminar o Nully antes do 3º corte.
- `check-penxy` (atualizado): espera a arena liberar depois do reinício antes de mirar com o Nully (linha 77). O trecho do Nully, rodado à parte, executa o alvo no 6 e esconde a carta, sem erros.
- **Pacote `downloads/arena-original-v0.99.5.zip`**, servido como `batalha.html`:
  - passaram 15 das 16: `check-nully`, `check-desafio`, `check-selecao-tela`, `check-selecao`, `check-ordem-selecao`, `check-sem-banimentos`, `check-modos`, `check-painel-jogador`, `check-estatisticas`, `check-rodadas`, `check-monte`, `check-dois-jogadores`, `check-deuses`, `check-apoios-ativos` e `check-eletric`. O `check-nully` passou no pacote final, com a trava;
  - `check-penxy` parou no menu de toque (linha 59), a falha antiga registrada na v0.99.3.

# v0.99.4

- `node tests/desafio.test.js` (atualizado):
  - **Regra da série:** `CHALLENGES.zeneerian.wins` vale `{blue:1,red:3}` na batalha e na seleção. `winsNeeded` dá 1 para os azuis e 3 para Zeneerian no desafio, e 3 para cada lado fora dele (sem `challengeBoss`). O registro começa com "Série iniciada: os azuis vencem com 1 vitória e Zeneerian precisa de 3. Zeneerian não recupera vida entre as rodadas."
  - **Derrota dos azuis:** com Zeneerian em 640 PV, os cinco caem com a Presença e ele pontua sem fechar a série. Na rodada 2, ele continua com 640/999, os cinco voltam com vida cheia, e o registro avisa isso. Ele faz 2 a 0 com 410 PV, guardados de novo, e fecha a série na 3ª vitória (3 a 0).
  - **Vitória dos azuis:** depois de uma derrota, Zeneerian começa a rodada com 30 PV, e um golpe da Petra fecha a série em 1 a 1, a favor dos azuis.
  - **Empate:** ninguém pontua, e Zeneerian volta com 1 PV.
  - **Série inteira com a IA:** em toda troca de rodada, Zeneerian volta com a vida que tinha. A série acaba com 1 vitória azul ou 3 vermelhas.
  - **Textos:** os marcadores por equipe, "VOCÊ: 1 / ZENEERIAN: 3" no placar, o aviso da troca de rodada, o fim da série, a linha da carta do chefe na seleção, a dica do carregamento e o CSS do placar e da carta.
- `node scripts/check-desafio-browser.js` (atualizado):
  - **1 vitória basta:** 1 marcador azul e 3 vermelhos, o placar com "VOCÊ: 1 / ZENEERIAN: 3", e a série acaba na 1ª rodada com 1 a 0 e VITÓRIA;
  - **parte nova:** os cinco entram com 1 PV e Zeneerian com 700. Ele pontua sem fechar a série, a troca de rodada diz "Os cinco voltam com vida cheia; Zeneerian continua com 700 PV. Zeneerian: 1 de 3 vitórias.", e na rodada 2 ele está com 700/999 (a carta mostra 700), os cinco com vida cheia e 1 marcador vermelho aceso.
- Chaves v0.99.4 de `battle.js`, `interface.js`, `tela.js`, `modelo.js`, `recarregamento.js`, `penxy-hud.css` e `selecao.css`, e título v0.99.4, nos testes que as conferem.
- **Testes de unidade:** 40 dos 46 passam.
  - Falham os 5 que já falhavam antes.
  - Falhou também `dois_jogadores`: a série inteira entre bots no 4 contra 4 às vezes não acaba dentro do limite do teste. É uma oscilação antiga, sem relação com o desafio. Em 12 execuções, falhou 2 vezes nesta versão, 2 na v0.99.3 e 1 na v0.99.2.
- **Pacote `downloads/arena-original-v0.99.4.zip`**, servido como `batalha.html`:
  - passaram 14 das 15: `check-desafio`, `check-selecao-tela`, `check-selecao`, `check-ordem-selecao`, `check-sem-banimentos`, `check-modos`, `check-painel-jogador`, `check-estatisticas`, `check-rodadas`, `check-monte`, `check-dois-jogadores`, `check-deuses`, `check-apoios-ativos` e `check-eletric`;
  - `check-penxy` parou no menu de toque (linha 59), a falha antiga registrada na v0.99.3.
- **Balanço com a regra nova (IA nos dois lados, 20 séries):** Zeneerian venceu todas por 3 a 0. A vida final dele foi de 249 a 999, em média uns 720.

# v0.99.3

- `node tests/desafio.test.js` (atualizado):
  - **Presença a cada turno corrido:** em 12 passagens de vez seguidas, de azuis e de Zeneerian, cada uma traz exatamente um pulso. Os cinco azuis perdem 100 com 4 no d6 e 115 com 1 ou 2 (ataque crítico), e Zeneerian não perde nada. O registro mostra "ataque crítico, +15 em cada oponente".
  - **A vez dele passa sozinha:** `automaticTurn` vale na vez de Zeneerian, `attack` recusa o ataque dele, a passagem traz o pulso de 100, a fila segue, o registro diz "Zeneerian não precisa da vez" e a IA escolhe passar.
  - **Parry (escudo 5.5):** Chama, que é Maga e ignora esquiva, é bloqueada com 5 no d6 e acerta com 6.
  - **Esquiva:** Sam (VEL 3) é esquivado com 4 no d6. Com 5 e 6, não há esquiva nem Parry, e o golpe acerta.
  - **Destroyer:** Petra (VEL 7) não é esquivada nem bloqueada e tira pelo menos 300.
  - **Fora do desafio:** com Zeneerian invocado no 4 contra 4, os quatro rivais perdem 100 na passagem de vez seguinte.
  - **Textos:** a descrição da carta, a carta do chefe na seleção e a onda da Presença na arena a cada pulso.
  - Os azuis entram com 5000 PV na série com a IA, para todos chegarem à própria vez.
- `node tests/deuses.test.js` (atualizado): com Zeneerian invocado, a vez dele passa sozinha e não tem ataque. O pulso de 100 vem na vez de qualquer um, o de 115 sai com 1 no d6 (`critical` igual a `{dado:1,bonus:15}`), e o pulso seguinte encerra a rodada.
- `node tests/sheriff.test.js` (atualizado): o Duelista do Sheriff não reage à Presença; o pulso faz 100 ou 115.
- `node tests/arena_opening_passives.test.js` (atualizado): Zeneerian só entra ali para as marcas de entrada pularem o deus. Agora ele fica atordoado, para os pulsos não se misturarem com as marcas medidas.
- `node tests/sem_caixa_carta.test.js` (novo, na cadeia do `npm test`):
  - a página, o JS da arena e os dois CSS não têm mais `#card-info`, `#close-info`, `drawInfo`, `inform(`, `closeInfo` nem `inspectedId`;
  - o painel do jogador não tem mais o botão Detalhes;
  - o clique na carta continua selecionando e mirando;
  - o menu de habilidade não abre sem ações, e o CardTouch não abre a janela de detalhes dele;
  - os estilos dos outros painéis (apoio, dicas e janelas de aviso) continuam.
- **Atualizados** porque liam os textos da caixa: `tributo_suporte`, `v078` e `apoios_ativos`.
- Chaves e título v0.99.3 em `deuses`, `v081`, `monte`, `v082`, `estatisticas`, `modos`, `v086`, `selecao_tela`, `apoios_ativos`, `painel_jogador` e `eletric`.
- **Navegador:**
  - `check-desafio`, parte nova: na batalha, quem joga ataca com o azul da vez. O registro mostra "Presença (turno corrido", os cinco azuis perdem o mesmo valor (100 ou 115), a mensagem "Presença · turno corrido" aparece com a onda e não há caixa ao clicar. Depois, a vez de Zeneerian passa sozinha, e há pelo menos dois pulsos a mais.
  - `check-penxy`, `check-eletric` e `check-apoios-ativos` conferem que a caixa não existe mais. O Eletric continua carregando a ficha ilustrada, e o selo do apoio continua na carta.
  - `check-deuses` agora procura o registro novo, "Zeneerian · Presença (turno corrido) →".
  - `check-penxy`:
    - o golpe do Penxy no alvo da mente agora é conferido pelo registro (vida máxima menos o golpe). O 520 fixo era de quando outro personagem ocupava red-0 na partida fixa;
    - a espera por `busy` passou a 60 s, porque Zeneerian entra nas partidas fixas e o pulso se soma aos turnos dos bots.
- **Testes de unidade:** 41 dos 46 da cadeia passam. Falham só os 5 que já falhavam antes: `battle_lab`, `live_card_values`, `penxy_arena`, `profile_skills` e `supports`.
- **Balanço com a regra nova:** o desafio ficou praticamente impossível.
  - Com a IA nos dois lados, Zeneerian venceu as 20 séries (na v0.99.2, os azuis venciam 14).
  - Com equipes escolhidas, também 0 de 6 para cada uma: Petra, P.ULLYS, Mike, Unicorn e Elish; Z-Zus, Eletric, Petra, Fonior e Cavaleiro; Penxy, Nully, Petra, Eletric e Zuri.
  - O máximo de dano em Zeneerian antes de os cinco caírem foi 300 de 999, entre 4 e 11 turnos.
  - O equilíbrio fica para o autor decidir.
- **Bateria do navegador no repositório** (começou antes das correções de `check-deuses` e `check-penxy` e da retirada do botão Detalhes):
  - passaram `check-desafio`, `check-selecao-tela`, `check-selecao`, `check-ordem-selecao`, `check-sem-banimentos`, `check-modos` (com a correção das setas da v0.99.2), `check-painel-jogador`, `check-estatisticas`, `check-rodadas`, `check-monte`, `check-apoios-ativos` e `check-eletric`;
  - `check-deuses` falhou só porque procurava o texto antigo do registro. Corrigido;
  - `check-penxy` falhou no 520 fixo. Corrigido;
  - `check-dois-jogadores` falhou nas linhas 84 e 31, a mesma oscilação da v0.99.1 e da v0.99.2: o menu de toque não apareceu, e o botão de passar fica escondido na arena compacta.
- **Pacote `downloads/arena-original-v0.99.3.zip`**, extraído e servido como `batalha.html`:
  - passaram 14 das 15: `check-desafio`, `check-selecao-tela`, `check-selecao`, `check-ordem-selecao`, `check-sem-banimentos`, `check-modos`, `check-painel-jogador`, `check-estatisticas`, `check-rodadas`, `check-monte`, `check-dois-jogadores`, `check-deuses`, `check-apoios-ativos` e `check-eletric`;
  - `check-penxy` passou do ponto corrigido e esgotou os 30 s de espera depois do golpe do Nully. Com 60 s, voltou a parar antes, no menu de toque (`.tc-ability`) depois do clique na carta. É a falha registrada desde versões anteriores, que oscila: nas duas baterias ele tinha passado desse ponto. No mesmo cenário, a v0.99.2 também fica uns 18 s ocupada esperando os bots, e a v0.99.3 fica entre 18 e 32 s, sem travar.
- **Conferido no navegador:**
  - a onda da Presença cobre os cinco azuis com "Presença · turno corrido · −100 em cada oponente";
  - o clique num inimigo mostra só a mira, e o clique num aliado não abre nada;
  - o painel do jogador ficou sem o botão Detalhes;
  - não houve erros no console.

# v0.99.2

- `node tests/desafio.test.js` (novo, na cadeia do `npm test`):
  - **Modos:** os três da referência continuam (`solo`, `mesmo`, `separados`) e o desafio `zeneerian` fica à parte; `S.isMode` aceita os quatro.
  - **Seleção do desafio:** 5 escolhas de quem joga (blue-0 a blue-4), sem banimentos e sem bots. Zeneerian já está no vermelho como chefe e não pode ser escolhido. A Zédia continua fora. Só a vaga da vez escolhe, e o resultado sai como 5 azuis contra Zeneerian, com os cinco lugares humanos.
  - **Os outros modos** continuam com 8 lugares, 16 passos e 4 contra 4.
  - **Validação na batalha:** recusa 4 azuis, repetidos, deus na equipe azul, outro chefe, dois vermelhos, outro lugar de jogador e desafio desconhecido.
  - **Valores da carta do autor:** 999 PV, ataque 100 em 1 golpe, VEL 7 e a habilidade `immune`.
  - **Sem Fragmentos:** nenhum Fragmento Primordial no monte.
  - **O painel acompanha a vez:** na vez de cada azul, `playerId` é ele; na vez de Zeneerian, fica o último azul.
  - **Presence:** um ataque de Zeneerian atinge os cinco azuis.
  - **Série inteira com a IA nos dois lados:** termina sem erro, 5 contra 1 em toda rodada, sem deus invocado.
  - **Tela de modos:** três painéis e um botão de desafio fora deles, com nome acessível e a arte de Zeneerian. Esquerda e direita ficam nos três painéis; a seta para baixo vai ao desafio.
  - **Strings da tela e da arena:** 5ª vaga, carta do chefe, um jogador só, `?desafio=zeneerian` e a carta maior na arena.
- `node scripts/check-desafio-browser.js` (novo):
  - **Tela de modos:**
    - o botão fica embaixo dos painéis;
    - teclado: a seta para baixo desce do painel ao desafio, a para cima volta ao mesmo painel, e a volta pelos lados fica nos três painéis;
    - ao passar o mouse, os painéis escurecem.
  - **Seleção:**
    - só as cinco vagas azuis aparecem;
    - a carta de Zeneerian (`deuses/zeneerian.webp`) está no lado vermelho;
    - Zeneerian tem o selo CHEFE e não pode ser escolhido; a Zédia continua fora.
  - **5 escolhas sem apoio inicial:**
    - o título vira "EQUIPE PRONTA!";
    - o botão é "Enfrentar Zeneerian".
  - **Batalha:**
    - 5 contra 1, os cinco de quem joga, sem marcas J1/J2 e sem Fragmentos;
    - Zeneerian com 100 de ataque e VEL 7, e a carta dele é maior que a da frente;
    - o painel fica no personagem da vez em 3 rodadas, até a VITÓRIA na tela de estatísticas.
  - `?desafio=zeneerian` abre direto a seleção do desafio.
- **Atualizados:**
  - `check-dois-jogadores`: 4 opções no seletor de modo, a 4ª é o desafio.
  - `selecao_tela`: a ordem da vaga e o apoio por tempo esgotado, que não sai no desafio.
  - Chaves e título v0.99.2 em `deuses`, `v081`, `monte`, `v082`, `estatisticas`, `modos`, `v086`, `selecao_tela`, `apoios_ativos`, `painel_jogador` e `eletric`.
- **Testes de unidade:** todos da cadeia passam, menos os 5 que já falhavam antes: `battle_lab`, `live_card_values`, `penxy_arena`, `profile_skills` e `supports`.
- **Balanço com a IA nos dois lados:** em 20 séries, os cinco azuis venceram 14 e Zeneerian, 6.
- **No repositório,** na bateria do navegador:
  - passaram `check-desafio`, `check-selecao-tela`, `check-selecao`, `check-ordem-selecao`, `check-sem-banimentos`, `check-painel-jogador`, `check-estatisticas`, `check-rodadas`, `check-monte`, `check-deuses` e `check-apoios-ativos`;
  - `check-modos` falhou: com o botão novo, as setas também passavam pelo desafio e a volta não ficava nos três painéis. Corrigido no mesmo commit: esquerda e direita ficam nos painéis, e a seta para baixo vai ao desafio (a bateria tinha começado antes da correção; o resultado com ela está na v0.99.3, onde passou);
  - `check-dois-jogadores` falhou na batalha, nas linhas 84 e 31 do teste: o botão ATACAR saiu da página no clique. É a mesma oscilação registrada na v0.99.1, fora do desafio.

# v0.99.1

- `node tests/selecao_tela.test.js` (atualizado):
  - **Cabeças medidas:** as 26 artes inteiras têm cabeça medida (centro, topo e queixo dentro da imagem). O enquadramento antigo da figura toda (ponta estreita e cantos de 10 px) saiu.
  - **Na vaga e no Líder, para cada arte:**
    - a proporção da arte é mantida;
    - a arte nunca fica mais baixa que a janela, e a base dela fica abaixo da janela;
    - a cabeça tem 62 px na vaga e 66 px no Líder (maior só quando a arte apenas enche a altura da janela);
    - a cabeça inteira fica na altura da janela, com o topo no alto dela, e o centro fica no meio da parte visível.
  - **De perto:** Vaglar, Stally, Rayyb, Endrik, Petra e Zuri aparecem com a arte pelo menos 1,65 vez mais alta que a vaga.
  - **Lados cortados:** a lista tem Sam, Zuri, Mike, Unicorn, Penxy, Petra, Striker, Elish, Cavaleiro e Linix. A vaga leva o lado cortado na imagem, e o CSS some com cada lado aos poucos (L, R, LR e RR, este mais largo, no Linix).
  - Continua valendo que só o Linix é marcado como `espia` e não salta.
  - Chaves v0.99.1 de `tela.js` e `selecao.css`, e título v0.99.1.
- `node scripts/check-selecao-tela-browser.js` (atualizado): a arte inteira do personagem escolhido carrega, fica sem holofote, passa da janela (pelo menos 107,5 px de altura) e tem a base abaixo dela.
- Chaves e título v0.99.1 em `modos`, `v081`, `apoios_ativos` e `painel_jogador`.
- **Conferido no navegador** com a prova de enquadramento (as 26 artes, na vaga e no Líder, no vermelho e no azul) e com as equipes prontas:
  - todas as cabeças aparecem grandes e com o mesmo tamanho;
  - nenhum corte reto aparece como linha;
  - o rosto do Sheriff e o do Dashow Only ficam acima da fita vermelha.
- **Testes de unidade:** todos da cadeia passam, menos os 5 que já falhavam antes: `battle_lab`, `live_card_values`, `penxy_arena`, `profile_skills` e `supports`.
- **No repositório,** passou `check-selecao-tela`.
- **No pacote** `downloads/arena-original-v0.99.1.zip`, extraído e servido como `batalha.html`:
  - Na bateria, passaram `check-selecao-tela`, `check-selecao`, `check-ordem-selecao`, `check-sem-banimentos`, `check-painel-jogador`, `check-estatisticas`, `check-rodadas`, `check-monte`, `check-deuses` e `check-apoios-ativos`.
  - Dois falharam por tempo, fora da vaga da seleção:
    - `check-modos`, ao conferir o escurecimento dos painéis sem foco: o filtro ainda estava em `brightness(0.7015)` no instante medido, com a transição a ponto de terminar. Falhou também na primeira repetição, logo depois da bateria. Nas 2 repetições seguintes passou, e o pacote v0.99.0 passou nas 3 vezes em que rodou para comparar. Esta versão não muda a tela de modos.
    - `check-dois-jogadores`, na batalha, depois de passar pelas duas seleções: o ataque não avançou a sequência em 20 s, ou o botão ATACAR saiu da página no clique. Em 5 execuções do pacote v0.99.1 passou 2 vezes. Em 7 execuções do v0.99.0 passou 5 vezes e falhou 2, nos mesmos dois pontos (linhas 84 e 31 do teste). Entre os dois pacotes só mudam os arquivos da seleção (`tela.js` e `selecao.css`) e os números de versão. O código da batalha é o mesmo, e essa oscilação já estava registrada.
- **Seta de voltar no pacote:** "← Menu" na seleção e na batalha vindo do menu, na fonte do jogo (as asserções do `check-menu-only`, que não roda aqui porque falta o `pngjs`).

# v0.99.0

- `node tests/selecao_tela.test.js` (atualizado):
  - **As 26 artes inteiras:**
    - 9 em `assets/selecao-v098` (Sam, Zuri, Mike, Unicorn, Nully, Sarck, Penxy, Daztirry e Chama);
    - 17 em `assets/selecao-v099` (Petra, Barn, Sheriff, Striker, Rayvilin, Jonh, Elish, Fonior, DD-X, Cavaleiro, P.ULLYS, Linix, Vaglar, Stally, Rayyb, Dashow Only e Endrik);
    - o tamanho real de cada WebP é o anotado no código, e nenhuma passa de 640 px de altura;
    - só Zeneerian, Draktar, Zédia, Z-Zus e Eletric ficam sem arte inteira;
    - as artes antigas de Jonh e Rayvilin saíram de `selecao-v098`.
  - **Linix** (o único marcado como `espia`): na vaga e no Líder, ocupa a altura toda da janela, com o corte encostado no fim da janela (além da borda inclinada em todas as alturas) e o rosto dentro da parte visível.
  - **As outras 25:** as mesmas regras da v0.98.0 (apoiadas na base, centradas na ponta estreita, cantos passando no máximo 10 px).
  - **Salto da vaga:** quem tem a arte inteira salta com ela, menos o Linix. Só o Eletric salta com o recorte da tela de modos (a Petra saiu da lista).
  - O empacotador leva `selecao-v098` e `selecao-v099`.
  - Chave v0.99.0 de `tela.js` e título v0.99.0.
- `node scripts/check-selecao-tela-browser.js` (atualizado):
  - a lista tem as 26 artes inteiras, e o jogador escolhe uma das que saltam (sem o Linix);
  - o salto e a vaga aceitam artes de `selecao-v098` e de `selecao-v099`;
  - com as equipes prontas, cada vaga cheia mostra a arte inteira ou o rosto com o holofote, conforme a lista.
- Chave e título v0.99.0 em `modos`, `v081`, `apoios_ativos` e `painel_jogador`.
- **Conferido no navegador** com a prova de enquadramento (as 17 novas e o Eletric, na vaga e no Líder, vermelho e azul):
  - as artes ficam inteiras e apoiadas na base;
  - o DD-X ficou sem o fundo preto, com contorno;
  - o Cavaleiro ficou sem a paleta, e o Barn sem a linha de baixo;
  - o corte do Linix não aparece.
- **Testes de unidade:** todos da cadeia passam (44 comandos), menos os 5 que já falhavam antes: `battle_lab`, `live_card_values`, `penxy_arena`, `profile_skills` e `supports`.
- **No repositório,** passou `check-selecao-tela`, com as 8 vagas das equipes prontas mostrando artes inteiras.
- **Corrida na abertura da seleção** (achada pela bateria do pacote): `check-dois-jogadores` e `check-sem-banimentos` falharam no clique em confirmar.
  - **Causa:** com o modo escolhido antes do fim do fade da recarga, a marcação do jogador ("Banir Unicorn", "Escolher Chama") era apagada quando a seleção começava de fato. A primeira vez recomeçava e o botão sumia.
  - **Quando acontecia:** só quando uma pessoa joga primeiro, porque a ordem é sorteada. O pacote v0.98.0 passou por sorte na comparação.
  - **Registro:** 4 das 5 reproduções na v0.99.0 sem a correção falharam.
  - **Correção:** `go()` guarda a marcação, e o apoio aberto, ao começar.
  - **Teste de unidade:** confere esse trecho.
  - **No navegador:** 10 seleções de 2 jogadores em times separados passaram. Em 2 delas o Jogador 2 bania primeiro, e a marcação continuou até o banimento.
- **No pacote** `downloads/arena-original-v0.99.0.zip` refeito com a correção, extraído e servido como `batalha.html`:
  - Na bateria, passaram `check-selecao-tela`, `check-selecao`, `check-ordem-selecao`, `check-sem-banimentos`, `check-painel-jogador`, `check-estatisticas`, `check-rodadas`, `check-monte`, `check-deuses` e `check-apoios-ativos`.
  - Dois falharam por tempo, fora da seleção:
    - `check-modos`, num instante com 3 extras na tela de modos durante a troca acelerada (250 ms). Esta versão não muda essa tela.
    - `check-dois-jogadores`, no botão ATACAR, na batalha do mesmo time, depois de passar pelas duas seleções. É a oscilação já registrada em versões anteriores.
  - Rodando sozinhos em seguida, os dois passaram.
- **Seta de voltar no pacote:** "← Menu" na seleção e na batalha vindo do menu, na fonte do jogo (as asserções do `check-menu-only`, que não roda aqui porque falta o `pngjs`).

# v0.98.0

- `node tests/selecao_tela.test.js` (atualizado):
  - **As 11 artes inteiras** (Sam, Zuri, Mike, Unicorn, Nully, Sarck, Penxy, Daztirry, Jonh, Rayvilin e Chama):
    - cada uma está em `assets/selecao-v098/<nome>.webp`, o tamanho real da WebP é o anotado no código e a altura não passa de 640 px;
    - todos os 11 nomes estão no baralho.
  - **Na vaga e na vaga do Líder,** para cada uma:
    - o tipo de arte é `inteira`, com a proporção da imagem mantida;
    - a arte fica apoiada na base da janela, cabe na altura dela e fica centrada no meio da ponta estreita;
    - os cantos passam da ponta estreita no máximo 10 px, e as artes estreitas ocupam a altura inteira;
    - a vaga monta `<span class="sel-arte inteira">` com a imagem `data-kind="inteira"` e sem o holofote (`--mx`).
  - **Quem não tem arte inteira** segue com o rosto da v0.97.0: `wholeArt` volta vazio e a vaga tem o holofote.
  - **Salto da vaga:** quem tem a arte inteira salta com ela; Eletric e Petra saltam com o recorte da tela de modos, e os arquivos existem.
  - As regras da arte inteira estão no CSS (sem máscara, sombra só na base), e o empacotador leva `selecao-v098`.
  - Chaves v0.98.0 de `selecao.css` e `tela.js` e título v0.98.0.
- `node scripts/check-selecao-tela-browser.js` (atualizado), na arena:
  - o jogador escolhe um dos 11 com arte inteira;
  - na vaga dele: classe `inteira`, imagem carregada vinda de `selecao-v098`, topo sem corte, arte apoiada na base, altura entre 78 e 104 px e sem máscara;
  - o salto da vaga usa a imagem de `assets/selecao-v098/`;
  - com as equipes prontas, cada vaga cheia mostra a arte inteira (os 11) ou o rosto com o holofote (os outros).
- Chaves e título v0.98.0 em `modos`, `v081`, `apoios_ativos` e `painel_jogador`.
- **Testes de unidade:** todos da cadeia passam (44 comandos), menos os 5 que já falhavam antes: `battle_lab`, `live_card_values`, `penxy_arena`, `profile_skills` e `supports`.
- **No repositório,** passou `check-selecao-tela`.
- **No pacote** `downloads/arena-original-v0.98.0.zip`, extraído e servido como `batalha.html`, passaram todos numa mesma bateria: `check-selecao-tela`, `check-selecao`, `check-ordem-selecao`, `check-sem-banimentos`, `check-modos`, `check-painel-jogador`, `check-estatisticas`, `check-rodadas`, `check-monte`, `check-dois-jogadores`, `check-deuses` e `check-apoios-ativos`.
- **Seta de voltar no pacote:** "← Menu" na seleção e na batalha vindo do menu, na fonte do jogo (as mesmas asserções do `check-menu-only`, que não roda aqui porque falta o `pngjs`).

# v0.97.0

- `node tests/apoio_inicial.test.js` (novo), no modelo da batalha:
  - **Apoios aceitos:** só os 4 que funcionam e têm carta (Bandeide, Na Moleira, Escudo Volátil e Papakill). Brisa, Sortudo, Máscara, um id inexistente e nenhum id são recusados.
  - **Sem apoios vindos da seleção:** a mão e os efeitos ficam vazios e o registro não muda (lista antiga e testes de efeitos).
  - **1 jogador:**
    - a Papakill dele vai pronta para o 1º lugar da mão azul;
    - os bots com Na Moleira ou Escudo Volátil começam com o apoio armado no próprio personagem e mostram o apoio ativo na carta;
    - a Bandeide e a Brisa de um bot são ignoradas, e a mão vermelha fica vazia;
    - o registro tem 4 linhas "apoio inicial";
    - o Escudo Volátil do bot bloqueia 80 de um ataque de 200 (passam 120) uma vez só;
    - a Na Moleira do bot soma 50 ao ataque.
  - **2 jogadores:**
    - na mesma equipe, as duas cartas vão para a mão azul, com "Jogador 1"/"Jogador 2" no registro;
    - em equipes separadas, cada carta vai para a mão da sua equipe, com a equipe no registro.
  - **Uso:** o Escudo Volátil inicial é ativado no próprio personagem na vez da equipe azul e fica armado.
- `node tests/selecao_tela.test.js` (atualizado):
  - **Catálogo:** as 4 cartas, com a carta e o ícone existindo no projeto.
  - **Sugestões:** Sheriff → Escudo Volátil, Nully → Na Moleira, Sam → Na Moleira (a Brisa da referência ainda não funciona, então vale a classe), Penxy → Papakill, Elish → Bandeide, Cavaleiro e Chama → Escudo Volátil, Mike → Na Moleira.
  - **Bots:**
    - Assassin → Na Moleira, Suporte → Escudo Volátil, e quem não tem ataque impresso leva o escudo;
    - nos 31 do baralho, a sugestão sempre é um apoio que funciona, o do bot é Na Moleira ou Escudo Volátil e a batalha aceita esse apoio.
  - **O passo do apoio no código:** a gema vazia com "?", o apoio do bot na escolha, o sugerido quando o tempo da escolha acaba, o passo que abre depois de travar o personagem, o tempo do apoio (metade da vez) levando o marcado ou o sugerido, os apoios enviados para a batalha, os detalhes "Apoio inicial"/"Apoio sugerido" e o título "ESCOLHA SEU APOIO!". As regras e as 4 animações novas estão no CSS, e o apoio parceiro saiu.
  - **Fonte:**
    - a seleção usa `'German Beauty',Georgia,serif` e nenhum texto dela fica em outra fonte;
    - o nome pintado na faixa sai do recorte e o nome do jogo é escrito por cima;
    - a seta de voltar é desenhada em "Nova sessão" e "Menu";
    - a estrela de texto saiu.
  - **Rostos:**
    - um rosto medido para cada um dos 31 personagens;
    - na vaga e na vaga do Líder, para todos: o tipo de arte certo, a mesma altura do rosto, o rosto na altura do meio e dentro da parte visível, a imagem cobrindo a janela e o holofote acompanhando o rosto;
    - o recorte antigo saiu;
    - sem arte, não há recorte.
  - Chaves v0.97.0 de `selecao.css` e `tela.js` e título v0.97.0.
- `node scripts/check-selecao-tela-browser.js` (atualizado), na arena:
  - **Montagem:**
    - a German Beauty carregada;
    - os nomes da grade, o título, a fase, os números, a aba LIDER, as fitas, o "?" das vagas, o botão e "Nova sessão" na fonte do jogo;
    - cada faixa com o nome em caixa alta;
    - a vaga do banido mostra a arte como imagem.
  - **Vez do jogador:**
    - Rosto do escolhido: imagem carregada, cobrindo a janela, holofote entre 35% e 70%.
    - Painel do apoio:
      - as cartas aparecem e a grade some e não aceita cliques;
      - título "ESCOLHA SEU APOIO!", a fase "APOIO INICIAL · clique em uma carta" e "Apoio inicial de <personagem>";
      - as 4 cartas na ordem, com a arte carregada e uma sugestão;
      - a gema vazia pulsando, o relógio na vaga do jogador e entre 10 e 15 s.
    - Escolha:
      - um clique marca a carta e o botão diz "Levar …";
      - o segundo clique leva a carta, o ícone voa, a gema recebe o ícone da carta escolhida e o painel some.
    - Equipes prontas:
      - 8 gemas com ícones carregados e um apoio por vaga;
      - os 7 bots com Na Moleira ou Escudo Volátil, e a gema do jogador com a carta escolhida.
    - Batalha: o apoio pronto na mão azul, os 7 bots com o apoio armado e 8 linhas "apoio inicial".
  - **Tempo do apoio** (900 ms nos testes): a carta marcada vai com o jogador, com o aviso "Tempo esgotado! Seu apoio inicial: …", e a seleção segue até as equipes prontas.
- `node scripts/check-selecao-browser.js` (atualizado):
  - depois da escolha, o aviso "Você escolheu … Escolha o apoio inicial; Bot5 sugere …";
  - sem carta marcada, não há botão; a sugestão está marcada na carta;
  - "Levar Bandeide" leva a carta;
  - na batalha, a Bandeide está no 1º lugar da mão azul.
- `scripts/lib/selecao.js`: `concluirSelecao` passa pelo passo do apoio (leva o sugerido ou o pedido em `apoio`). Por isso os outros testes de navegador seguem sem mudança.
- Chaves e título v0.97.0 em `deuses`, `v081`, `v082`, `monte`, `estatisticas`, `modos`, `apoios_ativos`, `painel_jogador` e `eletric`.
- **Testes de unidade:** todos da cadeia passam (44 comandos), menos os 5 que já falhavam antes: `battle_lab`, `live_card_values`, `penxy_arena`, `profile_skills` e `supports`.
- **No repositório,** passaram `check-selecao-tela`, `check-selecao` e `check-ordem-selecao`.
- **Seta de voltar na batalha:** o `.lab-back` da arena é `inline-flex`, o que separava a seta desenhada do texto ("←\nMenu" no `innerText`, sem espaço entre os dois). A seta e o texto agora ficam num rótulo só (`.rotulo-voltar`). Conferido no navegador: "← Menu" na seleção e na batalha vindo do menu, e "← Nova sessão" na batalha (também no `check-selecao-tela`). O `check-menu-only` não roda neste ambiente porque falta o `pngjs`, que não está nas dependências do projeto.
- **No pacote** `downloads/arena-original-v0.97.0.zip`, extraído e servido como `batalha.html`, passaram todos numa mesma bateria: `check-selecao-tela`, `check-selecao`, `check-ordem-selecao`, `check-sem-banimentos`, `check-modos`, `check-painel-jogador`, `check-estatisticas`, `check-rodadas`, `check-monte`, `check-dois-jogadores`, `check-deuses` e `check-apoios-ativos`. Depois do ajuste da seta, o pacote foi refeito, e `check-selecao-tela`, `check-selecao` e `check-painel-jogador` passaram de novo nele.

# v0.96.0

- `node tests/selecao_tela.test.js` (atualizado):
  - VS: a arte do autor existe em `assets/selecao-v096/vs.png` e é usada no `:before` do VS, com as cores girando (`hue-rotate`) e o brilho mascarado pelas letras; o VS desenhado em CSS saiu.
  - Apoio parceiro: Sam → Brisa, Sheriff → Escudo Volátil, Nully → Na Moleira (referência); Cavaleiro (Tank) e Chama (Mago) → Escudo Volátil, Jonh (Fighter) e Mike (Destroyer) → Na Moleira, Penxy (Assassin) → Papakill, Elish (Suporte) → Bandeide. Toda classe recebe um apoio que já funciona na batalha. A Brisa traz o nome e o texto da carta (+30); a gema é o `<img>` do ícone da carta; os ícones usados existem; os detalhes mostram o apoio parceiro; a gema de velocidade saiu.
  - Recortes: os 9 nomes, os arquivos existem, o salto não acontece com movimento reduzido.
  - Troféus do perfil: sem perfil → nada; perfil sem partidas → nada; 6 partidas e 137 troféus → 137; 0 troféus com partidas → 0; armazenamento bloqueado → nada. Só na fita do dono do perfil (o jogador ou o Jogador 1).
  - Fragmento Primordial nos deuses, estrela do menu nas faíscas, trilha do menu na seleção, as animações novas (`sel-vs-brilho`, `sel-gema-brilho`, `sel-salto`), as chaves v0.96.0 de `selecao.css` e `tela.js` e o pacote com `menu.mp3` e `selecao-v096`.
- `node scripts/check-selecao-tela-browser.js` (atualizado), na arena:
  - VS no centro com a arte do autor (233 px de largura carregados), o texto "VS" mantido para leitores de tela; trilha do menu como contexto da música; o Fragmento Primordial na faixa dos deuses; sem perfil, sem troféus.
  - Com um perfil salvo (137 troféus): a fita mostra "Jogador" e os 137 troféus.
  - O jogador escolhe alguém com recorte: o recorte salta exatamente sobre a vaga dele, maior que a vaga, e some sozinho.
  - Equipes prontas: as 8 gemas são ícones de `assets/supports-v051/*-icon.png`, todos carregados.
  - Movimento reduzido: sem salto e sem animações.
  - A grade passou a ser conferida pela posição de layout (o salto da faixa olhada pelo bot fazia a conferência oscilar).
- Chaves e título v0.96.0 em `v081`, `modos`, `apoios_ativos` e `painel_jogador`.
- Testes de unidade: todos da cadeia passam, menos os cinco que já falhavam antes (`battle_lab`, `live_card_values`, `penxy_arena`, `profile_skills` e `supports`).
- Passaram no repositório: `check-selecao-tela`, `check-selecao`, `check-ordem-selecao`, `check-sem-banimentos` e `check-modos`.
- Pacote `downloads/arena-original-v0.96.0.zip` (leva a arte do VS e a música do menu) extraído e servido como `batalha.html`: passaram `check-selecao-tela`, `check-selecao`, `check-ordem-selecao`, `check-sem-banimentos`, `check-modos`, `check-painel-jogador`, `check-estatisticas`, `check-rodadas`, `check-monte`, `check-dois-jogadores` e `check-deuses`, todos numa mesma bateria.

# v0.95.0

- `node tests/selecao_tela.test.js` (novo):
  - 30 s por vez: `TURN_MS` 30000, o relógio mostra os segundos da vez e a fala de abertura diz "30 s por vez.".
  - Vagas em V: três por equipe, espelhadas no centro do palco de 1600 px (vermelho 232/316/400, azul 987/903/819, alturas 296/410/524), descendo em direção ao centro. Paralelogramos: `\` no vermelho e `/` no azul. Os números vêm da ordem de escolha; o do jogador em dourado.
  - Elementos da referência: céu, nuvens, chão (canvas), logo, aba LIDER, RED TEAM, BLUE TEAM, VS, vez, fase, relógio e grade. "VEZ DE BOT1" em maiúsculas e sem exclamação. Sem as áreas de banidos nos cantos; BANNED na faixa banida, "BANIR?" na vaga da vez e BANNED na vaga que acabou de banir.
  - VS holográfico: o gradiente em arco-íris que se repete a cada 259,8 px e corre 300 px por ciclo.
  - Gema da velocidade: 9 e 7 rápida, 6 e 4 média, 3 e 0 lenta, sem velocidade "—".
  - Recortes da arte (faixa 2048², carta virgem 960 × 1280, carta antiga 1536 × 2048) nas proporções da vaga, do Líder e da faixa montada: sempre dentro da imagem, ampliados, com o ajuste vertical da Penxy; sem arte, nenhum recorte.
  - 24 animações e as regras de movimento reduzido (`body.reduced` e `prefers-reduced-motion`); o piscar do banido não acontece com movimento reduzido.
  - Sons `sel-passar`, `sel-marcar`, `sel-escolher`, `sel-banir`, `sel-vez`, `sel-tique` e `sel-pronto` no módulo de sons e tocados pela tela.
  - Chaves v0.95.0 de `selecao.css`, `modelo.js`, `tela.js` e `modos-sons.js`, o título e o logo no pacote.
- `node scripts/check-selecao-tela-browser.js` (novo), na arena:
  - **Montagem:** as 6 vagas nas posições do V (±3 px), 381 × 104; os números crescem de cima para baixo e vão de 1 a 8. Líderes em (158, 100) e (980, 100) com LIDER. Logo e VS no centro (logo carregado). Grade com 11 faixas por fileira e 3 fileiras, embaixo e dentro do palco. O chão tem casas claras e escuras desenhadas.
  - **Vez do Bot1 (banindo):** "VEZ DE BOT1", "BANIMENTO 1/8", o relógio (30 s) na vaga dele, a vaga com a prévia e "BANIR?" e uma faixa marcada pelo olhar do bot.
  - **Banimento do bot:** a vaga pisca o banido com BANNED e a arte; a faixa fica `ban` com BANNED e "Bot1"; o relógio passa para a vaga seguinte; depois de 1,5 s a vaga volta a esperar.
  - **Vez do jogador:** "SUA VEZ!", "BANIMENTO 6/8 · clique em quem banir"; clicar mostra a prévia na vaga e "Banir …"; confirmar pisca BANNED. Na escolha, um clique só mostra a prévia e o segundo trava a vaga com o nome do personagem, partículas, gema, estrela e ESCOLHIDO na faixa.
  - **Equipes prontas:** `sel-ready`, "EQUIPES PRONTAS!", 8 vagas com arte, botão Iniciar batalha visível e o relógio de volta à tela.
  - **Movimento reduzido:** nenhuma animação rodando na seleção e o banido só marcado na grade.
- Testes atualizados para a tela nova:
  - `selecao`: `TURN_MS` 30000;
  - `check-selecao-browser`: "VEZ DE BOT…", 30s, sem áreas de banidos, logo e chão; BANNED na vaga do jogador;
  - `check-ordem-selecao-browser`: números só com os dígitos (1 a 8), cor dourada no número do jogador e "30 s por vez.";
  - `check-sem-banimentos-browser`: a fase abre em "ESCOLHA 1/8" e nenhuma faixa banida;
  - `efeitos_v072`: faixas de 114 px; `modos`: os sons novos e as chaves; `v081`, `apoios_ativos` e `painel_jogador`: chaves e título v0.95.0.
- Passaram no repositório: `check-selecao-tela`, `check-selecao`, `check-ordem-selecao`, `check-sem-banimentos` e `check-modos`.
- Pacote `downloads/arena-original-v0.95.0.zip` extraído e servido como `batalha.html`: passaram `check-selecao-tela`, `check-selecao`, `check-ordem-selecao`, `check-sem-banimentos`, `check-modos`, `check-painel-jogador`, `check-estatisticas`, `check-rodadas`, `check-monte`, `check-dois-jogadores` e `check-deuses`.
- Oscilações sob carga (os dois passaram rodando sozinhos): `check-dois-jogadores` deu tempo esgotado uma vez no repositório, na fase de batalha (ataques revezando), depois de passar pela seleção; `check-deuses` (que usa a lista antiga, sem a tela de seleção) falhou uma vez no fim da bateria do pacote.
- Testes de unidade que já falhavam antes (iguais na v0.94.0): `battle_lab` (espera fôlego 6 para o Mike, que tem 5 desde o commit a192160), `live_card_values`, `penxy_arena`, `profile_skills` e `supports`.

# v0.94.0

- `node tests/painel_jogador.test.js` (novo):
  - Limite da vida crítica em 30%: 29% pisca, 30% exatos não, 0 PV não, 1 PV pisca. Conferido nas vidas reais de Elish, Sarck, Penxy, Cavaleiro e Zuri.
  - Exemplo jogável: a Elish (450 PV) leva golpes de verdade numa batalha (450 → 410 → … → 162 → 122 → … → 0). Com 162 não pisca; a partir de 122 pisca. Pisca só abaixo de 135.
  - Arte do painel: os recortes existem e estão no elenco; todo personagem do elenco tem arte (recorte ou janela). A janela da carta virgem recorta 444 × 444 a partir de (318, 198). Quem não tem carta virgem usa só a janela da arte da carta antiga.
  - O número da vida corre até o valor novo e, sem efeitos, troca na hora.
  - CSS: geometria, cores da aura por equipe e no crítico, as 19 animações e as regras de efeitos reduzidos. Página: `penxy-painel.css` depois do tema, chaves v0.94.0 e título. O pacote leva o CSS e as artes.
- `node scripts/check-painel-jogador-browser.js` (novo), na arena:
  - **Sarck (recorte):** a arte da referência carrega e fica centralizada sobre a barra, sem passar da borda. A aura fica atrás, a estrela da habilidade encosta na ponta esquerda da barra e não aparece gema (sem velocidade). Há animação de entrada, de flutuar e de respirar.
  - **Elish (janela da carta virgem):** a janela fica centralizada, a gema mostra a velocidade e a faixa mostra 100 de dano.
    - Golpe de 450 para 300: pulso de golpe e o número passando por valores intermediários até 300.
    - Cura para 330: brilho verde.
    - Com 135/450 (30%) não pisca. Com 134/450, pisca: a cor da barra alterna entre vermelho e verde, a aura fica vermelha (`#ff2b45`) e o coração bate a cada 0,62 s.
    - A fita de vida da carta no campo segue o mesmo limite.
  - **Penxy:** usa o recorte novo e flutua solto.
  - **Movimento reduzido:** nenhuma animação no painel e o número troca na hora.
- Testes atualizados para o painel novo:
  - `apoios_ativos`: os ícones do retrato agora ficam na camada `.hero-apoios`;
  - `v080`: o retrato é a arte, sem os números impressos;
  - `check-v080-browser`: confere o dano atual na faixa do painel;
  - `check-penxy-browser`: confere o recorte novo do Penxy.
- Chaves v0.94.0 de `interface.js` nos testes que conferem chaves (`deuses`, `v081`, `v082`, `monte`, `estatisticas`, `eletric`, `apoios_ativos`).
- Passaram no repositório: `check-painel-jogador`, `check-apoios-ativos`, `check-eletric` e `check-rodadas`.
- Pacote `downloads/arena-original-v0.94.0.zip` extraído e servido como `batalha.html`: passaram `check-painel-jogador`, `check-apoios-ativos`, `check-ordem-selecao`, `check-selecao`, `check-sem-banimentos`, `check-dois-jogadores`, `check-estatisticas`, `check-rodadas`, `check-monte` e `check-deuses`. `check-selecao` e `check-dois-jogadores` passam rodando sozinhos; com a máquina carregada (vários testes juntos) às vezes estouram o tempo, como já acontecia na v0.93.0.
- `check-penxy-browser` e `check-v080-browser` já falhavam antes desta versão, no mesmo ponto: esperam o menu de toque (`.tc-atk`/`.tc-ability`) depois de clicar na carta.
- Testes de unidade que já falhavam antes: `battle_lab`, `live_card_values`, `penxy_arena`, `profile_skills` e `supports`.

# v0.93.0

- `node tests/selecao.test.js` (atualizado):
  - A ordem clássica continua disponível (`order:'classica'`) e os testes antigos de banimento e escolha rodam nela.
  - Ordem sorteada, em 4 000 seleções com semente:
    - cada ordem é válida: cada lugar bane e escolhe uma vez, com os banimentos antes das escolhas;
    - as escolhas seguem a serpente 1-2-2-2-1 e os banimentos alternam as equipes, com quem bane por último escolhendo primeiro;
    - dentro de cada equipe, a ordem de banir é a mesma de escolher, e a seleção segue a ordem sorteada.
  - O jogador (`blue-2`) escolheu em todas as posições, do 1º ao 8º, cada uma perto de 1/8 (diferença menor que 2,5 pontos). Escolheu primeiro e por último mais de 300 vezes cada, e todos os 8 lugares escolheram primeiro em algum sorteio.
  - Uma ordem pronta é usada como veio, e uma ordem inválida é trocada por um sorteio.
  - Com o jogador por último (sem banimentos), os outros 7 escolhem antes e a vez dele é a 8ª.
- `node tests/sem_banimentos.test.js` (atualizado): na ordem clássica, o primeiro a escolher é `blue-0`. Na sorteada, é o 1º da ordem de escolhas.
- `node scripts/check-ordem-selecao-browser.js` (novo), na arena:
  - **Jogador primeiro (sem banimentos):** a seleção abre em SUA VEZ! (escolha 1/8). O lugar do jogador mostra 1º, em dourado, os 8 lugares mostram 1º a 8º e o leitor de tela diz “escolhe em 1º”. Ele escolhe o Sam e entra na batalha com o Sam no lugar `blue-2`.
  - **Jogador por último (com banimentos):** o lugar mostra 8º. A abertura diz “Eu começo banindo!” (Bot1) e “Ordem sorteada: você escolhe em 8º. 15 s por vez.”. Depois dos 8 banimentos, a última escolha é a do jogador e a tela termina em EQUIPES PRONTAS!.
  - **Sorteio:** em 6 aberturas, as posições na tela são as da ordem do estado, e a fala diz o lugar do jogador (ou SUA VEZ! quando ele é o primeiro). O jogador não ficou sempre no mesmo lugar.
- `scripts/check-selecao-browser.js` passa a pedir a ordem clássica (as falas conferidas dependem dela).
- Chaves v0.93.0 de `selecao.css`, `modelo.js` e `tela.js` nos testes que conferem chaves (`v081`, `modos`).
- No ZIP v0.93.0 (servido em `batalha.html`) passaram `check-ordem-selecao`, `check-selecao`, `check-sem-banimentos`, `check-dois-jogadores`, `check-estatisticas`, `check-rodadas`, `check-apoios-ativos`, `check-monte` e `check-deuses`. No repositório também passou `check-modos`.
- Testes de unidade que já falhavam antes: `battle_lab`, `live_card_values`, `penxy_arena`, `profile_skills` e `supports`.

# v0.92.1

- `node tests/apoios_ativos.test.js` (atualizado):
  - O ícone tem 24% da largura da carta, e o empilhamento ficou proporcional (16%). O lado vermelho fica a 11%.
  - O retrato tem a regra que impede as regras de imagem dele de pegar as camadas do ícone.
  - A moldura dos ícones (`badgeBox`) usa só medidas de layout, sem `getBoundingClientRect`, e a camada acompanha a carta pelo `ResizeObserver`.
  - Chaves v0.92.1 de `interface.js` e `penxy-hud.css` e o título v0.92.1.
- `node scripts/check-apoios-ativos-browser.js` (atualizado):
  - Cada ícone (campo e retrato) mede 24% da largura da moldura no layout.
  - A camada da Elish, do Cavaleiro e do Sam (vermelho) fica alinhada à moldura da carta, com diferença menor que 0,5%.
  - No retrato, os 2 ícones ficam inteiros dentro da caixa, as camadas ficam no lugar (sem o deslocamento de −68 px) e não recebem a animação de entrada do retrato.
- Chaves v0.92.1 de `interface.js` e `penxy-hud.css` nos testes que conferem chaves (`deuses`, `v081`, `v082`, `estatisticas`, `v086`, `eletric`, `monte`).
- No ZIP v0.92.1 (servido em `batalha.html`) passaram `check-apoios-ativos`, `check-monte`, `check-deuses`, `check-dois-jogadores`, `check-estatisticas`, `check-eletric`, `check-rodadas` e `check-selecao`.
- Testes de unidade que já falhavam antes: `battle_lab`, `live_card_values`, `penxy_arena`, `profile_skills` e `supports`.

# v0.92.0

- `node tests/apoios_ativos.test.js` (novo):
  - Sem apoio armado, nenhum personagem tem apoio ativo; cartas prontas na mão não contam.
  - Escudo Volátil ativado pela mão fica armado no personagem do jogador e aparece só nele, com o ícone `assets/supports-v051/escudo-volatil-icon.png` (o −80 da referência). Bandeide (instantâneo) não deixa ícone. Na Moleira ativada depois aparece junto com o Escudo.
  - Um ícone por efeito (o mesmo efeito repetido aparece uma vez). Os efeitos armados fora da mão (`supportEffects`) também contam, inclusive na equipe vermelha. Um efeito gasto some.
  - Exemplo jogável: com a Na Moleira, a carta da Elish mostra o ataque +50. Depois do ataque, a Na Moleira é gasta e some. O Escudo no Cavaleiro continua até um oponente atacá-lo. Esse ataque causa menos dano que o mesmo golpe numa cópia sem o Escudo, e então o Escudo é gasto e some.
  - A interface tem a camada de ícones (azul à direita, vermelho à esquerda, retrato), o texto do leitor de tela, o painel “Apoio ativo · …”, as animações `sb-entra`, `sb-sai` e `sb-balanca`, a regra de movimento reduzido e as chaves v0.92.0.
- `node scripts/check-apoios-ativos-browser.js` (novo), na arena:
  - Com Na Moleira e Escudo na Elish, Escudo no Cavaleiro e um Escudo armado no Sam (vermelho), aparecem exatamente esses 4 ícones. A Zuri, sem apoio, e a carta pronta na mão não ganham ícone.
  - Cada ícone usa a arte da carta, com 6 camadas de espessura. Na equipe azul fica na lateral direita da carta; na vermelha, espelhado na esquerda. O tamanho fica entre 20% e 50% da largura da carta, e os dois ícones da Elish ficam empilhados sem sobrepor.
  - O leitor de tela anuncia “apoio ativo: Escudo Volátil”. O retrato do jogador mostra os mesmos 2 ícones. O painel do Cavaleiro diz “Apoio ativo · Escudo Volátil: …”.
  - A Elish ataca o Unicorn: o ícone da Na Moleira sai e o do Escudo fica.
  - Tocar no Escudo Volátil da mão arma o apoio na Elish, e o ícone aparece nela.
  - Com movimento reduzido, os ícones aparecem sem animação.
  - Nenhum dos cenários tem erro no console.
- Chaves v0.92.0 de `battle.js`, `interface.js` e `penxy-hud.css` nos testes que conferem chaves (`deuses`, `v081`, `v082`, `estatisticas`, `v086`, `eletric`, `monte`).
- No ZIP v0.92.0 (servido em `batalha.html`) passaram `check-apoios-ativos`, `check-monte`, `check-deuses`, `check-dois-jogadores`, `check-estatisticas`, `check-eletric`, `check-rodadas` e `check-selecao`.
- Testes de unidade que já falhavam antes: `battle_lab`, `live_card_values`, `penxy_arena`, `profile_skills` e `supports`.

# v0.91.0

- `node tests/monte.test.js` (novo):
  - As raridades vão de Comum a Primordial, cada uma mais difícil que a anterior, e as cartas de apoio têm a raridade da cor da carta.
  - O monte tem só as 4 cartas de apoio que funcionam e os 3 fragmentos (nenhum item ou habilidade especial provisória). As chances somam 1, cada fragmento é mais raro que qualquer outra carta e os 3 juntos saem menos que a carta Lendária. Em 20 000 sorteios, as frequências seguem a raridade e ficam perto das chances.
  - Uma carta por reset, só para a equipe com jogador. A carta de apoio entra na mão; com a mão cheia (3/3), não entra, a mão fica igual, não há carta oferecida nem pergunta de troca, e o registro diz que ela continua no monte. Um apoio gasto libera a vaga. A carta chega mesmo com um aliado caído.
  - O fragmento vai para a linha inferior, sem carta de apoio junto. Com a linha cheia (5/5, completada só no teste), ele não entra e fica no monte. Com os 3, abre a escolha do deus e o monte fica sem fragmentos.
  - Com dois jogadores em equipes separadas, cada equipe ganha a própria carta.
  - Elish: a cura só aparece para aliados feridos (sem ela mesma), curar o oponente é recusado, atacar o oponente continua valendo, a cura no aliado é de 100 e, sem aliado ferido, não há cura. O texto da carta é o novo.
  - A arena tem a linha inferior com 5 espaços, os textos novos e as chaves v0.91.0.
- `node scripts/check-monte-browser.js` (novo), na arena:
  - A linha inferior começa com 5 espaços vazios e “Fragmentos 0/3 · 0/5”, no meio embaixo da tela.
  - No 1º reset, a carta de apoio entra na mão e o aviso mostra a raridade.
  - Com a mão de apoios cheia, a carta sorteada não entra, a mão fica igual e não aparece aviso, botão de descarte ou troca.
  - Um Fragmento Primordial do monte ocupa 1 dos 5 espaços (“Fragmentos 1/3 · 1/5”), sem carta de apoio junto.
  - Elish: tocar no Unicorn (oponente) mostra só ATACAR; tocar no Sam (aliado ferido) mostra a Habilidade, que cura +100 (1000 → 1100) sem mexer no oponente.
- Atualizados para o monte:
  - `tests/deuses.test.js` e `scripts/check-deuses-browser.js` (fragmentos do monte, rótulo “· n/5”, textos “voltam ao monte”);
  - `tests/dois_jogadores.test.js` (uma carta do monte para cada equipe).
- Atualizados para a Elish: `tests/ia.test.js` (a cura só oferece o aliado ferido) e `tests/v078.test.js` (a cura de 100 vai para um aliado; antes o teste curava a Petra, uma oponente).
- Chaves v0.91.0 de `battle.js`, `interface.js`, `profiles.js`, `supports.js` e `penxy-hud.css` nos testes que conferem chaves.
- No ZIP v0.91.0 (servido em `batalha.html`) passaram `check-monte`, `check-deuses`, `check-dois-jogadores`, `check-estatisticas`, `check-rodadas`, `check-selecao` e `check-eletric`.
- Testes de unidade que já falhavam antes: `battle_lab`, `live_card_values`, `penxy_arena` (aleatório, falha na linha 23 ou 31 também no commit anterior), `profile_skills` e `supports`.

# v0.90.1

- `node tests/eletric.test.js` (novo):
  - No deck, a Eletric é Mago com o Power 3000W (`electric`), 200 de vida, 200 de ataque, 1 golpe, 5 de velocidade, fôlego 1 e o ataque “3000w”. A ficha ilustrada e a carta virgem existem, e a descrição diz Passivo, área e “todos os oponentes em um só golpe”.
  - O laboratório, o manifesto do kit e `docs/CARTAS_KIT.md` têm os mesmos números.
  - Na partida, a carta entra com 200/200, 200 de ataque, velocidade 5, fôlego 1 e 3 de mana.
  - Exemplo jogável: contra Mike, Penxy, Endrik e Unicorn, um golpe com 1 de mana tira 200 de cada um (Mike, com 130, cai), gasta 1 de mana e a tela de estatísticas soma o dano em área. Contra uma equipe de Assassins, ninguém esquiva e todos levam os 200.
  - Os textos da arena e do carregamento e as chaves novas (`profiles.js`, `characters.js`, `interface.js` e `recarregamento.js` em v0.90.1) estão na arena.
- `node scripts/check-eletric-browser.js` (novo), na arena:
  - A carta da Eletric no campo e a carta grande da vez mostram 5, 1, 3, 200 Atk e 200 Life, como na ficha.
  - O painel da carta mostra “Eletric · Mago”, “200/200 PV · 200 ATQ · 5 VEL · 1 Fôlego”, o texto do 3000W passivo e o link da ficha ilustrada, que carrega (1280 × 1707).
  - Atacando o Penxy com 1 de mana: 690 de dano no total (200 + 200 + 130 + 160), Mike e Endrik caem no mesmo golpe (2 abates) e sobra 2 de mana.
- Atualizados: `tests/profile_skills.test.js` (dano em área de 200), `tests/speed_cycles.test.js` (velocidade 5 no laboratório), `tests/battle_lab.test.js` (fôlego 1) e as chaves v0.90.1 de `interface.js` em `tests/deuses.test.js`, `tests/v081.test.js`, `tests/v082.test.js` e `tests/estatisticas.test.js`.
- No ZIP v0.90.1 (servido em `batalha.html`) passaram `check-eletric`, `check-estatisticas`, `check-rodadas`, `check-selecao`, `check-v080`, `check-barn`, `check-deuses`, `check-chama-v3`, `check-dois-jogadores` e `check-modos`.
- Testes de unidade que já falhavam antes, na mesma linha do commit anterior: `battle_lab`, `live_card_values`, `penxy_arena`, `profile_skills` e `supports`.

# v0.90.0

- `node tests/estatisticas.test.js` (novo):
  - O exemplo da referência confere: derrota com 0 abates e 420 de dano dá desempenho 30, Tier D, aproveitamento RUIM, +35 moedas, +11 XP e −35 troféus.
  - Os Tiers vão de SSS a F e não pioram com mais desempenho.
  - Para todo desempenho de 0 a 100, as recompensas não caem, a vitória rende mais que a derrota, a vitória dá troféus e a derrota tira. Extremos: vitória de 60 a 150 moedas, 25 a 70 XP e +20 a +40 troféus; derrota de 20 a 70 moedas, 5 a 25 XP e −45 a −12 troféus.
  - Mais dano, abates, sobrevivência ou pontos aumentam o desempenho; passar a vez por escolha diminui.
  - Em três séries simuladas, os contadores do motor são inteiros, cada abate creditado é uma queda da equipe adversária, e o resumo da tela traz o nome, os abates, o dano, o placar e as recompensas da fórmula.
  - Ataque inválido não conta e passar a vez por escolha conta. Com dois jogadores, há um resumo para cada.
  - As artes (Penxy, moeda, troféu, 8 Tiers e os recortes) existem. A arena carrega a tela antes da interface e a chama no fim da série, e Continuar leva à comemoração. O ZIP leva a tela e a `vitoria.html`.
- `node scripts/check-estatisticas-browser.js` (novo), com a série encurtada (uma rodada por golpe):
  - **Vitória:** a tela abre na arena em vez de ir direto à comemoração. Mostra VITÓRIA, “Abates: 3” e o dano real do motor, as recompensas da fórmula, o ícone do Tier certo e a arte recortada do Sam. Os sons de entrada, vitória, linhas, moeda, XP, troféu e Tier tocaram. O perfil ficou com 180 + moedas, o XP, os troféus e 1 partida. A arte encosta no canto de baixo à direita, e todos os textos ficam dentro da tela. Continuar abre `vitoria.html` com personagem Sam e adversário 0.
  - **Derrota:** mostra DERROTA, troféus negativos e os botões Jogar de novo e Menu (no ZIP, só Jogar de novo). O perfil que já existia acumulou as recompensas (moedas, XP, troféus e 5 partidas). Jogar de novo fecha a tela e volta à seleção.
  - **Dois jogadores (dados montados):** a tela começa pelo vencedor, Enter pula a entrada, os botões trocam o jogador (VITÓRIA com Penxy e Tier SS, DERROTA com a carta do Cavaleiro e Tier C) e o Tab fica dentro da tela. Com movimento reduzido, tudo aparece pronto, sem nenhuma animação. Com o som desligado, nada toca.
- Atualizados para as chaves v0.90.0 de `battle.js` e `interface.js`: `tests/deuses.test.js`, `tests/v081.test.js` e `tests/v082.test.js`.
- No ZIP v0.90.0 (servido em `batalha.html`) passaram `check-estatisticas`, `check-rodadas`, `check-modos`, `check-sem-banimentos`, `check-selecao`, `check-dois-jogadores`, `check-deuses` e `check-barn`.
- Testes de unidade que já falhavam antes, com a mesma mensagem no commit anterior: `battle_lab`, `live_card_values`, `penxy_arena`, `profile_skills` e `supports`.

# v0.89.2

- `node tests/modos.test.js` (atualizado):
  - O módulo de sons tem os seis sons e não usa arquivos de áudio.
  - Sem um clique ou tecla antes, nada toca.
  - Usa o mudo e o volume das preferências do jogo e libera o áudio no primeiro clique ou tecla.
  - Cada som está ligado ao seu evento na tela.
  - As chaves v0.89.2 estão no HTML, na ordem sons → modos → tela.
- `node scripts/check-modos-browser.js` (atualizado), com o som ligado:
  - Antes do primeiro clique, passar o mouse não toca nada.
  - Depois de um clique fora dos painéis, tocaram, nesta ordem: passar, foco, tique da caixa, caixa duas vezes (marcar e desmarcar), troca e escolher. O contexto de áudio está rodando.
  - O sinal chega à saída: pico de cerca de 0,1 ao passar e 0,29 ao escolher.
- `node scripts/check-modos-browser.js` (atualizado), com o som desligado: nada toca.
- Os três sons de escolher, tocados um por vez no navegador, chegam à saída: pico de 0,25 no 1 Jogador, 0,24 no Coop e 0,25 no VS.
- No ZIP v0.89.2, `check-modos`, `check-sem-banimentos` e `check-selecao` passaram.
- `check-dois-jogadores` deu tempo esgotado uma vez na batalha dos times separados, depois da tela de modos. Em seguida passou duas vezes seguidas. Essa falha intermitente já tinha aparecido antes desta versão.
- Uma prévia dos 12 sons foi gravada com o mesmo código (OfflineAudioContext). Os níveis de pico relativos ficaram: passar 0,35, foco 0,18, caixa 0,19 a 0,20, troca 0,11 e escolher 0,87 a 0,89.

# v0.89.1

- `node tests/modos.test.js` (atualizado):
  - Não há mais mascotes (`ESPIAS`, `.espia` e as animações deles saíram).
  - Os cinco extras têm lugar nos três painéis, cada um em uma vaga válida e sem repetição.
  - O corte das artes fica escondido em todas as posições: a base fica pelo menos 12 px (na medida da referência) abaixo do painel; o corte da direita fica além da borda inclinada na altura onde começa; os espelhados ficam além da borda esquerda. As vagas da esquerda recebem os extras espelhados, a Petra esmaece o lado esquerdo e o Chama flutua inteiro dentro do painel.
  - No markup, só os cinco personagens da referência começam em cena, e o markup continua sem sorteio.
- `node scripts/check-modos-browser.js` (atualizado):
  - Com o sorteio desligado, os personagens da referência estão em cena e as 33 artes carregam (céu, fundos, personagens e os extras guardados nas vagas).
  - Troca no 1 Jogador: aos 320 ms, o Mike está saindo e o Unicorn entrando, com 12 estrelinhas; ao fim, só o Unicorn fica em cena.
  - O personagem de pedra entra espelhado na vaga do demônio roxo, o Chama flutua na vaga do Sam, e `null` devolve todos.
  - Sorteio com as esperas encurtadas: em 9 s entraram 4 ou 5 extras diferentes, em 13 a 20 trocas, nunca mais de dois em cena e nunca o mesmo duas vezes; o painel com o mouse em cima não trocou.
  - Com movimento reduzido: não há trocas sozinhas, e uma troca pedida acontece na hora.
  - Passou duas vezes seguidas.
- Conferido por captura de tela: cada extra em todas as vagas (corte escondido, espelhamento à esquerda e esmaecido da Petra) e quadros da troca congelados.
- `node scripts/check-arena-original.js` falha num clique depois de “reiniciar quatro séries”, igual na v0.87.0 (falha antiga, não causada por esta versão). `scripts/check-menu-only-browser.js` precisa do pacote `pngjs`, que não está instalado aqui.

# v0.89.0

- `node tests/modos.test.js`:
  - Os três painéis têm os modos, os títulos e os subtítulos da referência; cada forma é um paralelogramo inclinado dentro da referência, e um painel não invade o outro.
  - Os personagens de cada painel estão certos, todas as artes existem em `assets/modos-v089/` e os cinco mascotes respondem a um painel.
  - O markup tem três botões com nome acessível, o diálogo com título, a caixa “Pular banimentos” (desmarcada por padrão e marcada quando pedido) e a face recortada; ele sai igual a cada chamada.
  - A seleção usa a tela nova, a CSS tem as animações e o modo de movimento reduzido, as regras antigas saíram, as chaves v0.89.0 estão no HTML e o ZIP leva a tela.
- `node scripts/check-modos-browser.js`:
  - Em 1600 × 900: os títulos e subtítulos aparecem, as 15 artes carregam, há cinco mascotes e a tela ocupa o palco. As animações de espera estão rodando (respiração, balanço, céu, estrelas).
  - Com o mouse no Coop, esse painel sobe, os outros escurecem (brightness 0,7), o Unicorn sobe e o Eletric desce. Fora dos painéis, o foco some.
  - O canto do retângulo fora do paralelogramo não é painel (por `elementFromPoint`); o centro e o canto de baixo são.
  - As setas passam o foco e dão a volta, sem o retângulo de foco do navegador.
  - “Pular banimentos” marca. O clique em 1 Jogador muda o estado na hora (modo solo, sem banidos, vez de escolha), com clarão e 18 estrelas. A tela sai sozinha e a seleção aparece.
  - Em 1280 × 720 com movimento reduzido: o palco escala e não há animações. Enter no painel em foco escolhe o modo separados, e a tela some na hora.
  - Nenhum erro no console e nenhuma requisição falha.
- `scripts/check-dois-jogadores-browser.js` foi atualizado para os títulos novos dos painéis.
- `scripts/check-sem-banimentos-browser.js` passa com a caixa nova: o campo invisível da caixa fica por cima do quadrado desenhado, que não intercepta o clique.
- Conferido por captura de tela, lado a lado com a referência: os painéis em espera, o foco, a escolha e a tela em 1280 × 720.
- `tests/v081.test.js` foi atualizado com as chaves novas.
- `scripts/check-perspectiva-browser.js` ficou mais estável. A primeira medida das filas agora espera a animação de entrada das cartas terminar (a segunda parte do teste já esperava). Antes, ele falhava ao acaso (“cartas de trás são menores”), também na v0.87.0. Depois da correção, passou 4 vezes seguidas.
- Continuam falhando como antes desta versão (falhas antigas, não causadas por ela): `battle_lab`, `live_card_values`, `penxy_arena`, `profile_skills` e `supports`.

# v0.88.0

- `node tests/deuses.test.js`:
  - Seleção: os deuses aparecem como DEUS, ninguém os bane nem escolhe (com e sem banimentos), e não há banimento automático. O sorteio rápido da batalha também não escolhe deuses.
  - Fragmentos: chegam um por carta de apoio entregue, só para a equipe do jogador. Com os 3, a partida espera a escolha (passar a vez é recusado).
  - Invocação do Zeneerian: entra como `blue-4` com 999/100/7, controlado pelo bot, e a vez continua com quem estava. Só há uma invocação. Com o deus em campo não aparecem fragmentos.
  - Presença: tira exatamente 100 de cada um dos 4 oponentes, sem defesas e com o golpe marcado como Presença.
  - O deus continua na rodada seguinte restaurado (999). Quando cai, os 3 fragmentos voltam ao vazio e ele sai da equipe na rodada seguinte.
  - Zédia: 999 de vida, sem ataque e sem velocidade, fora da fila. O VIVA! deixa o aliado com 1 PV. Katana com 6 e Magnum não a eliminam. Dano comum a derruba, e os fragmentos voltam ao vazio.
  - Com chance zero, nenhum fragmento.
  - Arena: scripts e chaves novas, 5ª posição da fila e artes dos deuses e do fragmento.
- `node scripts/check-sem-banimentos-browser.js` (atualizado): com “Pular banimentos”, Zeneerian e Zédia aparecem como deuses, ninguém é banido e o registro não lista banidos.
- `node scripts/check-deuses-browser.js`:
  - Zeneerian: a bandeja aparece no meio, embaixo, com 2/3. O 3º fragmento chega com a carta de apoio (o efeito toca na carta da bandeja) e abre a escolha centralizada com os dois deuses. A escolha não tem botão de fechar e o Esc não a descarta. A invocação recebe os 3 fragmentos da bandeja. A carta entra na posição 4 da fila com a aura, e a bandeja mostra “Zeneerian em campo”. Na vez dele, a Presença recebe os 4 oponentes e o registro mostra o golpe.
  - Zédia: a invocação abençoa os 3 aliados, exceto Sarck. A auréola fica nos aliados certos, a carta entra na posição 4 e fica fora da fila. O registro diz “Zédia foi invocada”. Com os aliados a 1 PV, o primeiro golpe fatal dispara o VIVA! e ninguém protegido cai.
  - Nenhum erro no console nos dois casos.
- Conferido por captura de tela: a bandeja com 2/3 e 3/3, a janela de escolha com as duas cartas impressas, as invocações, a Presença com −100 nos quatro oponentes e as auréolas da Zédia.
- `tests/selecao.test.js`, `tests/sem_banimentos.test.js`, `tests/cartas_virgens.test.js` e `tests/sheriff.test.js` foram atualizados para os deuses fora da seleção. `tests/v081.test.js`, `tests/v082.test.js` e `tests/v086.test.js` foram atualizados com as chaves novas.
- Continuam falhando como antes desta versão (falhas antigas, não causadas por ela): `battle_lab`, `live_card_values`, `penxy_arena`, `profile_skills` e `supports`.

# v0.87.0

- `node tests/barn.test.js`: atributos impressos do Barn (330 de vida, 120 de ataque, velocidade 3, fôlego 6) e a descrição nova; hipnotizar não dá dano; na vez seguinte do Barn o hipnotizado perde exatamente 120 (também contra redução de dano) e o registro mostra o dano; trocar de alvo acorda o antigo e o novo passa a sofrer o dano; desfazer encerra o dano; Barn petrificado não causa dano; o golpe vem marcado como hipnose para a interface.
- `node scripts/check-barn-browser.js`: hipnotizar pela habilidade roda o efeito com os ganchos da arena e deixa os estados na camada da arte do alvo; na vez seguinte do Barn o efeito de dano mostra 120 e a vida cai 120; desfazer acorda o alvo e limpa os estados; nenhum erro no console.
- `tests/v081.test.js`, `tests/v082.test.js`, `tests/v083.test.js` e `tests/v086.test.js` com as chaves novas.

# v0.86.0

- `node tests/v086.test.js`: a queimadura usa a camada própria com a silhueta da moldura, posicionada pela moldura pintada; acender, apagar, pulso e remoção usam essa camada; o desgaste da Petra continua na arte; chaves novas.
- `node scripts/check-chama-v3-browser.js`: além das conferências da v0.85.0, a camada do fogo coincide com a moldura da carta (menos de 2 px de diferença em posição e tamanho).
- Conferido por captura ampliada: o fogo acompanha a borda da moldura por igual, inclusive as pontas.
- `tests/v081.test.js` e `tests/v083.test.js` com as chaves novas.

# v0.85.0

- `node tests/v083.test.js` (atualizado para a v3.1): ganchos da arena presentes no ataque e no revide, queimadura na camada da arena, 6 turnos na Fire Ball e 3 no revide, chave nova `chama-fogo.js?v=0.85.0` na arena e no laboratório.
- `node scripts/check-chama-v3-browser.js`: Fire Ball com o cut-in e a arte do Chama carregada, −50 e queimadura de 6 turnos na carta; revide de 3 turnos no agressor; pausa congela o golpe sem dano e ele termina ao continuar; nenhum erro no console.
- Conferido por captura de tela: a carta queimando com o fogo macio em toda a borda e o emblema com os turnos.

# v0.84.0

- `node tests/sem_banimentos.test.js`: sem banimentos, a primeira vez é a escolha 1/8 do Líder azul; as oito vezes são escolhas, Zeneerian e Zédia ficam banidos automaticamente (ninguém os escolhe) e saem oito personagens diferentes; funciona com 2 jogadores; sem a opção, começa pelo banimento.
- `node scripts/check-sem-banimentos-browser.js`: a caixa vem desmarcada; marcada, “1 Jogador” começa nas escolhas com as áreas de banidos ocultas; com `?jogadores=1&banimentos=0`, a grade mostra Zeneerian e Zédia banidos, a seleção termina e a batalha começa com oito personagens diferentes, sem os dois e com o personagem escolhido pelo jogador, e o registro mostra “Banidos: Zeneerian, Zédia.”; sem a opção, começa pelo banimento; nenhum erro no console.
- Continuam passando `tests/selecao.test.js`, `tests/dois_jogadores.test.js`, `tests/v081.test.js` e `tests/v082.test.js` (chaves atualizadas).

# v0.83.0

- `node tests/v083.test.js`: a v3 mantém os ganchos da arena (pausa e cancelamento no ataque e no revide, medida pela arte da carta, queimadura na camada da arena com `acumular`, `queimar.remover`, cut-in com a arte informada); Fire Ball queima 6 turnos e o revide 3; chaves novas no HTML e no laboratório.
- `node scripts/check-chama-v3-browser.js`, na arena:
  - Fire Ball: o cut-in recebe a arte do Chama já carregada, o dano entra (−50), o motor marca a queimadura e a carta mostra o fogo com o emblema de turnos;
  - Esquentadinho: atacar o Chama dispara o revide de 3 turnos e o agressor fica queimando;
  - pausa no meio da Fire Ball: o golpe fica congelado 3,5 s sem dano; ao continuar, termina e o dano entra;
  - nenhum erro no console.
- Conferido por captura de tela: faixa “FIRE BALL! · Queima 6 turnos” com o rosto do Chama e o fogo em contorno de nanquim na carta queimando.
- `check-profile-effects` continua com a falha antiga na linha 85 (o teste não escolhe a mana do Mago no ataque do Chama).

# v0.82.1

- `node tests/v082.test.js`: lista de mapas (Cristais e Caverna), sorteio pelos dois lados, `?mapa=` fixa e valor inválido cai no sorteio; a caverna some fora do mapa dela; a série chama o sorteio.
- `node scripts/check-cenario-browser.js`: com `?mapa=caverna`, as mesmas conferências da v0.82.0; com `?mapa=cristais`, a batalha fica sem a caverna e com o fundo de cristais; sem `?mapa=`, 40 sorteios trazem os dois mapas e iniciar a série sorteia uma vez; nenhum erro no console.

# v0.82.0

- `node tests/v082.test.js`: a cena é sempre a mesma (sementes fixas), tem cascata com escamas em loop de 46 px, portal, 46 brasas e 6 gotas, sem números inválidos nem SMIL; piso com lajes e rejunte de lava, ainda com a animação do piso; chaves novas no HTML.
- `node scripts/check-cenario-browser.js`, na arena: a cena cobre toda a faixa do céu; as animações da cascata, brasas, gotas, contornos, brilho e piso estão rodando e a cascata se move de fato; as estrelinhas antigas ficam ocultas; com movimento reduzido, tudo para; nenhum erro no console.
- Conferido por captura de tela com as cartas, o placar e o painel: a cena fica atrás de tudo e o portal aparece entre as duas equipes.

# v0.81.0

- `node tests/dois_jogadores.test.js`:
  - seleção: 1 pessoa e 7 bots no modo solo; nos modos de 2, o Jogador 2 fica em `blue-1` (mesmo time) ou `red-2` (times separados), com 6 bots, e a seleção devolve `player2`;
  - o motor recusa o Jogador 2 no mesmo lugar do Jogador 1 ou num lugar inválido;
  - mesmo time: as duas pessoas jogam na própria vez e o assento ativo é a pessoa da vez;
  - times separados: na vez de um bot, o assento ativo é a pessoa da equipe dele e a mão é a dessa equipe; no reset de velocidade, cada equipe recebe a própria carta;
  - 1 jogador: só a equipe azul recebe apoios;
  - uma série inteira nos times separados termina sem erro.
- `node tests/v081.test.js`: estátua da Rayvilin com a arte da carta e tempo limite; proteção de 45 s; chaves novas; interface de 2 jogadores.
- `node scripts/check-dois-jogadores-browser.js`, pela interface:
  - sem modo no endereço, a seleção pergunta o modo (3 opções) e espera; times separados mostra “Jogador 2” na equipe vermelha;
  - times separados: a seleção mostra “VEZ DO JOGADOR 2!”; na batalha há 6 bots e as marcas J1 e J2; o Jogador 1 (azul) e o Jogador 2 (vermelho) jogam cada um na sua vez, com o aviso “VEZ DO JOGADOR N”, a mensagem “Jogador N · sua vez” e o nome no topo;
  - mesmo time por `?jogadores=2&times=mesmo`: as duas pessoas na equipe azul e a vermelha toda de bots;
  - nenhum erro no console.
- Continuam passando: `check-selecao-browser`, `check-v080-browser`, `check-ia-browser`, `check-sheriff-dashow-browser` e `check-v077-browser`. `tests/v073.test.js` foi atualizado para a chave nova da Rayvilin.
- Partidas longas automáticas (3 de até 7 min): neste ambiente sem placa de vídeo, a Estátua roda a cerca de 3 quadros por segundo e leva até ~25 s; não houve travamento sem fim.
- Os testes de unidade continuam passando, menos as falhas antigas (`battle_lab`, `supports`, `live_card_values`, `penxy_arena`, `profile_skills`).

# v0.80.0

- `node tests/v080.test.js`: os três efeitos estão carregados com a chave nova; Mike é a v0.4.0 e mira na moldura; DD-X e Elish têm os ajustes da arena (moldura, cancelamento, dano real por golpe); a divisão do dano dá 45 + 45 e 22 + 22 + 22 + 24.
- `node scripts/check-v080-browser.js`, pela interface:
  - DD-X Fish: 2 golpes que somam o dano real (90);
  - DD-X Cardume pela habilidade: 4 peixes que somam o dano real (90) e o registro do Cardume;
  - Elish Lazer Gun: −100, igual ao dano no alvo, e o retrato mostra 100 de ataque;
  - Elish Def: +100, igual à vida recuperada;
  - Mike v0.4.0: o AK-47 tira vida do alvo;
  - nenhum erro no console em todos os casos.
- Continuam passando: `check-sheriff-dashow-browser`, `check-rayvilin-browser`, `check-v077-browser` e `check-ia-browser`.
- Os testes de unidade continuam passando, menos as falhas antigas (`battle_lab`, `supports`, `live_card_values`, `penxy_arena`, `profile_skills`). `check-profile-effects` falha na mesma linha 85 de antes.

# v0.79.0

- `node tests/dashow_queda.test.js`:
  - Dashow com 10 PV leva o golpe e o WOHS entra (160 PV, Assassin, 130 ATQ, 7 VEL), sem a opção de troca;
  - a segunda queda elimina;
  - com o WOHS em campo, o Dashow volta com a vida da reserva;
  - o I Magnum (execução) também passa a vez para a outra forma.
- Na arena: um bot vermelho derruba o Dashow (10 PV) e a carta vira a do WOHS, continua em campo com 160 PV e o painel mostra “WOHS”, sem erros.
- Os testes de unidade continuam passando, menos as falhas antigas.

# v0.78.0

- `node tests/v078.test.js`:
  - os 5 Destroyers (Endrik, Petra, Mike, P.ULLYS, Striker) recebem +15 com 1 ou 2 no d6 e nada com 3 a 6;
  - Sam, que não é Destroyer, não recebe, e um golpe esquivado também não;
  - taxa de cerca de 1/3 em 1.200 ataques;
  - Linix tira 45% da vida máxima (Petra, sem armadura); a cura da Elish dá 100; Fonior ganha +5 de ataque pela alma;
  - as cartas mostram 45%, 100 e 110, e as descrições estão atualizadas.
- `tests/arena_opening_passives.test.js`: o Oxtail passou a tirar 110.
- Os demais testes de unidade continuam passando; `profile_skills` e `live_card_values` falham nas mesmas linhas da v0.77.0.

# v0.77.0

- `node tests/v077.test.js`:
  - Zuri dormindo não cura (a Elish livre cura);
  - Chama petrificado não recupera mana (o Fonior livre recupera);
  - Penxy atordoada não esquiva e Sam dormindo não dá Parry, com os dados em 1;
  - Z-Zus petrificado não desvia o golpe da Petra, a guitarra do Jonh atordoado não causa dano e a hipnose do Barn petrificado não segura a Petra;
  - Mago sem mana não ataca; 1 de mana dá o ataque padrão (gasta 1); 3 de mana dão +20%; a IA só considera ataques com mana.
- `tests/support_hand.test.js` (reescrito):
  - uma carta por reset, direto na mão;
  - com a mão cheia, nada é entregue e não há pergunta de troca, e o jogo continua;
  - com vaga (carta usada), o próximo reset entrega no lugar dela;
  - com 3 personagens em campo, nada.
- `scripts/check-v077-browser.js` (navegador):
  - na rodada 1, as cartas caídas ficam sem lugar na fila e não há duas cartas visíveis no mesmo lugar;
  - na rodada 2, as quatro voltam com lugares 0–3, sem filtro claro e sem animação parada, inclusive uma carta deixada clara de propósito;
  - a escolha de mana mostra “1 mana”, “2 mana · +10%” e “3 mana · +20%”, e o registro mostra “gastou 1 de mana”.
  - Rodando a v0.76.0, o mesmo teste falha no lugar duplicado das cartas caídas.
- Regressão aprovada: `test:selecao`, `test:perspectiva`, `test:rodadas`, `test:rayvilin`, `test:ia`, `check-arena-music`, `test:sheriff-dashow` e os testes de unidade. No `test:sheriff-dashow`, a etapa do Duelista esperava um bot atacar o Sheriff, mas a IA quase nunca faz isso (evita o risco). Agora o teste manda os bots vermelhos atacarem o Sheriff nessa etapa.
- Falhas anteriores, iguais: `battle_lab`, `supports`, `live_card_values`, `profile_skills` e `penxy_arena` (aleatório).

# Tributo dos Suportes v0.76.0

- `node tests/tributo_suporte.test.js`:
  - +7% da vida máxima no turno par e nada no ímpar;
  - só Zuri, Elish e Unicorn recuperam;
  - o registro mostra os valores (32, 32 e 27);
  - a cura não passa da vida máxima;
  - a ficha usa a constante da regra.
- Na arena, a ficha do Zuri mostra “Tributo · Recupera 7% da própria vida máxima a cada dois turnos corridos.”, sem erros.

# Regras de classe (verificação pedida após a v0.75.0)

- **Assassins não esquivam de Magos** e **Fighters não dão Parry em Destroyers**: as duas regras estão no código (`assassinDodges` e `fighterParries` em `js/penxy/battle.js`) e valem em todos os lugares onde esquiva e Parry acontecem: ataque básico, ataque aéreo, 3000 W, segundo golpe do Draktar, Chute e Cardume.
- `node tests/regras_classes.test.js` (agora no `npm test`): 59 combinações no cenário mais favorável à defesa (todos os dados em 1 e o Assassin com 9 de velocidade contra 1 do Mago):
  - 4 Magos × 6 Assassins, com o WOHS: nenhuma esquiva;
  - Vaglar · preto, cuja vez é sempre automática: a execução do livro não tem esquiva;
  - 5 Destroyers × 7 Fighters: nenhum Parry;
  - 3000 W contra uma equipe só de Assassins e ataque aéreo do P.ULLYS contra Fighters vizinhos: nenhuma defesa.
  - Controles: Penxy esquiva do Sam, cada Fighter dá Parry no Draktar e o Chute segue as duas regras (o teste enxergaria a falha).
- Na arena, pelo botão Atacar e com os dados em 1:
  - Chama → Penxy: sem esquiva; a Fire Ball acerta e queima;
  - Petra → Sam: sem Parry, 500 → 200;
  - Penxy → Sam: Parry (controle).
- O Sheriff (Assassin) não tem esquiva: no lugar dela, o Duelista vale contra qualquer atacante, inclusive Magos.

# IA das batalhas v0.75.0

- `node tests/ia.test.js`: golpe final no último inimigo; elimina a ameaça ao alcance (Petra com 150 PV) em vez de bater no Cavaleiro; Cura Vitalícia com os aliados a 20%; Elish não cura inimigo; não ataca o Sheriff quando há alvo melhor; o Mago gasta só a mana que garante a eliminação (+20%); decidir não muda a partida real nem os dados do jogo; a mesma situação dá a mesma decisão; uma série inteira só com a IA termina.
- Torneio sem navegador (`scripts/ia-torneio.js`, 4 lotes de 50 séries, mesmas equipes com a IA nova de azul e de vermelho):

| Versão da IA | Séries vencidas | Rodadas |
| --- | --- | --- |
| Só o campo depois da jogada (24 simulações) | 57,2% | 56,7% |
| Com antecipação até a próxima vez (8 vezes) | 56,0% | 54,9% |
| + vitória mais cedo vale mais, dados alinhados, custo de passar | 57,2% | 56,8% |
| 32 simulações e antecipação de 14 vezes | 61,1% | 58,4% |
| Final: 24 simulações, 14 vezes, campo imediato com peso 0,4 | 59,6% | 57,6% |

- Contra jogadas aleatórias: a regra anterior vence 68% das séries e a IA nova, 75%. O jogo tem muita sorte nos dados, então a margem possível contra uma regra razoável é pequena.
- Decisão em 10–20 ms no Node. Na arena, a decisão é tomada quando a vez do bot começa, durante a espera de 3,2 s.
- `npm run test:ia` (navegador): três bots seguidos mostram a intenção na mensagem (“Elish · bot da equipe Azul · ataca Petra”) e a jogada registrada é a anunciada; sem erros.
- Regressão aprovada: `test:selecao`, `test:perspectiva`, `test:rodadas`, `test:sheriff-dashow`, `test:rayvilin`, `check-arena-music` (três rodadas seguidas só com bots), `test:sobreposicao` (14 casos, 0,00% pintado por cima) e os testes de unidade. Numa das rodadas do `test:sobreposicao`, a lentidão da Assombração (efeito animado e fraco) ficou só 0,4% visível na hora da foto; repetido, deu 2,7% (a v0.74.0 deu 2,3%).

# WOHS v0.74.0

- `node tests/wohs.test.js`: valores da carta do WOHS (160 PV, 130 ATQ, 7 VEL, fôlego 10, Assassin); o WOHS começa na reserva com 160; a troca põe o WOHS em campo com os valores dele, sem o escudo de −5%, e o Dashow descansa recuperando 15 PV por turno; na volta, o Dashow tem os próprios valores e a vida recuperada; a reserva não passa da vida máxima da carta; o Heart Attack tira 130.
- `npm run test:sheriff-dashow` (navegador): a aura de troca leva à carta do WOHS em campo (arte `wohs.webp`, 7 de velocidade, 130 de ataque e 160 de vida escritos pelo jogo) e o painel do jogador mostra “WOHS”; o Heart Attack tira 130 de Petra (220 → 90).
- Quadros da troca no navegador: a carta que entra na animação já é a do WOHS e a carta em campo só muda no fim; depois, a carta, o painel e o retrato mostram o WOHS, sem erro de página.
- Carta: o fundo onde estavam os números foi reconstruído e a divisa creme/cinza atrás da vida foi redesenhada em linha reta; o contorno é a silhueta comum das cartas virgens.
- Regressão aprovada: `test:selecao`, `test:perspectiva`, `test:sobreposicao`, `test:rodadas`, `test:rayvilin`, `check-arena-music` e os testes de unidade (cartas virgens, Sheriff, efeitos v0.67.0 e v0.72.0, v0.73.0, seleção, velocidade, menu, Striker).
- `check-zzus-browser` falha às vezes na linha 42: Jonh, o primeiro adversário, faz parry com 1 ou 2 no d6, e o teste espera o golpe cheio. É anterior a esta versão (passou 3 de 5 vezes).
- Falhas anteriores, iguais na v0.73.0: `battle_lab`, `supports`, `live_card_values`, `profile_skills` (linha 5) e `penxy_arena` (aleatório).

# Filas alinhadas e Rayvilin v0.73.0

- Linhas-guia sobre o campo (topo, meio e base das molduras de cada fila): na v0.72.0, as linhas dobravam na segunda carta (inclinação da base −0,19 → −0,32 → −0,32 na azul). Agora a inclinação é constante (−0,219 na base e 0,156 no topo da azul; 0,213 e −0,152 na vermelha), e as filas se espelham.
- `node tests/v073.test.js`: lê a geometria do CSS e confere as retas, a escala em progressão (a de trás com 60%), o espelhamento, o centro das cartas da frente na mesma altura, o chão comum e que o CSS bate com `scripts/perspectiva-filas.py`; confere também os ganchos da Rayvilin.
- `npm run test:perspectiva` (navegador) mede as molduras depois que as cartas param de deslizar e confere as mesmas regras; passou 3 vezes seguidas. `npm run test:sobreposicao` passou nos 14 casos com 0,00% pintado sobre as cartas da frente.
- `npm run test:rayvilin` (navegador): Oxtail e Estátua (dado 2) pela interface; o mármore cobre a carta e fica de fora nas margens transparentes (não é um retângulo); o medalhão aparece; com os resgates falhando, a Rayvilin executa a estátua na vez dela e a carta sai de cena sem sobrar mármore; a libertação devolve a carta; uma execução cancelada termina em menos de 2 s sem sobrar camada. Passou 3 vezes.
- Duas partidas com a Rayvilin nas duas equipes e dados sorteados: 7 petrificações, sem erro de página e sem turno travado.
- Regressão aprovada: `test:selecao`, `test:rodadas`, `test:sheriff-dashow`, `check-zzus-browser`, `check-arena-music` e os testes de unidade (seleção, velocidade, cartas virgens, Sheriff, efeitos v0.67.0 e v0.72.0, menu, Striker).
- Falhas anteriores, iguais na v0.72.0: `battle_lab`, `supports`, `live_card_values`, `profile_skills` e `penxy_arena` (este é aleatório e para nas linhas 23 ou 31 nas duas versões).

# Sheriff verde e Dashow × WOHS v0.72.0

- `node tests/sheriff.test.js`: Magnum com 1 e 3 elimina e com 4 e 6 erra; Retaguarda do Mike e imunidade do Zeneerian seguram o tiro; Duelista com 1–3 deixa o ataque acertar e com 4–6 elimina o atacante, também no Cardume do DD-X; o Duelista substitui a esquiva; Zeneerian ignora o Duelista; o bot do Sheriff tem alvo. Rodou 8 vezes seguidas sem falha.
- `node tests/efeitos_v072.test.js`: os dois arquivos estão na arena com os ganchos de cancelamento, pausa e moldura; o resultado mostrado vem do jogo (`op.eliminado`, `fatal`, dano do ensaio).
- `node tests/cartas_virgens.test.js`: 24 cartas virgens; o Sheriff é Assassin, com 190 PV, 5 VEL, 3 de fôlego, ATQ “—”, “| Magnum” impresso e a estrela `sheriff-verde.png`.
- `npm run test:sheriff-dashow` (navegador): I Magnum com 2 elimina Petra e a carta sai de cena; um bot ataca o Sheriff e o Duelista com 5 elimina o atacante sem tirar vida do Sheriff; a aura de troca aparece na vez do Dashow, some ao clicar, não abre o menu da carta e leva ao WOHS (marca `wohs` e “Heart Attack” na carta); o Heart Attack tira 140 de Petra (220 → 80). Passou também com o ZIP extraído.
- Duas partidas com Sheriff e Dashow nas duas equipes, com dados sorteados e o jogador trocando de forma ou atacando: 4 Magnums, 11 Duelistas e 3 trocas, sem erro de página e sem turno travado.
- Regressão aprovada: `test:selecao`, `test:perspectiva`, `test:sobreposicao`, `test:rodadas`, `check-zzus-browser`, `check-arena-music`, `check-scoreboard-browser`, `check-laboratorio-browser` e os testes de unidade da seleção, velocidade (31 personagens), menu, Striker e efeitos v0.67.0.
- Falhas anteriores, iguais na versão v0.71.0 e sem relação: `battle_lab`, `supports`, `live_card_values`, `penxy_arena` e `profile_skills` (unidade); `check-player-panel`, `check-battle`, `check-opponent`, a parte de celular de `check-menu-only`, `check-profile-effects` (linha 85), `check-penxy-browser` (linha 63), `check-supports-browser` (linha 18) e `check-arena-original` (linha 65) (navegador). Todas param no mesmo ponto rodando a v0.71.0.

# Sobreposição v0.71.0

- `npm run test:sobreposicao` passou nos 14 casos, com 0,00% pintado sobre as cartas da frente e a marca visível na parte descoberta (de 2% a 70% da área).
- Antes da correção, o mesmo teste falhou em 8 dos 10 casos iniciais, com 2,4% a 13,1% de pintura sobre a carta da frente.
- Regressão aprovada: `test:perspectiva`, `test:rodadas`, `check-zzus-browser`, `check-arena-music` e os testes de unidade das cartas, efeitos, seleção, menu e Striker. Duas partidas só com bots e personagens com marcas rodaram sem erro de página.

# Perspectiva v0.70.0

- `npm run test:perspectiva` confere:
  - as quatro profundidades de cada equipe, com cartas de trás menores, mais altas e atrás, e a fila avançando para o centro;
  - a equipe vermelha mais distante e o clique no centro de uma carta de trás selecionando essa carta;
  - o avanço das demais quando a carta da frente cai;
  - os apoios em zigue-zague sem cobrir a vida da carta da frente e o contador “1/3”.
- `npm run test:selecao`, `test:rodadas`, `scripts/check-arena-music.js` e `scripts/check-zzus-browser.js` passam com o novo campo.
- `check-arena-original.js` voltou a parar no mesmo ponto anterior a esta versão. Antes da área de clique no formato da carta, a carta de trás ficava inacessível.
- Falhas anteriores e sem relação: `check-supports-browser.js` (valor de cura) e os testes de efeitos de Penxy e perfis.

# Estrelas v0.69.0

- Grade de conferência: estrela impressa em cada carta lado a lado com a estrela usada. Todas combinam, inclusive as de Nully, Stally e Dashow, que estavam trocadas.
- `node tests/cartas_virgens.test.js` confere que todo personagem com carta tem estrela própria e os arquivos de Nully, Stally, Dashow, Unicorn, Sam, Eletric, Petra e Zeneerian.
- No navegador, o botão de habilidade mostra as estrelas novas de Nully (Corte Preciso), Unicorn (Estrela Celeste) e Sam (Mega Combo), sem erros.

# Rodadas v0.68.0

`npm run test:rodadas` confere o placar da rodada sem janela, a contagem 3-2-1 com a rodada ainda encerrada, a pausa com o Registro aberto, o “LUTE!” com a rodada 2 ativa, a equipe com vida cheia e o cancelamento ao reiniciar. `scripts/check-arena-music.js` passa com três rodadas seguidas sem clique e com a tela de vitória no fim.

# Efeitos v0.67.0

- `node tests/efeitos_v067.test.js`: confere a esquiva automática de Penxy contra Sam, registrada como defesa, o Lazer Descharge com os valores atuais de Dashow e os ganchos de cancelamento, pausa e moldura nos três arquivos.
- Partidas guiadas no Chromium, sem erros de página:
  - Dashow ataca com o laser, o Daztirry atingido desperta a Adrenalina Oni, ataca com o Espeto do Medo e vira pó;
  - Dashow troca para Player 2 e volta, e a regeneração mostra os PV recuperados na reserva;
  - Sam ataca Penxy e a esquiva do Assassin é exibida.
- Continuam as falhas anteriores e sem relação com esta versão em `npm test` (battle_lab, supports, live_card_values, penxy_arena e profile_skills).

# Cartas virgens v0.66.1

`node tests/cartas_virgens.test.js` também confere PV, ATQ, VEL e fôlego escritos em oito cartas da partida contra o catálogo atual. Dashow Only aparece com fôlego “—” e Daztirry sem Rank.

# Cartas virgens v0.66.0

- `node tests/cartas_virgens.test.js`: 23 faces, classe de cada carta pelo losango, escudos de −5% e −20%, molde da moldura (`path`, `layoutBox`, `svgPath`) e existência das estrelas e dos ícones. `tests/striker_profile.test.js` passou a conferir a carta virgem, sem retângulos sobre a arte.
- Revisão visual das 23 cartas em grade: valores dentro do losango, da gota, do escudo e da área de texto, sem recortes ([imagem](previews/cartas-virgens-v0.66.0.png)). Auras de Mike e Cavaleiro, marcas de Draktar e Vaglar e a mente de Penxy conferidas em campo ([arena](previews/arena-v0.66.0.png)).
- `npm run test:selecao` e `scripts/check-menu-only-browser.js` (computador) aprovados com as novas cartas e ícones.
- Uma partida longa só com bots registrou uma vez um raio negativo em `arc` no canvas. O erro não se repetiu em três novas partidas nem passa pelas linhas alteradas; fica anotado para acompanhar.
- Continuam as falhas anteriores e sem relação com esta versão: battle_lab, supports, live_card_values, penxy_arena (depende do sorteio) e profile_skills em `npm test`, e os testes de efeitos de `npm run test:arena`.

# Recarregamento v0.65.0

`npm run test:selecao` confere a recarga na abertura da arena (arte, dica e fade até a seleção), antes da batalha (dica de um personagem da partida e fim do fade), ao reiniciar (a seleção só começa depois do fade) e ao sair pelo link (fade, página seguinte coberta e marca da sessão consumida). `scripts/check-menu-only-browser.js` (computador) passa com o fade do Play e da volta ao menu, mantendo a abertura obrigatória. O pacote extraído `arena-original-v0.65.0.zip` foi aprovado no mesmo teste.

[Imagem da recarga](previews/recarregamento-v0.65.0.png)

# Seleção v0.64.1

`npm run test:selecao` também confere a marca do bot que está pensando, os dois balões, a DICA do Líder na sua vez e o destaque final das equipes. O pacote `arena-original-v0.64.1.zip` foi extraído e aprovado no mesmo teste.

[Imagem da seleção](previews/selecao-v0.64.1.png)

# Seleção v0.64.0

Revisão em 30/11/2026 (America/Sao_Paulo), com Node.js e Chromium.

- `node tests/selecao.test.js`: ordem dos 16 turnos, validação das ações, preferência dos bots, sorteio por tempo esgotado e 50 seleções completas entregues à arena (posições, controle do jogador, banidos fora de campo e registro).
- `npm run test:selecao`: banir e escolher pela interface, BANNED/ESCOLHIDO, início da batalha com as equipes escolhidas e a trilha da arena, reinício com nova seleção, tempo esgotado com início automático, celular deitado com toque e atalho `?selecao=lista`. Também aprovado no pacote extraído `arena-original-v0.64.0.zip`.
- `scripts/check-menu-only-browser.js` (computador): Play por mouse e teclado abre a seleção com ← Menu, conclui a escolha e entra na batalha.
- Falhas anteriores a esta versão e sem relação com a seleção continuam em battle_lab, supports, live_card_values, penxy_arena e profile_skills (`npm test`), e nos testes de efeitos de `npm run test:arena`, por valores de regras revisados depois que esses testes foram escritos.

[Imagem da seleção](previews/selecao-v0.64.0.png)

# Arena Penxy v0.59.0

O pacote extraído foi aberto em Chromium, com efeitos ativos e com movimento reduzido. O fluxo conferido inclui escolher Penxy, entrar e sair da mente, bloquear o ataque a um terceiro personagem, eliminar o rival e reiniciar como Nully para testar a katana. O teste do modelo também cobre um duelo em que o alvo sobrevive, a alternância de turnos e a remoção de −1 VEL ao sair. A entrada pelo Play e o retorno ao menu foram exercitados por mouse e teclado.

[Imagem da partida](previews/arena-penxy-v0.59.0.png)

# Validação da arena v0.56.0

O modelo da série é idêntico ao arquivo js/lab/battle.js do ZIP enviado. O teste de navegador do pacote extraído cobre seleção duplicada, oito cartas, três modos, ataque de 25, consulta pela fila e pausa. As cartas mostram a vida do modelo da partida.

[Captura da arena](previews/arena-original-v0.56.0.png)

# Validação — v0.55.0

Revisão em 19/11/2026 (America/Sao_Paulo), com Node.js e Chromium.

- `npm test`: modelo, recursos originais e regras anteriores aprovados. Nova cobertura das 32 cartas, vida zero, cura limitada, multiplicador com bônus único, efeito preservado após trocar o apoio, consumo e restauração de rodada. A apresentação não altera o estado da batalha.
- `npm run test:battle`: série completa aprovada, comparando os números das oito artes com o estado após as ações e na próxima rodada. Carta ampliada também mostra a vida atual. Hierarquia, apoios, pontuação, teclado, tempo de bot, pausa, exportação e reinício preservados.
- `npm run test:supports`: prévia e integração aprovadas. Nully mostra 130 na carta, na inspeção e no painel com Na Moleira; após atacar, volta a 80 e a vida de Penxy passa de 500 a 370. Cura, escudo e Papakill mantêm seus testes anteriores.
- Revisão visual das 32 artes: encaixes próprios para números e multiplicadores, com a fonte original e as cores do fundo. Arquivos PNG preservados. Campo e carta ampliada usam a mesma proporção da arte.
- Regressão do celular aprovada: sem a camada nova; geometria do painel, apoios, fila e placar preservada. O modelo anterior mantém seus resultados.



[Arena 4×4](ARENA_4X4.md) · [Cartas e valores](CARTAS_KIT.md)
