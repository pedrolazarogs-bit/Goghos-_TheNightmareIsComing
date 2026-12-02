# Desenvolvimento

Esta edição contém a abertura, o menu inicial, os módulos de apresentação e o laboratório separado em laboratorio.html.

1. Rode `npm test` antes de alterar telas.
2. Mantenha o código de apresentação em `js/ui/`, os estilos em `css/` e a versão em `js/config.js`.
3. Preserve a abertura obrigatória e a espera por tecla ou toque na apresentação. A música deve continuar da apresentação para o menu sem reiniciar.
4. Na v0.54.0, o usuário autorizou conectar somente o Play do computador à arena 4×4. Ele abre batalha.html?from=menu após a abertura obrigatória; a arena oferece retorno ao menu. Os demais ícones continuam decorativos e o celular mantém o comportamento anterior. O sistema de favorito foi removido na v0.42.0: não recrie seletor, troca ou preferência salva sem novo pedido. O menu não modifica progresso.
5. Use `npm run dev` para testar e `npm run test:browser` para a validação com Playwright e Chromium, quando disponíveis.

O aplicativo não possui dependências de terceiros para execução. `tests/fixtures/presentation-assets.json` registra os hashes dos recursos preservados na redução para o menu. Não altere esse registro apenas para acomodar mudanças acidentais nas artes ou nos áudios.

## Celular preservado

Por solicitação do usuário a partir da v0.40.1, não altere o visual nem o comportamento da versão de celular sem uma nova instrução explícita. As mudanças de pivô e animação ficam em `desktop_character.js` e `desktop_character.css`, ativadas apenas no computador com ponteiro preciso. Verificações de regressão do celular são permitidas.

## Entregas por versão

No computador, preserve o tamanho e o enquadramento aprovados na v0.40.0. Não amplie as artes para esconder seus cortes, nem aplique zoom nas animações. O acabamento das extremidades fica na máscara de transparência exclusiva de computador; a entrada deve terminar em repouso.

A cada atualização, revise os controles afetados e incremente a versão em `package.json` e `G.CONFIG.version` (`js/config.js`). Registre as mudanças em `docs/HISTORICO.md`, atualize o README e execute as validações pertinentes. Publique cada versão com uma tag Git `vX.Y.Z` e forneça o link do ZIP dessa tag para teste.

## Laboratório e entregas duplas

Experimente novas mecânicas no laboratório independente antes de integrá-las ao jogo. Não conecte módulos de teste ao menu ou ao progresso real sem pedido explícito. Valores fictícios devem ser identificados. Cada atualização deve fornecer dois downloads com a mesma versão: a parte alterada pronta para testar isoladamente e o projeto completo. Use scripts/package-laboratorio.py para empacotar o laboratório e execute npm run test:lab ao alterar suas interações.

A arena 4×4 é um experimento independente em batalha.html. Ao alterá-la, execute npm run test:battle e gere sua prévia com npm run package:battle. Não atribua habilidades pessoais ou efeitos de itens/apoios sem definição do usuário. As regras de teste estão em docs/ARENA_4X4.md.

Na arena, o jogador escolhe e controla somente um personagem. Os três aliados e os quatro adversários são bots; a eliminação do jogador não transfere o controle. A partir da v0.81.0 há o modo de 2 jogadores locais (pedido do autor): cada pessoa controla um personagem, no mesmo time (Jogador 2 em `blue-1`) ou em times separados (Jogador 2 em `red-2`), e os outros seis lugares continuam bots. O motor guarda as pessoas em `state.humans`; `state.playerId` é o assento ativo (a pessoa da vez ou, na vez de um bot, a pessoa da equipe dele) e a mão de apoios mostrada é a da equipe desse assento. A habilidade principal usa a estrela original recebida, fixa junto ao painel do jogador e com informações abertas somente por clique.

Use apenas ícones e ilustrações fornecidos pelo usuário. Quando uma arte estiver faltando, marque seu lugar com uma silhueta aproximada e “?”, indicando qual arquivo falta. Essas marcações foram explicitamente solicitadas; não crie uma ilustração definitiva para substituí-las. Mantenha docs/ARTES_PENDENTES.md atualizado.

O kit de 32 cartas da v0.47.0 fica em assets/characters-v047/ e js/lab/characters.js. Preserve os PNGs originais e seus hashes. O usuário autorizou vida e dano impressos, inclusive multiplicadores; os efeitos especiais e de classe aguardam regras. Ataque “—” é null, não um valor arbitrário. Consulte docs/CARTAS_KIT.md antes de alterar atributos.

O painel da v0.48.0 usa os PNGs originais em assets/player-panel-v048/. Preserve seus hashes. O componente js/ui/player_panel.js é compartilhado por batalha.html e painel.html; execute npm run test:panel e gere npm run package:panel ao alterá-lo. Fôlego vem do losango das cartas e é somente exibido: consumo e recuperação aguardam regras do usuário. Os controles de painel.html são uma simulação isolada.

