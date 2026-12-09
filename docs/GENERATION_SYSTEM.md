# Sistema generativo

> Algoritmo `0.5.0` (as sequências aleatórias seguem com a chave `0.4.0`, então uma semente mantém suas formas), implementado em `app/engine/` e testado em `test/field.test.mjs`, `test/waves.test.mjs`, `test/compose.test.mjs`, `test/blueprint.test.mjs` e `test/genres.test.mjs`.

## 0.6: músicas e gêneros

O motor não mudou (algoritmo `0.5.0`, mesmas formas para as mesmas sementes). Mudou do que o pôster pode ser feito:

- **Música** (`kind: "song"`): uma camada é uma faixa. Conta como 1 faixa; a leitura (`readCharacter`) usa o BPM, o volume e a duração da própria faixa, os gêneros do disco e as tags do MusicBrainz. As cores são as da capa do disco da faixa.
- **Gênero** (`kind: "genre"`, `app/genres.js`): uma camada é uma vertente real do gênero (Heavy metal / Thrash metal / Doom metal; Funk carioca / Funk ostentação / Brega funk; Samba de roda / Partido-alto / Samba-enredo…). Sem capa e sem escuta de ninguém, cada gênero é uma leitura escrita à mão e documentada:
  - **pigmentos:** paleta desenhada para a cultura visual do gênero. É a única exceção à regra "nunca uma cor escolhida por gênero", que continua valendo para álbuns e músicas;
  - **pulso:** em que dias da semana o gênero vive e com que força (minutos por dia), reescrito para o mês escolhido. O funk mora de sexta a domingo, em quatro rajadas iguais; o thrash bate na sexta e no sábado, o doom se arrasta no domingo em faixas longas; o samba-enredo cresce no fim do mês;
  - **caráter:** energia, humor e duração da mesma tabela de gêneros de `character.js`;
  - **forma:** família e arranjo próprios (metal em Waves com lóbulos e dobras no máximo, sobre preto; funk em Field à deriva, a repetição semanal visível; samba em Field radial, a roda; etc.).
- **Legenda:** conta álbuns, músicas e vertentes separadamente; faixas só de álbuns; uma vertente não tem artista na lista, e um pôster só de gênero não mostra horas (o pulso é uma leitura, não a escuta de alguém).

## 0.4.0: Field, a forma padrão

Field reescreve o método do blueprint do GenCup para música: a grade é o tempo, cada evento fica onde aconteceu e emite linhas, as faixas favoritas são campos de gravidade e o drama é turbulência. Implementação: `app/engine/field.js`; desenho em `render.js` (`renderField`); diagrama em `app/engine/blueprint.js`.

### As três dimensões

| Dimensão | O que é | Onde aparece |
|---|---|---|
| **Tempo** | os dias do mês em que cada álbum tocou | posição horizontal, ordem de desenho, sentido do fluxo |
| **Intensidade** | minutos (ou reproduções) por álbum e por dia, em escala log | número, comprimento, espessura e opacidade das linhas |
| **Pigmento** | as cores da capa, na proporção em que a cobrem | cor das linhas e do fundo. **Nunca** uma cor escolhida por gênero |

Gênero, humor e energia **não entram** no Field. Ficam guardados para as formas Waves e Marmorização.

### 1. Leitura dos dados (nada é inventado)

Volume `v_a` de cada álbum:

- se há minutos na maioria dos álbuns, `v_a = minutos`;
- se há reproduções, `v_a = reproduções`;
- uma unidade ausente é convertida pela mediana de `minutos/reproduções` dos álbuns que têm as duas (3,5 min por reprodução se nenhum tiver);
- sem número nenhum: `v_a = 1` para todos, com o aviso `noCounts`;
- se só alguns álbuns não têm número, eles recebem a mediana dos outros, com o aviso `partialCounts`.

Peso do álbum, normalizado em log com piso 0,2:

```
W_a = 0,2 + 0,8 · ln(1 + v_a) / ln(1 + v_max)
```

Um álbum ouvido 100 vezes mais que outro dá `W = 1` contra `≈ 0,64`, e não `1` contra `0,01`.

Modo de tempo:

- **days:** se algum álbum tem dias marcados. As colunas são os dias do mês. Álbuns sem dias vão para uma coluna extra, SEM DATA (aviso `undated`);
- **albums:** se nenhum álbum tem dias. Uma coluna por álbum, sem afirmação nenhuma sobre o tempo (aviso `noDates`).

