# Bases Chart

Visão **Gráfico** para o Bases: conta (ou soma) as notas da base por data e desenha o resultado por ano ou por mês, em barras verticais, barras horizontais ou linha. Atualiza sozinho quando uma nota muda, funciona aberto na base, embutido numa nota e no celular.

O primeiro uso são os livros lidos por ano e por mês, contando as releituras, no lugar de gráficos Mermaid com os números escritos à mão.

Spec no vault: `1 - Knowledge/Projects/Obsidian Plugins/_Discovery/AI Generated/bases-chart-spec.md`.

Precisa do Obsidian 1.13.0 ou mais novo (configurações declarativas) e do plugin nativo Bases ativo. O plugin só lê: nunca escreve nas notas. Quem grava as opções da visão no `.base` é o próprio Bases.

## Uso

1. Numa base, crie uma visão e escolha **Gráfico** (ícone de barras).
2. Nas opções da visão, confira a **Data** (padrão `finished`) e, se as notas guardam mais de uma data, a **Lista de datas** (padrão `finished_dates`).
3. Use os filtros da base para escolher as notas: o gráfico não filtra por status nem por tipo.

Para embutir numa nota, `![[livros.base#Livros por ano]]`. As opções do tipo fórmula (Ano, Primeiro ano, Último ano, Meta) são avaliadas no contexto da nota que embute a base, então `this.year` lê o `year` do frontmatter dela. Uma fórmula que dá nulo vale como vazia: `this.year` numa nota sem `year`, ou um nome que o Bases não conhece (`abc` sem aspas). O Bases lê o `this` quando a visão abre: depois de mudar o `year` da nota, reabra a nota para o gráfico mudar de ano.

Exemplo de duas visões num `.base`:

```yaml
views:
  - type: bases-chart
    name: Livros por ano
    filters:
      and:
        - kind == "book"
    yAxisTitle: Livros
  - type: bases-chart
    name: Livros por mês
    filters:
      and:
        - kind == "book"
    period: month
    year: this.year
    goal: this.goal
    yAxisTitle: Livros
```

`dateProperty: note.finished`, `dateListProperty: note.finished_dates` e `useDateList: true` são os padrões e não precisam ser escritos.

## Como conta

- As datas de uma nota são as da **Lista de datas** mais a **Data**, sem repetir o mesmo dia. `finished_dates: [2022-07-20, 2026-05-13]` com `finished: 2026-05-13` conta uma vez em 2022 e uma em 2026.
- Releitura em andamento (`finished` vazio e `finished_dates` com as leituras anteriores) conta as anteriores.
- Com **Contar a lista de datas** desligado, só a Data conta. Serve para bases em que a lista não deve entrar.
- Vale só o dia, como está escrito no frontmatter: `2024-12-31T23:30` conta em 2024, sem conversão de fuso.
- Data vazia ou inválida (`2023-02-30`) não conta. Uma nota sem nenhuma data válida fica de fora e entra no rodapé ("2 notas sem data", com os títulos no hover).
- Com **Valor: Somar uma propriedade**, cada data soma o valor da nota no seu período: um livro de 300 páginas relido soma 300 em cada ano. Valor vazio ou não numérico conta 0 e entra no rodapé ("1 nota sem valor em Páginas").
- Modo ano: um período por ano, do primeiro ao último ano com dados (ou das opções), com os anos vazios no meio como 0. No máximo 100 anos: um intervalo maior mostra os últimos 100, com aviso.
- Modo mês: os 12 meses do ano da opção **Ano**. Sem valor, vale o ano atual; um ano inválido mostra um aviso no lugar do gráfico.
- O agrupamento da visão é ignorado, com um aviso discreto.

## Opções da visão

Em grupos recolhíveis. As opções que não se aplicam ficam escondidas.

**Dados**

| Opção | Chave no `.base` | Padrão | O que faz |
|---|---|---|---|
| Data | `dateProperty` | `note.finished` | Uma data por nota. |
| Contar a lista de datas | `useDateList` | ligado | Desligado, a lista de datas não conta. |
| Lista de datas | `dateListProperty` | `note.finished_dates` | Só com a opção acima ligada. Limpar com o × volta ao padrão. |
| Valor | `measure` | `count` | `count` conta notas; `sum` soma uma propriedade. |
| Propriedade somada | `sumProperty` | vazio | Só com `sum`. Ex.: `note.pages` dá páginas lidas por ano. |
| Período | `period` | `year` | `year` ou `month`. |
| Ano | `year` | ano atual | Só no modo mês. Fórmula: `2026`, `this.year`, `today().year`. |
| Primeiro ano, Último ano | `fromYear`, `toYear` | vazios | Só no modo ano. Fórmulas; vazio usa o primeiro e o último ano com dados. Valor inválido é ignorado, com aviso. |
| Períodos vazios | `showEmpty` | ligado | Anos ou meses sem dados aparecem como 0. Desligado, somem. |

**Aparência** (os padrões vêm das configurações do plugin)

| Opção | Chave no `.base` | Padrão | O que faz |
|---|---|---|---|
| Tipo | `chartType` | `bar` | `bar`, `bar-horizontal` ou `line`. |
| Cor | `color` | `accent` | `accent` (cor de destaque do tema), `red`, `orange`, `yellow`, `green`, `cyan`, `blue`, `purple`, `pink` (as variáveis `--color-*`) ou `custom`. |
| Cor personalizada | `customColor` | vazio | Só com `custom`. Formato `#RRGGBB`; outro valor usa a cor de destaque e mostra um aviso. |
| Altura | `height` | 280 | De 160 a 600 pixels. Barras horizontais crescem além dela quando os períodos não cabem. |
| Mostrar valores | `showValues` | ligado | O número em cima de cada barra ou ponto. |
| Linhas de grade | `showGrid` | ligado | Linhas em cada passo do eixo de valores. |
| Rótulos dos anos | `yearLabels` | `auto` | `full` (`2013`), `short` (`'13`) ou `auto`: completo quando cabe, curto quando não cabe e na vertical quando nem o curto cabe. Nenhum rótulo é pulado. Só no modo ano. |

