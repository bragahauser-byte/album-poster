# Conceito

## Em uma frase

O repertório musical de uma pessoa, num período, vira uma composição gráfica: cada mês gera um pôster diferente, mas todos falam a mesma linguagem visual.

## Por que um pôster, e não um relatório

As retrospectivas de streaming mostram números: top 5, minutos ouvidos, gênero mais tocado. A informação é correta, mas a forma é de painel de controle.

A proposta aqui é o oposto. Os dados não aparecem como números. Eles viram **decisões de composição**: quanto espaço uma coisa ocupa, que cor domina, onde a página fica densa e onde respira. Quem conhece o próprio mês reconhece o pôster. Quem não conhece vê uma peça gráfica que se sustenta sozinha.

## Entradas

Primeira versão, informadas à mão:

| Dado | Obrigatório | Observação |
|---|---|---|
| Período (mês e ano) | sim | define a edição do pôster |
| Álbum e artista | sim, ao menos um | a unidade básica da composição |
| Ordem de preferência | sim | hierarquia: o que pesa mais no mês |
| Faixas favoritas por álbum | não | detalhe dentro de cada álbum |
| Músicas mais ouvidas | não | podem atravessar álbuns |
| Número de reproduções | não, quando houver | intensidade |
| Tempo de escuta | não, quando houver | duração, presença |
| Capa do álbum | não | fornecida pela própria pessoa; usada como **fonte de cor**, não necessariamente como imagem no pôster |

Regra de projeto: **todo dado opcional precisa ter um comportamento visual quando falta.** Um mês sem números de reprodução também precisa gerar um pôster bom.

## Do dado à forma

São hipóteses para a fase de pesquisa, não especificação:

| Dado | Variáveis visuais possíveis |
|---|---|
| Ordem de preferência | escala, peso tipográfico, posição na hierarquia da página |
| Reproduções / tempo | densidade, espessura, repetição, área ocupada |
| Número de álbuns no mês | ritmo, subdivisão do grid, quantidade de elementos |
| Faixas favoritas | marcas, pontos de acento ou elementos menores dentro da forma do álbum |
| Cores das capas | paleta do pôster: extraída, reduzida e harmonizada, nunca copiada literalmente |
| Duração das faixas / do álbum | comprimento, intervalo, compasso visual |
| Concentração (um álbum ouvido muito vs. muitos ouvidos pouco) | composição concentrada ou dispersa |
| Data, período | numeração da edição, cabeçalho, sistema de arquivo |

## Princípios

1. **Sistema, não template.** As regras de composição são fixas e o resultado é sempre único. Dois meses parecidos geram pôsteres parecidos, mas não iguais.
2. **A capa é fonte de cor, não ilustração.** O pôster precisa funcionar sem nenhuma capa visível, o que também resolve boa parte da questão de direitos autorais.
3. **Determinismo.** Os mesmos dados geram o mesmo pôster. Variações deliberadas usam uma semente explícita.
4. **Legibilidade em segunda leitura.** O pôster pode trazer, em tipografia pequena e cuidadosa, a chave de leitura: álbuns, período, edição. O primeiro impacto é a imagem.
5. **Qualidade de impressão.** O formato é pensado para imprimir, com proporção de pôster, vetor sempre que possível e exportação em alta resolução.

## Direção de dezembro de 2026: música como matéria

O conceito acima continua valendo. A nova direção define **como** os dados viram forma, sem trocar a base:

- **Matéria.** O pôster é o registro de um processo físico simulado: tinta pingada na água, um dia de cada vez, deformada pela vibração da música e transferida ao papel (suminagashi).
- **Tempo como camada.** O que foi ouvido primeiro é empurrado para fora e afunda; o fim do mês fica nítido na superfície. A ordem do mês fica escrita nos anéis.
- **Som move o meio.** A música de cada semana vira ondas que deformam a água, uma por álbum, interferindo entre si.
- **Um motor, três comportamentos.** Flow / Ribbon, Interference / Rings e Cloud / Diffusion são pesos sobre os mesmos gestos.

Os princípios 1 a 5 continuam:
- sistema, não template;
- a capa é fonte de cor;
- determinismo;
- legibilidade em segunda leitura;
- impressão.

O princípio de que "todo dado opcional precisa ter um comportamento visual quando falta" agora está implementado: o que falta é estimado, e a interface avisa.

Detalhes em [`ART_DIRECTION.md`](ART_DIRECTION.md) e [`GENERATION_SYSTEM.md`](GENERATION_SYSTEM.md).

## O que ainda fica fora

- Um nome ou uma marca.
- A identidade visual definitiva do produto. A interface atual é a de um protótipo.
