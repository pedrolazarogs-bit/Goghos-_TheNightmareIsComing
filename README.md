# GOGHOS — The Nightmare Is Coming

**v1.12.1 — Revisão geral: personagens enquadrados nas molduras**

Revisão do enquadramento dos personagens em cada moldura do jogo, seguindo regras de retrato (olhos perto do terço de cima, pouco espaço acima da cabeça em recortes fechados, queixo sempre dentro e o rosto longe das bordas):
- **Painel do jogador (canto da arena):** antes, todos usavam a mesma janela da carta. Por isso alguns rostos ficavam na borda (Striker, Jonh, Linix, Elish, Dabby Edy, Zeneerian) e a janela mostrava pedaços da moldura da carta: o losango do topo, o cristal da direita, a faixa creme e a estrela embaixo. Agora **cada arte tem a própria janela**, sempre dentro da área limpa da carta, com o rosto centrado.
- **Stally e Rayyb** (sem carta virgem): o recorte usa o tamanho real de cada imagem. A conta antiga servia só para a carta de 1536 × 2048 e acertava a Stally por acaso.
- **WOHS e Cavaleiro ULTRA:** quando a carta troca em campo, a janela segue a carta nova.
- **Fila de vez (próximo, vez atual, último ataque):**
  - A arte inteira do **Dabby Edy** e as cartas dos deuses (**Zeneerian** e **Zédia**) vazavam da caixa da fila.
  - As cartas sem faixa (Striker, Vaglar, Linix, Draktar, Rayyb, Dashow Only, P.ULLYS, Eletric, Endrik, Stally, Petra, DD-X, Cavaleiro, WOHS) mostravam a moldura, os ícones e até os números impressos (Rayyb "90 / 240", Stally "90"). Agora mostram **o rosto no meio da cunha** e a **estrela da habilidade** à esquerda, como nas faixas.
- **Fichas conferidas:** vida, ataque, golpes, velocidade, fôlego, nomes dos ataques e textos das habilidades batem entre o combate, a Loja/DECK e as cartas. Nenhum número de personagem mudou.

**v1.12.0 — Dabby Edy jogável no Multiplayer local**

**Dabby Edy** agora pode ser escolhido nos modos **2 Jogadores Coop** e **2 Jogadores VS**, pelas pessoas e pelos bots. Ele usa a ficha e a carta do autor: Suporte, **350 PV**, **50 de ataque (1 Pin)**, velocidade **7** e fôlego **1**.
- **VODU (passivo):** no começo da rodada ele crava o alfinete vodu num oponente. Quem joga escolhe na tela ("VODU · Dabby Edy crava o alfinete em quem?"); o bot escolhe o rival com mais vida.
- **80% de todo o dano** que o Dabby recebe vai para o marcado, e ele sofre o resto. A linha do alfinete leva o dano até o marcado na arena.
- **Quando o marcado morre** (pelo alfinete ou por qualquer golpe), o alfinete solta e o Dabby escolhe na hora um novo oponente. Com o Dabby fora, o alfinete sai do marcado.
- **No 1 Jogador e no Desafio** ele continua na grade com o selo **EM BREVE** ("por enquanto só no Multiplayer local"). Na Loja e no DECK continua **Em breve**, sem preço e sem compra.

**v1.11.1 — Cartas de apoio de cada jogador no Multiplayer local**

**Apoios no 2 Jogadores Coop.** Antes, as duas pessoas da mesma equipe dividiam **uma só mão** de apoios (um pack de 3 cartas). Agora **cada jogador tem a própria mão**, com o deck de 3 cartas que montou na seleção depois de travar o personagem. A carga, o uso e o intervalo entre apoios contam separados para cada um. Na arena, a mão mostrada é a de quem está jogando, e a etiqueta diz de quem é: **"APOIOS · JOGADOR 1"** ou **"APOIOS · JOGADOR 2"**. No **2 Jogadores VS**, cada equipe já tinha a própria mão, e ela continua sendo a do jogador daquela equipe. O 1 Jogador e os bots não mudaram.

**v1.11.0 — Multiplayer local livre e amistoso; apoios carregam +2 turnos**

**Multiplayer local.** Os modos **2 Jogadores Coop** e **2 Jogadores VS** agora têm **todos os personagens livres**, para os dois jogadores e para os bots, mesmo os que a conta ainda não liberou. Na tela de modos, os dois painéis trazem o selo **"Todos livres · sem pontos"**. A série é **amistosa** e **sempre Casual** (o Coop deixou de ter Ranked):
- **Ninguém ganha nem perde pontos:** a conta de quem joga não muda (troféus, pontos de Ranked, XP do Passe e missões), e os bots da partida também não recebem nada.
- **Sem séries de fundo:** a série local não entra no placar, então os outros bots não jogam séries de fundo por causa dela.
- **Fim da série:** a tela mostra **AMISTOSO** no lugar das recompensas. O Tier, o aproveitamento e o MVP/SVP continuam aparecendo.

O 1 Jogador e o Desafio Zeneerian não mudaram.

**Carga dos apoios +2.** Todas as cartas de apoio do deck carregam **2 turnos corridos a mais**:

| Raridade | Antes | Agora |
|---|---|---|
| Comum | 3 | **5** |
| Rara | 5 | **7** |
| Épica | 7 | **9** |
| Lendária | 10 | **12** |

O resto da regra é igual:
- A carga não zera entre as rodadas.
- Depois de usada, a carta recomeça do zero.
- A Lendária vale 1 vez por partida.
- A carga para com 3 ou menos personagens em campo.

O selo da carta, a tela DECK e a dica da tela de carregamento já mostram os números novos.

**v1.10.0 — Efeitos novos do DD-X e Dabby Edy "Em breve"**

**DD-X.** Os efeitos do DD-X agora usam o arquivo novo do autor (`js/penxy/ddx-efeitos.js`), que substitui o `ddx-fx.js` na arena. O antigo continua no repositório. **Fish:** os braços saem dos ombros da carta com um peixe em cada mão, com close do olhar e o letreiro "FISH ATK 75 × 2". **Cardume:** a lua crescente aparece, os **quatro braços** batem e o cardume gira em redemoinho (70 × 4). **Dano:** ao levar um golpe, o DD-X balança como gelatina e espirra gosma lima. **Derrota:** o disco voador amassado desce, abduz a carta e vai embora. Cada peixada mostra o **dano real** do golpe, e o golpe esquivado ou bloqueado no Parry vira só um respingo, sem número. Os números do jogo não mudaram: 530 de vida, Fish 75 × 2 e Cardume 70 × 4, iguais aos da referência.

**Dabby Edy (Em breve).** Personagem novo, ainda **não jogável**. Aparece com o selo **EM BREVE**:
- **Seleção:** depois dos 31 personagens. Ao apontar, mostra a ficha; não dá para escolher.
- **Loja (Personagens) e DECK:** a ficha mostra 350 de vida, ataque 1 Pin de 50, velocidade 7, fôlego 1, Suporte e a passiva **VODU**. A ficha traz também a história, a dica e a dificuldade.

Ele **não tem preço nem botão de compra**, não sai nos Boosters e não conta na coleção. A passiva (80% do dano redirecionado) e os efeitos (`js/penxy/dabby-efeitos.js`) ficam guardados para quando ele for liberado. As artes novas estão em `assets/em-breve-v1100/`.

**v1.9.0 — Prêmio do pódio no fim da temporada**

**Quem ganha.** Quando a temporada termina (o Passe da Temporada 1 dura 15 dias), o **Ranking congela** como estava, na mesma ordem da tela (troféus), e os **três primeiros** ganham um prêmio. Vale para quem joga e para os bots, que também disputam:

| Lugar | Moedas | Booster grátis | Exclusivos |
|---|---|---|---|
| 1º Campeão | **15.000** | Ultimate Booster (Épico a Secreto) | título "Campeão · Temporada 1" e Moldura do Campeão (Secretos) |
| 2º Vice-campeão | **10.000** | Premium Booster (Raro a Lendário) | título "Vice-campeão · Temporada 1" e Moldura de Prata (Lendários) |
| 3º lugar | **7.000** | Premium Booster (Raro a Lendário) | título "3º lugar · Temporada 1" e Moldura de Bronze (Míticos) |

Os valores são de balanceamento meu (estão em `E.PODIO`, em `js/ui/economia.js`) e valem até o autor mandar uma tabela. Para comparar: uma série rende cerca de 60 moedas, e a trilha grátis inteira do Passe dá 1.600. O Booster grátis só traz personagem que a conta ainda não tem; se a coleção dele estiver completa, vem o preço do Booster em moedas. Título e moldura não estão à venda.

**No jogo.** No Ranking, o botão da temporada mostra o prazo ("termina em 14d 6h") e abre os prêmios dos três lugares. Cada degrau do pódio mostra a etiqueta do prêmio ("15 mil + Ultimate"). Quando a temporada termina, o menu acende o aviso **"!"** no botão Ranked. Ao abrir o Ranking, o **pódio final** aparece sozinho, com quem ficou em cada lugar. Quem está no pódio toca em **"Resgatar prêmio"** e vê a revelação: medalha, moedas contando, o personagem do Booster grátis, o título e a moldura, com o botão **"Equipar título e moldura"**. O prêmio só pode ser resgatado uma vez. Os bots do pódio recebem o deles na hora, e isso fica no histórico da conta de cada um. Séries jogadas depois do fim não mudam o pódio final.

**v1.8.1 — Efeitos de habilidade ajustados à carta (Jonh principalmente)**