**Textos**

| Opção | Chave no `.base` | O que faz |
|---|---|---|
| Título do gráfico | `title` | Acima do gráfico. |
| Título do eixo X | `xAxisTitle` | O eixo dos períodos (anos ou meses), também nas barras horizontais, onde ele fica à esquerda. |
| Título do eixo Y | `yAxisTitle` | O eixo dos valores, também nas barras horizontais, onde ele fica embaixo. |

**Meta**

| Opção | Chave no `.base` | O que faz |
|---|---|---|
| Linha de meta | `goal` | Fórmula com um número (`24`, `this.goal`). Desenha uma linha tracejada com "Meta: N", e a escala cresce até ela. Valor inválido é ignorado, com aviso. |

Os valores gravados (`year`, `month`, `bar`, `accent`…) são dados e são os mesmos em todos os idiomas.

## Hover e toque

Passar o mouse numa barra ou ponto (tocar, no celular) destaca o período e mostra o total e os títulos das notas (`title` ou o nome do arquivo), na ordem das datas, até 10 e depois "E mais N". Uma nota lida duas vezes no mesmo período aparece uma vez, com "(2 vezes)". Os itens do rodapé mostram as notas sem data ou sem valor do mesmo jeito.

## Configurações

**Configurações → Bases Chart** guarda os padrões de aparência: tipo, cor (com o seletor da cor personalizada), altura, mostrar valores, linhas de grade e rótulos dos anos. Uma visão usa o que está gravado nela; toda opção que ela nunca escolheu vem daqui, então mudar um padrão muda essas visões na hora. **Restaurar padrões** volta tudo ao valor do plugin sem mexer nas visões.

## Personalizando por CSS

Classes estáveis, para snippets CSS:

| Classe | Elemento |
|---|---|
| `bc-view` | O container da visão. A variável `--bc-color` nele é a cor da série. |
| `bc-chart` | O `<svg>`, com `bc-type-bar`, `bc-type-bar-horizontal` ou `bc-type-line`. |
| `bc-bar` | Cada barra (`is-active` no hover). |
| `bc-line`, `bc-point` | A linha e os pontos do gráfico de linha. |
| `bc-value` | O número de cada barra ou ponto. |
| `bc-axis`, `bc-axis-label`, `bc-axis-title` | Eixos, rótulos e títulos dos eixos. |
| `bc-grid` | Linhas de grade. |
| `bc-title` | Título do gráfico. |
| `bc-goal`, `bc-goal-label` | Linha de meta e o rótulo dela. |
| `bc-tooltip` | O balão do hover (`bc-tooltip-title`, `bc-tooltip-total`, `bc-tooltip-list`, `bc-tooltip-more`). |
| `bc-footer`, `bc-footer-item` | Rodapé com as notas sem data ou sem valor. |
| `bc-hint`, `bc-message`, `bc-empty` | Avisos, mensagem no lugar do gráfico e estado vazio. |

Exemplo, barras sem cantos arredondados e valores em negrito:

```css
.bc-bar { rx: 0; }
.bc-value { font-weight: var(--font-bold); }
```

## Desenvolvimento

```bash
pnpm --filter bases-chart dev
pnpm --filter bases-chart test
```

O build vai para `dist/` e é copiado para `dev-vault/.obsidian/plugins/bases-chart/` (e para os vaults ligados com `pnpm link-plugin`). Os casos de teste estão em `dev-vault/Bases Chart/index.md`.

## Idiomas

Todo texto da interface passa por `t()` de `src/i18n/`: inglês em `en.ts` (fonte) e português em `pt-br.ts`. Os nomes dos meses vêm do `moment` do Obsidian, no idioma do app.

## Como funciona por dentro

| Arquivo | Papel |
|---|---|
| `src/main.ts` | Carrega as configurações e registra a visão e a aba. |
| `src/count.ts` | Lógica pura: datas das notas, períodos, contagem e soma. |
| `src/scale.ts` | Escala do eixo de valores (passos 1, 2, 5 × 10ⁿ). |
| `src/color.ts`, `src/values.ts` | Cor da série; leitura de anos e números das fórmulas. |
| `src/view/chart-view.ts` | A `BasesView`: redesenho, hover, rodapé e avisos. |
| `src/view/options.ts`, `src/view/config.ts` | Os grupos de opções e a leitura delas com os padrões. |
| `src/view/entries.ts`, `src/view/present.ts` | Das entradas do Bases para a contagem; da contagem para os rótulos e o hover. |
| `src/render/` | SVG: barras verticais e linha, barras horizontais, rótulos, tooltip. |
| `src/settings/` | Padrões e a aba declarativa. |

Ao desativar o plugin, os gráficos abertos somem; ao reativar, voltam quando a nota ou a base é reaberta (o Bases não recria sozinho as visões já abertas).

Sem rede, sem telemetria, sem `eval` (as fórmulas são avaliadas pela API do Bases) e sem dependências de runtime. Títulos das notas entram no SVG e no hover só como texto.

## Status

Em desenvolvimento.
