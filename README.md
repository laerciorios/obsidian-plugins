# obsidian-plugins

Plugins pessoais para o [Obsidian](https://obsidian.md), escritos por mim em vez de instalar código de terceiros. Um monorepo com pnpm workspaces: cada plugin vive em `plugins/<id>/` no formato do template oficial, e a raiz concentra build, lint, scripts e um vault de testes.

Planejamento e specs ficam no vault, em `1 - Knowledge/Projects/Obsidian Plugins/`.

## Plugins

| Plugin | Id | Status | O que faz |
|---|---|---|---|
| [Bases Board](plugins/bases-board) | `bases-board` | em desenvolvimento | Visualização kanban para o Bases: colunas por `status`, cards arrastáveis, "+ Adicionar card" e arquivamento automático por perfis de quadro. |
| [Shortcuts](plugins/shortcuts) | `shortcuts` | em desenvolvimento | Atalhos com `@` no editor: datas e notas de fontes configuráveis viram links. |
| [Media Catalog](plugins/media-catalog) | `media-catalog` | em desenvolvimento | Busca filmes, séries, jogos, livros e álbuns na internet e cria notas do catálogo com dados e capa. |
| [Colored Text](plugins/colored-text) | `colored-text` | em desenvolvimento | Cores sobre o realce nativo: `=={vermelho}texto==`, com paleta em hexadecimal, seletor e atalhos. Substitui o Colored Text da comunidade. |
| [Reading Time](plugins/reading-time) | `reading-time` | em desenvolvimento | Tempo estimado de leitura da nota na barra de status, com formatos configuráveis, tempo da seleção e propriedade `reading_time` opcional. Substitui o Reading Time da comunidade. |
| [Comments](plugins/comments) | `comments` | em desenvolvimento | Comentários em trechos de uma nota, no estilo do Google Docs: seleciona, comenta, responde e resolve. As conversas ficam em markdown legível em `Attachments/Comments/`, que a IA também lê e responde. |
| [Pseudocode](plugins/pseudocode) | `pseudocode` | em desenvolvimento | Renderiza os blocos ` ```pseudo ` na sintaxe do plugin da comunidade (pseudocode.js) e na do `algorithm2e`, com linhas e algoritmos numerados, referências (`\ref`) e exportação para LaTeX. Substitui o Pseudocode da comunidade. |
| [Attachments Guard](plugins/attachments-guard) | `attachments-guard` | em desenvolvimento | Todo anexo em `Attachments/` com nome previsível: imagens coladas viram `<nota>-<n>`, capas `<nota>-cover`, arquivos soltos são recolhidos com os links atualizados e órfãos vão para `.trash/`. |
| [Vault Structure](plugins/vault-structure) | `vault-structure` | em desenvolvimento | Cria áreas e tópicos com o esqueleto do vault (`index.md`, `_Discovery/`, `_References/`) e verifica as regras de estrutura: pastas em Title Case, notas em kebab-case, `index.md` em cada área, conteúdo `ai-generated` no lugar certo. Corrige com um clique; as regras ficam numa nota do vault. |
| [Daily Work Log](plugins/daily-work-log) | `daily-work-log` | em desenvolvimento | Registra os projetos do dia na propriedade `projects` da daily note: janela com um checkbox por projeto ativo, botões no topo da nota (bloco `work-log`), sugestões das atas do dia e resumo de dias por projeto na semana ou no mês (bloco `work-log-summary`). |
| [Daily Calendar](plugins/daily-calendar) | `daily-calendar` | em desenvolvimento | Calendário do mês no painel lateral: clique abre a daily ou cria pelo template das daily notes nativas; marcadores de daily, projetos do dia, reuniões, cards concluídos e itens do catálogo terminados, com a lista de cada dia no hover (toque longo no mobile). |
| [Canvas Shapes](plugins/canvas-shapes) | `canvas-shapes` | em desenvolvimento | Formas (retângulo, quadrado, círculo, losango, cilindro) e estilo/espessura de seta no Canvas nativo, por barra flutuante, menu e comandos, e um painel de elementos no topo como o do Excalidraw, com o arquivo em JSON Canvas válido; exporta para SVG/PNG e para web (visualizador offline). |
| [Folder Style](plugins/folder-style) | `folder-style` | em desenvolvimento | Símbolo (emoji, caractere ou ícone Lucide) e cor com transparência nas pastas do explorador de arquivos, por CSS gerado, sem renomear a pasta. |
| [Graph Kit](plugins/graph-kit) | `graph-kit` | em desenvolvimento | Personaliza o graph nativo (global e local) com funcionalidades independentes e regras por nota: rótulos por propriedade (como o `title` das notas `index.md`), tipos de link, imagens, presets, forma, opacidade, ícones e tamanho. |
| [Podcast Catalog](plugins/podcast-catalog) | `podcast-catalog` | em desenvolvimento | Cadastra episódios de podcast como notas a partir dos feeds dos podcasts do vault: sugestões dos recentes, busca nos antigos (com páginas mais antigas do feed) e cadastro à mão, criando o podcast quando ele ainda não existe. |
| [Bases Chart](plugins/bases-chart) | `bases-chart` | em desenvolvimento | Visão Gráfico para o Bases: conta ou soma as notas por data, por ano ou por mês, em barras ou linha, contando releituras pela lista de datas. Atualiza sozinho, com hover dos títulos, linha de meta e padrões nas configurações. |
<!-- plugins:end -->

## Estrutura

```
plugins/<id>/        um plugin por pasta (src/, manifest.json, styles.css, versions.json)
packages/i18n/       tradução da interface, usada por todos os plugins
packages/core-plugins/  configurações das daily notes e variáveis de template, como nos plugins nativos
packages/json-canvas-render/  desenha JSON Canvas (+ extensões do Canvas Shapes) em SVG; formato e JSON Schemas
scripts/             build compartilhado (esbuild) e utilitários do repo
templates/plugin/    esqueleto usado por `pnpm new-plugin`
dev-vault/           vault de testes versionado, com dados fictícios
```

## Idiomas

Todos os plugins são multi-idioma. A interface segue o idioma do Obsidian (**Settings → General → Language**): inglês e português do Brasil estão disponíveis, e qualquer outro idioma cai para inglês. Os textos de cada plugin ficam em `plugins/<id>/src/i18n/`; o inglês é a fonte, e o typecheck falha se uma tradução esquecer alguma chave. Veja [packages/i18n](packages/i18n).

## Pré-requisitos

- Node 22+ e pnpm 11 (`corepack enable` ou `brew install pnpm`)
- Obsidian 1.13+ (o Bases Board precisa de 1.10.2, pela API de views do Bases; o Shortcuts usa as configurações declarativas do 1.13; o Media Catalog, o Podcast Catalog, o Colored Text, o Comments, o Attachments Guard, o Vault Structure e o Bases Chart precisam de 1.13.0, também pelas configurações declarativas)

## Começando

```bash
pnpm install
pnpm setup:dev-vault --download   # habilita os plugins no dev-vault e baixa o Hot Reload
pnpm --filter bases-board dev     # build em watch
```

No Obsidian: **Open another vault → Open folder as vault → `dev-vault/`**, confie no autor e ative os community plugins. O Hot Reload recarrega o plugin a cada build.

O build de cada plugin vai para `plugins/<id>/dist/` e é **copiado** para `dev-vault/.obsidian/plugins/<id>/` e para todo vault ligado com `pnpm link-plugin`.

## Comandos

| Comando | O que faz |
|---|---|
| `pnpm --filter <id> dev` | Build em watch de um plugin |
| `pnpm build` | Build de produção de todos os plugins |
| `pnpm check` | Typecheck + lint |
| `pnpm new-plugin <id> "Nome" ["descrição"]` | Cria um plugin novo a partir do template |
| `pnpm link-plugin <id> <vault>` | Passa a copiar o build para outro vault (`--remove` desfaz, `--list` lista) |
| `pnpm bump <id> <x.y.z>` | Atualiza versão em `package.json`, `manifest.json` e `versions.json` |
| `pnpm setup:dev-vault` | Garante os plugins habilitados no dev-vault |

## Criando um plugin novo

1. `pnpm new-plugin meu-plugin "Meu Plugin" "O que ele faz"` e depois `pnpm install`.
2. `pnpm setup:dev-vault` para habilitá-lo no dev-vault.
3. `pnpm --filter meu-plugin dev` e teste no `dev-vault/`.
4. Quando estiver estável: `pnpm link-plugin meu-plugin ~/Documents/Obsidian/laerciorios` e habilite em **Settings → Community plugins**.
5. No vault: spec em `Obsidian Plugins/_Discovery/AI Generated/<id>-spec.md` e uma linha na tabela de `Obsidian Plugins/index.md`.

## Instalando no vault real

```bash
pnpm --filter bases-board build
pnpm link-plugin bases-board ~/Documents/Obsidian/laerciorios
```

Depois disso, todo build (dev ou produção) também atualiza o vault real. Para parar: `pnpm link-plugin bases-board ~/Documents/Obsidian/laerciorios --remove`. O Hot Reload **não** deve ser instalado no vault real.