**Jonh.** Os efeitos do Jonh agora medem a **moldura pintada da carta**, e não o botão inteiro com a faixa de vida. A guitarra tem o tamanho da carta: na mão do Jonh ela mede cerca de **40% da altura da carta** e, ao bater ou cravar, **metade da carta alvo**. Antes media uns 204 px numa carta de 200 px, maior que a própria carta. Ao levantar para a guitarrada, ela fica mais em pé e não sai da tela. **Rebelde:** a guitarra cravada fica **dentro da moldura do alvo** e aponta para o lado livre, longe da carta da frente. A aura roxa **contorna a silhueta da carta**, e as rachaduras e brasas ficam dentro dela. As cartas da frente cobrem o efeito, como nos outros. O selo **-65%** fica na borda livre da carta. Impactos, ondas de som, o crânio da derrota e as chamas ficam do tamanho da carta, e as chamas seguem a silhueta. Os fantasmas da guitarrada e a falha do dano agora usam a arte da carta (antes não apareciam na arena).

**Outros efeitos.** A cura padrão (Bandeide e as outras) sobe a luz **dentro da silhueta da carta** e atrás das cartas da frente. Dez efeitos que ainda mediam o botão inteiro passam a medir a moldura: Zuri, laser da Petra, Eletric, Linix, Sam, Striker, Fonior, P.ULLYS, Parry e o susto do Sarck. Assim, miras, garras, raios e marcas ficam centrados na carta. Nenhum número de combate mudou.

**v1.8.0 — Booster ULTRA e todos os boosters numa página só da Loja**

**Booster ULTRA.** A Loja tem um booster novo, o **Booster ULTRA** (4.500 moedas, o mesmo preço do Premium). Ele dá uma **carta ULTRA que a conta ainda não tem**, sem repetir, e esgota quando a coleção ULTRA está completa (hoje, 1 carta: **Cavaleiro ULTRA**, 1220 de vida, 100 de ataque, velocidade 3). Dá para ganhar a carta **sem ter o personagem**: ela entra na coleção **bloqueada** ("Na coleção · bloqueada: libere o Cavaleiro para usar") e tem o botão "Ver Cavaleiro", que abre o personagem na aba Personagens. Quando o personagem é liberado, a carta fica pronta.

**Modo ULTRA só com a carta.** Na partida, o Modo ULTRA do Cavaleiro só aparece para quem tem **a carta Cavaleiro ULTRA e o Cavaleiro**: o jogador e cada bot (pela coleção do bot). Sem a carta, tocar na habilidade mostra "Modo ULTRA bloqueado: falta a carta Cavaleiro ULTRA (Booster ULTRA na Loja)." e o Fragmento Primordial não é gasto. Um Cavaleiro trazido pelo Recruta usa a coleção de quem recrutou. Os bots só compram o Booster ULTRA quando já têm o personagem.

**Uma aba de Boosters com rolagem.** Os boosters de Personagens, de Apoio e ULTRA ficam **numa aba só, "Boosters"**, numa página com rolagem dividida em três seções (Personagens, Apoio e ULTRA). Os atalhos "Ir para" no topo levam direto a cada seção e acendem conforme a rolagem; cada atalho tem o próprio aviso de pacote esperando. As abas Personagens e Cosméticos continuam separadas. Os links antigos (`pacotes.html?aba=apoio`) abrem a aba Boosters já na seção Apoio. A tela DECK mostra as cartas ULTRA ("1 / 1 · 1 bloqueada"), o estado da carta na ficha do personagem e o Booster ULTRA esperando revelação.

**Correção.** A Loja inteira podia subir 36 px ao clicar perto da borda (o palco rolava sozinho); agora ela fica no lugar.

**v1.7.5 — Com 3 personagens ou menos em campo, os apoios param de carregar**

**Carga parada.** Quando sobram **3 personagens ou menos vivos no campo inteiro** (as duas equipes somadas), as cartas de apoio **param de carregar**: as que estão carregando e as que recarregam depois de usadas, do jogador e dos bots. As que já estão carregadas continuam prontas para usar. Se o campo voltar a ter mais de 3 (Recruta, deus invocado ou a rodada seguinte), a carga continua de onde parou. Na mão, as cartas paradas ficam cinzas, com o selo de carga em vermelho e o sinal de pausa; tocar nelas mostra "Carga parada: 3 personagens ou menos em campo". O registro da partida anota quando a carga para e quando volta.

**v1.7.4 — Recruta traz qualquer personagem liberado, mesmo repetido**

**Recruta.** O Recruta traz um personagem aleatório entre **todos os liberados na conta de quem usa**: a do jogador ou, no caso de um bot com a própria mão, a dele. Ele **pode repetir** quem já está na partida, então uma conta só com Mike, Stally e Elish recruta um deles mesmo com os três em campo. Ficam de fora só os deuses e os banidos da partida. A descrição da carta diz isso. Se não houver ninguém (coleção toda banida), a mão mostra o motivo.

**v1.7.3 — O Recruta explica por que não pode ser usado**

**Recruta.** Desde a v1.7.0, o Recruta só traz personagens **da sua coleção** que **ainda não estão em campo** (nem banidos). Numa conta com poucos personagens (por exemplo, só os iniciais Mike, Stally e Elish), os bots do Casual costumam escolher os mesmos, e aí não sobra ninguém para recrutar. Antes, ao tocar na carta, a mão só repetia a descrição; agora ela diz o motivo: "Recruta: todos os 3 personagens da sua coleção (Mike, Elish, Stally) já estão em campo ou banidos. Libere mais personagens para ter quem recrutar." Também avisa quando a equipe já recrutou um aliado na rodada. Os outros avisos continuam: carga (Lendária: 10 turnos corridos), 1 vez por partida e a vez da sua equipe. A regra não mudou.

**v1.7.2 — Carta ULTRA do Cavaleiro: 100 de ataque, velocidade 3 e +15 de ataque a cada 200 PV perdidos**

**Carta ULTRA.** Quando o Cavaleiro entra no **Modo ULTRA**, a carta troca para a **arte ULTRA do autor** (`assets/ultra-v172/cavaleiro-ultra.webp`) com os números dela: **100 de ataque**, **1220 de vida máxima**, fôlego **0** e escudo **"-"**. A velocidade fica **3**: a arte enviada imprime 2, mas o autor corrigiu para 3, e a carta mostra 3. A fila da rodada se reorganiza na hora com a velocidade nova. No fim da rodada a carta volta ao Cavaleiro normal (130 de ataque, velocidade 2, 720 de vida).

**+15 de ataque a cada 200 PV perdidos.** No ULTRA, cada 200 PV abaixo dos 1220 dão **+15 de ataque** (1020 → 115, 820 → 130, 620 → 145…). O ganho não volta atrás: uma cura não tira o ataque já ganho. Se o Cavaleiro já entra ferido, os 200 PV que faltam contam na hora (com 400 PV ele entra com 900 de 1220 e 115 de ataque). Cada ganho aparece no registro ("Cavaleiro · ULTRA · 400 PV perdidos: +15 de ataque (115 → 130)") e numa **animação de aumento de ataque** no estilo da carta ULTRA: o número do ataque brilha em dourado e sobe contando, a linha da Scalibur acende, anéis e faíscas de quatro pontas, gotas de tinta e o carimbo "+15 ATK!" com o contorno roxo e o dourado da arte, com um som de lâmina sendo afiada (`js/penxy/cavaleiro-forca.js`). Com movimento reduzido, a animação fica curta e sem faíscas, anéis nem gotas (o carimbo e a contagem continuam).

**v1.7.1 — Cada bot com os próprios apoios**

**Apoios dos bots.** Os bots da sua equipe agora têm **as próprias cartas de apoio** (o deck de 3 cartas da conta de cada bot, no máximo 1 Lendária) e usam na vez deles quando precisam: Bandeide num aliado ferido, Escudo Volátil quando estão com pouca vida, Na Moleira antes de atacar, Papakill num rival com menos de 40 PV e assim por diante. A sua mão continua só sua: os bots nunca gastam as suas cartas. Para a partida ficar justa, cada bot adversário também tem a própria mão (antes, a equipe de bots dividia o deck do Líder). As cartas de cada bot carregam por turnos corridos como as suas (Comum 3, Rara 5, Épica 7, Lendária 10); cada mão tem o próprio intervalo entre apoios, então o uso de um bot não trava o seu. O Recruta de cada bot traz só personagens da coleção dele. O registro da partida mostra o deck de cada bot e o anúncio diz quem usou ("Mike usou Bandeide · +70 PV em Elish").

**v1.7.0 — Deck de apoio na seleção, Recruta da coleção, Cardume 1 por rodada, stun em turnos corridos e Modo ULTRA do Cavaleiro (em teste)**

**Deck de apoio escolhido na hora.** Logo depois de escolher o personagem, o jogador vê **toda a coleção de cartas de apoio**, com as 3 do deck da conta **já marcadas** (selo com a ordem e a etiqueta "Do deck"). Dá para trocar uma, duas ou as três: clicar numa marcada tira, clicar em outra põe (no máximo 3 e só 1 Lendária; uma Lendária nova troca a antiga). "Confirmar deck" fecha a escolha; se o tempo acabar, vale o que estiver marcado, completado pelo deck da conta. O deck escolhido vale só para essa partida (o deck salvo na tela DECK não muda). Os bots usam o próprio deck sozinhos. O passo só aparece quando existe alguma carta fora do deck para trocar.

**Recruta só da coleção.** A carta **Recruta** só traz personagens que o dono do deck já liberou: a coleção da conta do jogador ou, na equipe dos bots, a do Líder.

**DD-X · Cardume 1 vez por rodada.** Os quatro peixes de 70 do Cardume agora podem ser usados **uma vez a cada rodada**.

**Stally · stun em turnos corridos.** O atordoamento da **Voadora** dura **3 turnos corridos** (qualquer vez da fila conta, a partir do turno seguinte ao da Voadora), não mais 3 vezes do próprio alvo. Quem tiver a vez nesse meio perde a vez; as estrelinhas somem uma a cada turno corrido.

