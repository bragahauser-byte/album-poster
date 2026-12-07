# Direção de arte

> Estado em 07/12/2026: primeira direção, validada num protótipo funcional (`app/`). O nome do produto continua em aberto; `Album Poster` é provisório.

## Ideia central: música como matéria

O pôster não ilustra a música. Ele registra o mês de escuta como se a pessoa tivesse pingado tinta numa bandeja de água, um dia de cada vez, e no fim pousado uma folha de papel sobre a superfície.

- Cada álbum é um **pigmento**.
- Cada sessão de escuta é uma **gota**.
- Cada semana de música faz a água **vibrar**.

A imagem final é o que sobrou desse processo, e por isso guarda a ordem e a intensidade do mês.

Três referências constroem essa ideia. Cada uma contribui com uma coisa diferente.

## 1. Suminagashi: o comportamento da matéria

Fontes lidas em 07/12/2026:
- [JAANUS, verbete *suminagashi*](https://projects.mcah.columbia.edu/jaanus/node/934);
- [Metropolitan Museum, "Playing with Paper: Suminagashi and Orizome"](https://www.metmuseum.org/ja/perspectives/playing-with-paper), de 2014, com a demonstração da conservadora Yukari Hayashida.

O que importa do processo:

- **Tinta flutuante.** O nome costuma ser traduzido como *floating ink*. Gotas de sumi (e de corantes como índigo e cártamo) flutuam na água e uma folha de papel (muitas vezes ganpishi) é pousada por cima para receber o padrão. O exemplo mais antigo conhecido é do século XII.
- **Dois pincéis alternados.** Um leva tinta; o outro, água com surfactante. Mergulhados um depois do outro no centro, formam **anéis alternados de cor e de vazio**. Cada gota nova empurra as anteriores para fora.
- **Sopro e leque.** Os anéis são deformados soprando ou abanando a superfície antes da transferência.
- **Imperfeição.** A transferência para o papel não é uniforme: há falhas, bordas mais densas, fibras que recusam a tinta.

**Como isso entra no sistema.** O motor não aplica um filtro de mármore. Ele simula o processo:
- polígonos de tinta flutuam;
- cada gota desloca tudo à sua volta, preservando as áreas (é a fórmula usada em marmorização matemática);
- gotas de "surfactante" abrem anéis de papel limpo;
- sopros giram a superfície;
- o papel recebe a tinta com grão, poros e acúmulo nas bordas.

Os anéis concêntricos não são desenhados: eles **acontecem**, porque a sequência de gotas os produz.

## 2. Apple Music, "Made by Sound": o método som → líquido

Fonte lida em 07/12/2026: [It's Nice That, "Apple Music rebrand"](https://www.itsnicethat.com/features/apple-music-rebrand-graphic-design-spotlight-281026), de Elizabeth Goodspeed, publicado em 28/10/2026. A identidade é da TBWA\Media Arts Lab, com produção do Optical Arts.

O que o artigo descreve:
- **Máquina e software próprios.** O software transforma notas musicais em ondas senoidais, e uma máquina faz um óleo vibrar com elas.
- **Escolha do meio.** Foram testados óleos de várias viscosidades até achar um que reagisse ao som sem se desfazer.
- **Acordes complexos falharam.** Produziam imagens confusas. A equipe passou a partir do efeito visual desejado e voltar até as notas que o geravam.
- **Sistema.** São poucas variações de ondulação, cada uma ligada a um recurso do serviço. Funcionam também em imagens estáticas, sugerindo movimento.

**O que aproveitamos, como método:**
1. **O som move um meio, e o meio forma a imagem.** Aqui, a música de cada semana vira ondas planas que deslocam a superfície da água. Cada álbum ouvido gera uma onda, e as ondas se somam e **interferem**.
2. **Poucas frequências, escolhidas.** Muitas ondas viram ruído. O número de ondas é limitado aos álbuns ativos na semana, e o comprimento de onda vem do número de faixas do álbum.
3. **Estático que sugere movimento.** O pôster é uma imagem parada que guarda a deformação.

**O que não usamos.** Nenhum logotipo, símbolo, fonte, cor, peça gráfica ou imagem da Apple. Também nada que imite comunicações da Apple ou sugira endosso, como pedem as [diretrizes de identidade do Apple Music](https://marketing.services.apple/apple-music-identity-guidelines). A referência é conceitual.

## 3. A estética dos pôsteres

**Pendência.** O brief cita `references/04-desired-fluid-poster-color-language.webp` como a referência mais importante, além de imagens anexadas. Esses arquivos não estão no repositório e não chegaram às sessões de trabalho. A direção abaixo segue a **descrição escrita** do brief e precisa ser conferida contra a imagem quando ela for adicionada em `references/`.

Gramática visual pedida e como o protótipo a trata:

| Pedido | No protótipo |
|---|---|
| Campos de cor fluidos, que se expandem | a tinta cobre de 25% a 170% da área da folha, conforme o tempo de escuta; o excesso é empurrado para fora |
| Formas alongadas e fitas de pigmento | traços de pente (*tine*) ao longo do caminho do mês esticam as gotas em fitas (família **Flow**) |
| Sobreposição e transições | três camadas por idade, combinadas com pigmento semiopaco (62% cobre, 38% multiplica) |
| Profundidade | a tinta do começo do mês sangra mais e fica mais funda; a do fim fica nítida na superfície |
| Bordas suaves e porosas | sangramento em milímetros, poros vindos de fibras e manchas do papel |
| Granulação fina e textura de impressão | parte da cobertura vira pontilhado estocástico (aspecto de spray), e o papel tem fibra e tom |
| "Não parecer gradiente borrado" | o grão, os poros e o acúmulo de pigmento nas bordas dão corpo; os anéis e as fitas mantêm a estrutura |
| Movimento capturado | ondas, pente e sopro deformam a tinta já depositada |

### Três famílias, um motor

As famílias não são templates. São **pesos** sobre os mesmos gestos (gota, onda, pente, sopro) e o mesmo papel:

| Família | Gesto dominante | Resultado |
|---|---|---|
| **Flow / Ribbon** | pente ao longo do caminho do mês, inclinando para lados opostos em semanas alternadas | fitas que se cruzam |
| **Interference / Rings** | gotas com muitos anéis alternados e ondas fortes | anéis que interferem, mais próximos do suminagashi |
| **Cloud / Diffusion** | sopros fortes e sangramento largo | campos abertos que se fundem |

Os mesmos dados geram as mesmas gotas nas três famílias. Muda só como a água é trabalhada.

## Cor

- **A capa fornece a matéria cromática, a música fornece os dados, o sistema faz a composição.**
- A paleta de cada álbum vem da capa que a pessoa fornece: k-means em OKLab, cinco cores ordenadas pela área que ocupam. A capa não aparece no pôster.
- Sem capa, a paleta vem do nome do álbum: matiz por hash e croma moderado. A estimativa é sinalizada na interface. **Nenhuma cor é associada a gênero ou emoção.**
- O controle **Chroma** escala a saturação em OKLab, preservando a luminosidade.
- **Papel:** três tons claros (Warm `#F2ECE1`, Cool `#ECEEEB`, Raw `#E5DCCB`), escolhidos para o pigmento. São decisões deste projeto, não cores observadas em referências.

## Tipografia do pôster

- **Mês e ano:** em Cormorant Garamond leve, grandes, no canto inferior esquerdo.
- **Chave de leitura:** álbuns, faixas, tempo, semente, família e versão, em Source Sans 3 pequena.
- **Discrição:** o pôster não é infográfico. A chave pode ser desligada em Composition.

## Interface do editor

### Atmosfera: Belinatti

Observado em https://belinatti.com/ em 07/12/2026, com o navegador headless. A página é um canvas/DOM sobre fundo escuro. Os valores foram lidos dos tokens `:root` da própria página e conferidos por amostragem de pixels da captura:

| Token observado | Valor | Uso no editor |
|---|---|---|
| `--bg` | `#151718` | fundo da página |
| `--grid-line` | `#2c2e2f` | linhas e contornos |
| `--glass-fill` | `rgba(34, 37, 37, .85)` | painéis |
| `--glass-border` | `rgba(255, 255, 255, .06)` | borda interna dos painéis |
| `--media-bg` | `#222525` | fundo do palco do pôster |
| `--tooltip-bg` | `#101111` | campos e trilhos |
| `--text-muted` | `#777777` | metadados |
| `--chip-text` | `#c6c6c6` | texto secundário |
| `--shadow-strong` | `0 8px 40px rgba(0,0,0,.25)` | elevação |
| raios | 16 / 20 / 40 px (card / compacto / pílula) | cartões, campos, botões |

Amostras de pixel: fundo `#151718`, cartões `#202223`, pílula do topo `#222425`, linhas `#262728`.

**O diálogo com o pôster.** Atrás do pôster, dois brilhos radiais muito fracos usam as duas primeiras cores da paleta atual. O ambiente muda com a música sem competir com o pôster, que é o único objeto claro e quente da tela.

### Grid e organização: Porto Rocha, Kunsthalle Basel, UFF

Observado em 07/12/2026:
- **portorocha.com, página do projeto Tom of Finland:** painel fixo à esquerda (387 px), com margem e calha de 8 px, cartões arredondados (raio de 10 px) com título e descrição em dois tons, e mídia grande à direita (raio de 8 px). É a estrutura que o editor adota: painel de cartões e palco com o objeto.
- **Tom of Finland Foundation:** a serifa pesada em grande escala é a voz da marca, e a interface ao redor é neutra.
- **kunsthallebasel.ch/en/visit:** um título serifado enorme, com a segunda linha em cinza; a hierarquia é feita pelo tom, não pelo peso. O editor faz o mesmo nos títulos dos grupos (índice em mono cinza e título em serifa).
- **uff.cfda.com:** uma imagem de tela cheia e tipografia pequena e espaçada sobre ela. Inspira a chave de leitura discreta no pôster.

### Tipografia: Type of Feeling

Em typeoffeeling.com, a home abre com o nome da foundry em uma serifa de display de altíssimo contraste, com ligaduras e terminais expressivos, sobre preto, e texto corrido numa grotesca discreta. As fontes da foundry são comerciais e **não** são usadas.

Alternativas licenciadas (SIL OFL 1.1, licença junto dos arquivos em `app/fonts/`):

| Papel | Fonte | Por quê |
|---|---|---|
| display (títulos, mês no pôster) | **Cormorant Garamond** (Cormorant Project) | serifa de display com contraste alto em pesos leves; dá a voz editorial |
| texto e controles | **Source Sans 3** (Adobe) | grotesca humanista muito legível em tamanhos pequenos |
| metadados | monoespaçada do sistema | números alinhados e "etiquetas" técnicas |

Candidatas para a fase de identidade (não baixadas nem testadas): Instrument Serif, que o próprio Belinatti usa e é OFL; Fraunces; e Newsreader.

### Controles táteis

- **Altura:** botões de 52 px, segmentos de 44 px e ícones de 40 px. Pílulas de raio 40.
- **Superfície:** gradiente sutil de cima para baixo, com luz interna de 1 px no topo e sombra curta.
- **Pressionado:** o botão desce 1 px, encolhe 1,5% e a sombra vira interna.
- **Sliders:** trilho de 10 px e polegar de 30 px na cor do papel, que cresce ao arrastar.
- **Ação principal:** a exportação usa a cor do papel, ligando o botão ao objeto.
- **Avançados recolhidos:** cada grupo mostra no máximo dois ou três controles; o resto fica em "More".

## O que não fazer

- Copiar layout, fontes, logotipos ou imagens de qualquer referência.
- Associar cores a gêneros ou a emoções.
- Pôr capas no pôster.
- Transformar o pôster em infográfico.
