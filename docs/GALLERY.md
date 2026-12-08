# Galeria pública

A galeria mostra pôsteres publicados por quem os fez, do mais novo para o mais antigo, sem login. O código está em `gallery-api/`: um Cloudflare Worker com um banco D1. Testes: `test/gallery-api.test.mjs`.

## O que é guardado

Para cada pôster, só:

- `id`;
- nome escolhido pela pessoa;
- a imagem do pôster (WebP, ou JPEG onde o navegador não gera WebP, com até 900 KB);
- mês e ano, **opcionais**: a pessoa escolhe se mostra o período;
- data de publicação;
- versão do algoritmo.

Também ficam, para controle de abuso:

- um hash com sal do endereço de conexão (nunca o IP em si), com a data, por 24 horas;
- o mesmo hash numa denúncia.

**Não guardamos:**

- e-mail, telefone, redes ou conta;
- o histórico musical, a lista de álbuns ou números de escuta. A imagem publicada é desenhada **sem** a lista de álbuns e **sem** os totais. Se a pessoa desmarca o período, sai também sem o mês.

## Proteções

| Risco | Medida |
|---|---|
| Nome impróprio ou malicioso | Normalização NFC; remoção de caracteres de controle e de direção; de 1 a 40 caracteres; só letras, números e pontuação simples; links e domínios recusados |
| Upload malicioso | O tipo é lido nos **bytes** (WebP ou JPEG); largura de 600 a 2000 px; proporção A3 com tolerância de 3%; até 900 KB. A imagem é servida com `content-type` fixo, `nosniff` e `Content-Security-Policy: default-src 'none'; sandbox` |
| Robôs | Campo-isca invisível e tempo mínimo de 3 s com o formulário aberto |
| Excesso | 3 publicações por conexão por hora e 300 por dia no total (`HOURLY_LIMIT` e `DAILY_CAP` em `wrangler.toml`) |
| Outros sites | Publicar e denunciar só funcionam a partir das origens permitidas (CORS e verificação no servidor) |
| Pôster impróprio | Botão **Denunciar** em cada pôster, com confirmação em dois passos. É uma denúncia por conexão, e 3 denúncias escondem o pôster automaticamente. O dono da galeria pode apagar: `curl -X DELETE -H "Authorization: Bearer $ADMIN_TOKEN" https://<api>/posters/<id>` |
| Segredos | Nenhuma chave no site. O site só conhece a **URL pública** da API. `ADMIN_TOKEN` e `IP_SALT` são segredos do Worker, definidos pelo GitHub Actions a partir dos segredos do repositório |

## Custo: zero

Plano gratuito da Cloudflare (Workers Free e D1 Free), conforme a documentação lida em 08/12/2026:

| Recurso | Limite gratuito |
|---|---|
| Requisições ao Worker | 100 mil por dia |
| CPU por requisição | 10 ms |
| D1 | 5 GB de armazenamento por conta, 500 MB por banco, 5 milhões de linhas lidas e 100 mil escritas por dia |
| Saída de dados do D1 | sem cobrança |

Com uma média de ~500 KB por pôster, 500 MB comportam cerca de mil pôsteres. Ao chegar perto disso, dá para:

- apagar pôsteres antigos;
- ou criar um segundo banco (até 10 no plano gratuito).

O plano gratuito **para** ao atingir o limite; ele não cobra. Não usamos R2, que exige cadastro de pagamento.

Alternativa considerada: o Supabase Free. Foi descartado porque "Free projects are paused after 1 week of inactivity", e uma galeria pouco visitada ficaria fora do ar.

## Testar localmente (sem Cloudflare)

```
npm test                         # inclui a API, sobre SQLite (node:sqlite)
node gallery-api/dev.mjs         # API em http://127.0.0.1:8787, banco em gallery-api/.local/
python -m http.server 8766       # o site
# http://127.0.0.1:8766/?api=http://127.0.0.1:8787        galeria
# http://127.0.0.1:8766/app/?api=http://127.0.0.1:8787    editor → Publicar
```

O parâmetro `?api=` só é aceito em `localhost` e `127.0.0.1`.

## Colocar no ar: o que só o dono da conta pode fazer

Tudo já está preparado no repositório:

- o Worker;
- as migrações;
- `wrangler.toml`;
- o workflow `.github/workflows/gallery-api.yml`, que encontra ou cria o banco, aplica as migrações, publica e define os segredos;
- o `pages.yml`, que escreve a URL da API no site.

Faltam só a conta e a autorização:

1. **Criar uma conta gratuita** em dash.cloudflare.com/sign-up. Não é preciso cartão para Workers e D1.
2. **Pegar o Account ID**, no painel: Workers & Pages → coluna da direita.
3. **Criar um API token** em My Profile → API Tokens → Create Token:
   - use o modelo **"Edit Cloudflare Workers"**;
   - acrescente a permissão **Account → D1 → Edit**;
   - restrinja à sua conta.
4. No GitHub, em **Settings → Secrets and variables → Actions → Secrets**, criar:
   - `CLOUDFLARE_API_TOKEN`: o token do passo 3;
   - `CLOUDFLARE_ACCOUNT_ID`: o id do passo 2;
   - `GALLERY_ADMIN_TOKEN`: uma senha longa e aleatória, que você guarda para apagar pôsteres;
   - `GALLERY_IP_SALT`: outra sequência aleatória.
5. Em **Variables**, criar `GALLERY_ENABLED` com o valor `true`.
6. Em **Actions**, rodar o workflow **"Deploy the gallery API"** (Run workflow). No fim, o log do passo *Deploy the worker* mostra a URL, algo como `https://album-poster-gallery.<subdomínio>.workers.dev`.
7. Em **Variables**, criar `GALLERY_API_URL` com essa URL e rodar de novo o workflow do Pages.

Pronto: a seção PÔSTERES PUBLICADOS passa a carregar da API, e o botão Publicar fica ativo. Até isso ser feito, o site mostra só as demonstrações e avisa que a galeria pública ainda não está conectada.