**Modo ULTRA do Cavaleiro (em teste).** Com os efeitos do autor (`js/penxy/cavaleiro-efeitos.js`): na vez do Cavaleiro, com pelo menos 1 Fragmento Primordial na equipe, a habilidade oferece o **Modo ULTRA**. O fragmento sai da bandeja e entra na carta, a armadura estoura (**sem a redução de 70%**) e a vida sobe **500** (720 → 1220 de vida máxima), até o fim da rodada. A ação não gasta a vez. No ULTRA a carta fica com a aura e o selo ULTRA e o ataque vira a Scalibur do autor (a espada descendo sobre o alvo), com o dano real. Os bots também usam.

**v1.6.0 — Boosters de apoio mais caros, Passe de 15 dias e missões por tempo**

**Boosters de apoio.** O **Booster de Apoio** passa de 150 para **300 moedas** (o primeiro continua grátis) e o **Booster Brilhante** de 400 para **800**. As chances ficaram mais proporcionais à raridade, com cada raridade saindo de 2 a 3 vezes menos que a de baixo: Apoio **Comum 60%, Rara 27%, Épica 10%, Lendária 3%** (antes 45/35/16/4); Brilhante **Épica 90%, Lendária 10%** (antes 85/15). O monte da arena usa os mesmos pesos.

**Passe de 15 dias.** O Passe da Temporada 1 agora tem **contagem de 15 dias**, mostrada abaixo das moedas na tela do Passe ("Termina em 14 d 23 h"). Os 15 dias contam a partir do primeiro acesso da conta à temporada. Quando a contagem acaba, o Passe não ganha mais XP, não paga missões e não vende o Premium. O que já foi alcançado continua podendo ser resgatado.

**Missões de moedas: 3 a cada 2 horas.** A cada janela de 2 horas saem **3 missões** sorteadas. A que completa paga na hora e fica marcada como concluída: **nenhuma outra entra no lugar** até a janela virar e chegar um lote novo de 3. A aba Missões mostra "Novas em …". As recompensas vão de **15 a 100 moedas**, conforme a dificuldade: Jogue 1 série 15; Jogue 2 séries, Faça 3 abates e Cause 1.500 de dano 30; Vença 1 série 35; MVP ou SVP e Tier A 50; Jogue 4 séries 60; Faça 8 abates e Cause 4.000 de dano 70; Vença 3 séries 100.

**Missões do Passe: +3 a cada 5 horas.** Além das 8 missões da temporada, **a cada 5 horas entram 3 missões novas do Passe**, sorteadas entre 8 (de 40 a 90 XP do Passe). Elas contam só as séries jogadas dentro da janela. Se uma delas ficar completa e não for resgatada até a janela virar, o XP é pago sozinho.

**v1.5.0 — Cartas de apoio carregam com o tempo**

**Carga.** As 3 cartas do seu **deck de apoios** já começam na mão de apoios da batalha: ninguém escolhe apoio na seleção de personagens (o passo do apoio inicial e a gema da vaga saíram). As cartas começam **descarregadas** e carregam **1 a cada turno corrido** (cada vez que a fila anda): **Comum 3**, **Rara 5**, **Épica 7** e **Lendária 10**. A carga **não zera de uma rodada para a outra**. Depois de usada, a carta volta a carregar do zero; a **Lendária continua valendo 1 vez por partida**. Na mão, a carta descarregada fica apagada de baixo para cima e um selo mostra quantos turnos corridos faltam; o contador "Apoios prontos" mostra quantas estão carregadas. A equipe dos bots também começa com o deck do Líder dela na mão.

**v1.4.1 — Postura do Fighter: no máximo 3 Parry seguidos**

**Postura.** O Fighter agora dá **no máximo 3 Parry seguidos**. No golpe seguinte a **postura quebra**: ele não rola o d6 e **sofre o dano**, e a arena avisa "Postura quebrada". Depois a contagem zera e ele **volta a tentar o Parry** normalmente. Um Parry que falha no d6 também zera a sequência. A contagem vale por rodada, e o Destroyer continua ignorando o Parry (sem mexer na sequência).

**v1.4.0 — Stally (Voadora) e Rayyb (Soninho) pelas referências do autor**

**Stally.** A Stally ganhou a **carta nova** enviada pelo autor: **530 de vida**, **90 de ataque (Kick)**, **3 de velocidade**, fôlego 4 e **escudo de Parry 4**. O ataque comum vira o **combo de três chutes** do autor, com o dano real. A **Voadora** agora rola o **d6 antes do golpe**: com **1 ou 2** ela acerta, causa **ataque + 80** (170) e **atordoa o alvo por 3 vezes dele**; de **3 a 6** ela **erra** (sem dano e sem atordoamento). O dado 3D do efeito mostra o mesmo número do jogo, as **estrelinhas de tontura com o contador** ficam na arte do alvo e, a cada vez que ele perde, uma estrelinha vai embora; na terceira, ele se recupera e volta a jogar na vez seguinte.

**Rayyb.** O **Soninho** vale **1 vez por rodada**: a lua sobe, a areia cai e o **"Zzz"** fica na arte do alvo. Na vez do adormecido, o **dado de acordar** rola na tela: com **1 ou 2** ele acorda e joga; senão, ronca e perde a vez. O ataque comum é a **Sleeping Pill** do autor (a pílula estoura em gás com o dano real, sem fazer dormir). A Rayyb segue a carta impressa: 240 de vida, 90 de ataque e 5 de velocidade.

**v1.3.0 — Deck de apoios: 3 cartas escolhidas no DECK**

**Deck de apoios.** As cartas de apoio agora são escolhidas antes, no **DECK → Cartas de apoio**. Embaixo da ficha fica **"Seu deck"**, com **3 vagas**: escolha 3 das cartas que você tem. Para trocar, clique numa carta fora do deck e depois na que sai (ou o contrário); as cartas que podem entrar piscam. O deck aceita **no máximo 1 Lendária**: com uma Lendária no deck, outra só entra no lugar dela. Na partida, **só as 3 cartas do deck** saem no monte. **Cada carta vale 1 vez por rodada** (volta na rodada seguinte) e **a Lendária vale 1 vez por partida**. Se o monte sortear uma carta que já está na mão ou que já foi usada, a equipe não recebe carta nova naquele reset (a chance do Fragmento Primordial não muda). O apoio inicial da seleção também sai do deck. Os bots montam o deck deles com a mesma regra; numa equipe só de bots vale o deck do Líder. Contas antigas ganham o deck sozinhas: o apoio preferido primeiro, depois as cartas mais raras do monte antigo (1 Lendária só).

**v1.2.1 — Ranked liberado com 1.200 troféus**

**Ranked com 1.200 troféus.** O Ranked agora libera com **1.200 troféus** (antes, mais de 1.750) e os mesmos **7 personagens**. A tela de modos, o DECK e o Ranking mostram o novo número.

**v1.2.0 — Ranks do Ranked: Madeira, Ferro, Prata, Ouro, Rubi, Daly Master 1 e Daly Master 2**

**Ranks do Ranked.** O Ranked agora tem **7 ranks** com emblemas próprios do jogo (contorno preto grosso, cores chapadas, brilho branco e a pedra da Dalycoin): **Madeira** (0), **Ferro** (150), **Prata** (350), **Ouro** (600), **Rubi** (900), **Daly Master 1** (1.300) e **Daly Master 2** (1.800 pontos de Ranked). Os quatro primeiros são moedas; o Rubi ganha moldura de ouro e espinhos; os Daly Master ganham asas.

**Pontos de Ranked.** Só a série Ranked mexe nos pontos: vitória **+30** (MVP **+35**), derrota **−20** (SVP **−15**). Os pontos nunca ficam negativos, e o rank sobe ou cai com eles. Os bots também ganham e perdem pontos nas séries Ranked deles. (Valores de balanceamento, não de tabela do autor.)

**Onde aparece.** No **Ranking** (coluna Rank em cada linha, e o seu emblema ao lado do título abre a escada dos 7 ranks com o seu progresso), na **escolha do modo** (o botão Ranked mostra o seu emblema e os pontos), no **fim da série Ranked** (pontos ganhos ou perdidos, com "Subiu para…" ou "Caiu para…") e no **DECK**, aba Inventário. Só no computador; o celular não muda.

**v1.1.1 — Moedas por missões aleatórias, Casual com 2 vitórias e Menu direto do fim da partida**

**Moedas pelas missões.** A série não dá mais moedas. Você tem sempre **3 missões aleatórias** (no Passe, aba Missões, em cima): jogar 2 ou 4 séries, vencer 1 ou 3, fazer 3 ou 8 abates, causar 1.500 ou 4.000 de dano, ser MVP ou SVP, terminar com Tier A ou melhor. Cada uma vale de 40 a 100 moedas, paga sozinha ao fim da série que a completa e dá lugar a outra sorteada. A tela de estatísticas mostra as moedas das missões da série e qual missão fechou (ou a mais perto de fechar). Os bots também ganham moedas só por missões.

**Casual com 2 vitórias.** No Casual, a primeira equipe com **2 vitórias** vence a série. O Ranked continua com 3, e o desafio de Zeneerian continua 1 contra 3.

**Menu direto.** O botão **Menu** do fim da partida (estatísticas ou comemoração) leva direto ao menu, sem repetir a abertura. Abrir o jogo continua passando pela abertura.

**v1.1.0 — Passe da Temporada 1 (Unicorn), menu repaginado e tabela de troféus do autor**

**Passe da Temporada 1 — Sonho de Unicórnio.** No computador, o botão **S1** do menu abre o Passe: 30 níveis numa trilha horizontal, com a fileira **Premium** em cima e a **Grátis** embaixo. O XP de cada partida sobe o Passe (80 XP por nível), e as 8 missões dão XP extra. O **Premium custa 2.400 moedas** e entrega a **Unicorn na hora**, com títulos, molduras, cartas de apoio e moedas pela trilha. A trilha Grátis tem 1.600 moedas, um título, uma moldura e três cartas. Os cosméticos do Passe são exclusivos, e o que você já tem vira moedas.

**Unicorn só pelo Passe.** A Unicorn continua Rara, mas não é vendida na Loja, não cai nos Boosters e os bots não a compram: só sai pelo Passe Premium.

