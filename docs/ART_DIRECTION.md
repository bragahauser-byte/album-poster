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

- **Mês e ano:** em Instrument Serif, grandes, no canto inferior esquerdo.
- **Chave de leitura:** álbuns, faixas, tempo, semente, família e versão, em Instrument Sans pequena.
- **Discrição:** o pôster não é infográfico. A chave pode ser desligada em Composition.

## Interface

O Album Poster tem duas referências, e só elas: **GenCup** (Zeh Fernandes) e **Album Colors of the Year**. O Vintage Camera é outro projeto, com outras referências.

### Página de entrada: GenCup e Album Colors

Observado em 07/12/2026.

**gencup.art**
- Abre com uma coluna preta (`#0e0e0e`, cerca de 35% da largura) com texto em caixa alta, 16 px: o nome do projeto em negrito, seguido da frase.
- Os links ficam no pé da coluna, com uma seta (→).
- À direita, o pôster aparece sozinho sobre um cinza claro (`#ececec`).
- O arquivo é preto, em três colunas, com o número e a data de cada pôster em cinza logo abaixo.
- Uma faixa de texto corre: "EVERY MATCH A NEW POSTER ↓".

**albumcolors.com**
- A página inteira toma a cor de uma capa, e recarregar troca a cor.
- O título é enorme (cerca de 9,5vw), em caixa alta, com entrelinha de 0,79 e espaçamento de −5%.
- O conteúdo fica numa moldura de 1 px.
- A lista de álbuns aparece em caixa alta, com o código hexadecimal de cada cor.
- Há textos verticais nas laterais ("REFRESH TO CHANGE COLOR").

**Na página de entrada (v0.2, toda escura):**
1. A abertura do GenCup, com o pôster renderizado ao vivo sobre o preto.
2. O blueprint do GenCup: o pôster com o diagrama de como os dados o construíram, em branco com `mix-blend-mode: difference`, chamadas em monoespaçada fora da folha e a legenda ao lado. (A faixa colorida do Album Colors saiu.)
3. O arquivo preto do GenCup: seis pôsteres ao vivo do mesmo mês.
4. A tabela "dados → forma" e o fim, com a chamada em tamanho de título.

### Editor: a lógica do Figma Make

- **Tema:** escuro em tudo (`#0e0e0e`, campos `#1b1b1b`, texto `#f2f2f2`). O ligado é branco com texto preto.
- **Primeiro passo:** "Add an album", uma busca por nome. Tudo o mais é opcional e começa fechado.
- **Coluna de controles:** escura, à esquerda, separada do resto por uma linha de 1 px.
  - Cada grupo é uma linha: um índice pequeno e cinza, o título em Medium de 14 px e a seta.
  - Sem cartões e sem sombras.
- **Hierarquia:** vem do peso (Book × Medium), do tamanho (30 px nos números de Your Music, contra 11 px em caixa alta nos rótulos) e do entrelinhamento.
  - Títulos com entrelinha de 1,2; notas com 1,5.
- **Controles (valores da v0.1, hoje invertidos no escuro):**
  - planos, com fundo `#f3f3f3` e raio 8;
  - um único preto para o que está ligado: mês, dias, família, interruptor, Export;
  - sliders com trilho de 2 px e polegar preto de 14 px.
- **Área do pôster:** quase preta (`#131313`) com uma grade de pontos brancos a cada 18 px.
  - Onde o mouse passa, os pontos crescem e uma onda curta corre a partir do caminho do mouse.
  - Ela só é desenhada enquanto algo se move, e desliga com movimento reduzido.
  - Dois brilhos muito fracos com as cores da paleta lembram a faixa do Album Colors.
- **Barra de ferramentas:** uma ilha escura flutuante no pé do palco, com o botão Blueprint.
- **Celular:** o pôster fica no topo e os controles vão para uma folha inferior escura, com abas.

### Tipografia

**Instrument Sans** em controles, rótulos, metadados, navegação e números, com peso 400 a 600. **Instrument Serif** só em momentos editoriais: o título "Album Poster" no editor, o diálogo de saída e o mês do pôster.

As duas são SIL OFL 1.1, servidas de `app/fonts/instrument/` com `font-display: swap`, e a Sans é pré-carregada na entrada. Trocaram a PP Neue Montreal em 08/12/2026.

## O que não fazer

- Copiar layout, fontes, logotipos ou imagens de qualquer referência.
- Associar cores a gêneros ou a emoções.
- Pôr capas no pôster.
- Transformar o pôster em infográfico.
