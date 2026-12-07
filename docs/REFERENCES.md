# Referências

Estudadas em 07/12/2026 a partir das páginas públicas. Nenhuma imagem das referências foi copiada para este repositório.

## 1. GenCup — Zeh Fernandes

- Site: https://www.gencup.art/
- Instagram: https://www.instagram.com/gen.cup/
- Edições: 2018, 2019, 2022, 2023 e 2026

**O que é.** Um pôster generativo para cada partida da Copa do Mundo ("World cup posters using data of each game. Combining football, code and graphic design"). Cada jogo gera um pôster numerado, publicado no dia. A página de cada partida mostra o pôster, uma versão em vídeo e os dados usados: posse de bola, número de passes e finalizações de cada time.

**Como funciona.** O site publica um "Blueprint" da edição 2026, um diagrama que explica a gramática do pôster:

- **Cada célula do grid é uma fatia do tempo de jogo.** O grid é o relógio da partida.
- **Linhas do time da casa e do visitante** atravessam a página como pinceladas tracejadas, cada time numa direção.
- **Finalização no alvo** vira uma marca de mira na posição correspondente.
- **Gol** vira um **campo de gravidade**, um círculo que puxa as linhas para si.
- **Densidade do pincel é o drama do jogo**: momentos intensos ficam visualmente carregados.
- **Rodapé:** placar, número da partida e data em tipografia pequena.

**O que interessa aqui.**
- Um **vocabulário pequeno e fixo** (grid, linha, marca, campo) que se combina de forma diferente para cada conjunto de dados.
- O dado **vira força ou forma** (gravidade, densidade), em vez de ser escrito como número.
- **Série numerada e datada**: cada peça é uma edição de uma coleção, o que conversa diretamente com "um pôster por mês".
- **Documentar a gramática** (o blueprint) faz parte da obra e ensina a ler o pôster.

**O que não copiar.** A estética específica (fundo preto, linhas tracejadas brancas, grid de campo), a metáfora do jogo e o vocabulário de formas. O que se aproveita é o método: gramática fixa com dados variáveis.

## 2. Album Colors of the Year 2020

- Site: https://albumcolors.com/
- Awwwards: https://www.awwwards.com/sites/album-colors-of-the-year-2020 (Site of the Day, 31/12/2020)
- Autores: José Gasparian, Marcos Rodrigues e Edgard Kozlowski

**O que é.** Uma coleção de 150 capas de álbuns de 2020 organizada pela cor. A descrição diz "A collection of 150 album covers to celebrate the colors in music in 2020" e "Over 150 covers creating a beautiful color palette".

**Como funciona.** No código público da página, cada álbum é um registro com artista, álbum, miniatura da capa, tamanho no grid (há destaques maiores), **uma cor dominante em hexadecimal** e link para o Spotify. A interface:
- tem temas de cor;
- destaca um "álbum do ano";
- permite **esconder as capas**, deixando só o campo de cor de cada álbum;
- carrega as capas sob demanda, quando entram na tela.

**O que interessa aqui.**
- **A cor como resumo de um álbum.** Uma única cor carrega a identidade da capa.
- A opção de **esconder as capas** mostra que a coleção se sustenta só com cor. É exatamente o princípio "a capa é fonte de cor, não ilustração".
- **Curadoria** como forma: a seleção e a ordem também são design.
- **Hierarquia por tamanho** (`size`): alguns álbuns ganham mais área.

**O que não copiar.** O layout em grade de capas e a ideia de uma retrospectiva anual coletiva. Aqui o recorte é pessoal e mensal.

## Síntese: o que se combina

| De GenCup | De Album Colors | Neste projeto |
|---|---|---|
| gramática generativa fixa, dados variáveis | cor dominante como resumo do álbum | o mês de uma pessoa gera a composição; as capas fornecem a paleta |
| série numerada e datada | curadoria e hierarquia por tamanho | um pôster por mês, formando um arquivo pessoal |
| blueprint que explica a leitura | modo "sem capas" | a chave de leitura fica no próprio pôster; capas não aparecem obrigatoriamente |

## Referências da nova direção (07/12/2026)

Os detalhes de cada uma, e como entram no projeto, estão em [`ART_DIRECTION.md`](ART_DIRECTION.md).

| Referência | Papel | O que se usa | O que não se usa |
|---|---|---|---|
| **Suminagashi**: [Met, "Playing with Paper"](https://www.metmuseum.org/ja/perspectives/playing-with-paper), de 2014, e [JAANUS](https://projects.mcah.columbia.edu/jaanus/node/934) | comportamento da matéria | tinta flutuante; anéis alternados de tinta e surfactante; sopro; transferência imperfeita para o papel | um filtro de mármore ou uma textura pronta |
| **Apple Music, "Made by Sound"**: [It's Nice That](https://www.itsnicethat.com/features/apple-music-rebrand-graphic-design-spotlight-281026), de 28/10/2026 | método conceitual | som → vibração → líquido → interferência → forma; poucas frequências escolhidas; o estático que sugere movimento | logotipo, símbolos, fontes, cores, peças ou imagens da Apple; qualquer sugestão de endosso |
| **`references/04-desired-fluid-poster-color-language.webp`** | estética dos pôsteres (a mais importante) | segue a descrição escrita no brief: campos fluidos, fitas, bordas porosas, grão, profundidade | **o arquivo não está no repositório**; falta conferir |
| **GenCup** (seção 1) | lógica dado → linguagem visual | células de tempo, eventos em posições, densidade = intensidade, granulação de pigmento | o campo, o grid e os elementos |
| **Album Colors** (seção 2) | capas como fonte cromática | cor dominante e secundárias, saturação, distribuição | as capas em si; nenhuma raspagem |
| **Belinatti** (belinatti.com) | atmosfera da interface | os tokens observados (`#151718`, `#2c2e2f`, `rgba(34,37,37,.85)`…), os raios e o vidro escuro | as fontes e o layout |
| **Type of Feeling** (typeoffeeling.com) | tipografia | o contraste entre a serifa de display e a grotesca discreta | as fontes comerciais da foundry (usamos Cormorant Garamond e Source Sans 3, OFL) |
| **Porto Rocha**: Tom of Finland e United Flags of Fashion (uff.cfda.com) | grid e composição | painel de cartões à esquerda, objeto grande à direita, calhas de 8 px, tipografia pequena sobre a imagem | os layouts e os elementos de marca |
| **Kunsthalle Basel** (kunsthallebasel.ch/en/visit) | hierarquia | o título serifado grande com uma segunda linha em cinza | a identidade da instituição |
| **Mathematical Marbling** (Lu, Jaffer et al., IEEE CG&A, 2012) | técnica | os deslocamentos de gota, pente e onda | |

## A estudar depois

- Outros sistemas generativos de pôster e identidade com dados, a levantar na fase 1 do roadmap.
- Técnicas de extração de paleta: o protótipo usa k-means++ em OKLab. Comparar com median cut e com pesos por saliência.
- Os termos das APIs das plataformas de música (ver `OPEN_QUESTIONS.md`).
