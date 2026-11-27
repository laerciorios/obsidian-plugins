# @obsidian-plugins/covers

Capas baixadas como o vault guarda (CLAUDE.md do vault, §9), para o vault funcionar offline. Usado pelo Media Catalog, pelo Podcast Catalog e pelo Attachments Guard.

- **Pasta**: `coversFolder(app, notePath, "Covers")` resolve a pasta dentro do "Local padrão para novos anexos" do Obsidian (`Attachments/Covers`; com `./`, ao lado da nota).
- **Nome**: `<slug da nota>-cover.<ext>`; um `index.md` usa o slug da pasta (`noteSlug`). Temporadas que usam o pôster da série dividem `<slug da série>-cover`, o nome da nota sem `-sNN` (`seriesSlug`). O nome é único no vault inteiro (`-cover-2`), porque o link é só pelo nome.
- **Tamanho** (`fitImage`): imagem com até 1200 px no lado maior fica como veio, no formato original (a extensão vem dos bytes, do tipo e da URL); maior vira JPG com qualidade 90, ou PNG quando tem transparência. Usa `createImageBitmap` (ou `<img>`) e um canvas, no desktop e no mobile.
- **Reaproveitar**: `provideCover` usa o pôster compartilhado que já existe sem baixar; `placeCover` e `saveCover` reaproveitam uma capa com exatamente os mesmos bytes em vez de criar cópia numerada.
- **Trocar** (`swapCover`): a nota aponta para a capa nova, a anterior vai para `.trash/<caminho original>` só se nenhuma outra nota aponta para ela, e a nova perde o `-2` quando o nome fica livre (nunca um arquivo que outra nota usa).
- **Ler a propriedade**: `coverFileOf`, `resolveCoverValue` e `coverValues` aceitam `[[x.jpg]]`, nome, caminho e listas.
- **Lixeira**: `moveToTrash` move para `.trash/<caminho original>`, nunca apaga.
- **Rede**: `downloadImage` (só `http(s)`, recusa páginas) e `announcedSize` (`HEAD`). O Media Catalog usa a própria lista de hosts e só passa os bytes.

```ts
import { coverLink, coversFolder, downloadImage, noteSlug, provideCover, swapCover } from '@obsidian-plugins/covers';

const folder = coversFolder(app, note.path, settings.coversFolder);
const file = await provideCover(app, { folder, slug: noteSlug(note.path) }, () => downloadImage(url));
await swapCover(app, { note, property: 'cover', slug: noteSlug(note.path), next: file, write: (value) => setCover(note, value) });
```

Sem texto de interface: nada aqui passa por tradução. Testes em `test/` (`pnpm --filter @obsidian-plugins/covers test`); a conversão no canvas só roda no app.
