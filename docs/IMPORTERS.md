# Importadores

Pesquisa feita em 08/12/2026. Todo importador produz o mesmo formato normalizado, descrito em `app/importers/normalized.js`:

```
{ period: {month, year}, albums, artists, tracks, playCounts, listeningDuration, genres, source, confidence, notes }
```

Regras que valem para todos:

- **Nada é inventado.** Campo que a fonte não tem fica `null` ou vazio, e o que falta aparece em `notes`.
- **Cada álbum guarda a origem e a confiança:**
  - `exact`: lido de um arquivo de exportação;
  - `derived`: calculado de dados exatos por uma regra documentada;
  - `manual`: digitado ou confirmado pela pessoa.
- **A pessoa revisa antes de usar.** Pode marcar e desmarcar álbuns e corrigir tudo depois no editor.
- **Privacidade:** o processamento é local. Nenhum arquivo é enviado nem guardado; o editor guarda só a receita, no `localStorage`. Só o botão "Read covers" envia título e artista ao Deezer e ao MusicBrainz, e o próprio botão avisa disso.

| Pasta | Fonte | Estado |
|---|---|---|
| `app/importers/spotify/` | Histórico de streaming do Spotify (JSON do próprio usuário) | **implementado** |
| `app/importers/spotify-pie/` | Captura de tela do Spotify Pie, com leitura assistida | **implementado**, com revisão obrigatória |
| `app/importers/manual/` | Álbuns digitados ou buscados por nome | **implementado** |
| `app/importers/spotify/` (API) | Spotify Web API | **não implementado**; motivos abaixo |
| `app/importers/apple-music/` | Apple Music API / MusicKit | **não implementado**; motivos abaixo |

## Spotify: histórico de streaming (JSON)

**Como obter:** em spotify.com, Conta → Privacidade → baixar os dados, opção "Extended streaming history".

- A página de suporte da Spotify (support.spotify.com, "Understanding my data") diz que esse histórico cobre a vida toda da conta.
- A versão anual ("Streaming history") cobre só o último ano e **não tem álbum**.
- A página não informa o prazo de entrega.

**Regras** (`app/importers/spotify/extended-history.js`):

| Dado do arquivo | Uso |
|---|---|
| `ts` (fim da reprodução, UTC) | dia do mês, **no fuso do aparelho**, para que uma sessão de madrugada fique no dia em que aconteceu; filtro de mês e ano |
| `ms_played` | tempo de escuta: todo milissegundo conta |
| `ms_played` somado por dia | `dayMinutes`: minutos exatos de cada dia, usados pela intensidade dos eventos no Field |
| `ms_played ≥ 30 s` | conta como uma reprodução |
| `master_metadata_album_album_name` + `master_metadata_album_artist_name` | agrupamento por álbum |
| faixa sem nome (podcast) | ignorada |
| faixas mais tocadas do álbum (até 3, com 3 reproduções ou mais) | favoritas, marcadas como `derived` |

**É o histórico completo do mês.** Não confundir com "top tracks" da Spotify, que é uma afinidade calculada sobre ~4 semanas, ~6 meses ou ~1 ano, e não uma contagem.

**Gênero:** o arquivo não tem gênero. Ele vem da leitura do álbum (MusicBrainz e Deezer), quando a pessoa pede.

**Base para usar o arquivo pessoal** (leitura de 08/12/2026, não é parecer jurídico):

- a Privacy Policy da Spotify (seção 2) reconhece o direito de portabilidade: "Request a copy of your personal data in electronic format", pela ferramenta "Download your data";
- os Developer Terms e a Developer Policy valem para quem usa a Spotify Platform (API, SDK). Ler um arquivo que a pessoa baixou e trouxe não usa a plataforma;
- mas o arquivo **não está automaticamente livre de restrições**. Os Terms of Use (seção 3) dão permissão "limited, non-exclusive, revocable" para uso pessoal e não comercial, e proíbem redistribuir o Conteúdo da Spotify.

Por isso o projeto:

- lê o arquivo só no aparelho, para a própria pessoa;
- não guarda nem envia o histórico;
- não exibe capas;
- na galeria pública, publica apenas a imagem gerada e o nome escolhido. O pôster publicado não leva lista de álbuns nem números de escuta.

## Spotify Pie (captura de tela)

O Spotify Pie é um site de terceiros. Ele mostra os gêneros e artistas principais num gráfico de pizza, não tem exportação, e não há API dele em que possamos confiar.

