---
title: "Podcasts"
type: index
tags: [index, entertainment]
---

# Podcast Catalog: casos de teste

O plugin sugere, busca e cadastra episódios de podcast como notas `podcast-episode` em `DB/<Podcast>/`. Tudo aqui é fictício, inclusive os feeds (domínios `.example`).

> [!info] Feeds de teste
> Os feeds ficam gravados em `plugins/podcast-catalog/fixtures/` e viram cache com `pnpm --filter podcast-catalog fixtures` (datas relativas a hoje). Os domínios `.example` não existem: depois da validade do cache (60 min), abrir o modal tenta ler os feeds e mostra o erro de cada um, mas os episódios do cache continuam. Rode o script de novo para recomeçar.

![[podcasts.base#Galeria de episódios]]

## Dados

| Podcast | Status | Feed | O que testa |
|---|---|---|---|
| [[1 - Knowledge/Entertainment/Podcasts/DB/Rádio Pixel/index\|Rádio Pixel]] | following | gravado | rede com dois programas (`Órbita`, `Turbo`); `Linha Fria` fica fora das sugestões; [[orbita-320]] já está no vault |
| [[1 - Knowledge/Entertainment/Podcasts/DB/Mesa de Bar/index\|Mesa de Bar]] | following | gravado | episódios sem número (nome com a data); um já está no vault pelo link |
| [[1 - Knowledge/Entertainment/Podcasts/DB/Laboratório Digital/index\|Laboratório Digital]] | sporadic | gravado | nome do podcast no fim do título, depois de um travessão (`Laboratório Digital #210`), alias `Lab.Digital` |
| [[1 - Knowledge/Entertainment/Podcasts/DB/Asas de Papel/index\|Asas de Papel]] | following | sem gravação | feed fora do ar: vira uma linha de erro sem esconder os outros |
| [[1 - Knowledge/Entertainment/Podcasts/DB/Fita Antiga/index\|Fita Antiga]] | dropped | gravado | aparece na busca e na aba À mão, nunca nas sugestões |
| [[1 - Knowledge/Entertainment/Podcasts/DB/Café da Tarde/index\|Café da Tarde]] | following | sem feed | "sem feed" nas configurações; só à mão |
| [[1 - Knowledge/Entertainment/Podcasts/DB/Ondas Curtas/index\|Ondas Curtas]] | following | `http` | recusado, com aviso para trocar o link |

## Roteiro

1. **Sugestões**: abrir *Adicionar episódio de podcast* (ribbon ou comando). Aparecem Órbita #322, Turbo #78, Órbita #321, a Mesa de Bar de ontem e o Laboratório Digital #211, do mais novo para o mais antigo; não aparecem Linha Fria, Órbita #320 (já no vault), a reunião de condomínio (já no vault pelo link) nem a Fita Antiga. *Dispensar* tira um item da lista e do próximo abrir.
2. **Formulário**: *Adicionar* em Órbita #322 → título `#322: …`, programa Órbita, número 322, nome `orbita-322`; em *Da descrição do feed*, *Descrição* e *Capítulos (5)*. Criar abre a nota com o cursor em `## Em uma frase`, os capítulos em `## Trechos` e a descrição em `## Descrição do feed`. Na Mesa de Bar de ontem, *Convidados* já vem com Ana Lima e Bruno Reis; o Turbo #78 tem `#história` e `[[links]]` na descrição, que entram como texto. Escolher Órbita #320 na busca mostra "já está no vault" e o botão *Abrir a nota existente*.
3. **Buscar**: `cometa` acha Órbita #320 marcado *No vault*; filtro Rádio Pixel + Turbo mostra só o Turbo. Colar o link de um feed real (https) e Enter lê o feed uma vez; escolher um episódio cria o podcast (`sporadic`) junto.
4. **À mão**: Café da Tarde → formulário vazio com *Ouvido em* hoje e os temas do podcast; *Novo podcast…* cria a pasta e o `index.md`.
5. **Adicionar podcast**: um feed real cria o podcast como `following`, e os episódios dele passam a ser sugeridos.
6. **Configurações**: a lista mostra status, situação do feed, episódios em cache e última atualização de cada podcast.
7. **Capas**: no formulário de um episódio com arte (Órbita #322), desligue *Usar a capa do podcast*: aparece *Salvar a capa* com **Manter o link** e **Baixar para os anexos**. Com *Usar a capa do podcast* ligado, a linha some (`cover: ""`). As artes dos feeds fictícios estão em domínios `.example`: **Baixar** cria a nota com o link e o aviso "Não foi possível baixar a capa". Com um feed real colado em *Buscar*, **Baixar** grava `Attachments/Covers/<nota>-cover.<ext>` no episódio e `Attachments/Covers/<pasta>-cover.<ext>` no podcast novo (imagem até 1200 px igual à do feed; maior, JPG de 1200 px).
8. **Escolha lembrada**: depois de criar com **Baixar**, o próximo formulário (e o *Adicionar podcast*) já vem com **Baixar**, e Configurações → Podcast Catalog → **Baixar capas** está ligado. A capa do [[1 - Knowledge/Entertainment/Podcasts/DB/Rádio Pixel/index|Rádio Pixel]] já é local (`Attachments/Covers/radio-pixel-cover.png`).
