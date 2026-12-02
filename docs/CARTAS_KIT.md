# Cartas recebidas — valores em partida na v0.55.0

Os dois arquivos KitCharacters.rar e KitCharacters2.rar contêm 32 PNGs completos, com transparência e resolução de 1536 × 2048. Os arquivos foram incorporados sem recortar, redesenhar ou recomprimir. O manifesto em assets/characters-v047/manifest.json registra origem, nome do arquivo e SHA-256.

O catálogo mantém as 32 cartas, usando a busca ou o seletor. No computador, 31 cartas têm velocidade definida e podem iniciar a batalha; Sarck aguarda sua regra especial. Uma prévia ampliada mostra a carta inteira. No computador, o campo e a inspeção ampliada exibem vida atual diretamente sobre os números impressos. Dano, cura, eliminação e restauração de rodada atualizam essa camada. O ataque mantém seu multiplicador quando não há bônus; com Na Moleira, mostra o total acrescido de 50, uma única vez por ataque (Sam: 70 × 6 + 50 = 470). Após o uso, volta ao valor normal. O painel e CardTouch acompanham o bônus. Ataques indefinidos mantêm o traço original. O catálogo e o celular preservam a apresentação anterior.

`js/ui/card_values.js` usa coordenadas específicas das 32 artes, a fonte original do jogo e as duas cores do fundo sob os dígitos. As camadas seguem o mesmo enquadramento proporcional da imagem, inclusive no retrato que usa a carta completa. Nenhum PNG foi editado; os valores de base do catálogo também não são modificados. Fôlego e velocidade permanecem nos valores atuais, sem criar regras de consumo ou bônus.

## Cartas virgens (v0.66.0)

O autor enviou as cartas sem números e confirmou que elas usam os valores que já estão na versão atual (`js/penxy/profiles.js`), não os das cartas impressas antigas. Um valor que a versão atual não tem aparece como “—” ou fica em branco. Hoje 24 personagens da arena usam essas cartas (o Sheriff · verde entrou na v0.72.0) (`assets/cartas-virgens-v066/`), e o jogo escreve os valores vigentes de `js/penxy/profiles.js` sobre elas. Nully, Zeneerian, Zédia, Rayyb, Jonh, Barn e Stally continuam com as cartas impressas e as camadas de `card_values.js` até chegarem as versões virgens.

| Losango inferior | Classe | Personagens com carta virgem |
| --- | --- | --- |
| Olho de X | Assassin | Sarck, Penxy, Draktar, Sheriff · verde |
| Espada | Fighter | Sam, Linix, Daztirry, Rayvilin, DD-X |
| Raio | Tank | Z-Zus (−20%), Dashow Only (−5%), Cavaleiro |

O **WOHS** (v0.74.0) é a segunda forma do Dashow Only e só entra em campo pela troca. Sua carta traz o losango de Assassin e os valores impressos que o jogo usa: 160 de vida, 130 de ataque (I Heart Attack), 7 de velocidade e fôlego 10. Velocidade, ataque e vida foram apagados da arte para o jogo escrever os valores da partida; nome, nome do ataque e fôlego continuam impressos.
| + | Suporte | Unicorn, Elish, Zuri |
| Lua | Mago | Vaglar · preto, Fonior, Eletric, Chama |
| Mira | Destroyer | Mike, Striker, P.ULLYS, Endrik, Petra |

## Atributos aplicados

Por solicitação do usuário, vida e dano vêm dos valores impressos. Multiplicadores explícitos são aplicados ao dano total: 70 × 6 = 420, 55 × 6 = 330, 45 × 2 = 90 e 90 × 2 = 180. Não foram inferidos escudos, cura, críticos, efeitos de classe ou habilidades a partir dos desenhos. O nome escrito junto do ataque é apenas informativo.

