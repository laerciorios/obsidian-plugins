# Attachments Guard

Todo anexo do vault fica em `Attachments/`, com nome previsível, e nenhum arquivo fica solto ou órfão. Imagem colada vira `Attachments/<nota>-1.png`, arquivo arrastado para qualquer pasta vai para `Attachments/` com os links atualizados, e dois comandos recolhem o que está fora do lugar e acham o que ninguém usa.

Spec no vault: `1 - Knowledge/Projects/Obsidian Plugins/_Discovery/AI Generated/attachments-guard-spec.md`.

## O que é anexo

Todo arquivo que não é nota (`.md`), canvas (`.canvas`) ou base (`.base`). Pastas que começam com ponto (`.obsidian`, `.trash`) não fazem parte do vault. As subpastas de `Attachments/` (`AI Generated/`, `Comments/`) contam como dentro.

## Anexos novos

Com **Organizar automaticamente** ligado:

| Como o arquivo entra | O que acontece |
|---|---|
| Colado ou arrastado no editor, colado ou arrastado num canvas, gravado pelo gravador de áudio, "Salvar imagem" | Já nasce em `Attachments/` com o nome da regra. O link que o Obsidian insere aponta para o nome final. |
| Arrastado para uma pasta do explorador, copiado pelo Finder, trazido pelo sync, criado por outro plugin fora da pasta | Vai para `Attachments/` 2 segundos depois do último arquivo novo (uma pasta copiada chega aos poucos), com a regra de nome e os links atualizados. Um aviso diz para onde foi. |

A regra de nome:

- **Nome descritivo** (`diagrama-de-rede.png`, `manual-do-equipamento.pdf`) fica como está. Só perde os caracteres que quebram links (`# ^ [ ] | : * ? " < > \ /`).
- **Nome genérico** segue o padrão, `{note}-{n}` por padrão: `relatorio-trimestral-1.png`, `relatorio-trimestral-2.jpg`.
- Se o nome já existe em qualquer pasta do vault, ganha `-2`, `-3` (assim `![[nome.png]]` continua curto).

Nome genérico é o que, sem acentos, maiúsculas, números, datas, separadores, `(1)`, `copy`/`cópia` e `at`/`às`, sobra igual a um item da lista **Nomes genéricos**, ou o nome que não tem letra nenhuma:

| Nome original | Genérico? |
|---|---|
| `Pasted image 20260930101010.png` | sim (`pasted image`) |
| `Captura de Tela 2026-09-30 às 10.10.10.png` | sim (`captura de tela`) |
| `WhatsApp Image 2026-09-30 at 10.10.10.jpeg` | sim (`whatsapp image`) |
| `IMG_1234.jpg`, `image (2).png`, `logo.png` | sim |
| `20260425094013.png` | sim (só números) |
| `logo-acme.png`, `cow_minigame_(1).png` | não |

A lista vem com os nomes que o Obsidian, câmeras, celulares e capturas de tela usam, em inglês e português. É dado, não interface: não muda com o idioma do app.

Variáveis do padrão:

| Variável | Valor |
|---|---|
| `{note}` | Slug da nota ou canvas onde o arquivo entrou: `Relatório Trimestral` → `relatorio-trimestral`. Numa nota `index`, o nome da pasta (`Portal Beta/index.md` → `portal-beta`). Sem nota (arquivo arrastado para o explorador), a data. |
| `{date}` | Data de hoje, `2026-09-30`. |
| `{name}` | Slug do nome original (`pasted-image-20260930101010`). |
| `{n}` | O maior número já usado com o mesmo padrão no vault, mais 1, em qualquer extensão. Não preenche buracos: se existem `-1` e `-3`, o próximo é `-4`. |

Sem `{n}` no padrão (por exemplo `{date}-{name}`), uma colisão ganha `-2`. Com uma variável desconhecida, o campo mostra o erro e o padrão não é salvo. A linha **Exemplo** mostra o resultado para uma imagem colada.

## Capas

As capas ficam em `Attachments/Covers/` (**Pasta das capas**), para o vault funcionar offline, com o nome `<slug da nota>-cover.<ext>`. Nomes aceitos para a capa de uma nota:

- `<slug da nota>-cover` (ou `-cover-2`…); num `index.md`, o slug da pasta (`Jornada da Odisseia/index.md` → `jornada-da-odisseia-cover.jpg`);
- numa temporada (`<série>-sNN`), também `<slug da série>-cover`: o pôster da série, que todas as temporadas que o usam dividem (`naruto-shippuden-s02` aceita `naruto-shippuden-cover.jpg`).

