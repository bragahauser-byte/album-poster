# Perguntas em aberto

## Identidade

- **Nome do produto.** Em aberto de propósito. `album-poster` é só o nome técnico do repositório.
- **Linguagem gráfica.** Sai da fase 1 (pesquisa visual), não deve ser decidida antes.

## Stack

Nenhuma escolhida. As questões a responder antes:
- Saída principal em SVG (vetor, impressão) ou canvas/WebGL (texturas, efeitos)? Ou as duas?
- O gerador roda no navegador, num servidor ou nos dois (para exportar em alta resolução)?
- Precisa de backend? A primeira versão pode ser totalmente local.
- Onde guardar o arquivo de meses: no aparelho, ou com conta e sincronização?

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

## Produto

- O editor deve deixar a pessoa mudar muita coisa ou pouca? Liberdade demais dilui a direção de arte.
- Compartilhamento: só exportar a imagem, ou ter uma página pública por pôster?
- Formatos: proporção de pôster (A-series), story vertical, quadrado?
