# Podcast Catalog

Cadastra episódios de podcast como notas `podcast-episode`, a partir dos feeds RSS dos podcasts que já estão no vault: sugestões dos episódios recentes, busca nos antigos e cadastro à mão. O formulário segue o desenho do Media Catalog.

## Como funciona

- **Podcasts**: notas `kind: podcast` (o `index.md` de cada pasta) dentro da pasta configurada. O feed é o `source_url` da nota; trocar o feed é editar a nota. Programas de uma rede ficam em `programs`.
- **Adicionar episódio de podcast** (`add-episode`, também no ribbon) abre um modal com três abas, que terminam no mesmo formulário:
  - **Sugestões**: episódios dos últimos 7 dias (configurável) dos podcasts com feed e `status` diferente de `dropped` que ainda não têm nota, do mais novo para o mais antigo. Numa rede, só os programas listados em `programs`. A lista abre na hora com o cache e se completa conforme os feeds vencidos (60 min, configurável) são lidos, com "Atualizando 3 de 9…". Feed com erro vira uma linha discreta. *Dispensar* esconde o episódio até ele sair da janela.
  - **Buscar**: texto sem acento e sem maiúsculas em todos os episódios em cache, com filtro por podcast e programa; episódios já cadastrados aparecem com *No vault* e o link da nota. Com um podcast escolhido, *Carregar mais antigos* pede `?paged=2`, `?paged=3`… ao feed (WordPress), até uma página vazia, repetida ou com erro. Colar o link de um feed e Enter lê esse feed uma vez; escolher um episódio dali cria o podcast junto (`sporadic`).
  - **À mão**: qualquer podcast do vault (inclusive `dropped`) ou *Novo podcast…*, com o formulário vazio.