Quando a propriedade `cover` de uma nota aponta por link para um anexo (`cover: "[[imagem-1.png]]"`) com outro nome ou fora da pasta das capas, o anexo vai para a pasta das capas com o nome da nota, e os links são atualizados. Vale ao editar a nota e ao renomeá-la (a capa acompanha o nome novo; o pôster de uma série renomeada vira `<série nova>-cover`).

Proteções, porque um movimento errado desfaz as capas compartilhadas:

- **A pasta das capas é destino, nunca origem**: nada sai de `Attachments/Covers/`. Lá dentro, uma capa só muda de nome.
- **Capa compartilhada não é tocada**: se outra nota aponta para o arquivo (um link em qualquer lugar, ou a propriedade `cover`, mesmo como texto sem `[[ ]]`), nada acontece. É o caso das temporadas com o pôster da série e da capa usada por uma tabela de revistas.
- **Espera o cache estabilizar**: as notas editadas só são verificadas depois de 3 segundos sem nenhuma edição no vault. Uma sequência de edições (temporadas apontadas uma a uma para o pôster da série) é vista inteira, nunca uma nota por vez.

Imagens com nome de capa (`*-cover.jpg`, `*-cover-2.png`) que aparecem fora da pasta das capas (copiadas pelo Finder, trazidas pelo sync, criadas por um plugin, coladas com esse nome) vão para ela, com o mesmo nome. Só imagens: `relatorio-cover.pdf` não é capa.

Não mexe quando:

- a capa é uma URL ou texto sem `[[ ]]` (o Obsidian não atualizaria o valor);
- a capa já tem um nome aceito e está na pasta das capas.

As notas que não mudam não são verificadas: abrir o vault não renomeia capas antigas.

### Baixar capas externas

O comando acha as notas cuja `cover` é um link `http(s)` e, depois de confirmar, baixa as imagens para a pasta das capas e troca o link pelo arquivo (`cover: "[[duna-cover.jpg]]"`). A janela mostra quantas notas, quantas imagens serão baixadas e o tamanho que os servidores informam (pedido `HEAD`; sem resposta, "tamanho desconhecido"), e a lista `nota → arquivo`. Regras:

- Imagem com até 1200 px no lado maior é salva como veio, no formato original; maior é reduzida para JPG com qualidade 90 (PNG quando tem transparência), com o canvas do app.
- Temporadas da mesma série com o mesmo link dividem `<slug da série>-cover`; se esse arquivo já existe, é usado sem baixar nada. Uma temporada sozinha ganha `<slug da nota>-cover`, a menos que a imagem seja idêntica (byte a byte) ao pôster da série que já está no vault.
- Uma capa da nota com exatamente os mesmos bytes é reaproveitada, nunca copiada com número.
- Cada link é baixado uma vez, mesmo que várias notas o usem. Uma nota cujo link mudou durante o download fica como está, e o arquivo que ninguém usou vai para `.trash/`.
- Falhas (erro HTTP, página no lugar da imagem) mantêm o link e aparecem no aviso final.

## Notas geradas por IA

Anexos de notas com a tag `ai-generated` (no frontmatter ou no texto) vão para `Attachments/AI Generated/`. Vale para colar, para arquivos soltos e para o recolhimento (pela nota que aponta para o anexo). Com a pasta vazia nas configurações, ficam em `Attachments/`.

## Aviso de tamanho

Anexo novo maior que o limite (10 MB por padrão) mostra um aviso com o nome e o tamanho. Não bloqueia nem move nada. 0 desliga.

## Comandos