Minutos por dia:

- o importador de histórico do Spotify grava o valor exato em `dayMinutes`;
- sem esse dado, o total do álbum é dividido igualmente entre os dias dele (aviso `evenSplit`). A divisão é dita, não escondida.

Avisos aparecem no editor, em "O que o pôster não tinha como saber".

### 2. Grade e eventos

Área útil do A3 (297 × 420 mm): `x 22–275`, `y 34–346`. A faixa de baixo fica para a legenda.

```
x_c = x0 + (c + ½)·(x1 − x0)/C          C = dias do mês (+1 sem data) ou nº de álbuns
y_r = y0 + (r + ½)·(y1 − y0)/n          r = posição do álbum na lista (preferência)
```

Um **evento** é um par álbum × dia. A quantidade `m_e` é o volume naquele dia:

```
w_e = 0,15 + 0,85 · ln(1 + m_e) / ln(1 + m_max)
```

### 3. Campo de fluxo

O campo é calculado numa grade de 3 mm e lido com interpolação bilinear. A direção usada é o vetor normalizado. Em cada ponto `p`:

**Base.** O tempo leva para a direita, e as camadas convergem para o meio (a composição final):

```
F₀ = (0,8 , −0,5·(y − y_c)/h)          y_c = centro da grade, h = meia altura
```

**Fontes.** Cada evento empurra para fora, com alcance e força pela intensidade:

```
σ = 6 + 10·w_e     F += d · 0,9·w_e·exp(−|d|²/σ²) / (|d| + 0,5)      d = p − e
```

**Atratores.** Favoritas e pico do mês:

- *favorita:* fica no dia de maior escuta do álbum, com força `s = 0,35 + 0,65·ln(1 + F_a)/ln(1 + F_max)`, onde `F_a` é a soma das reproduções das favoritas, e raio `R = 14 + 20·s` mm;
- *pico:* o dia com mais escuta somada no mês, com `s = 0,5` e `R = 22`. Não é criado se ficar a menos de 8 mm de uma favorita.

```
g = 2s·exp(−|d|²/R²)      F += g·(1,2·giro·t̂ − 0,5·d̂)
```

`t̂` é a tangente, e o sinal do `giro` vem da semente. O pigmento gira em volta e é puxado para dentro.

**Trocas de álbum (interferência).** Entre dois dias de escuta consecutivos, quando o álbum principal muda, um vórtice nasce no ponto médio entre os dois eventos:

```
s = 0,25 + 0,35·min(w_a, w_b)     r = max(10, 0,6·distância)     F += 1,5s·exp(−|d|²/r²)·(±t̂)
```

O sentido do vórtice segue a direção da troca: para baixo ou para cima na lista.

**Turbulência.** É o rotacional de um ruído de valor com semente, na escala de ~38 mm. Não tem fontes nem sumidouros. A amplitude `T` é **medida nos dados**:

```
modo days:    T = 0,45·trocas + 0,35·min(1, CV_semanal) + 0,2·sobreposição
modo albums:  T = 0,2·min(1, (n − 1)/5)
```

- *trocas* = fração de dias consecutivos de escuta em que o álbum principal muda;
- *CV_semanal* = desvio-padrão ÷ média dos minutos por semana;
- *sobreposição* = média de (álbuns no dia − 1) ÷ (n − 1).

Os controles só ajustam a escala do que foi medido:

```
T_final = T · (0,4 + 0,6·turbulência/0,35)
```

No valor padrão do controle, o ganho é 1.

### 4. Linhas

Orçamento: `B = round(1500·(0,4 + densidade))` linhas. Cada evento recebe `K_e = max(2, round(B·w_e/Σw))`.

Cada linha:

- nasce num disco de raio `1,5 + 5·w_e` mm em volta do evento (ângulo e raio vêm da semente);
- é integrada por RK2 (ponto médio), com passo de 1 mm:
  - comprimento `L = (40 + 160·w_e)·(0,5 + 0,5·fluxo/0,6)` mm;
  - **40% para trás e 60% para frente**: o pigmento se espalha em volta do momento em que tocou e segue para o resto do mês;