O placar original da v0.49.0 fica em assets/scoreboard-v049/. Preserve os bytes do PNG: o enquadramento das margens transparentes é feito em css/scoreboard.css. js/ui/scoreboard.js só apresenta valores; a pontuação e o tempo continuam vindo do modelo da batalha. Execute npm run test:scoreboard e gere npm run package:scoreboard ao alterar o componente ou sua prévia placar.html. A composição anterior da arena de celular fica em .legacy-scoreboard e deve ser preservada.

As 18 faixas CC da fila de turnos ficam em assets/turn-order-v050/. Preserve os PNGs originais e os hashes do manifesto. Os caminhos queueArt em js/lab/characters.js só apresentam a faixa: não substituem a carta nem o retrato do painel. Enquadre somente as margens transparentes por CSS e mantenha a composição anterior de celular. Consulte docs/FAIXAS_PERSONAGENS.md para a correspondência das variantes.

Os apoios da v0.51.0 usam os 19 PNGs originais em assets/supports-v051/; preserve os hashes. O usuário confirmou um uso por carta em toda a série, apenas na vez do jogador, sem gastar o ataque. Quatro efeitos claros estão ativos; as outras seis regras continuam pendentes em js/lab/supports.js e docs/APOIOS.md. Não recarregue cartas usadas entre rodadas. A partir da v0.52.0, o usuário determinou um apoio novo por reset completo da hierarquia de velocidade: cada cópia tem um uso. Na v0.53.0, o usuário limitou a mão a três e pediu recebimento discreto: entrada automática com vaga ou carta usada; com mão cheia, escolha de substituição exata ou descarte da nova carta. Não crie reserva de excedentes nem abra modal automático. O próximo turno aguarda uma única oferta até a decisão. Preserve efeitos já ativados ao trocar sua carta, sem duplicar o efeito; a troca só existe para a nova oferta. A prévia apoios.html compartilha o modelo e a UI com a arena, mas seus ajustes manuais de vida e turno ficam somente em supports_preview.js. Execute npm run test:supports e npm run package:supports ao alterar esta parte. O HUD novo e a preparação na arena são exclusivos de computador.

A hierarquia de computador usa speed de js/lab/characters.js, transcrito do pico superior das cartas. Ordem decrescente, eliminados ignorados, empates por prioridade de equipe alternada por rodada e posição. Sarck tem velocidade null e aguarda regra especial do usuário: mantenha-o consultável e fora das equipes desse modo. O modo anterior do celular usa speedOrder:false. Preserve a cobertura em tests/speed_cycles.test.js e nunca conceda apoio por renderização, abertura de diálogo ou início de rodada.

Na v0.55.0, `card_values.js` sobrepõe vida e ataque atuais nas artes somente nas sessões de computador. Preserve os encaixes das 32 cartas, a proporção com os PNGs e os arquivos originais. Use `attackPower` do modelo para o dano com bônus; não altere baseAtk/atk para apresentar apoios. Fôlego e velocidade não ganham regras novas. Verifique campo, inspeção ampliada, retrato sem ilustração isolada, CardTouch, cura, zero, multiplicadores, consumo e próxima rodada; celular continua sem a camada.

## Camada visual da arena (v0.63.0)

O acabamento da arena de computador fica em `css/arena-theme.css`, carregado por último em arena-batalha.html. Ajuste ali cores, molduras, tipografia e animações, sem alterar regras, posições de acerto das cartas ou os efeitos enviados. Animações contínuas de botões clicáveis devem usar brilho ou sombra, não deslocamento, para não atrasar cliques. Cada animação nova precisa respeitar `.reduced` e `prefers-reduced-motion`. O script em `js/penxy/interface.js` só expõe estados para o CSS: `data-phase` no body, `data-tone` na mensagem, `data-team` na ficha e `--turn-left` no contador.

## Perspectiva do campo (v0.70.0)

A disposição das cartas fica em `css/arena-perspectiva.css`, carregado depois de `arena-theme.css`. `renderTeam` grava `data-depth` com a ordem entre as cartas vivas, e o CSS dá a cada profundidade posição, largura, altura e camada. Mantenha a proporção 0,6 do botão: auras e áreas de clique usam porcentagem dessa caixa. Não escale as cartas com `transform` para criar profundidade; use largura e altura, para os efeitos medirem a carta corretamente. O botão não recebe o ponteiro; quem recebe é `.card-hit`, recortado na moldura.

Desde a v0.73.0, as posições e tamanhos de cada profundidade saem de `scripts/perspectiva-filas.py` (horizonte comum, ponto de fuga por fila, escala 1/(1+i·K)). Não edite essas linhas à mão: mude os números do script e rode `python3 scripts/perspectiva-filas.py --gravar`. `tests/v073.test.js` e `npm run test:perspectiva` conferem que as filas continuam em linha reta e espelhadas.

Efeitos desenhados numa camada global que pertencem a uma carta (marcas, auras, selos) devem ficar atrás das cartas da frente. Nos módulos com lista de itens, defina `owner` no item, e o laço de quadros chama `GoghosCardShape.behind`. Em laços próprios, chame `behind(g, carta)` dentro de `save()`/`restore()`. Posicione selos com `GoghosCardShape.freeSide(carta)`. Execute `npm run test:sobreposicao` ao criar ou alterar uma marca.