- **Formulário**: título limpo (`#N: texto`, com o título do feed embaixo), programa, número, publicado em, ouvido em (hoje), convidados, temas e áreas do podcast, link, capa (a do episódio ou *Usar a capa do podcast*, que grava `cover: ""` e fica lembrado por podcast), *Salvar a capa* (ver [Capas](#capas)) e nome do arquivo. Episódio já cadastrado troca *Criar nota* por *Abrir a nota existente*. ⌘↵ / Ctrl↵ cria.
- **Da descrição do feed** (no formulário, quando o episódio tem): *Descrição* (o texto da descrição, sem os capítulos, numa seção `## Descrição do feed` no fim da nota) e *Capítulos (N)* (os timestamps da descrição, como `- [00:21:01] Texto`, no lugar dos itens vazios de `## Trechos`), cada um com um toggle lembrado por podcast. Convidados citados na descrição ("Convidado: Nome, …", "Convidados: Nome, …, e Nome, …") ou no fim do título ("(com Nome e Nome)") já vêm no campo *Convidados*. O cache guarda a descrição dos 100 episódios mais recentes de cada feed; para um mais antigo, *Buscar no feed* lê o feed de novo uma vez.
- **Nota criada**: `<pasta do podcast>/<nome>.md`, com o frontmatter na ordem do template `podcast-episode` (da pasta do plugin nativo Modelos) e o corpo do template com as variáveis preenchidas. Abre com o cursor em `## Em uma frase` (configurável).
- **Adicionar podcast** (`add-podcast`): lê um feed, cria `<pasta>/<Nome>/index.md` com o template `podcast` (`following`), e os episódios passam a ser sugeridos. **Atualizar feeds** (`refresh-feeds`) lê todos os feeds acompanhados na hora.
- **Configurações**: pasta, templates, abrir depois de criar, capas (baixar por padrão e pasta das capas), janela das sugestões, validade do cache e a lista dos podcasts encontrados (status, situação do feed, episódios em cache, última atualização).

## Capas

A capa de uma nota nova pode ficar como link ou ser baixada para o vault, que assim funciona offline. As opções do episódio:

- *Usar a capa do podcast*: grava `cover: ""`, e a galeria mostra a capa do podcast (lembrado por podcast, como antes).
- A arte do episódio com *Salvar a capa* em **Manter o link**: grava a URL.
- A arte do episódio com *Salvar a capa* em **Baixar para os anexos**: salva a imagem e grava `cover: "[[<nota>-cover.jpg]]"`.

Um podcast novo (no formulário do episódio ou em **Adicionar podcast**) segue a mesma escolha para a capa do canal: o arquivo é `<slug da pasta>-cover` (`Rádio Pixel/index.md` → `radio-pixel-cover.jpg`).

A escolha entre baixar e manter o link vale para todos os podcasts e vira o padrão: o próximo formulário começa com a última opção usada, e a opção **Baixar capas** das configurações acompanha.

As capas baixadas seguem a regra do vault: ficam na **Pasta das capas** (`Covers` por padrão) dentro da pasta de anexos do Obsidian (`Attachments/Covers/`); imagem com até 1200 px no lado maior é salva como veio, no formato original; maior é reduzida para JPG com qualidade 90 (PNG quando tem transparência), com o canvas do próprio app, no desktop e no mobile. Um nome já usado em qualquer pasta do vault ganha `-2`, e uma capa da nota com exatamente os mesmos bytes é reaproveitada em vez de copiada. Se o download falha (link sem `https`, erro HTTP, arquivo que não é imagem), um aviso aparece e a nota fica com o link.

## Regras do título

| Forma no feed | Resultado |
|---|---|
| `Órbita #321: Lagoa Rasa` (rede com o programa Órbita) | programa Órbita, `#321: Lagoa Rasa` |
| `Os jogos da feira \| SdC News 58` | programa SdC News, `#58: Os jogos da feira` |
| `Fliperama88 312 - "Quem apagou a luz"?` | `#312: "Quem apagou a luz"?` |
| `Testes automáticos` + travessão + `Laboratório Digital #210` | `#210: Testes automáticos` |
| `#45 História de Atlântida` | `#45: História de Atlântida` |
| `#Entrevista com Fulana` | `Entrevista com Fulana` (sem número) |
| `Lua: a crise da colônia` com `itunes:episode` 512 | `#512: Lua: a crise da colônia` |

O número vem de `itunes:episode` ou do título (depois de `#`, ou ao lado do nome do podcast ou do programa). Um episódio conta como cadastrado quando a pasta do podcast tem uma nota com o mesmo programa e número; ou, sem número dos dois lados, a mesma data e o mesmo título; ou `source_url` igual ao link do item. O nome do arquivo usa o prefixo da nota mais recente do mesmo programa (`orbita-321` → `orbita-322`), senão o slug do programa ou do podcast, mais o número ou a data; é único no vault inteiro.

## Rede e segurança

- Só os feeds em `source_url` das notas de podcast, o feed colado ou digitado pelo usuário e as páginas `?paged=N` deles. Só `https`: feed `http` é recusado com aviso.
- Imagens só quando o usuário escolhe **Baixar para os anexos** e cria a nota: a arte do episódio ou a capa do canal, só `https`.
- Nada roda em segundo plano: a rede só é usada com o modal aberto, por *Atualizar feeds* ou por *Adicionar podcast*.
- `User-Agent: PodcastCatalog/<versão>` (alguns feeds recusam User-Agent de navegador) e pedido condicional com `If-None-Match` / `If-Modified-Since`; 304 mantém o cache.
- Cache por feed em `<pasta do plugin>/cache/<hash>.json`, só com guid, título, número, data, link, imagem, duração e, nos 100 episódios mais recentes (e nos das páginas mais antigas), a descrição em texto puro, sem HTML.
- Capas aparecem em `<img>` no modal; são baixadas só com **Baixar para os anexos** (ver [Capas](#capas)). Texto do feed vai para o frontmatter como string YAML escapada e nunca é renderizado como HTML. A descrição e os capítulos entram na nota como texto literal (os caracteres de Markdown ganham `\`): não viram links, tags, embeds nem HTML; links soltos (`https://…`) ficam como estão.
- O `requestUrl` do Obsidian segue redirects sozinho, então os saltos não são conferidos um a um.

## Desenvolvimento

```bash
pnpm --filter podcast-catalog dev
pnpm --filter podcast-catalog test
pnpm --filter podcast-catalog fixtures
```

`fixtures` transforma os feeds fictícios de `fixtures/` no cache do dev-vault (datas relativas a hoje): os domínios `.example` não existem, então essa é a forma de ter sugestões no dev-vault. Depois da validade do cache, abrir o modal tenta ler esses feeds e mostra o erro de cada um, mas os episódios do cache continuam. Casos de teste em `dev-vault/1 - Knowledge/Entertainment/Podcasts/index.md`.

Os testes do parser usam `@xmldom/xmldom` (dependência de desenvolvimento) no lugar do `DOMParser` do app.

## Idiomas

Todo texto da interface passa por `t()` de `src/i18n/`: inglês em `en.ts` (fonte) e português em `pt-br.ts`. Valores gravados nas notas (`podcast-episode`, `sporadic`, títulos de seção) não são traduzidos.

## Status

0.2.0: capas baixadas para `Attachments/Covers/` (episódio e podcast novo), com a escolha entre baixar e manter o link lembrada.

0.1.0: MVP (sugestões, busca, à mão, novo podcast, configurações), com descrição, capítulos e convidados do feed. Verificado no Obsidian 1.15.0 com uma cópia do dev-vault. Spec no vault: `1 - Knowledge/Projects/Obsidian Plugins/_Discovery/AI Generated/podcast-catalog-spec.md`.