| Comando | O que faz |
|---|---|
| Recolher anexos soltos | Lista todo anexo fora de `Attachments/`, e toda imagem com nome de capa fora de `Attachments/Covers/`, com o destino (`de → para`) e só move depois da confirmação. Nada sai de `Attachments/Covers/`. Genéricos ganham o slug da primeira nota que aponta para eles; capas ganham o nome de capa. Links em notas, links markdown relativos e canvas são atualizados. Pastas que ficam vazias não são apagadas. |
| Baixar capas externas | Ver [Baixar capas externas](#baixar-capas-externas). |
| Listar anexos órfãos | Mostra, com miniatura, pasta e tamanho, os anexos para os quais nada aponta. Os marcados vão para `.trash/<caminho original>` (por exemplo `.trash/Attachments/foto.png`); nada é apagado. |

Um anexo **não** é órfão quando alguma nota ou canvas tem link para ele (corpo, embed, frontmatter), quando a propriedade `cover` de alguma nota aponta para ele (link, nome ou caminho, sozinho ou numa lista) ou quando o nome dele aparece no texto de alguma nota, canvas ou base: um `<img src="…">`, um valor de frontmatter sem `[[ ]]`, um bloco de código. Um arquivo compartilhado (o pôster de várias temporadas) só é órfão quando nenhuma nota aponta para ele. É de propósito conservador: um falso órfão iria para a lixeira.

A lixeira do próprio Obsidian põe tudo direto em `.trash/<nome>`; aqui a pasta de origem é mantida, como manda a regra do vault. Se já existe um arquivo com o mesmo nome lá, o novo ganha ` 2`.

## Configurações

| Opção | Padrão | O que faz |
|---|---|---|
| Organizar automaticamente | ligado | Anexos novos e capas. Desligado, vale o "Local padrão para novos anexos" do Obsidian; os comandos continuam funcionando. |
| Pasta de anexos | `Attachments` | Não pode ser a raiz nem uma pasta oculta. |
| Nome para arquivos genéricos | `{note}-{n}` | Variáveis na tabela acima. |
| Exemplo | — | O nome que uma imagem colada teria. |
| Nomes genéricos | lista padrão | Um por linha. |
| Aviso de tamanho | 10 | Em MB; 0 desliga. |
| Propriedade da capa | `cover` | Vazio desliga as capas. |
| Pasta das capas | `Attachments/Covers` | Onde as capas ficam. Nada sai dela, e imagens com nome de capa que aparecem fora vão para ela. Vazio mantém as capas na pasta de anexos (o comportamento antigo). Deve ser a mesma pasta que o Media Catalog e o Podcast Catalog usam. |
| Tag | `ai-generated` | Tag das notas geradas por IA. |
| Pasta | `Attachments/AI Generated` | Vazio mantém esses anexos em `Attachments/`. |
| Pastas ignoradas | — | Uma por linha. Anexos nelas nunca são movidos nem listados, e notas nelas usam o local de anexos do Obsidian. |
| Recolher anexos soltos, Listar anexos órfãos, Baixar capas externas | — | Os mesmos comandos. |

## Limites

- A rede só é usada por **Baixar capas externas**, depois da confirmação: um `HEAD` por link para o tamanho e um `GET` por imagem, nos hosts das próprias notas.
- Os anexos genéricos que já estão em `Attachments/` não são renomeados.
- Links em HTML (`<img src="pasta/foto.png">`) não são atualizados ao mover: o Obsidian não os conhece.
- Anexos no corpo da nota não mudam de nome quando a nota é renomeada (só a capa).
- O nome na entrada depende de um método interno do Obsidian (`vault.getAvailablePathForAttachments`). Se uma versão futura o remover, o console avisa e só a movimentação depois da criação continua funcionando.

## Idiomas

A interface segue o idioma do Obsidian (**Settings → General → Language**), com inglês e português (Brasil). Outros idiomas usam inglês. Nomes de pastas, variáveis, a lista de nomes genéricos, a propriedade e a tag são os mesmos em todos os idiomas.

## Como funciona por dentro

| Arquivo | Papel |
|---|---|
| `src/main.ts` | Carrega as configurações e registra o gancho, os observadores, os comandos e a aba. |
| `src/naming/` | Regra de nome sem depender do Obsidian: slug da nota, nome genérico, padrão, contador, nome de capa (o slug, os nomes de capa e o tamanho das imagens vêm de `@obsidian-plugins/covers`, o mesmo pacote dos plugins de catálogo). |
| `src/vault/rules.ts` | O que é anexo, o que está dentro, o que é ignorado. |
| `src/vault/planner.ts` | Destino de um anexo: pasta (normal ou de IA) e nome livre no vault. |
| `src/vault/references.ts` | Quem aponta para um anexo e qual é a capa de uma nota. |
| `src/vault/files.ts` | Mover com `fileManager.renameFile` e mandar para `.trash/` mantendo o caminho. |
| `src/guard/path-hook.ts` | Envolve o método interno que dá o caminho de todo anexo novo; desfeito ao desativar. |
| `src/guard/new-attachments.ts` | Responde ao gancho com a pasta e o nome da regra. |
| `src/guard/create-watcher.ts` | Arquivos que aparecem fora da pasta, e o aviso de tamanho. |
| `src/guard/cover-watcher.ts` | Nome e pasta da capa quando a nota muda ou é renomeada, depois de o cache estabilizar, sem tocar capas compartilhadas. |
| `src/commands/` | Recolher soltos, listar órfãos e baixar capas externas. |
| `src/ui/` | Janelas de confirmação e de órfãos. |
| `src/settings/` | Configurações declarativas (Obsidian 1.13+). |

Testado no `dev-vault` pelo checklist `Attachments Guard/index.md`.