## Efeitos recebidos (v0.67.0)

Ao integrar um arquivo de efeitos enviado, mantenha a API original. Acrescente só os ganchos da arena: o motor de cena (`rodar`) recebe as opções e para com `signal`/`encerrar`, espera com `pausado`; posições na arte usam a caixa da moldura (`caixa(el)` com `GoghosCardShape`); clones de carta continuam usando a caixa do botão. Os números exibidos pelos efeitos vêm do jogo (`dano`, `hp`, `turnos`), nunca dos valores padrão dos arquivos.

## IA das batalhas (v0.75.0)

As decisões dos bots ficam em `js/penxy/ia.js`, que só usa a API das regras (`attackTarget`, `options`, `attack`, `useSkill`, `pass`, `resolveHits`). Ao criar uma habilidade nova, ela entra sozinha nas opções simuladas; se o efeito dela não aparece na vida, na ameaça ou nos estados das cartas, acrescente o peso em `SKILL_BONUS` ou um estado em `worth`. Rode `node tests/ia.test.js` e, para medir a força, `npm run test:ia-torneio` (a IA nova deve continuar acima de 55% das séries contra a regra anterior).

## Resultado real nos efeitos (v0.72.0)

Quando um efeito precisa saber o desfecho antes do impacto (quem é eliminado, se o golpe é fatal, o dano exato), use `rehearse(run)` em `js/penxy/interface.js`: o ataque roda numa cópia da partida guardando os sorteios do d6, e o ataque de verdade reutiliza os mesmos sorteios com `plan.replay`. Não adivinhe o resultado pelo dado sozinho: Retaguarda, imunidade, proteção e imortalidade mudam o desfecho. Dados mostrados pelo efeito (Magnum, Duelista) saem de `prepareMagnum`/`prepareDuel` e são repassados ao modelo. Execute `npm run test:sheriff-dashow` ao mexer no Sheriff ou no Dashow.

## Cartas virgens, molde e ícones (v0.66.0)

As cartas virgens ficam em `assets/cartas-virgens-v066/` e são ligadas em `faces` de `js/penxy/profiles.js`. Os valores são escritos em `ArenaArt.card` (ramo `profile.face`) com a fonte German Beauty; não volte a tapar números impressos com retângulos. Para atualizar um ataque em campo, use `ArenaArt.setAttack`. A classe segue o losango inferior da carta. Efeitos que contornam cartas devem usar `GoghosCardShape` (`bounds`, `path`, `layoutBox`, `svgPath`) em vez da caixa do botão, que inclui a faixa de vida. As estrelas de habilidade ficam em `assets/icones-v066/habilidades/<habilidade>.png` e são escolhidas por `GoghosAbilityIcons.forCard`. Execute `node tests/cartas_virgens.test.js` ao mexer nessas partes.

## Tela de recarregamento (v0.65.0)

`js/ui/recarregamento.js` e `css/recarregamento.css` mostram a arte de `assets/recarregamento-v065/` entre telas, com fade. Carregue o script como primeiro elemento do `<body>`: `data-inicio="sempre"` cobre a página desde o início (arena), e `data-inicio="continuar"` só cobre quando a página anterior saiu por `GoghosRecarga.ir(url)` (menu). Links com `data-recarga` saem com fade. Use `mostrar()`, `carregar(urls)` e `ocultar()` para trocas dentro da mesma página. Não altere os bytes da arte: a faixa de dica viva cobre a faixa impressa. As dicas precisam seguir as fichas atuais. Nos testes, `window.GOGHOS_RECARGA_TESTE={minimo:ms}` muda o tempo mínimo na tela.

## Seleção antes da batalha (v0.64.0)

A tela de banimento e escolha segue a referência enviada pelo autor e abre antes de cada série em arena-batalha.html. O modelo fica em `js/selecao/modelo.js`, sem DOM. A tela fica em `js/selecao/tela.js` e o estilo em `css/selecao.css`, com palco de 1600 × 900. São oito participantes, o jogador e Bot1–Bot7, em duas equipes de quatro; a posição 0 de cada equipe é o Líder. Os ids da seleção (`red-0`…`blue-3`) viram os ids das cartas na batalha. O Líder não tem regra de combate; não invente uma sem pedido.

Use somente as faixas CC e as cartas recebidas. O cenário de ruínas ainda está pendente e é marcado com “? CENÁRIO DA SELEÇÃO” (docs/ARTES_PENDENTES.md). Execute `node tests/selecao.test.js` e `npm run test:selecao` ao alterar esta parte. Os testes podem acelerar os bots com `window.GOGHOS_SELECAO_TESTE={pensar:ms,turno:ms}` via addInitScript. Os testes de efeitos que montam equipes fixas usam `?selecao=lista`, que mantém a lista antiga; não ligue esse atalho a nenhum botão do jogo.