- tem espessura `0,1 + 0,4·w_e` mm e opacidade `0,3 + 0,45·w_e`;
- tem cor dada pela paleta do álbum. A linha `k` de `K` usa a cor cuja fatia acumulada contém `(k + ½)/K`, ou seja, as cores aparecem na proporção em que cobrem a capa;
- é desenhada em ordem de tempo (coluna) e depois de álbum.

**Até as bordas (0.5.0):** a grade só posiciona as fontes; ela nunca interrompe uma linha. Uma linha segue até a borda física da folha (e 6 mm além, onde o canvas a corta). Antes, toda linha parava 10 mm antes da borda.

**Alcance (0.5.0, `reach`, padrão 0,4):** uma fração `0,2·alcance` das linhas de cada evento é levada muito mais longe, `L·(2,2 + 2,4·alcance)`, com 55% da espessura e 60% da opacidade: fios finos que atravessam a grade e chegam às extremidades. Quais linhas vão longe vem de uma sequência própria da semente (`reach`), então as outras linhas não mudam.

**Mistura óptica:** `multiply` sobre fundo claro, `screen` sobre fundo escuro. Onde camadas se encontram, as cores se misturam. Não ficam faixas separadas.

**Legibilidade:** um pigmento a menos de ΔE OKLab 0,14 do fundo tem a luminância deslocada em passos de 0,05 até se separar.

### 4b. Arranjos (0.5.0, `layout`)

A grade tempo × camadas é sempre calculada no retângulo `PLOT`; o arranjo só decide onde ela fica na folha. Dados, eventos e pesos são os mesmos em todos.

| Arranjo | Tempo | Camadas |
|---|---|---|
| `drift` (padrão) | da esquerda para a direita | empilhadas de cima para baixo |
| `diagonal` | sobe do canto inferior esquerdo ao superior direito (−0,5 rad) | perpendiculares à diagonal |
| `rise` | de baixo para cima | lado a lado |
| `radial` | gira em volta de um centro (94% de uma volta) | anéis concêntricos, de 30 a 122 mm |

O fluxo que carrega o pigmento ("para frente no tempo, em direção à camada do meio") é calculado no referencial do arranjo e girado para a folha com o mesmo comprimento. O blueprint do editor desenha a grade pelo mesmo mapeamento.

**Waves (0.5.0):** `span` (tamanho da fita; acima de 1 os laços externos saem da folha) e `anchor` (centro da fita, em frações da folha). Padrão 1 e (0,5; 0,44), o desenho de 0.4.0.

### 5. Fundo calculado (sem sorteio)

A partir dos pigmentos ponderados (peso da cor × `W_a`), em OKLab:

- `L̄` é a luminância média;
- `C̄` é o croma médio;
- `h̄` é o matiz da média vetorial de `(a, b)`.

| Candidato | L | C | matiz | harmonia |
|---|---|---|---|---|
| tom derivado | 0,91 se `L̄ < 0,58`, senão 0,21 | 0,03 | `h̄` | 1 |
| complementar suave (só se `C̄ > 0,08`) | idem | 0,035 | `h̄ + π` | 0,85 |
| neutro claro | 0,955 | 0,008 | `h̄` | 0,6 |
| neutro escuro | 0,17 | 0,01 | `h̄` | 0,55 |

Contraste é a média ponderada de `|L_fundo − L_pigmento|`. Entre os candidatos com contraste ≥ 0,3, vence o de maior harmonia; se nenhum chega a 0,3, vence o de maior contraste. A legenda é escura se `L_fundo > 0,62`, e clara caso contrário.

O editor não tem mais manchas de cor em volta do pôster: o palco é neutro, para não competir com o fundo calculado.

### 6. Determinismo

**Mesmos dados + mesma semente + mesma versão = o mesmo pôster**, linha por linha. Isso é testado em `test/field.test.mjs`. A semente decide apenas:

- os pontos de partida dentro de cada disco de evento;
- o sentido de giro dos atratores;
- a fase do ruído da turbulência.

Ela não muda nada que vem dos dados: fundo, pesos, `T`, posições e número de linhas.

### Blueprint

`fieldBlueprint()` desenha o pôster **só com vetores**, sem imagem nenhuma, nas coordenadas do próprio pôster:

- grade de dias (semanas marcadas) e camadas;
- eventos (área ∝ `w`) e segundo anel nas favoritas;
- fontes de pigmento (retângulos com as cores);
- atratores (mira e raio);
- uma linha de fluxo por evento;
- vórtices das trocas;
- zona de convergência.

As nove legendas (PERÍODO DE ESCUTA, CAMADAS DE ÁLBUNS, EVENTOS DE ESCUTA, FAIXAS REPETIDAS, FONTES DE PIGMENTO, PONTOS ATRATORES, CAMPO DE FLUXO, TURBULÊNCIA, COMPOSIÇÃO FINAL) seguem estas regras:

- **desktop:** ficam nas margens, com guias horizontais até a borda da grade e depois até o texto. Em cada lado, as legendas mantêm a ordem vertical das âncoras e o espaçamento segue a altura real do texto, então as guias não se cruzam nem se sobrepõem;
- **tablet e celular:** marcadores numerados, afastados entre si por repulsão, e a legenda em blocos ao lado ou abaixo.

## 0.3.0: Waves

Waves é a linguagem visual principal do pôster. Vem de art.gasparian.co/waves, que estudei em 08/12/2026:

- um fundo chapado e saturado, com grão fino;
- uma "fita" feita de centenas de laços fechados de traço finíssimo, cujo espaçamento produz moiré;
- laços deformados em lóbulos e dobras, girados em profundidade, de modo que as folhas da fita se sobrepõem e se estrangulam;
- a cor anda ao longo do índice do anel;
- os anéis de dentro ficam por cima;
- a composição é centrada.

O suminagashi continua como referência complementar: cada laço é deposto dentro dos anteriores, e o tempo se lê do centro para fora. As famílias de marmorização (0.2.0) continuam disponíveis em Form.

Implementação: `app/engine/waves.js`, desenhada em `render.js` (`renderWaves`) e testada em `test/waves.test.mjs`.

| Dado | Função visual | Regra |
|---|---|---|
| **Dia do mês** | índice do anel | anel `i` de `N` ↔ dia `1 + (i/(N−1))·(dias−1)`: dentro é o dia 1, fora é o último dia |
| **Tempo de escuta no dia** | abertura da fita | raio `= Rin + (Rout − Rin)·(0,3·t + 0,7·acumulado)`. Dias cheios afastam os laços em folhas largas; dias vazios os apertam em moiré denso |
| **Tempo total** | número de laços | `N = (90 + 290·(1 − e^(−horas/18)))·(0,55 + 0,9·densidade)`, limitado a 48–520 |
| **Álbum ouvido naquele dia** | cor dos laços daquele trecho | o álbum com mais minutos no dia, suavizados em ±1,6 dia |
| **Energia** (calmo ↔ agitado) | número e profundidade dos lóbulos | harmônico dominante `2 + 3,2·energia`, amplitude `fluxo·(0,025 + 0,2·energia)`. O calmo fica oval; o agitado, com até cinco lóbulos fundos |
| **Humor** (melancólico ↔ alegre) | sobe ou afunda | os laços se abrem para cima (alegre) ou cedem para baixo (melancólico), `±0,11·R` |
| **Duração das faixas** | dobra em profundidade | acima de 330 s, uma dobra lenta; de 200 a 330 s, duas; abaixo de 200 s, três |
| **Semanas com escuta** | quanto a fita gira e se inclina | dobra `·(0,6 + 0,6·semanas/5)`; inclinação oscila `1 + 0,5·semanas` vezes ao longo do mês |
| **Faixas favoritas** | um enrugamento nos laços do dia em que tocaram | harmônico 7 a 10, amplitude `log₂(1 + reproduções)·0,012`, num raio de ±0,35 dia |
| **Cor dominante da capa do álbum mais ouvido** | o fundo | saturada em 12% (× Chroma) |
| **Cores secundárias** | os traços | a paleta do álbum, sem a cor do fundo, afastada do fundo até ΔE OKLab ≥ 0,16 |
| **Saturação da capa** (croma OKLCh médio) | velocidade da cor ao longo dos anéis | `anéis por cor = 30 − 90·saturação`, entre 8 e 32: capas vivas mudam rápido |
| **Contraste da capa** (ΔE entre dominante e secundárias) | espessura do traço | `0,16 mm·(1 + 0,9·(1 − contraste/0,5))`: capas contrastadas ganham fio de cabelo |
| **Luminância do fundo** | cor da legenda | fundo com L > 0,62 leva legenda escura; abaixo disso, clara |
| **Semente** | fases dos lóbulos, sentido do giro | os mesmos dados, a mesma semente e a mesma versão dão o mesmo pôster |

