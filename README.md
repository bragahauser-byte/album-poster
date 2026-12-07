# album-poster

> **Protótipo funcional (v0.1.0).** Uma ferramenta web de design gráfico generativo: o mês de escuta de uma pessoa vira um pôster de tinta flutuante. `album-poster` é um nome técnico provisório; o nome do produto ainda não foi escolhido.

Não é uma retrospectiva de streaming. É uma ferramenta para criar um objeto gráfico. A pessoa informa os álbuns que ouviu num mês e, se quiser, as faixas favoritas, as reproduções, o tempo de escuta e os dias. O sistema trata isso como os gestos de quem faz suminagashi:
- cada sessão de escuta pinga tinta na água, com as cores do álbum;
- cada semana de música faz a superfície vibrar;
- no fim, o papel recebe o que ficou.

**A capa fornece a matéria cromática. A música fornece os dados. O sistema transforma os dois em composição.**

## Abrir

**https://bragahauser-byte.github.io/album-poster/**: a página de entrada, com pôsteres gerados ao vivo, e o editor em [`/app/`](https://bragahauser-byte.github.io/album-poster/app/).

A publicação é automática: a cada atualização do `main`, o workflow `.github/workflows/pages.yml` roda os testes e publica `index.html`, `landing/` e `app/` no GitHub Pages.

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

- **Editor em dois territórios:**
  - à esquerda, um painel de controles em oito grupos: Your Music / Period, Albums, Listening Data, Color, Flow, Texture, Composition e Export;
  - à direita, o pôster A3 grande, com zoom e aproximação do tamanho real.
- **Três álbuns de demonstração**, inventados e identificados como tal na interface.
- **Álbuns:** adicionar, editar, remover e reordenar (arrastando ou com setas). A ordem é a preferência.
- **Dados de escuta por álbum:** reproduções, minutos, faixas, dias do mês num calendário e faixas favoritas. Tudo é opcional, e o que falta é estimado e avisado.
- **Paleta:** extraída de uma capa enviada pela pessoa, com k-means em OKLab e processamento local. A capa nunca aparece no pôster nem é guardada. A paleta também pode ser editada à mão.
- **Três famílias de expressão do mesmo motor:** Flow / Ribbon, Interference / Rings e Cloud / Diffusion.
- **Semente determinística e variações:** os mesmos dados, a mesma semente e a mesma versão geram o mesmo pôster.
- **Exportação:** PNG A3 a 300 DPI (3508 × 4961), PNG de tela, SVG vetorial (sem textura) e a receita em JSON, que pode ser reaberta.
- **Responsivo:** no celular, o pôster fica em destaque e os controles vão para uma folha inferior.
- **Privacidade:** tudo roda no navegador, e os dados ficam no `localStorage` do aparelho. Nada é enviado.

## Documentação

| Documento | Conteúdo |
|---|---|
| [`docs/ART_DIRECTION.md`](docs/ART_DIRECTION.md) | música como matéria: suminagashi, o método som → líquido e a estética dos pôsteres; interface (cores observadas, grid, tipografia, controles) |
| [`docs/GENERATION_SYSTEM.md`](docs/GENERATION_SYSTEM.md) | o motor: pipeline, mapeamento dado → forma, tempo, famílias, textura, determinismo, desempenho, exportação |
| [`docs/CONCEPT.md`](docs/CONCEPT.md) | o conceito, as entradas e os princípios |
| [`docs/REFERENCES.md`](docs/REFERENCES.md) | todas as referências estudadas e o que cada uma contribui |
| [`docs/PRODUCT_VISION.md`](docs/PRODUCT_VISION.md) | para quem é, a experiência de criação, as funcionalidades |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | fases e o que já foi feito |
| [`docs/OPEN_QUESTIONS.md`](docs/OPEN_QUESTIONS.md) | decisões em aberto: nome, dados externos, direitos, impressão |

## Código

```
index.html, landing/               página de entrada (pôsteres renderizados ao vivo)
app/
  index.html, style.css, main.js   editor
  render-worker.js                 renderização fora da thread principal (Web Worker)
  demo-data.js                     três álbuns inventados (demonstração)
  engine/
    rng.js       fluxos pseudoaleatórios semeados
    marble.js    superfície de marmorização: gota, pente, onda, sopro
    compose.js   dados do mês → partitura de gestos
    render.js    papel: camadas, sangramento, borda, grão, poros; PNG e SVG
    palette.js   OKLab, extração de paleta
  fonts/         Cormorant Garamond e Source Sans 3 (SIL OFL 1.1, licenças incluídas)
test/            testes do motor (node --test)
```

## Direitos

- **Conteúdo de terceiros:** o repositório não contém capas de álbuns, músicas nem imagens de referências. Os álbuns de demonstração são inventados.
- **Marcas:** nenhum asset, logotipo ou fonte da Apple ou de outras plataformas. A referência ao Apple Music é conceitual (ver `docs/ART_DIRECTION.md`).
- **Fontes:** Cormorant Garamond e Source Sans 3, sob a SIL Open Font License 1.1. As licenças estão em `app/fonts/`.
- **Licença do código:** ainda não definida.
