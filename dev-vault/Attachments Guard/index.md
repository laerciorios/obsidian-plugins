# Attachments Guard: casos de teste

Notas e imagens fictícias nesta pasta e em `Attachments/`. Os comandos movem arquivos de verdade: para voltar ao estado inicial, `git checkout -- dev-vault && git clean -fd dev-vault` na raiz do repo.

| Arquivo | Para quê |
|---|---|
| [[Attachments Guard/relatorio-trimestral\|relatorio-trimestral]] | Colar e arrastar imagens |
| [[Attachments Guard/pesquisa-gerada\|pesquisa-gerada]] | Nota com a tag `ai-generated` |
| [[Attachments Guard/livro-ficticio\|livro-ficticio]] | Capa a renomear |
| [[Attachments Guard/livro-a\|livro-a]] e [[Attachments Guard/livro-b\|livro-b]] | Mesma capa em duas notas |
| [[Attachments Guard/filme-com-url\|filme-com-url]] | Capa por URL |
| [[Attachments Guard/estrada-velha\|estrada-velha]] | Capa como nome sem `[[ ]]`, fora de `Attachments/Covers/` |
| `Séries/` | [[Attachments Guard/Séries/vale-azul-s01\|vale-azul-s01]] e [[Attachments Guard/Séries/vale-azul-s02\|s02]]: o pôster da série `vale-azul-cover.png`, dividido |
| [[Attachments Guard/html\|html]] | Imagem só num `<img>` |
| [[Attachments Guard/mural.canvas\|mural]] | Imagem só num canvas; colar no canvas |
| `Soltos/` | Quatro anexos fora de `Attachments/`, usados por [[Attachments Guard/Soltos/portal-alfa\|portal-alfa]] e [[Attachments Guard/Soltos/Portal Beta/index\|Portal Beta]] |

## Preparação

- [ ] Na raiz do repo, `pnpm --filter attachments-guard dev`. Confira **Attachments Guard** ativo em Plugins da comunidade.
- [ ] Para o teste de canvas, ative o plugin nativo **Tela** (Canvas), desligado neste vault.

## Anexos novos

- [ ] Copie uma imagem (captura de tela) e cole na `relatorio-trimestral`: aparece `![[relatorio-trimestral-1.png]]` e o arquivo está em `Attachments/`. Cole de novo: `-2`.
- [ ] Arraste do Finder uma imagem com nome descritivo (de fora do vault): o nome fica. Arraste uma chamada `IMG_1234.jpg`: vira `relatorio-trimestral-3.jpg`.
- [ ] Cole na `pesquisa-gerada`: o arquivo vai para `Attachments/AI Generated/pesquisa-gerada-1.png`.
- [ ] Abra o `mural` e cole uma imagem: `Attachments/mural-1.png`, e o cartão mostra a imagem.
- [ ] Arraste do Finder uma imagem para a pasta `Attachments Guard` no explorador: 2 segundos depois ela vai para `Attachments/` e um aviso diz para onde (nome genérico → a data, `2026-…-1.png`).
- [ ] Desligue **Organizar automaticamente** e cole: vale o Obsidian (`Attachments/Pasted image ….png`). Ligue de novo.
- [ ] Em **Aviso de tamanho**, ponha `0.01` e cole uma imagem: aviso "… tem … (limite: 10 KB)". Volte para 10.
- [ ] Em **Nome para arquivos genéricos**, digite `{nota}-{n}`: "Variável desconhecida: {nota}." e o padrão não é salvo. Digite `{date}-{name}`: o **Exemplo** muda. Volte para `{note}-{n}`.

## Capas

