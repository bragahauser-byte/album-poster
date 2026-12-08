# Perguntas em aberto

## Identidade

- **Nome do produto.** Em aberto de propósito. `album-poster` é só o nome técnico do repositório.
- **Linguagem gráfica.** Primeira direção definida (`ART_DIRECTION.md`). Ainda falta conferir contra a imagem `references/04-desired-fluid-poster-color-language.webp`, que não está no repositório.
- **Tipografia.** Trocada em 08/12/2026 por Instrument Sans e Instrument Serif (OFL). Antes, decidida em 07/12/2026: PP Neue Montreal (projeto pessoal, sem fins lucrativos). Falta testar a chave de leitura impressa em A3.

## Stack

**Decidido para o protótipo (07/12/2026):**
- HTML, CSS e JavaScript (módulos ES), sem dependências nem build;
- geometria vetorial em milímetros, raster com Canvas 2D;
- tudo local no navegador, sem backend;
- testes com `node --test`.

Motivo: a geometria de marmorização é vetorial e barata, e a textura precisa de controle por pixel. Assim tanto o SVG quanto o PNG de 300 DPI saem do mesmo modelo.

Ainda em aberto:
- **Raster:** WebGL ou WebGPU para a textura em tempo real, se a prévia precisar ficar mais rápida ou animada; e Web Worker com OffscreenCanvas para a exportação.
- **Arquivo de meses:** no aparelho, ou com conta e sincronização?
- **Framework:** só se a interface crescer a ponto de pedir um.

## Dados

- Quais dados opcionais realmente mudam a composição? O teste deve ser feito com meses reais.
- Como tratar um mês com um só álbum? E um com trinta?
- Faixas favoritas que aparecem fora dos álbuns listados (singles, playlists): entram?
- O período é sempre um mês, ou também uma semana, uma estação, um ano?

## Fontes de dados externas

Nada será integrado antes de responder:
- **Spotify Web API:** o que os termos de desenvolvedor permitem sobre exibir e transformar dados e capas? Quais escopos são necessários para histórico de escuta, e quais limites o histórico tem?
- **Apple Music API:** requisitos de conta de desenvolvedor e termos de uso das capas.
- **Last.fm:** a API dá histórico de scrobbles com contagem; quais são os termos de uso comercial e não comercial?
- **Exportação de dados pessoais** (o arquivo que a própria pessoa baixa da plataforma): pode ser uma via sem API.

## Direitos autorais

- **Capas de álbuns** são obras protegidas, normalmente da gravadora ou do artista.
  - O repositório não contém nenhuma capa.
  - Na aplicação, a capa entra só como imagem fornecida pela pessoa e é usada para extrair cor. Falta decidir se a capa aparece no pôster.
  - Falta avaliar se exibir capas obtidas por API é permitido pelos termos da plataforma.
- **Nomes de álbuns, artistas e faixas** são informação factual. Mesmo assim, é preciso evitar que o pôster pareça material oficial dos artistas.
- **Música:** o projeto não usa nem distribui áudio.
- **Scraping:** fora de cogitação, tanto de capas quanto de plataformas.
- **Licença do código e dos pôsteres gerados:** a definir. Quem é o autor do pôster gerado? A pessoa, o sistema ou os dois?

## Impressão

- **CMYK:** o navegador gera sRGB. Converter com o perfil da gráfica, fora da ferramenta, ou gerar CMYK num serviço próprio no futuro.
- **PNG sem metadados:** ainda não gravamos DPI (pHYs) nem o perfil ICC dentro do arquivo.
- **Formatos maiores:** A2 a 300 DPI dá cerca de 35 MP. É preciso testar memória no navegador ou gerar em blocos.
- **SVG com textura:** hoje o SVG traz só as formas. Vale embutir a textura como imagem, ou usar filtros SVG?

## Dados de áudio

- As características sonoras (energia, andamento, tom) poderiam guiar a turbulência e a frequência das ondas.
- Só entram se houver uma fonte com termos que permitam esse uso, e com consentimento.
- Os termos atuais das plataformas não foram verificados para isso.
- Nada é inferido do gênero.

## Produto

- O editor deve deixar a pessoa mudar muita coisa ou pouca? Liberdade demais dilui a direção de arte.
- Compartilhamento: só exportar a imagem, ou ter uma página pública por pôster?
- Formatos: proporção de pôster (A-series), story vertical, quadrado?