**Não há OCR embutido.** Não instalei biblioteca e não prometo uma leitura automática que não existe. A leitura é assistida:

1. a captura aparece na tela, no aparelho;
2. a pessoa copia o texto com o reconhecimento do próprio sistema e cola:
   - Texto ao Vivo, no iPhone, iPad e Mac;
   - Extrator de Texto do PowerToys, no Windows;
   - Google Lens, no Android;
3. `parsePieText` separa gêneros (com a porcentagem, quando está escrita) e artistas;
4. a pessoa revisa cada linha.

Tudo que vem daqui é `manual`. O Pie não tem álbuns, minutos nem dias. Os artistas viram atalhos de busca.

## Spotify Web API: por que não foi implementada

Fontes lidas em 08/12/2026:

- developer.spotify.com/blog/2026-02-06-update-on-developer-access-and-platform-security
- developer.spotify.com/blog/2026-12-08-updates-to-spotify-for-developers
- developer.spotify.com/policy
- developer.spotify.com/terms

A Policy e os Terms (versão 11) valem para desenvolvedores existentes a partir de 07/01/2027 e, para novos, desde o cadastro.

1. **O uso conflita com a Developer Policy.**
   - A seção III.13 proíbe analisar o conteúdo ou o serviço da Spotify "para qualquer finalidade", incluindo criar métricas de audiência derivadas e perfis de usuários.
   - Os Terms (IV.2.2.2) proíbem criar obras derivadas do conteúdo da Spotify, inclusive da capa; a única exceção é redimensionar.
   - Um pôster gerado a partir da escuta e das cores da capa obtidas pela API é exatamente isso.
2. **O acesso é limitado.**
   - O nível Personal (antigo Development Mode) atende até 5 usuários.
   - Pelo post de fevereiro, o Development Mode exige conta Premium e permite um Client ID por desenvolvedor.
   - O nível Business exige empresa registrada e verificação KYB.
   - Seria preciso aprovação da Spotify para um caso de uso que, pelo item 1, não seria aprovado.
3. **Os dados não servem para um mês.**
   - `GET /me/player/recently-played` devolve no máximo 50 itens por página, com o escopo `user-read-recently-played`.
   - `GET /me/top/{artists|tracks}` dá afinidade, não contagem, em três janelas fixas, com o escopo `user-top-read`.
   - Nenhum dos dois reconstrói um mês passado.

Conclusão: **nenhum escopo OAuth é pedido, nenhum Client ID é usado.** O histórico vem do arquivo que a própria pessoa baixa da Spotify (dados pessoais dela, pelo direito de acesso), lido só no aparelho, sem passar pela plataforma de desenvolvedores. Se a Spotify vier a permitir esse uso por escrito, a integração entra como `app/importers/spotify/api.js` com os mesmos dois escopos acima, e só eles.

## Apple Music: por que não há conexão

Fontes: documentação da Apple Music API, lida pelos dados JSON das páginas em 08/12/2026:

- `get-v1-me-recent-played-tracks`
- Replay: `GET /v1/me/music-summaries`, e o índice da API (grupo `history`)
- `user-authentication-for-musickit`
- `generating-developer-tokens`

Cada tipo de dado da Apple é uma coisa diferente:

| Dado | O que a API dá | Serve para um mês? |
|---|---|---|
| **Replay** (`GET /v1/me/music-summaries`) | top artistas, álbuns e músicas do **ano**, só com `filter[year]=latest` | **não**: é anual |
| **Tocadas recentemente** (`/v1/me/recent/played/tracks`) | no máximo 30 por página, **sem a data** de cada reprodução | **não**: não dá para saber em que dia tocou |
| **Histórico** (grupo `history`) | músicas e estações tocadas recentemente | **não**: mesma limitação, sem datas por reprodução |
| **Catálogo** | álbuns, artistas, capas | não é escuta; a busca por Deezer e MusicBrainz já cobre |

**Custo e tokens:**

- toda requisição exige um developer token assinado, e isso exige o Apple Developer Program (US$ 99 por ano);
- dados do assinante exigem também o Music User Token, obtido pelo MusicKit com o login da pessoa;
- o projeto não paga planos, então não há conexão.

**Decisão:** o caminho "Conectar Apple Music" aparece no editor como **indisponível**, com o motivo, e encaminha para a entrada manual. Não prometemos dados mensais que a API não oferece, não fazemos scraping e não simulamos uma API que não existe.