As métricas da capa (dominante, secundárias, saturação, luminância e contraste) são as do Album Colors. São calculadas em `coverMetrics()` a partir da paleta que o k-means em OKLab extrai da capa, no aparelho. A capa não é guardada nem desenhada.

Os controles de Form valem também aqui:

- **Flow:** profundidade dos lóbulos;
- **Vibration:** quanto os lóbulos derivam e giram ao longo do mês;
- **Turbulence:** a dobra e a inclinação;
- **Density:** o número de laços;
- **Bleed:** a espessura do traço;
- **Grain:** o grão.

O SVG exporta cada laço como um caminho vetorial.

## 0.2.0: o blueprint

Inspirado no diagrama do GenCup (linhas dos times, gol, campo de gravidade, cada célula é uma fatia do jogo, densidade do pincel = drama).

| GenCup | Album Poster |
|---|---|
| cada célula é uma fatia do jogo | o caminho padrão (`calendar`) divide a folha numa grade de 7 colunas: cada célula é um dia do mês, e as gotas da sessão caem na célula do seu dia |
| linhas do time da casa / visitante | cada álbum tem um lado (esquerda, direita, topo, base, diagonais) e penteia a água a partir dele nas semanas em que tocou. Energia → número e força dos traços; humor → inclinação (alegre sobe, melancólico desce); energia baixa → faixa larga e suave |
| gol + campo de gravidade | cada faixa favorita é um gol: núcleo saturado e um vórtice (`gravity`) que gira a água ao redor |
| tentativa no alvo | cada gota marcada como cruz no blueprint |
| densidade do pincel = drama | minutos da semana multiplicam a força de todos os gestos |

Além disso: as **ondas** da semana têm comprimento proporcional à duração média das faixas; dois álbuns na mesma semana cortam uma **costura** (`seam`, pente fino) quando a distância OKLab entre as capas passa de 0,22, ou se **fundem** (`merge`, vórtice) quando as capas concordam. O humor ordena as tintas (a mais luminosa abre os álbuns alegres) e, nos melancólicos, deixa mais anéis de água limpa.

A leitura do álbum (`character.js`) combina o gênero do Deezer e as tags do MusicBrainz (uma tabela de ~80 gêneros com energia, humor e gesto), as tags de humor (melancholic, happy…), o BPM médio (peso 0,35), o volume médio (0,2) e a duração das faixas. Sem nada disso, vale 0,5 e nada é declarado.

A arte é consequência dos dados. Toda decisão do pôster vem de um dado de entrada ou de um fluxo pseudoaleatório semeado por `(semente, assunto da decisão)`.

## Pipeline

```
dados do mês ──► normalize ──► sessões (dia, álbum, minutos, favoritas)
                                  │
                                  ▼
                  partitura: gotas em ordem cronológica
                  + gestos de fim de semana (onda, pente, sopro)
                                  │
                                  ▼
                  superfície: polígonos de tinta em mm (marble.js)
                                  │
                                  ▼
                  papel: camadas por idade, sangramento, borda,
                  grão, poros, fibras (render.js) ──► PNG / SVG
```

1. **`normalize`** valida os álbuns: título e artista são obrigatórios. Os dados opcionais que faltam recebem um valor neutro, e cada estimativa é **listada** em `stats.estimated`, para a interface avisar.
2. **Sessões.** Cada dia em que o álbum foi ouvido é uma sessão.
   - Se a pessoa não marcou os dias, eles são escolhidos por um fluxo semeado. A quantidade é `1 + 1,1·√reproduções`, limitada a 16.
   - Os minutos do álbum são divididos entre as sessões.
   - As faixas favoritas são atribuídas a sessões.
3. **Partitura.** As sessões são lidas em ordem, por dia e depois por preferência.
   - Cada sessão pinga gotas concêntricas.
   - Ao virar a semana, a água recebe os gestos daquela semana.