- [ ] Na `livro-ficticio`, preencha `cover` com `[[farol-provisorio.png]]`: 3 segundos depois da última edição, o arquivo vira `Attachments/Covers/livro-ficticio-cover.png`, e a propriedade e o embed do corpo passam a apontar para ele.
- [ ] Capa citada por outra nota só na `cover`: na `livro-b`, troque a `cover` para `[[capa-provisoria.png]]`. Nada muda, porque a `horta-selvagem` do Graph Kit tem `cover: "![[capa-provisoria.png]]"` (um embed no frontmatter, que o Obsidian não conta como link). Restaure a `livro-b`.
- [ ] Renomeie a `livro-ficticio` para `o-farol-de-vidro`: a capa vira `o-farol-de-vidro-cover.png` e continua em `Attachments/Covers/`.
- [ ] Edite a `livro-a` (mude o título): `capa-compartilhada.png` não muda, porque a `livro-b` também a usa.
- [ ] Edite a `filme-com-url`: nada acontece.
- [ ] Pôster da série: edite a `vale-azul-s01` e depois a `vale-azul-s02`: `vale-azul-cover.png` não muda (nome aceito pelo slug da série). Troque a `cover` da `vale-azul-s02` para `""` e edite a `vale-azul-s01` de novo, agora a única a apontar: o arquivo continua `vale-azul-cover.png`. Restaure a `s02`.
- [ ] Edições em sequência: na `vale-azul-s01` mude a `cover` para `[[orfao-sem-link.png]]` e, em menos de 3 segundos, faça o mesmo na `vale-azul-s02`: nada é renomeado nem movido (quando o cache estabiliza, as duas apontam para o arquivo). Restaure as duas com `[[vale-azul-cover.png]]`.
- [ ] Nada sai da pasta das capas: em `Attachments/Covers/`, nenhum teste acima moveu arquivo para `Attachments/`.
- [ ] Copie no Finder uma imagem para `Attachments/` com o nome `teste-cover.png`: 2 segundos depois ela está em `Attachments/Covers/teste-cover.png`. Uma `relatorio-cover.pdf` fica onde está (não é imagem). Apague as duas.

## Recolher anexos soltos

- [ ] Rode **Recolher anexos soltos**: a janela lista os quatro arquivos de `Soltos/` com o destino (`diagrama-de-rede.png` mantém o nome; os dois `logo.png` e o `IMG_4521.png` viram `portal-alfa-1`, `portal-beta-1` e `portal-beta-2`) e `Attachments/estrada-velha-cover.png → Attachments/Covers/estrada-velha-cover.png`. Nada de `Attachments/Covers/` aparece. Cancele: nada muda.
- [ ] Rode de novo e confirme: a `portal-alfa` e a `Portal Beta` mostram as imagens, com links para os nomes novos (inclusive o link markdown `![Foto da equipe](…)`). As pastas `assets/` ficam, vazias.
- [ ] Rode de novo: "Nenhum anexo solto: está tudo em Attachments."

## Anexos órfãos

- [ ] Rode **Listar anexos órfãos**: aparece `orfao-sem-link.png` (e o que os testes acima deixaram sem link), com miniatura, pasta e tamanho. Não aparecem `usado-no-canvas.png` (só no `mural`), `usado-em-html.png` (só no `<img>` da `html`), `estrada-velha-cover.png` (só na `cover`, sem link) nem `vale-azul-cover.png` (dividido pelas temporadas).
- [ ] Desmarque um e confirme: os marcados vão para `.trash/Attachments/` (veja no Finder), o desmarcado continua em `Attachments/`.
- [ ] Rode de novo até não sobrar nenhum: "Nenhum anexo órfão."

## Baixar capas externas

- [ ] Rode **Baixar capas externas**: a janela diz "Notas com a capa em link: 1. Imagens para baixar: 1." e lista `filme-com-url → filme-com-url-cover`. Confirme: `example.com` não devolve imagem, o aviso diz "Não baixadas: 1" e a nota fica com o link.
- [ ] Troque a `cover` da `filme-com-url` por `https://upload.wikimedia.org/wikipedia/commons/4/47/PNG_transparency_demonstration_1.png` (800×600, com transparência) e rode de novo: a janela mostra o tamanho; confirme. `Attachments/Covers/filme-com-url-cover.png` é o mesmo arquivo da URL (até 1200 px: salvo como veio) e a nota aponta para ele.
- [ ] Pôster da série: ponha a mesma URL na `cover` das duas `vale-azul` e rode: a lista mostra `vale-azul-cover.png (já está no vault)` para as duas, a janela diz "Imagens para baixar: 0" e as notas voltam a apontar para `vale-azul-cover.png` sem baixar nada.
- [ ] Rode sem nenhuma capa em link: "Nenhuma capa é link externo: nada para baixar."
- [ ] Volte ao estado inicial com git.

## Idioma

- [ ] Com o Obsidian em inglês (**Settings → General → Language**, reiniciar), comandos, configurações, avisos e janelas aparecem em inglês.