**Troféus pela tabela do autor.** Cada série dá ou tira troféus conforme o patamar: Iniciante (0–149) +30/−2, Lutador (150–299) +28/−10, Habilidoso (300–599) +24/−18, Pro (600–1199) +18/−24, Mestre (1200–2399) +10/−28 e Intocável (2400+) +2/−30. O **MVP** (melhor da equipe vencedora) ganha 15% a mais; o **SVP** (melhor da equipe derrotada) perde 5% a menos; o **Ranked** vale 35% a mais no ganho e na perda. A tela de estatísticas mostra o patamar e o selo MVP ou SVP.

**Menu repaginado (computador).** Perfil com avatar, nível e barra de XP; troféus com o patamar; o S1 com a placa do Passe e o nível; o atalho novo **Personagens** (abre o DECK na coleção); avisos de recompensas e Boosters pendentes; painel do personagem com novo brilho e um filete de arco-íris. No celular, o menu continua como antes.

**Recomeço.** Ao abrir a v1.0.0 pela primeira vez, a progressão volta ao zero uma única vez: 0 moedas, 0 troféus, os personagens **Mike, Stally e Elish** e as cartas de apoio **Bandeide e Na Moleira**. Som, movimento e apelido continuam como estavam. O reset não se repete ao recarregar nem nas próximas atualizações.

**Loja (menu principal).** O botão Loja do menu abre quatro abas: **Personagens** (compra direta pela raridade: Comum 700, Raro 1.500, Épico 3.500, Mítico 6.500, Lendário 12.500 e Secreto 30.000 moedas), **Boosters de personagens** (Basic 1.000, Premium 4.500 e Ultimate 10.000, com as chances de cada raridade na vitrine), **Boosters de apoio** (Booster de Apoio 150, o primeiro grátis, e Brilhante 400) e **Cosméticos** (títulos e molduras do perfil). Os Boosters de personagem abrem com o mesmo ritual dos Boosters de apoio e só trazem personagens que você ainda não tem. Cada compra confere o saldo e nunca cobra duas vezes, mesmo com clique duplo ou duas abas. O atalho da Loja saiu da tela de modos.

**DECK.** O botão Deck do menu mostra a coleção inteira em quatro abas: **Personagens** (liberados e bloqueados, com raridade, classe, vida, ataque, velocidade, habilidade e tributos, filtros e ordem), **Cartas de apoio** (o deck de 3 cartas da partida, no máximo 1 Lendária, e o apoio inicial preferido, que precisa estar no deck; desde a v1.3.0), **Cosméticos** (equipar e desequipar) e **Inventário** (moedas, XP, troféus, partidas, requisitos do Ranked, Boosters esperando e o histórico da conta).

**Casual e Ranked.** Na tela de modos, **Casual** vale sempre e não tem banimentos. **Ranked** fica à vista com cadeado e o progresso até você ter **1.200 troféus e 7 personagens** (desde a v1.2.1). No Ranked, só os dois Líderes banem, 2 cada, sem repetir. Os Líderes bots banem pensando nas coleções e nas classes dos rivais. A regra também é conferida ao começar a partida. Na seleção, os personagens que você não tem aparecem com cadeado e não podem ser escolhidos; só as 3 cartas de apoio do seu deck entram no jogo (v1.3.0).

**Moedas e troféus.** Desde a v1.1.1, as moedas vêm das missões aleatórias (acima), não da série. O XP continua pelo desempenho. Os troféus seguem a tabela do autor (v1.1.0, acima); o Casual não tem mais teto.

**Bots com conta própria.** Os 20 bots do Ranking têm conta salva, como a sua: moedas, troféus, vitórias, derrotas, personagens e apoios. Começam do zero, jogam, ganham moedas e compram personagens e Boosters como uma pessoa faria. Um bot experiente escolhe, bane e joga melhor; a vida, o dano e os dados são os mesmos para todos.

**Esquiva e Parry no golpe.** A esquiva do Assassin voltou com a animação dela, no instante em que o golpe chega, e o Parry do Fighter também. O golpe esquivado ou defendido não faz a carta tremer nem mostra dano. Em ataques com vários golpes, cada golpe tem a própria esquiva ou Parry. O Destroyer continua ignorando o Parry, e a vez só passa quando a animação termina.

**v0.99.13 — Ranking e Loja de Boosters refeitos no estilo do jogo; revisão da atualização v0.99.12**

**Ranking.** O botão Ranking da tela de modos abre um pódio com os três primeiros (coroa no 1º, troféus contando), a lista completa com Tier, troféus, vitórias, derrotas e aproveitamento, e o seu painel: posição, Tier, a barra até o próximo Tier e o **apelido**, editável no lápis (até 16 letras). Sem apelido, você aparece como "Jogador" ("Jogador 1" e "Jogador 2" com duas pessoas). Os 20 bots têm apelido, um personagem favorito e um retrospecto próprio; nas vagas de bot da seleção, cada série sorteia quais deles jogam, e as plaquinhas mostram os troféus de cada um. Cada série solo conta uma vez só no placar.

**Loja de Boosters.** O botão Loja abre a vitrine com dois pacotes: o **Booster de Apoio** (100 moedas, qualquer raridade; o primeiro é grátis) e o **Booster Brilhante** (250 moedas, só cartas Épicas ou Lendárias). Cada vitrine mostra as chances de cada raridade e o motivo quando não dá para comprar. Abrir é um ritual: você rasga o pacote (clique ou arraste), a carta sobe, carrega o brilho nas raridades altas, gira e se revela com faíscas da cor da raridade (confete na Lendária), e depois voa para o lugar dela na coleção com o selo NOVA!. Você começa com Bandeide, Na Moleira e Escudo Volátil; só os apoios desbloqueados aparecem na escolha do apoio inicial. Se a página fechar no meio da abertura, a carta é revelada na próxima visita, sem cobrar de novo. A loja também abre sozinha em `pacotes.html`.

**Revisão da v0.99.12.** A atualização trouxe o Jonh (guitarra: 30 na hora e 30 por turno), cartas novas de Barn, Nully e Jonh, cinco apoios novos (Brisa, Sortudo, Uma mãozinha, Última chance e Recruta), deuses que duram só a rodada e só podem ser invocados uma vez por série, marcas e Assombração escolhidas por quem joga, bots comprando cartas do monte e mudanças de atributos (Nully, Draktar, Dashow, Barn, DD-X, Jonh e Endrik). Corrigido nesta versão: o bot do Vaglar marcava Tanks, o Oni e Zédia, que a Escrita Mortal não elimina; o dano do Corte Preciso podia sair errado quando a função era chamada pelo índice; o registro de duas pessoas dizia "Jogador" em vez de "Jogador 1"; "VEZ DE JOGADOR" virou "VEZ DO JOGADOR"; um apelido pessoal fixo no código; `pacotes.html` apontava para uma página que só existe no ZIP; e o botão "Guardar na coleção" perdia o clique nos primeiros instantes.

**v0.99.6 — Endrik: Metal Shark, Devorador e a barbatana, com os efeitos do autor**

**Endrik com os efeitos do autor.** No ataque (Metal Shark), o tubarão de metal sai da carta do Endrik, nada pelo ar, morde o alvo e dispara o canhão da boca; o número da mordida é o dano real (250, menos escudos e defesas). Enquanto o Endrik está vivo, uma barbatana circula na água em volta da carta dele, com o selo do Devorador, avisando que a passiva está armada. Quando ele cai (Devorador), o tubarão vai atrás de quem o derrotou: o d6 aparece em 3D com o mesmo número que o jogo tirou, e com 1 ou 2 a bocarra fecha sobre o oponente, que é eliminado na hora; de 3 a 6, o oponente escapa e o tubarão vira sucata.

**Nully: Corte Preciso novo.** O ataque do Nully ganhou os efeitos novos do autor. Antes do golpe, ele estuda o alvo com linhas de lápis e a proporção áurea marcando o ponto vital. Depois avança, embainha a katana num mundo parado em preto e branco, e o corte aparece como uma pincelada de nanquim com o selo dele. O d6 aparece em 3D com o mesmo número que o jogo tirou, e o número de dano mostrado é o dano real. A regra agora segue o material do autor: de 1 a 5, o corte causa 50 × o dado (50, 100, 150, 200 ou 250); com 6, executa o alvo. Na execução, uma rajada de riscos brancos atravessa o alvo em estrela de 8 pontas, três cortes passam pelo ponto vital, e a carta se desmonta em pedaços com "OBRA-PRIMA". O efeito congela quando o jogo é pausado e para junto com a série. A descrição da carta mostra a regra nova.

**Desafio: uma vitória basta.** No desafio contra Zeneerian, vencer uma rodada já encerra a série a seu favor; Zeneerian precisa vencer 3. E ele não recupera vida na troca de rodada: começa a rodada seguinte com a vida com que terminou a anterior, enquanto os seus cinco voltam com vida cheia. O placar mostra "VOCÊ: 1 / ZENEERIAN: 3", com um marcador azul e três vermelhos.

**Zeneerian pela carta.** A Presença de Zeneerian é o próprio ataque e não espera a vez dele: a cada turno corrido (cada vez que a vez passa de um personagem para outro), todos os oponentes vivos sofrem 100 de dano, sem esquiva e sem Parry. A vez dele passa sozinha. Os três tributos da carta agora funcionam: ataque crítico (1 ou 2 no d6: +15 em cada oponente), Parry (o escudo 5.5: de 1 a 5 no d6, bloqueia o ataque, menos de Destroyer) e esquiva de Assassin contra quem é mais lento. A caixa com a ficha que abria ao clicar numa carta saiu do jogo, junto com o botão Detalhes do painel; clicar continua escolhendo o alvo.

