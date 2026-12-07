# Visão de produto

## Para quem

- Pessoas que ouvem álbuns inteiros e se lembram dos meses pelo que ouviram.
- Quem gosta de design gráfico e quer um objeto, para imprimir ou compartilhar, em vez de um ranking.
- O próprio autor, como projeto de portfólio em que código e direção de arte trabalham juntos.

## A experiência, em passos

1. Escolher o período, por exemplo novembro de 2026.
2. Adicionar os álbuns do mês, com artista e ordem de preferência.
3. Se quiser, marcar faixas favoritas e informar reproduções ou tempo de escuta.
4. Se quiser, enviar a capa de cada álbum, só para extrair a cor.
5. Ver o pôster ser gerado. Ajustar alguns parâmetros, dentro do sistema e sem quebrá-lo.
6. Exportar em alta resolução e guardar no arquivo pessoal de meses.

## A experiência de criação (protótipo v0.1.0)

É uma ferramenta de design gráfico, não um formulário. A tela tem dois territórios:
- **à esquerda, o painel de controle:** cartões escuros com controles grandes e táteis, em oito grupos. Os ajustes avançados ficam recolhidos;
- **à direita, o pôster:** grande, centralizado e em proporção de impressão. É o único objeto claro e quente da tela, e a atmosfera em volta muda levemente com a paleta.

Cada mudança redesenha o pôster em menos de um segundo: primeiro uma prévia rápida, depois a resolução da tela, com transição suave entre as duas. No celular, o pôster ocupa a tela e os controles ficam numa folha inferior, com abas.

## Funcionalidades

Estado em 07/12/2026: **[x]** = no protótipo.

| | Funcionalidade | Observação |
|---|---|---|
| [x] | Inserção manual de álbuns | adicionar, editar, remover, reordenar |
| [x] | Cadastro de faixas favoritas | por álbum, com reproduções |
| [x] | Organização por mês e ano | calendário de dias de escuta por álbum |
| [x] | Extração de cores das capas | local, em OKLab; a capa não é guardada |
| [x] | Algoritmo generativo de composição | marmorização simulada, três famílias |
| [x] | Editor interativo do pôster | painel à esquerda, pôster à direita |
| [x] | Personalização de parâmetros visuais | Flow, Vibration, Turbulence, Density, Chroma, Bleed, Grain, Porosity, papel, caminho, borda |
| [x] | Semente e variações | histórico das últimas sementes |
| [x] | Exportação PNG (300 DPI) e SVG | o SVG não leva a textura |
| [x] | Receita reabrível (JSON) | dados, semente, versão, configurações e paleta |
| [ ] | Arquivo histórico de pôsteres mensais | hoje só existe o mês atual, no `localStorage` |
| [ ] | Blueprint interativo: de onde vem cada elemento | o log de gestos já existe em `compose().log` |
| [ ] | Importação de plataformas de música | só depois de estudar APIs, termos e permissões |

## Como saber se deu certo

- Dois meses diferentes geram pôsteres claramente diferentes, e os dois são bons.
- Um mês com poucos dados (três álbuns, sem números) ainda gera uma peça forte.
- Uma pessoa entende o próprio pôster depois de ler a chave de leitura.
- O pôster impresso em A2 se sustenta como peça gráfica, sem explicação.

## O que não é

- Um clone de retrospectiva de streaming.
- Um gerador de mosaico de capas.
- Uma rede social. Compartilhar pode existir, mas não é o centro do produto.