| Carta | Vida | Ataque impresso | Dano aplicado | Fôlego | Velocidade |
| --- | ---: | --- | ---: | ---: | ---: |
| Unicorn | 390 | 60 | 60 | 6 | 4 |
| Sam | 530 | 70 × 6 | 420 | 7 | 7 |
| Sarck | 530 | — | Pendente | 5 | — |
| Nully | 370 | 80 | 80 | 5 | 9 |
| Mike | 130 | 270 | 270 | 5 | 6 |
| Jonh | 270 | 80 | 80 | 3 | 2 |
| Zeneerian | 1700 | 700 | 700 | 12 | 7 |
| Eletric | 220 | 100 | 100 | 4 | 3 |
| Penxy | 500 | 140 | 140 | 7 | 9 |
| Z-Zus | 1200 | 300 | 300 | 5 | 3 |
| Chama | 230 | 55 × 6 | 330 | 7 | 5 |
| Daztirry | 1250 | 240 | 240 | 10 | 6 |
| Zuri | 1050 | 160 | 160 | 12 | 7 |
| Trucc | 430 | 120 | 120 | 4 | 9 |
| Rawlin | 860 | 180 | 180 | 6 | 6 |
| Barn | 330 | 120 | 120 | 6 | 3 |
| Fomor | 260 | 220 | 220 | 7 | 4 |
| Elish | 240 | 80 | 80 | 3 | 4 |
| Sheriff · verde | 190 | — | I Magnum: d6, 1–3 elimina | 3 | 5 |
| Striker (Sheriff · roxo) | 130 | 250 | 250 | 4 | 3 |
| Vaglar · preto | 590 | — | Pendente | 12 | 5 |
| Vaglar · azul | 230 | 90 | 90 | 4 | 2 |
| DD-X | 260 | 45 × 2 | 90 | 6 | 3 |
| Rayyb | 240 | 90 | 90 | 4 | 5 |
| Endrik | 160 | 250 | 250 | 6 | 4 |
| Alex | 200 | 170 | 170 | 2 | 3 |
| P.ULLYS | 150 | 300 | 300 | 6 | 6 |
| Cavaleiro | 920 | 130 | 130 | 8 | 2 |
| Zikssy | 160 | 120 | 120 | 1 | 5 |
| Linx | 660 | — | Pendente | 3 | 4 |
| Karma | 320 | 120 | 120 | 7 | 6 |
| Draktar | 310 | 70 × 2 | 140 | 6 | 7 |

Na v0.48.0, o usuário confirmou que o losango representa fôlego. Seus valores impressos aparecem no painel e na inspeção. Consumo e recuperação ainda não estão definidos; nenhum ataque gasta esse atributo por enquanto.

A velocidade foi transcrita do pico superior de cada carta, conforme explicado pelo usuário na v0.52.0. Os 31 valores numéricos definem a ordem da arena de computador. Sarck mantém `speed: null`: o usuário informou que enviará uma regra especial. Sua arte continua consultável, mas fica fora das equipes desse modo até a definição.

## Regras ainda pendentes

Sarck, Vaglar · preto e Linx têm “—” no campo de ataque. O valor permanece ausente (`null`), sem atribuir dano fictício. Na vez do jogador, aparece **Passar vez**; os bots passam após a mesma espera de 3,2 segundos. Esses personagens podem ser atacados e eliminados normalmente quando participam; a participação de Sarck no computador também depende da regra de velocidade.

O Sheriff · verde também mostra “—”, mas desde a v0.72.0 ataca com o **I Magnum**: rola um d6 e, com 1, 2 ou 3, elimina o alvo na hora (4, 5 ou 6 erra). No lugar da esquiva do Assassin, ele tem o **Duelista**: quem o ataca rola um d6 e, com 4, 5 ou 6, é eliminado antes de golpear.

As duas cartas Sheriff e as duas Vaglar permanecem separadas, com IDs distintos. As cores no nome do seletor identificam os arquivos; não definem classes ou relações entre os personagens.

A estrela principal continua fixa e consultável por clique. Efeitos de habilidades, símbolos laterais e atributos de classe aguardam as regras que o usuário se comprometeu a enviar.

Os cinco retratos isolados já recebidos são preservados. Para os demais personagens, a própria carta é exibida nos espaços de retrato, até recebermos ilustrações separadas.

O menu e a versão de celular do jogo não foram alterados. A arena continua disponível pelo laboratório e pelo Play do computador.