**Desafio: Zeneerian (modo temporário).** Na tela de modos, embaixo dos três painéis, clique em **Desafio: Zeneerian**. Escolha 5 personagens, um de cada vez, e enfrente Zeneerian sozinho do outro lado. Você controla os cinco, e o painel passa para cada um na vez dele. Zeneerian entra com os valores da carta do autor: 999 PV, Presence 100 (a cada turno corrido, atinge os cinco) e VEL 7, com Parry, esquiva e ataque crítico. No desafio não há banimentos, bots, apoio inicial nem Fragmentos Primordiais. Uma vitória sobre Zeneerian encerra a série; ele precisa de 3 e não recupera vida entre as rodadas. Também dá para abrir direto com `?desafio=zeneerian` no endereço.

**Personagens de perto nas vagas.** As vagas e os Líderes agora mostram as artes inteiras de perto, como num retrato: a cabeça e os ombros grandes, com o resto da arte passando da moldura. Antes a figura toda cabia na vaga e ficava pequena, principalmente em quem foi desenhado de corpo inteiro, como Vaglar, Stally, Rayyb e Endrik. Todas as cabeças têm o mesmo tamanho. Onde a arte foi cortada reta, ela some aos poucos em vez de mostrar a linha.

**26 personagens inteiros nas vagas.** Petra, Barn, Sheriff, Striker, Elish, Fonior, DD-X, Cavaleiro, P.ULLYS, Linix, Vaglar, Stally, Rayyb, Dashow Only e Endrik agora aparecem inteiros na vaga e no Líder, e Rayvilin e Jonh ganharam um enquadramento mais fechado. O Linix aparece espiando da borda da vaga, como na arte dele. Só Zeneerian, Draktar, Zédia, Z-Zus e Eletric seguem com o rosto enquadrado.

**Personagens inteiros nas vagas.** Quem tem a arte inteira enviada pelo autor (Sam, Zuri, Mike, Unicorn, Nully, Sarck, Penxy, Daztirry, Jonh, Rayvilin e Chama) agora aparece inteiro na vaga e no Líder, sem o recorte ampliado no rosto, e salta da vaga com essa arte ao ser escolhido. Os outros seguem com o rosto enquadrado até chegarem as artes inteiras deles.

**Escolha 1 apoio para começar a batalha.** Depois de travar o seu personagem, sobem as cartas dos quatro apoios que funcionam na batalha: Bandeide, Na Moleira, Escudo Volátil e Papakill. O seu Líder sugere uma. Clique uma vez para marcar e de novo para levar. A carta voa até a gema ao lado da estrela da habilidade e começa pronta na sua mão de apoios. Você tem 15 s; se o tempo acabar, vai a carta marcada ou a sugerida. Os bots também começam com um apoio, Na Moleira ou Escudo Volátil, já armado no personagem deles. Todas as placas e letras da seleção agora usam a fonte original do jogo, inclusive os nomes da grade e a seta de voltar. Os rostos dos personagens ficam centrados na moldura das vagas e dos Líderes, sem bordas da carta aparecendo.

**VS novo e mais coisas do jogo na seleção.** O VS agora é a arte enviada pelo autor, com as cores girando devagar e um brilho passando pelas letras; com as equipes prontas, ele pulsa com o vermelho e o azul das equipes. A gema de cada vaga virou o ícone de uma carta de apoio, como na referência: Sam com Brisa, Sheriff com Escudo Volátil e Nully com Na Moleira; os outros recebem um apoio pela classe (Tank e Mago com Escudo Volátil, Fighter e Destroyer com Na Moleira, Assassin com Papakill, Suporte com Bandeide). Ao passar o mouse, os detalhes mostram esse apoio parceiro. É só uma sugestão: os apoios continuam saindo do monte durante a partida. Quem tem arte recortada (Sam, Nully, Mike, Penxy, Unicorn, Sarck, Eletric, Petra e Chama) salta da vaga com o brilho da equipe ao ser escolhido. A sua fita mostra os troféus do seu perfil, os deuses levam o Fragmento Primordial na faixa, as faíscas usam a estrela holográfica do menu e a trilha do menu toca durante a seleção.

**Seleção de personagens refeita.** A tela de banir e escolher segue a referência nova: céu azul com nuvens e chão xadrez pixelado, o logo no topo, os dois Líderes nos cantos com a aba LIDER, RED TEAM e BLUE TEAM, as três vagas de cada equipe em V numeradas pela ordem de escolha, um VS holográfico em arco-íris e a vez ("VEZ DE BOT1") no centro. Cada vaga mostra a gema da velocidade, a estrela da habilidade e a arte do personagem, e a vaga vazia mostra um "?". Os personagens ficam numa grade de faixas embaixo; os banidos ficam vermelhos com BANNED. Na vez de banir, a vaga mostra o alvo com "BANIR?" e, ao banir, pisca o banido com o carimbo BANNED. O relógio fica ao lado da vaga da vez e agora é de 30 s por vez (antes 15 s). Tudo tem animação: a tela se monta ao abrir, o céu e as nuvens correm, o chão ondula, o logo flutua e brilha, a vaga da vez brilha e a escolha trava com flash, faíscas e o nome do personagem. Com as equipes prontas, a grade recua, o VS pulsa e aparece o botão Iniciar batalha. Com efeitos reduzidos, a tela fica parada.

**Painel do jogador refeito.** O canto de baixo agora mostra a arte do seu personagem centralizada, com a aura da sua equipe atrás, a barra de vida vermelha com o coração, a faixa do dano, a gema de velocidade e a estrela da habilidade na ponta da barra. Quem tem arte recortada aparece solto (Penxy, Sarck, Unicorn, Sam, Nully, Mike, Eletric, Petra e Chama); os outros aparecem numa janela com a arte da carta, sem números repetidos. O painel ganhou animações: a arte entra subindo e flutua, a aura respira, o personagem treme ao levar golpe e brilha em verde na cura, e o número da vida corre até o valor novo. Agora a vida pisca entre vermelho e verde quando fica abaixo de 30% da vida total (antes era 15%), no painel e nas cartas. No painel, a aura também fica vermelha e o coração bate mais rápido.

**Ordem da seleção sorteada.** Antes você era sempre o 5º a escolher, nunca o primeiro nem o último. Agora a ordem é sorteada a cada seleção, e você pode escolher em qualquer posição, do 1º ao 8º, com a mesma chance. Cada lugar mostra a posição dele (o seu em dourado), e o Líder avisa no começo em que lugar você escolhe. A ordem em serpente continua: quem bane por último escolhe primeiro.

**Ícone do apoio mais discreto.** O ícone do apoio ativo ficou menor na carta (cerca de 70% do tamanho anterior) e continua na lateral à mostra. No retrato do jogador, os ícones agora aparecem inteiros, na lateral, sem cortar no alto. Nas cartas vermelhas, eles ficam na altura certa.

**Veja quem está com apoio.** Quando você usa o Escudo Volátil ou a Na Moleira, o ícone da carta aparece em 3D na lateral da carta do personagem, com o valor impresso (−80 ou +50), balançando de leve. Ele aparece na lateral que fica à mostra no campo (direita na equipe azul, esquerda na vermelha) e também no seu retrato. Com dois apoios no mesmo personagem, os ícones ficam um embaixo do outro. Quando o efeito é gasto, o ícone brilha e some.

**Ganhe cartas do monte.** A cada volta da fila de velocidade, você ganha uma carta de um monte escondido, sorteada pela raridade: as comuns saem mais, as lendárias menos, e o Fragmento Primordial é a mais rara de todas. Cartas de apoio vão para a mão (até 3); fragmentos vão para a linha embaixo da tela (até 5 cartas). Sem espaço, a carta não entra, sem perguntas. E a Elish agora cura os aliados, não os oponentes.

**Eletric está certa.** A Eletric agora tem os valores da ficha do autor: 5 de velocidade, fôlego 1, 3 de mana, 200 de ataque e 200 de vida. O 3000W é passivo e eletrocuta todos os oponentes de uma vez, com 200 de dano em cada um. O painel da carta mostra o novo texto e a ficha ilustrada.

**Veja como você foi.** Toda série agora termina na tela de estatísticas da referência do autor: VITÓRIA ou DERROTA, Abates, Dano, Aproveitamento e o tempo total em batalha, com o Tier (de SSS a F) e a arte do seu personagem à direita. As recompensas (moedas, XP e troféus) crescem com o seu desempenho e mudam com o resultado: a vitória rende mais e dá troféus, a derrota tira troféus. Tudo fica salvo no perfil, e as moedas aparecem no menu. Na vitória, Continuar leva à comemoração; na derrota, dá para jogar de novo ou voltar ao menu.

**Escolha o modo com estilo.** A tela antes da seleção segue a referência do autor: três painéis com arte (1 Jogador, 2 Jogadores Coop e 2 Jogadores VS), personagens que respiram e um céu estrelado que se alterna com os cristais. De vez em quando, o Eletric, o Unicorn, a Petra, o personagem de pedra ou o Chama entram num painel no lugar de um personagem e depois devolvem o lugar. Passar o mouse, usar as setas, marcar “Pular banimentos” e escolher o modo têm sons próprios, que seguem o volume do jogo. Ao passar o mouse, o painel sobe e brilha; ao escolher, há um clarão e estrelas antes de abrir a seleção. As setas do teclado também funcionam.

**Os deuses chegaram.** Zeneerian e Zédia saem da seleção e só entram na batalha com os 3 Fragmentos Primordiais, que chegam ao acaso junto com as cartas de apoio e ficam na bandeja embaixo da tela. Com os 3, escolha qual deus invocar: o Zeneerian ataca todos os oponentes de uma vez com a Presença, e a Zédia não deixa os aliados caírem (VIVA!). Se o deus cair, os fragmentos voltam ao vazio.

**Barn hipnotiza.** Efeitos novos da Hipnose, e agora o hipnotizado sofre 120 de dano fixo (o ataque impresso do Barn) a cada vez do Barn.

