# album-poster

> **Protótipo funcional (v0.5.0).** Uma ferramenta web de design gráfico generativo: o mês de escuta de uma pessoa vira um pôster. Cada álbum é um pigmento tirado da capa; quando e quanto foi ouvido decide por onde ele flui. `album-poster` é um nome técnico provisório; o nome do produto ainda não foi escolhido.

Não é uma retrospectiva de streaming. É uma ferramenta para criar um objeto gráfico. A pessoa escreve o nome dos álbuns que ouviu num mês; a capa empresta as cores e o consenso sobre a música (gênero, andamento, volume, duração das faixas) decide a forma. Se quiser, informa também as faixas favoritas, as reproduções, o tempo de escuta e os dias. O sistema trata isso como os gestos de quem faz suminagashi:
- cada sessão de escuta pinga tinta na água, com as cores do álbum;
- cada semana de música faz a superfície vibrar;
- no fim, o papel recebe o que ficou.

**A capa fornece a matéria cromática. A música fornece os dados. O sistema transforma os dois em composição.**

## Abrir

**https://bragahauser-byte.github.io/album-poster/**: a página de entrada, com pôsteres gerados ao vivo, e o editor em [`/app/`](https://bragahauser-byte.github.io/album-poster/app/).

A publicação é automática: a cada atualização do `main`, o workflow `.github/workflows/pages.yml` roda os testes e publica `index.html`, `landing/`, `app/` e `locales/` no GitHub Pages. A API da galeria pública (`gallery-api/`, Cloudflare Workers + D1, plano gratuito) é publicada por `.github/workflows/gallery-api.yml`, depois da configuração descrita em [`docs/GALLERY.md`](docs/GALLERY.md).

## Rodar localmente

Não há dependências nem etapa de build. Sirva a pasta do repositório com qualquer servidor estático:

```
npx serve .            # ou: python -m http.server
# http://localhost:3000/        entrada
# http://localhost:3000/app/    editor
```

Testes do motor (Node 20 ou mais novo):

```
npm test
```

## O que o protótipo faz

- **Field (padrão, v0.4.0):** tempo, intensidade e pigmento. As regras estão em [`docs/GENERATION_SYSTEM.md`](docs/GENERATION_SYSTEM.md):
  - a grade é o mês (dias × álbuns);
  - cada dia de escuta de um álbum emite linhas com as cores da capa, na proporção em que a cobrem;
  - minutos e reproduções, em escala log, dão densidade, comprimento e espessura;
  - favoritas e o pico do mês são atratores;
  - a turbulência é medida nos dados: trocas de álbum, semanas desiguais e dias compartilhados;
  - o fundo é calculado a partir dos pigmentos;
  - sem números, os pesos são iguais; sem datas, a grade é por álbum. **Nada é inventado**, e o editor diz o que faltou.
- **Blueprint só em vetores:** grade, eventos, atratores, fluxo e turbulência, com nove legendas ligadas por guias, sem imagem nenhuma. É responsivo: 12 colunas no desktop, 8 no tablet e 4 no celular.
- **Galeria:**
  - a coleção: 12 pôsteres de álbuns reais, um por perfil de ouvinte (indie rock, rock clássico, samba, MPB, suingue brasileiro, nova música brasileira, eletrônica, pop, R&B alternativo, hip-hop, indie folk e dream pop, pop latino e experimental), todos em Field ou Waves e gerados ao vivo pelo motor (as exportações finais estão em `assets/posters/`);
  - pôsteres publicados pelas pessoas com nome, sem login: **Publicar pôster** → nome → confirmar. Só a imagem (sem lista de álbuns nem números) e o nome ficam públicos;
  - denúncia e remoção. Ver [`docs/GALLERY.md`](docs/GALLERY.md).
- **Álbum, música ou gênero (v0.6):** o grupo 01 do editor (Música) escolhe do que o pôster é feito.
  - **Álbum:** como antes, busca no Deezer, cores da capa.
  - **Música:** busca de faixas no Deezer; a música lê o próprio BPM, volume e duração, os gêneros do disco em que está e as tags do MusicBrainz, e as cores vêm da capa desse disco. Um pôster começado por uma música é desenhado em Waves, a forma que responde à energia, ao humor e à duração.
  - **Gênero:** doze gêneros (heavy metal, funk brasileiro, samba, MPB, forró, música brasileira, rock, indie rock, música eletrônica, hip-hop, jazz e pop). Cada um traz vertentes reais como camadas, uma paleta desenhada para ele (o único lugar em que a cor é escolhida pelo gênero; pôsteres de álbum continuam só com as cores das capas), o seu pulso escrito no mês e a forma que lhe cabe. Ver `app/genres.js`.
  - As camadas podem ser misturadas: um gênero mais um álbum ou uma música.