4. **Superfície** (`marble.js`). Os deslocamentos de marmorização matemática (Lu, Jaffer et al., *Mathematical Marbling*, IEEE CG&A, 2012):
   - **gota** em `c` com raio `r`: `p' = c + (p − c)·√(1 + r²/|p − c|²)`. Preserva áreas, e por isso a tinta anterior vira anel;
   - **pente** pela reta `b + t·m`: `p' = p + z·e^(−d/λ)·m`, onde `d` é a distância à reta;
   - **onda** plana: `p' = p + A·sin(2π(p·u)/λ + φ)·n`;
   - **sopro**, uma rotação que decai em gaussiana a partir de `c`.

   As arestas esticadas são reamostradas (no máximo 1,6 mm), e a tinta empurrada para longe da folha é descartada.
5. **Papel** (`render.js`). Veja a seção "Textura" abaixo.

A geometria é calculada sempre em milímetros, sobre o A3 (297 × 420). A resolução só existe no renderizador. Por isso a prévia e o arquivo de 300 DPI são o mesmo pôster.

## Mapeamento dado → variável visual

| Dado | Variável visual | Regra |
|---|---|---|
| **Mês e ano** | número de dias, divisão em semanas, posição no tempo | dia `d` → `u = (d − 0,5)/dias`, uma posição ao longo do caminho do mês |
| **Ordem de preferência** | faixa (lane) e prioridade | o 1º álbum corre pelo centro; os seguintes se alternam do centro para fora. Em dias empatados, o preferido pinga primeiro |
| **Cor da capa** (dominante) | pigmento principal | primeiro anel de cada sessão |
| **Cores secundárias** | pigmentos de apoio | anéis seguintes, na ordem de área na capa |
| **Cor mais saturada da capa** | núcleo das sessões com favoritas | o último anel, o do centro |
| **Tempo de escuta** (total) | extensão: quanto da folha a tinta cobre | `cobertura = (0,55 + 0,75·(1 − e^(−horas/25)))·(0,5 + 0,9·densidade)` |
| **Tempo de escuta** (por sessão) | escala da gota | `raio ∝ √(minutos + 4·reproduções favoritas)`; área proporcional ao tempo |
| **Reproduções ÷ faixas** (repetição) | número de anéis por gota | `anéis = 1 + round(peso·(log₂(1 + repetição) + [favorita]))`, de 1 a 7 |
| **Faixas favoritas** | intensidade | aumentam a gota e põem o pigmento mais saturado no centro |
| **Dias de escuta** (distribuição temporal) | posição e ordem de deposição | o que foi ouvido primeiro é empurrado para fora pelo que veio depois. O começo do mês fica nas bordas das formas e mais fundo; o fim fica no centro e na superfície |
| **Intensidade da semana** (minutos da semana ÷ semana máxima) | força dos gestos | amplitude das ondas, deslocamento do pente, ângulo do sopro |
| **Álbuns ativos na semana** | interferência | uma onda plana por álbum; mais álbuns, mais interferência |
| **Número de faixas** | frequência da onda | `comprimento de onda = 297 / (2,5 + 0,45·faixas)` mm; mais faixas, ondas mais finas |
| **Álbum** (identidade) | direção da sua onda | ângulo pelo hash do álbum, girando 0,35 rad por semana |
| **Quantidade de álbuns** | complexidade e diversidade cromática | mais faixas, mais pigmentos, mais ondas e mais traços de pente (`3 + 2·ativos`) |
| **Semanas com escuta** | sinuosidade do caminho | `meandro = 0,6 + 0,35·semanas ativas` |
| **Semente** | variação dentro do mesmo mês | dias estimados, jitter das gotas, fases das ondas, sentido dos sopros, grão |

### Dados ainda não usados (e por quê)

| Dado | Situação |
|---|---|
| Data de cada faixa favorita | o modelo aceita os dias por álbum; dias por faixa ficam para a próxima versão |
| Tags e observações pessoais | sem tradução visual que não seja arbitrária; candidatas a texto na chave de leitura |
| Energia, valência e outras características sonoras | só com fonte confiável e permitida (ver `OPEN_QUESTIONS.md`). As *audio features* do Spotify não devem ser contadas como disponíveis sem verificar os termos atuais. Nada é inventado a partir do gênero |

## Tempo

- O **mês é um caminho** sobre a folha:
  - **Descend:** de cima para baixo, com meandro;
  - **Diagonal:** de canto a canto;
  - **Spiral:** do centro para fora.