[Jogar a arena no navegador](https://raw.githack.com/pedrolazarogs-bit/Goghos-_TheNightmareIsComing/main/arena-batalha.html) · [Abrir o jogo pelo menu](https://raw.githack.com/pedrolazarogs-bit/Goghos-_TheNightmareIsComing/main/index.html?menu=1)

**Sem banimentos.** Na tela de modos, marque “Pular banimentos” para ir direto às escolhas (ou use `?banimentos=0`). Modo temporário.

**Chama v3.1.** Fire Ball e Esquentadinho em estilo mangá: cut-in com o rosto do Chama, faixa com o nome do golpe e “BOOOM!!”, com o fogo macio da animação original contornando por igual a moldura da carta que queima.

**Mapas.** Cada série sorteia o mapa da batalha: Cristais ou a nova Caverna do Trono (use `?mapa=cristais|caverna` para fixar). A caverna é vulcânica e animada: cascata de lava caindo num portal com chifres, trono no alto da escadaria, brasas subindo e gotas de lava. O piso que corre virou lajes de pedra com rejunte de lava.

**2 jogadores.** Duas pessoas jogam na mesma tela, no mesmo time ou em times separados, revezando conforme a vez de cada personagem; os outros lugares são bots. A arena pergunta o modo antes da seleção (ou use `?jogadores=2&times=mesmo|separados`). A Estátua da Rayvilin passou a usar a arte da carta, e uma proteção libera a vez se algum efeito não terminar.

**Efeitos novos.** O DD-X ataca com o Fish (duas peixadas) e usa o Cardume (quatro peixes e o cardume); a Elish usa “Def ou Atk?” com a Lazer Gun e a cura; o Mike está na v0.4.0. Os números mostram o dano e a cura reais. O retrato do jogador agora mostra a carta com os valores atuais.

**Dashow Only.** Se a forma em campo cair, a outra assume o lugar com a vida da reserva, mas perde a troca de forma.

**Balanceamento.** Destroyers ganham +15 de dano quando tiram 1 ou 2 no d6 ao atacar. Linix sobe para 45% e Elish para 100. Fonior cai para +5 de ataque por alma e Rayvilin para 110.

**Novas regras.** Personagens paralisados ou imobilizados não usam tributos (cura, mana, esquiva, Parry) nem mantêm habilidades ativas. Os apoios chegam um a cada reset de velocidade, param com 3 personagens em campo e não entram com a mão cheia, sem pergunta de troca. Os Magos precisam de 1 de mana para atacar, e cada mana adicional dá +10%. Corrigidas as cartas pálidas e as cartas sobrepostas na rodada nova.

**Tributo dos Suportes.** Os Suportes agora recuperam 7% da própria vida máxima a cada dois turnos corridos (antes, 15%).

**IA das batalhas.** Os bots agora pensam antes de jogar: simulam cada ataque e cada habilidade com as regras do jogo, olham o que acontece até a próxima vez deles e escolhem o melhor para a equipe. Eles fecham a rodada quando podem, derrubam primeiro quem é perigoso, curam na hora certa e evitam riscos como o Duelista do Sheriff. Enquanto o bot pensa, a mensagem mostra a intenção dele.

**WOHS.** A habilidade do Dashow Only agora troca pela carta do WOHS, a segunda forma: Assassin, com 160 de vida, 130 de ataque no Heart Attack, 7 de velocidade e fôlego 10, como na carta. Cada forma tem a própria vida, e a que fica na reserva recupera 15 PV por turno.

**Filas alinhadas.** As duas equipes agora ficam no mesmo chão, sem cartas tortas: em cada fila, o topo e a base das cartas seguem uma reta e as cartas diminuem por igual rumo ao fundo. A sua equipe subiu um pouco na perspectiva, e as cartas da frente das duas equipes ficam na mesma altura, uma de frente para a outra.

**Rayvilin, a Górgona.** Efeitos novos com clima de mitologia grega: o Oxtail é o açoite do rabo de serpente, com quadros de vaso de figuras negras. Na Estátua, as Moiras lançam o dado e o olhar da Górgona transforma a carta em mármore, no contorno real da arte. Quando o alvo resiste, o escudo de bronze de Perseu devolve o olhar. Um aliado pode quebrar a pedra (“LIBERTO!”); se ninguém quebrar, o açoite despedaça a estátua. O número do Oxtail agora é o dano real.

**Sheriff verde.** Novo Assassin na arena, com a carta virgem e a estrela enviadas. No **I Magnum**, ele rola um d6: com 1, 2 ou 3 o alvo é eliminado na hora; com 4, 5 ou 6 o tiro passa raspando. No lugar da esquiva, o **Duelista**: quem ataca o Sheriff rola um d6 e, com 4, 5 ou 6, o Sheriff saca primeiro e elimina o atacante. Tudo em clima de faroeste, com tela em sépia, dado 3D, BANG e o carimbo “ELIMINADO”.

**Dashow × WOHS.** A segunda forma do Dashow é o WOHS, que ataca com o **Heart Attack**: a alma sai da carta, arranca o coração do alvo e o monitor cardíaco zera (fica reto quando o golpe elimina). Na sua vez com Dashow, a carta ganha a aura **TROCA**; basta clicar nela para trocar de forma. Os efeitos mostram o resultado real da jogada, e tocar na tela durante eles acelera a animação. A seleção agora mostra 7 personagens por fileira para caber o elenco de 31.

**Efeitos e perspectiva.** As marcas que ficam numa carta (presa do Draktar, livro do Vaglar, Estrela Celeste, aura da Penxy, proteção do Z-Zus e Adrenalina Oni) não pintam mais por cima da carta que está à frente. Os selos aparecem no lado da carta que fica à mostra.

**Perspectiva.** As cartas formam filas em profundidade, como na referência: a da frente é a maior e as outras diminuem rumo ao centro. A equipe vermelha fica espelhada, mais ao fundo. Quando uma carta cai, as de trás avançam. Os apoios ficam em losangos em zigue-zague sobre a faixa preta, com o contador “3/3” ao lado.

**Estrelas de habilidade.** Todos os personagens da arena mostram a estrela da habilidade com a arte individual, sem o recorte da carta. Nully, Stally e Dashow estavam com estrelas trocadas e foram corrigidos.

**Entre as rodadas.** Não é mais preciso clicar para continuar. Ao fim de cada rodada aparecem o troféu, quem fez o ponto e o placar. Depois vêm “Rodada N”, a contagem 3, 2, 1 e “LUTE!”, e a próxima rodada começa sozinha. A contagem para se você abrir o Registro ou sair da aba.

**Efeitos novos.** Dashow Only ataca com o Lazer Descharge, que sai do olho dele, e troca de forma com a segunda versão em arcos de luar. Quando a forma que descansou volta, a lua mostra quantos PV ela recuperou. O Daztirry ganhou a versão 3 dos efeitos: câmera lenta em preto e branco no Espeto do Medo, fogo na Adrenalina Oni e brasas na morte. Quando um Assassin esquiva pela velocidade, ele some numa sombra e o golpe atravessa a imagem que ficou. Os valores continuam os da versão atual.

**Cartas novas.** 23 personagens usam as cartas virgens enviadas: o jogo escreve velocidade, fôlego, parry ou mana, nome, ataque e vida da versão atual, no estilo das cartas impressas, sem os recortes que davam a sensação de camadas. As classes seguem o losango de baixo de cada carta (Vaglar · preto e Eletric são Magos, Endrik é Destroyer e Dashow Only é Tank com −5%). As auras e marcas das habilidades contornam a forma real da carta. As estrelas de habilidade, os ícones de vida, ataque e fôlego, a faixa vazia e os cenários de cristais e de céu vêm dos arquivos exclusivos do jogo. [Ver as cartas](docs/previews/cartas-virgens-v0.66.0.png) · [Ver a arena](docs/previews/arena-v0.66.0.png)

**Tela de recarregamento.** Entre uma tela e outra, a imagem fica na frente com uma dica no canto e o círculo girando, e tudo entra e sai em fade: ao abrir a arena pelo Play, antes da batalha começar (enquanto as cartas das oito escolhas carregam), ao reiniciar ou começar uma nova série e ao voltar ao menu. Antes da batalha, a dica fala de um personagem que está na partida. [Ver a tela de recarregamento](docs/previews/recarregamento-v0.65.0.png)

**Nova tela de seleção.** Antes de cada série, você e sete bots (Bot1 a Bot7) se dividem em **RED TEAM** e **BLUE TEAM**. Primeiro, cada um bane um personagem; depois, cada um escolhe o seu. Cada vez dura 15 segundos. O personagem banido fica vermelho com **BANNED** na grade e vai para a **Área banidos** da equipe. O escolhido fica marcado com **ESCOLHIDO** e entra na equipe; o Líder de cada lado aparece em destaque. Na sua vez, clique em uma faixa e confirme, ou clique duas vezes nela. Se o tempo acabar, o jogo sorteia por você. No fim, clique em **Iniciar batalha**: a arena usa exatamente essas equipes. Cada bot marca alguns personagens na cor da equipe antes de decidir, as duas equipes comentam nos balões e, na sua vez, o seu Líder (Bot5) sugere um nome com **DICA**. Quando as equipes ficam prontas, o **VS** se acende. [Ver a tela de seleção](docs/previews/selecao-v0.64.1.png) · [Ordem dos banimentos e escolhas](docs/ARENA_4X4.md#seleção-antes-da-batalha-v0640)

A edição v0.63.0 juntou a edição com Mike, o parry dos Fighters e a Oni de quatro turnos ao acabamento visual da v0.63.0. A arena abre no computador e no celular (melhor com o aparelho deitado). Painéis, janelas, dicas e botões usam a fonte German Beauty e a mesma moldura com faixa holográfica. A fila de turnos mostra a faixa inteira, com os nomes ao lado. As duas equipes têm rótulos, a mensagem da vez aparece numa faixa colorida e o contador mostra o tempo restante. As cartas entram em campo com animação. **Efeitos** no menu da arena desliga as animações.

Integração v21: após sofrer dano fatal, Daztirry fica imortal por 3 turnos corridos e recebe +30 ATQ somente durante esse período. O Espeto do Medo usa a animação de fogo enquanto a Adrenalina Oni está ativa. Eletric mostra o 3000 W atingindo toda a equipe adversária com o efeito de trovão. O HTML de teste recebido foi preservado em `testes/referencias/`.

Sam causa 40 por face diferente no Mega Combo. A primeira repetição encerra a sequência e seis acertos ativam o soco brutal. Linix usa Afiação 5 para causar 35% dos PV máximos do alvo. Unicorn ataca com Stardust (50 ATQ) e pode usar Estrela Celeste uma vez por partida em outro aliado para aumentar a vida em 90, o dano em 35 e a velocidade em 1, até 9, durante a rodada.

A katana de Nully usa a mesma rolagem para o dano e a animação. O corte brutal aparece quando o 6 elimina a carta que recebeu o golpe. Um golpe comum que derruba o alvo continua com a animação normal. [Ver a revisão por personagem](docs/REVISAO_HABILIDADES_0617.md)

No computador, abra **arena-batalha.html** ou entre pelo **Play**. Bana um personagem, escolha o seu na equipe azul e clique em **Iniciar batalha**. Na sua vez, clique em um inimigo e use **Atacar**. Três aliados e quatro adversários jogam automaticamente. Se você for eliminado, os aliados continuam até o final da rodada. A faixa sob cada carta mostra a vida restante.

[Experimentar o ataque, o revide e cada pulso do Chama no laboratório](https://raw.githack.com/pedrolazarogs-bit/Goghos-_TheNightmareIsComing/main/laboratorio-chama.html)

Petra dispara um laser que se enfraquece conforme a carta se desgasta. Chama incendeia o alvo por seis pulsos de 50 e revida com três pulsos de 35. Sarck elimina o agressor com Jumpscare quando sobrevive ao golpe.

Escolha **Z-Zus** para arremessar a **Pedrinha**. Na sua vez, abra **Meu Herói** pela estrela e escolha o aliado. O escudo e o fio de luz mostram o vínculo; quando o aliado é atingido, o número sobre Z-Zus mostra os PV que ele perdeu.

As fichas definem ataques, reações e habilidades. Nesta prévia, Sarck reage ao dano fora da fila de velocidade. Draktar ganha prioridade sobre o alvo marcado. Em Corte Preciso, as faces 1–5 distribuem o dano entre 45 e 220, e 6 executa. As formas de Dashow começam com a mesma vida na primeira troca; a forma em reserva recupera 15 PV por turno. Cardume usa o dano impresso de DD-X (45 × 2). Clique em uma carta para ler o efeito. Na sua vez, a estrela oferece as ações disponíveis, inclusive libertar um aliado petrificado. As cartas de Zédia e Dashow Only aparecem com **?** até a chegada das artes avulsas.

As equipes saem da seleção, sem repetir cartas, e jogam juntas até o fim da série.

Ao iniciar uma série no computador, a arena sorteia **The Last Gambit** ou **Final Gambit**. A faixa toca em loop durante todas as rodadas até o resultado final. Cada nova série tem seu próprio sorteio.

Cada turno dura **25 segundos**. O indicador acima da carta da vez acompanha o jogador ou bot que deve agir e destaca os últimos cinco segundos. Quando todos os personagens vivos terminam a vez, a fila retorna ao mais rápido e você ganha um apoio. No seu turno ou no de um aliado, toque no ícone do apoio. Se houver mais de um alvo, toque em uma das cartas destacadas. Depois de ativar um apoio, aguarde três turnos corridos para ativar outro. Se os três espaços estiverem ocupados, escolha qual carta trocar ou descarte a nova. Pausa, efeitos e registro ficam em **Menu**.

Escolha **Penxy** para jogar com 230 PV e 140 de ataque. A aura pulsante, o turbilhão de entrada e os estilhaços da saída acompanham o tamanho da carta. No começo da vez dele, a arena pede o rival da **Assombração** (os bots escolhem o de menor vida). A fila de velocidade continua normalmente, mas os dois só podem atacar um ao outro, e ninguém de fora alcança os dois. O duelo termina com a queda de um dos dois; se Penxy vencer, escolhe outro alvo. A faixa de vida acompanha o dano e sinaliza vida crítica abaixo de 15%.

[Baixar a batalha isolada](https://raw.githubusercontent.com/pedrolazarogs-bit/Goghos-_TheNightmareIsComing/refs/heads/main/downloads/arena-original-v1.4.0.zip) · [Projeto completo](https://github.com/pedrolazarogs-bit/Goghos-_TheNightmareIsComing/archive/refs/heads/main.zip)

## Laboratório das versões anteriores

**Versão 0.54.0 — Play do menu conectado à batalha 4×4.**

[Baixar esta versão em ZIP](https://github.com/pedrolazarogs-bit/Goghos-_TheNightmareIsComing/archive/refs/tags/v0.54.0.zip)

[Baixar a parte alterada — menu e batalha](https://raw.githubusercontent.com/pedrolazarogs-bit/Goghos-_TheNightmareIsComing/refs/tags/v0.54.0/downloads/menu-batalha-v0.54.0.zip) — extraia tudo e abra **index.html**.

No computador, conclua a abertura e clique em **Play** para abrir a seleção de personagem da batalha **4×4**. Escolha seu personagem e clique em **Iniciar batalha**. **← Menu** retorna à tela inicial, com sua abertura obrigatória. Play aceita mouse, Tab + Enter e Espaço. Os demais ícones e a versão de celular mantêm o comportamento anterior. A música continua da apresentação ao menu e termina ao sair dessa página.

`npm run test:browser` valida o fluxo. `npm run package:menu` gera o ZIP com abertura, menu, batalha e seus recursos, sem depender do restante do laboratório.

[Baixar somente os apoios para testar](https://raw.githubusercontent.com/pedrolazarogs-bit/Goghos-_TheNightmareIsComing/refs/tags/v0.54.0/downloads/apoios-v0.54.0.zip) — extraia tudo e abra **apoios.html**.

No computador, os personagens agem da maior para a menor velocidade impressa no topo da carta. Quando todos os vivos terminam sua vez, a ordem volta ao mais rápido e você recebe **uma carta de apoio**. Com vaga, a carta entra na mão com um aviso pequeno de cinco segundos. Com **três cartas**, use **Trocar** e clique no ícone que deseja substituir, ou **Descartar nova**. Não existe reserva de excedentes. A decisão fica junto aos apoios; a carta completa abre somente se você clicar no ícone do aviso. Cada cópia tem um uso. Sarck permanece no catálogo, mas sua entrada na batalha aguarda a regra especial de velocidade.

[Baixar a batalha com a nova hierarquia](https://raw.githubusercontent.com/pedrolazarogs-bit/Goghos-_TheNightmareIsComing/refs/tags/v0.54.0/downloads/batalha-v0.54.0.zip) — extraia tudo e abra **batalha.html**.

Foram incorporadas **9 cartas completas e 10 ícones**. Obtenha até três apoios antes da série: a carta completa aparece na obtenção e o ícone menor fica na UI. Uso único por carta em toda a série, no seu turno, sem gastar o ataque, conforme confirmado.

Bandeide cura até 70 PV; Na Moleira acrescenta 50 ao próximo ataque; Escudo Volátil bloqueia até 80 do próximo ataque recebido; Papakill elimina um oponente com 1–39 PV. As outras seis regras ficam pendentes, com explicação ao clicar. A máscara ainda precisa da carta completa. [Regras, artes e pendências](docs/APOIOS.md).

Na arena, use **Escolher apoios** antes de iniciar a batalha. Na prévia isolada, os controles de vida e de ataques permitem testar cada efeito rapidamente. **Simular fim do ciclo** permite conferir a carta recebida e as opções de troca e descarte com a mão cheia. `npm run test:supports` valida a prévia e a integração; `npm run package:supports` gera o pacote desta parte.

As faixas enviadas agora aparecem em **Próximo**, **Vez atual** e **Último ataque** na arena de computador. Clique nelas para inspecionar o personagem. As 14 faixas ainda não recebidas aparecem como silhuetas com “?”. [Artes incorporadas e correspondência](docs/FAIXAS_PERSONAGENS.md).

No computador, o placar e o painel do jogador estão **22% menores em largura e altura**, liberando espaço para as cartas. O placar continua centralizado no topo e o painel fica ancorado na quina inferior direita. As proporções das artes e os cliques são preservados.

## Placar do jogo

[Baixar somente o placar para testar](https://raw.githubusercontent.com/pedrolazarogs-bit/Goghos-_TheNightmareIsComing/refs/tags/v0.54.0/downloads/placar-v0.54.0.zip)

Extraia todo o ZIP e abra **placar.html**. Inicie a série de teste e simule vitórias das equipes azul e vermelha. Ao alcançar três pontos, o relógio congela no resultado final. Reiniciar restaura 0 × 0 e 00:00.

O mesmo placar usa sua arte original no topo da arena de computador em **batalha.html**. A pontuação vem das rodadas; o cronômetro mede toda a série. A composição anterior de celular continua preservada. [Origem da arte e funcionamento](docs/PLACAR.md).

`npm run test:scoreboard` valida a prévia. `npm run package:scoreboard` gera o ZIP que contém somente esta parte.

## Painel do jogador

[Baixar somente o painel para testar](https://raw.githubusercontent.com/pedrolazarogs-bit/Goghos-_TheNightmareIsComing/refs/tags/v0.54.0/downloads/painel-v0.54.0.zip)

O painel inteiro foi reduzido em 22%, mantendo as proporções aprovadas entre personagem, ícones e barra. A composição de celular foi preservada.

Extraia todo o ZIP e abra **painel.html**. Teste as 32 cartas, dano, cura e a exibição do fôlego. Coração e espada abrem atributos; o losango mostra o fôlego e a estrela abre a habilidade principal. A base preta, a faixa vermelha e os ícones usam seus arquivos originais.

O mesmo painel já está em **batalha.html**, no projeto completo. Vida e dano acompanham a batalha; o fôlego mostra o valor da carta, sem gasto ou recuperação enquanto suas regras não forem definidas. [Detalhes e origem das artes](docs/PAINEL_JOGADOR.md).

`npm run test:panel` valida o painel no navegador. `npm run package:panel` gera a prévia isolada. O ZIP completo inclui todos os arquivos do projeto, mas omite a pasta de ZIPs de prévias para evitar downloads duplicados; as prévias continuam disponíveis nos links individuais.

## Nova arena 4×4

[Baixar somente a arena](https://raw.githubusercontent.com/pedrolazarogs-bit/Goghos-_TheNightmareIsComing/refs/tags/v0.54.0/downloads/batalha-v0.54.0.zip)

Extraia o ZIP e abra **batalha.html**. Consulte as **32 cartas** e escolha uma das 31 com velocidade definida, usando a galeria ou a busca, e clique em **Iniciar batalha**. A arena também pode ser aberta pelo laboratório. No computador, Play abre esta seleção pelo menu; os demais ícones continuam decorativos.

- Eliminar os quatro adversários concede um ponto. A primeira equipe a alcançar **3 pontos** vence a série, que pode durar até cinco rodadas.
- Ao avançar de rodada, as equipes voltam com vida cheia. O cronômetro começa ao iniciar e continua durante pausas e intervalos até o vencedor final; então congela.
- No computador, a ordem segue a velocidade decrescente impressa no topo da carta e pula eliminados. Empates usam prioridade de equipe alternada por rodada e depois a posição no time. A coluna direita mostra próximo, atual, último atacante e suas velocidades. Cada ciclo completo reinicia pelo mais rápido vivo e dá um apoio; iniciar ou avançar a rodada não concede carta extra. A ordem anterior do celular foi preservada.
- Clique em um oponente: primeiro clique mostra **ATACAR**, segundo abre o painel CardTouch, terceiro fecha. Na vez adversária ou ao inspecionar aliados, aparecem somente informações.
- As cartas ficam retas. O canto direito acompanha sempre **o seu personagem**, com retrato, vida, dano, fôlego e situação. A **estrela original recebida** fica parada ao lado desse painel e mostra a habilidade principal somente ao clicar; não ocupa um espaço de ação. Os controles inferiores mostram ataque básico e item; o canto esquerdo reserva **três apoios**.
- Habilidades pessoais e itens aguardam regras. Quatro apoios aplicam os efeitos definidos nas cartas; os demais apenas mostram suas pendências. **Vida e dano seguem os valores impressos**, incluindo multiplicadores. Sheriff · verde, Vaglar · preto e Linx têm ataque “—” e podem passar a vez enquanto aguardam regras. Sarck tem velocidade e ataque “—”; sua regra especial permanece pendente, sem participação na nova hierarquia. Nenhum efeito de classe foi acrescentado. [Cartas, valores e pendências](docs/CARTAS_KIT.md).
- Você controla **um personagem** da equipe azul; os três aliados e os quatro oponentes são bots. Cada bot espera **3,2 segundos** antes de agir. Se o seu personagem for eliminado, os aliados continuam sozinhos até o fim da rodada. O controle não passa para outra carta.
- As cartas recebidas são exibidas inteiras, sem alterações nos arquivos. A barra externa mostra a vida atual; a inspeção abre a arte ampliada.
- Artes ainda não fornecidas aparecem como **silhuetas com “?”**. Clique nas marcações para identificar o arquivo necessário. As ilustrações, a estrela, o coração e a espada já recebidos continuam em uso. [Lista de artes pendentes](docs/ARTES_PENDENTES.md).
- Pausa, efeitos reduzidos, registro da série, exportação JSON, inspeção e reinício estão disponíveis. Nenhum progresso é salvo no jogo.

[Regras e estrutura detalhadas da arena](docs/ARENA_4X4.md).

`npm run test:battle` testa uma série completa no navegador. `npm run package:battle` gera a prévia independente; seu link de retorno abre uma nova sessão, pois o menu não acompanha esse ZIP.

## Laboratório de testes

Abra `apoios.html` para testar obtenção e efeitos dos apoios, `placar.html` para testar somente o placar, `painel.html` para o painel do jogador e `oponente.html` para a interação de clique no oponente. Abra `laboratorio.html` para testar cartas em um ambiente separado. Ele não altera o menu, a abertura, o áudio nem o progresso do jogo. Extraia todos os arquivos antes de abrir; também funciona em `http://localhost:8000/laboratorio.html` com `npm run dev`.

[Baixar somente o laboratório](https://raw.githubusercontent.com/pedrolazarogs-bit/Goghos-_TheNightmareIsComing/refs/tags/v0.54.0/downloads/laboratorio-v0.54.0.zip)

O novo experimento **Clique no oponente** adapta o CardTouch v0.1.1 enviado, usando os PNGs recebidos e a fonte **German Beauty** original:

- Na sua vez: primeiro clique mostra **ATACAR**, segundo abre os detalhes junto do botão, terceiro fecha.
- Fora da sua vez: primeiro clique abre somente os detalhes; o próximo fecha.
- A aba mostra habilidade, buffs/nerfs, vida e dano, com os indicadores colados à carta. Escape, clique fora, rolagem ou redimensionamento fecham a interação.
- **ATACAR** simula 25 de dano no oponente clicado e encerra sua vez. Use **Liberar sua vez** para repetir ou **Reiniciar este teste** para restaurar os valores.
- Os atributos de P.ULLYS vêm da demonstração recebida. Habilidade e efeitos são exibidos, mas não executados. O dano exibido pertence ao oponente, não ao jogador.

A mesa de testes anterior continua disponível logo abaixo:

- Clique ou use Tab + Enter para selecionar e desmarcar cartas.
- Dois cliques, botão direito ou “Abrir detalhes” mostram os dados da carta.
- Teste movimentos entre mão e área, dano e cura com limites de vida.
- Confira o registro, exporte JSON e reinicie a mesa quando quiser.

Na mesa anterior, os três personagens usam 100 PV fictícios, sem atributos ou habilidades oficiais. Cartas sem vida permanecem inspecionáveis e precisam de cura para serem movidas. Nada é gravado em armazenamento local; recarregar reinicia a sessão. O laboratório não implementa combate, draft ou inventário.

As próximas mecânicas devem ser experimentadas aqui antes de integrar suas telas definitivas. O modelo independente fica em `js/lab_model.js`, e a apresentação em `js/ui/laboratorio.js` e `css/laboratorio.css`.

`npm run test:lab` verifica as interações no Chromium com o servidor ativo. `npm run package:lab` gera o ZIP isolado. Toda entrega inclui a parte testável e o projeto completo, ambos com a mesma versão.

Esta edição mantém a abertura obrigatória, o menu ilustrado, os efeitos de entrada, as animações contínuas e o áudio. Play no computador abre a arena 4×4. Loja, deck, ranked, perfil, moedas, configurações, modo e rodapé continuam decorativos.

Na v0.41.0, o menu de computador segue a nova referência enviada: divisão em zigue-zague, base circular em degradê, perfil com nível, Ranked junto à divisão, atalhos inferiores e Play amarelo. Os quatro ícones enviados foram incorporados sem alterar seus arquivos. Os elementos novos são decorativos, sem novos acessos ou sistemas de progressão.

A Unicorn aparece como arte fixa do menu, no tamanho e enquadramento aprovados. O sistema de personagem favorito foi removido: não há seletor, botão de troca nem leitura da antiga preferência salva. No computador, a entrada toca uma vez e termina em repouso, sem zoom ou flutuação.

A composição de celular permanece preservada, com a mesma remoção do recurso de favorito solicitada nesta versão.

A tela de carregamento vem primeiro. Depois aparece a apresentação de GOGHOS, que aguarda qualquer tecla ou toque antes de mostrar o menu. A música começa nessa apresentação e continua no menu, sem reiniciar.

Os motores antigos de batalha, draft, loja, personagens, coleção e demais telas internas foram retirados. A arena 4×4 continua disponível no laboratório e agora também abre pelo Play do computador. As versões anteriores permanecem no histórico e nas tags do repositório.

A animação de vitória e seus recursos foram preservados como módulo de apresentação, sem acesso pelos botões do menu. Todos os 11 arquivos de áudio existentes na versão anterior foram conservados, inclusive as trilhas de combate, vitória e derrota. O Play abre a seleção da arena no computador; o menu não concede recompensas. As cartas recebidas na arena existem somente naquela sessão de batalha.

## Testar

Extraia o ZIP, entre na pasta do projeto e execute:

```sh
npm run dev
```

Abra <http://localhost:8000>. O comando usa Python 3; Node.js é necessário para os testes automatizados. O jogo roda com arquivos locais e não precisa baixar dependências ou acessar serviços externos.

1. Toque em **Toque para iniciar** e aguarde o carregamento e a apresentação.
2. Pressione qualquer tecla ou toque na tela quando a apresentação indicar que pode continuar.
3. Confira o menu, as animações e a continuidade da música.
4. Clique ou toque no personagem: a arte é decorativa e não abre seleção.
5. No computador, clique em Play: a seleção da batalha abre. Escolha um personagem e inicie a batalha 4×4. Use ← Menu para voltar.
6. Os demais ícones devem manter o menu aberto. No celular, Play continua com o comportamento anterior.

## Validação

```sh
npm test
```

Verifica os recursos originais, a ausência de telas internas, a abertura obrigatória, as tentativas de carregamento e o controle da trilha sonora.

Com Playwright, pngjs e Chromium disponíveis e o servidor iniciado:

```sh
npm run test:browser
```

O teste percorre a abertura no computador e no celular, confere a música contínua, o acesso à batalha somente pelo Play do computador, os demais ícones decorativos, a arte dentro da divisão e a animação de vitória preservada. Uma antiga preferência de favorito não altera a arte fixa nem pula a abertura.

[Histórico de versões](docs/HISTORICO.md) · [Validação desta entrega](docs/VALIDACAO.md)