- **Abertura em seis versões (v0.6):** o pôster à direita da entrada muda a cada visita (nunca o mesmo da última vez), cada um com sua forma de se construir: o desenho original (#01), anéis (#09), radial (#02), camadas (#04), pulso (#08) e metamorfose (#07). O último quadro é sempre a impressão do pôster; com movimento reduzido, a impressão aparece direto. `?hero=1…6` escolhe uma. Ver `landing/hero-motion.js` e `assets/README.md`.
- **Quatro idiomas:** português (padrão), inglês, francês e espanhol, em `locales/*.json`.
  - O idioma é detectado pelo navegador e pode ser trocado em PT · EN · FR · ES; a escolha fica salva no aparelho.
  - A legenda do pôster, as datas e os números também seguem o idioma.
- **Waves (forma alternativa, v0.3.0):** o mês vira uma fita de centenas de laços finíssimos, lida do centro (dia 1) para fora (o último dia). A linguagem vem de art.gasparian.co/waves.
  - A música curva a fita: energia faz lóbulos; humor faz subir ou afundar; duração das faixas faz dobras.
  - As capas dão a cor: a dominante do álbum mais ouvido é o fundo, e saturação, contraste e luminância têm funções documentadas.
  - Veja `docs/GENERATION_SYSTEM.md`.
- **Importar:**
  - histórico de streaming do Spotify (o JSON que a pessoa baixa da própria conta), lido no aparelho: mês, álbuns, reproduções, minutos, dias e favoritas;
  - captura do Spotify Pie, com leitura assistida e revisão.

  A Spotify Web API e a Apple Music não foram integradas, pelos motivos em [`docs/IMPORTERS.md`](docs/IMPORTERS.md).
- **Voltar para a Home:** o botão "Back to home" mantém o rascunho no aparelho, e a página inicial oferece "Continue your draft".
- **Tudo escuro**, na entrada e no editor. O pôster é a única cor da página.
- **Editor em dois territórios:**
  - à esquerda, um painel com sete grupos: Albums (sempre o primeiro, com a busca por nome), Month, Form, Colour & Paper, Texture, Composition e Export. Só Albums começa aberto; o resto é opcional;
  - à direita, o pôster A3 grande, com zoom e aproximação do tamanho real.
- **Mês de exemplo no editor:** os três álbuns reais do primeiro pôster da coleção, com escuta imaginada, identificados como exemplo na interface.
- **Adicionar álbum pelo nome:** a busca usa a API pública do Deezer (álbum, faixas, BPM e volume) e as tags do MusicBrainz (o consenso dos ouvintes sobre o gênero). Daí sai a leitura de cada álbum: calmo ↔ agitado, melancólico ↔ alegre, faixas curtas ou longas. A leitura aparece no cartão e pode ser corrigida com dois sliders.
- **Blueprint, como o do GenCup:** cada célula do pôster é um dia do mês; cada álbum penteia a água a partir do seu lado (linhas mais fortes e frequentes quanto mais agitado, subindo se alegre, descendo se melancólico); favoritas são gols com campo de gravidade; dois álbuns na mesma semana cortam uma costura quando as capas contrastam e se fundem quando concordam. O botão Blueprint sobrepõe esse diagrama ao pôster.
- **Álbuns:** adicionar pela busca ou à mão, editar, remover e reordenar (arrastando ou com setas). A ordem é a preferência.
- **Dados de escuta por álbum:** reproduções, minutos, faixas, dias do mês num calendário e faixas favoritas. Tudo é opcional, e o que falta é estimado e avisado.
- **Paleta:** extraída da capa do álbum encontrado (ou de uma capa enviada pela pessoa), com k-means em OKLab e processamento local. A capa nunca aparece no pôster nem é guardada. A paleta também pode ser editada à mão.
- **Forma:** From the music (padrão: cada álbum move a água do seu jeito: agitado penteia, rítmico vibra, calmo respira) ou uma das três famílias fixas: Flow / Ribbon, Interference / Rings e Cloud / Diffusion.
- **Semente determinística e variações:** os mesmos dados, a mesma semente e a mesma versão geram o mesmo pôster.
- **Exportação:** PNG A3 a 300 DPI (3508 × 4961), PNG de tela, SVG vetorial (sem textura) e a receita em JSON, que pode ser reaberta.
- **Responsivo:** no celular, o pôster fica em destaque e os controles vão para uma folha inferior.
- **Privacidade:** tudo roda no navegador, e os dados ficam no `localStorage` do aparelho. Só o nome buscado sai do aparelho, para o Deezer e o MusicBrainz. A capa é lida para tirar as cores e nunca é desenhada nem guardada.

## Documentação

| Documento | Conteúdo |
|---|---|
| [`docs/ART_DIRECTION.md`](docs/ART_DIRECTION.md) | música como matéria: suminagashi, o método som → líquido e a estética dos pôsteres; interface (cores observadas, grid, tipografia, controles) |
| [`docs/GENERATION_SYSTEM.md`](docs/GENERATION_SYSTEM.md) | o motor: pipeline, mapeamento dado → forma, tempo, famílias, textura, determinismo, desempenho, exportação |
| [`docs/IMPORTERS.md`](docs/IMPORTERS.md) | importadores, formato normalizado, e a pesquisa sobre Spotify (API, termos e arquivo pessoal) e Apple Music (Replay, histórico, custos) |
| [`docs/GALLERY.md`](docs/GALLERY.md) | galeria pública: o que é guardado, proteções, custo zero, teste local e o passo a passo para colocar no ar |
| [`docs/CONCEPT.md`](docs/CONCEPT.md) | o conceito, as entradas e os princípios |
| [`docs/REFERENCES.md`](docs/REFERENCES.md) | todas as referências estudadas e o que cada uma contribui |
| [`docs/PRODUCT_VISION.md`](docs/PRODUCT_VISION.md) | para quem é, a experiência de criação, as funcionalidades |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | fases e o que já foi feito |
| [`docs/OPEN_QUESTIONS.md`](docs/OPEN_QUESTIONS.md) | decisões em aberto: nome, dados externos, direitos, impressão |

## Código

```
index.html, landing/               página de entrada: blueprint, galeria, dados → forma
favicon.svg, manifest.webmanifest  ícone (círculo branco)
locales/                           pt-BR, en, fr, es (as mesmas chaves, testadas)
gallery-api/                       API da galeria: Worker, migrações D1, servidor local
app/
  index.html, style.css, main.js   editor
  i18n.js, i18n-core.js            idiomas: detecção, troca, plurais, datas
  gallery.js                       cliente da galeria (listar, publicar, denunciar)
  render-worker.js                 renderização fora da thread principal (Web Worker)
  demo-data.js                     mês de exemplo do editor (o primeiro pôster da coleção)
  demo-gallery.js                  a coleção: 12 ouvintes, álbuns reais, meses imaginados
  lookup.js                        busca por nome: Deezer (JSONP) e MusicBrainz
  engine/
    field.js     Field: leitura sem invenção, grade, campo de fluxo, atratores, turbulência, fundo
    blueprint.js blueprint vetorial do Field (legendas e guias)
    waves.js     Waves
    rng.js       fluxos pseudoaleatórios semeados
    marble.js    superfície de marmorização: gota, pente, onda, sopro
    compose.js   dados do mês → partitura de gestos e blueprint
    character.js consenso sobre o álbum → energia, humor, gesto
    render.js    papel: camadas, sangramento, borda, grão, poros; PNG e SVG
    palette.js   OKLab, extração de paleta
  fonts/         Instrument Sans e Instrument Serif (SIL OFL 1.1)
test/            testes do motor (node --test)
```

## Direitos

- **Conteúdo de terceiros:** o repositório não contém capas de álbuns, músicas nem imagens de referências. A coleção usa álbuns reais (título, artista, ano e número de faixas conferidos no catálogo); as paletas são só as proporções de cor que o próprio app lê das capas, e os ouvintes e seus meses são imaginados.
- **Marcas:** nenhum asset, logotipo ou fonte da Apple ou de outras plataformas. A referência ao Apple Music é conceitual (ver `docs/ART_DIRECTION.md`).
- **Fontes:** Instrument Sans e Instrument Serif (The Instrument Sans/Serif Project Authors), SIL Open Font License 1.1, em `app/fonts/instrument/` com a licença (`OFL.txt`). Sans em controles, rótulos e números; Serif nos títulos e no mês do pôster.
- **Licença do código:** ainda não definida.