- As **semanas** são os blocos de gestos. A cada virada, a água vibra com a música daquela semana.
- O **dia** define a posição da gota no caminho e a ordem em que ela entra.
- **Profundidade é idade.** No papel, a tinta é dividida em três camadas pela ordem em que entrou. As camadas mais antigas sangram até 2,4 vezes mais e ficam com um pouco menos de cobertura.

## Três famílias = pesos sobre os mesmos gestos

| Peso | Flow / Ribbon | Interference / Rings | Cloud / Diffusion |
|---|---|---|---|
| pente | 1 | 0,05 | 0,3 |
| onda | 0,5 | 1 | 0,35 |
| sopro | 0,15 | 0 | 1 |
| anéis | 1,2 | 1,8 | 0,9 |
| anéis vazios (surfactante) | 0,35 | 0,9 | 0,15 |
| espalhamento das gotas | 0,7 | 1 | 1,2 |
| sangramento | 0,45 | 0,3 | 1 |

Os controles da interface (Flow, Vibration, Turbulence, Density, Chroma, Bleed, Grain, Porosity) **multiplicam** esses pesos. Não substituem os dados.

## Textura (papel)

1. Os polígonos são desenhados numa resolução de trabalho de até cerca de 2,6 MP, uma camada por idade. As gotas de surfactante recortam a camada.
2. **Sangramento:** desfoque de três passadas de caixa (≈ gaussiano), em milímetros: `(0,3 + bleed·família·4,5)·(1 + 1,4·idade)`.
3. **Borda:** a diferença entre o desfoque curto e um desfoque 3,5 mm mais largo escurece a orla, até 30%, como a tinta que se acumula na borda.
4. **Na resolução final, por pixel:**
   - **Grão:** parte da cobertura vira pontilhado estocástico (`k → mistura(k, [ruído < k], 0,5·grão)`).
   - **Poros:** fibras (~0,55 mm) e manchas (~9 mm) de ruído de valor recusam o pigmento.
   - **Papel:** tom com fibra, mancha e ruído fino.
   - **Pigmento semiopaco:** 62% cobre e 38% multiplica.

## Determinismo

- Todos os sorteios usam `stream(semente, assunto…)`: mulberry32 semeado por um hash FNV-1a.
- A ordem das operações é fixa, e a versão do algoritmo entra no fluxo de composição.
- A **receita** exportada (`Save recipe`) guarda: app, versão do algoritmo, semente, dados originais, configurações, paleta usada, estatísticas (incluindo o que foi estimado) e a folha em mm.
- **Testes:**
  - geometria idêntica para a mesma receita;
  - outra semente dá outra geometria, com a mesma música e a mesma paleta;
  - mais tempo dá mais cobertura;
  - a ordem, os dias e a repetição mudam a composição;
  - as famílias mudam os gestos, não as gotas.
- **Hash de pixels:** no Chromium, dois renders da mesma receita deram o mesmo hash.
- **Limite:** a rasterização de polígonos pelo canvas pode diferir em detalhes de antisserrilhado entre navegadores. A **geometria** é exata; o **pixel** é estável dentro do mesmo motor de navegador.

## Desempenho medido (Chromium, desktop)

| Etapa | Tempo |
|---|---|
| composição (3 álbuns, 21 sessões, ~10–17 mil vértices) | 17–100 ms |
| prévia de 920 px | ~0,6 s |
| PNG A3 300 DPI (3508 × 4961) | ~4,8 s, arquivo de ~39 MB |

A prévia é desenhada primeiro em 420 px e depois na resolução da tela, com transição suave entre as duas.

## Formato e exportação

- **A3 retrato** (297 × 420 mm) e margem de segurança de 12 mm para o texto. A borda opcional (Border) deixa papel limpo em volta da tinta.
- **PNG:** A3 a 300 DPI, ou 1600 px para tela.
- **SVG:** os polígonos de tinta e a chave de leitura, sem grão nem papel. As fontes são referenciadas pelo nome, não embutidas.
- **Cor:** sRGB. CMYK não é gerado no navegador. Para impressão profissional, converter com o perfil da gráfica (por exemplo, FOGRA39 ou 51); as cores saturadas de tela, sobretudo azuis e verdes, podem perder croma. A exportação também ainda não grava DPI nem perfil ICC dentro do PNG.
