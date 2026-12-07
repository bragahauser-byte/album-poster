# Roadmap

Cada fase termina com uma decisão registrada antes da seguinte começar.

## Fase 0: reserva e conceito (feita)

- [x] Repositório público com nome técnico provisório
- [x] Conceito, referências, visão de produto e perguntas em aberto documentados

## Fase 1: pesquisa visual (em grande parte feita em 07/12/2026)

- [x] Referências: suminagashi, Apple Music "Made by Sound", GenCup, Album Colors, Belinatti, Porto Rocha, Kunsthalle Basel, UFF e Type of Feeling (`REFERENCES.md`)
- [ ] Coletar dados reais de três ou quatro meses próprios, à mão, como base de teste
- [ ] Adicionar e analisar `references/04-desired-fluid-poster-color-language.webp` e as imagens do brief (ainda não estão no repositório)
- [x] Vocabulário visual: tinta flutuante, anéis, fitas, nuvens, grão, papel (`ART_DIRECTION.md`)
- [x] Primeiro blueprint dado → forma (`GENERATION_SYSTEM.md`)

Resultado: uma linguagem gráfica descrita e esboçada, ainda sem código.

## Fase 2: protótipo do gerador (v0.1.0)

- [x] Stack do protótipo: HTML, CSS e JavaScript sem dependências, com Canvas 2D (ver `OPEN_QUESTIONS.md`)
- [x] Gerador determinístico a partir de uma receita (`app/engine/`), com testes
- [x] Extração de paleta de imagens fornecidas pela pessoa
- [ ] Gerar os pôsteres de meses reais e avaliar, inclusive impressos
- [x] Exportação SVG/PNG

Resultado: os mesmos dados sempre geram o mesmo pôster, e meses diferentes geram pôsteres diferentes.

## Fase 3: aplicação web

- [x] Inserção manual de álbuns, faixas e números
- [x] Pré-visualização ao vivo
- [x] Poucos controles de ajuste dentro do sistema (avançados recolhidos)
- [ ] Arquivo de meses (local, sem conta)
- [ ] Blueprint interativo: de onde vem cada elemento
- [ ] Animação sutil durante a edição (hoje há só a transição entre renders)
- [ ] Renderização em Web Worker (a exportação de 300 DPI hoje ocupa a linha principal por cerca de 5 s)
- [ ] Teste com leitores de tela e navegação por teclado completa

## Fase 4: integrações (condicional)

- [ ] Estudo de APIs e termos de uso (Spotify, Apple Music, Last.fm e outras)
- [ ] Importação só se os termos permitirem esse uso, com consentimento explícito da pessoa

## Fase 5: nome e identidade

- [ ] Nome do produto
- [ ] Identidade visual
- [ ] Publicação
