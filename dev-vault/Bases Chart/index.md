# Bases Chart: casos de teste

Livros inventados em `Bases Chart/Livros/`, a base [[Bases Chart/livros.base|livros]] com uma view de cada tipo e notas que embutem as views. A base filtra `kind == "book"`: o jogo "Jogo das Estações" fica de fora.

| Livro | `finished` | `finished_dates` | `pages` | Caso |
|---|---|---|---|---|
| O Farol de Vidro | 2019-04-12 | | 320 | |
| Cartas para Marte | 2019-11-03 | | 210 | |
| A Arte de Esperar | 2022-02-14 | | 140 | |
| A Ilha das Chaves | 2025-03-10 | 2021-06-02, 2025-03-10 | 280 | releitura (o mesmo dia nas duas propriedades conta uma vez) |
| Manual do Jardineiro Lunar | vazio | 2022-09-14 | 190 | releitura em andamento |
| Pequenos Algoritmos | 2026-08-02 | 2023-04-02, 2026-08-02 | 290 | releitura |
| O Relógio de Areia | 2024-12-31T23:30 | | 410 | data com hora: conta em 2024 |
| O Código das Marés | 2025-11-20 | 2025-01-15, 2025-11-20 | 150 | duas leituras no mesmo ano |
| Noites de Bambu | 2025-12-31 | | 230 | virada de ano |
| O Mapa do Vento | 2026-01-01 | | 260 | virada de ano |
| A Biblioteca Flutuante | 2026-01-20 | | vazio | soma sem valor |
| Sete Luas | 2026-05-13 | | 180 | |
| O Último Trem para Aurora | 2026-05-28 | | 350 | |
| O Gato Cartógrafo | 2026-10-09 | | 200 | |
| Quarenta Pontes | 2023-02-30 | | 260 | data inválida: sem data |
| A Cidade Submersa | vazio | | 330 | sem data |

Números esperados:

| Ano | 2019 | 2020 | 2021 | 2022 | 2023 | 2024 | 2025 | 2026 |
|---|---|---|---|---|---|---|---|---|
| Livros | 2 | 0 | 1 | 2 | 1 | 1 | 4 | 6 |
| Páginas | 530 | 0 | 280 | 330 | 290 | 410 | 810 | 1.280 |

| Mês | jan | fev | mar | abr | mai | jun | jul | ago | set | out | nov | dez |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2026 | 2 | 0 | 0 | 0 | 2 | 0 | 0 | 1 | 0 | 1 | 0 | 0 |
| 2025 | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 |

## Preparação

- [ ] Na raiz do repo, `pnpm --filter bases-chart dev`. Confira **Bases Chart** ativo em Plugins da comunidade.
- [ ] O Obsidian em português: os textos abaixo são os de pt-BR.

## Visão e opções

- [ ] Em [[Bases Chart/livros.base|livros]], o seletor de views mostra "Gráfico" com o ícone de barras para as views novas.
- [ ] Nas opções da view, os grupos Dados, Aparência, Textos e Meta, recolhíveis.
- [ ] "Lista de datas" só aparece com "Contar a lista de datas" ligado; "Propriedade somada" só aparece com Valor = Somar uma propriedade; "Ano" só com Período = Mês; "Primeiro ano", "Último ano" e "Rótulos dos anos" só com Período = Ano; "Cor personalizada" só com Cor = Personalizada.
- [ ] Mudar uma opção (tipo, cor, altura, valores, grade) redesenha na hora, sem recarregar.
- [ ] Desligue "Contar a lista de datas" em "Por ano": as releituras deixam de contar (2021 e 2023 ficam 0, 2022 cai para 1, 2025 para 3) e o rodapé passa a "3 notas sem data". Ligue de novo: os números voltam. A opção fica gravada na view (`useDateList: false`).
- [ ] Limpe "Lista de datas" com o ×: a view volta a usar `finished_dates`.

## Por ano

- [ ] "Por ano": barras na cor de destaque, de 2019 a 2026 com 2020 em 0, os números da tabela, todos os rótulos dos anos e "Livros" no eixo Y. O topo da escala arredonda para cima.
- [ ] Rodapé "2 notas sem data"; o hover mostra Quarenta Pontes e A Cidade Submersa.
- [ ] Hover em 2025: "Total: 4", O Código das Marés (2 vezes), A Ilha das Chaves e Noites de Bambu, nessa ordem.
- [ ] Desligue "Períodos vazios": 2020 some.
- [ ] Primeiro ano 2021 e Último ano 2024: só 2021 a 2024. Primeiro ano `"abc"` (com aspas, um texto): aviso discreto e o intervalo volta ao dos dados. Sem aspas, `abc` é um nome desconhecido para o Bases, dá nulo e vale como vazio, sem aviso.
- [ ] Estreite o painel até os anos não caberem: os rótulos viram `'19`… e, mais estreito, ficam na vertical. Nenhum some.
- [ ] "Barras horizontais": anos na vertical, valores embaixo, "Ano" à esquerda e "Livros" embaixo.
- [ ] "Linha": linha roxa com pontos e valores; o hover destaca o ponto.
- [ ] "Páginas por ano": os números da linha Páginas (1.280 em 2026), rodapé "1 nota sem valor em Páginas" com A Biblioteca Flutuante no hover.
- [ ] "Com meta": título "Livros por ano", "Ano" embaixo, linha tracejada "Meta: 5"; a escala vai até a meta.
- [ ] "Cor personalizada": barras em `#2e7d6b`, rótulos curtos (`'19`). Troque a cor para `verde`: aviso "Cor personalizada inválida" e barras na cor de destaque.

## Por mês

- [ ] "Por mês" aberta na base: os 12 meses de 2026 (ano atual), `jan`, `fev`… em português, com os números da linha 2026.
- [ ] [[Bases Chart/livros-2025|livros-2025]] embute a mesma view: os meses de 2025 e a meta 2, lidos da nota (`this.year`, `this.goal`).
- [ ] Mude `year` de livros-2025 para 2026 e reabra a nota: o gráfico mostra 2026. Sem reabrir, continua 2025: o Bases guarda o `this` de quando a view abriu.
- [ ] [[Bases Chart/ano-invalido|ano-invalido]]: aviso "Ano inválido: dois mil" no lugar do gráfico.

## Atualização

- [ ] Mude `finished` de Sete Luas para 2024-07-01: 2026 cai para 5, 2024 sobe para 2, sem recarregar.
- [ ] Apague `finished` de O Gato Cartógrafo: o rodapé passa a "3 notas sem data".

## Embeds e mobile

- [ ] [[Bases Chart/por-ano|por-ano]]: as cinco views embutidas, na largura da nota, sem rolagem horizontal.
- [ ] Temas claro e escuro: grade, rótulos, valores e tooltip legíveis nos dois.
- [ ] Mobile (emulado): tocar numa barra mostra o tooltip; tocar fora esconde.

## Configurações

- [ ] Em Configurações → Bases Chart, mude o Tipo para Linha: "Por ano" vira linha; "Barras horizontais" continua, porque escolheu o tipo.
- [ ] Mude a Altura para 400: as views sem altura gravada crescem.
- [ ] Cor Personalizada mostra o seletor de cor; as views sem cor gravada usam a escolhida.
- [ ] Restaurar padrões: volta Barras verticais, Destaque, 280, valores e grade ligados, rótulos automáticos.
- [ ] Desative o plugin: os gráficos somem das views abertas (fica só a barra do Bases), sem barras pretas. Reative e reabra a nota ou a base: os gráficos voltam.

## Embed nesta nota

![[livros.base#Por ano]]
