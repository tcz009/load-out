/**
 * The address of the small copy of a picture.
 *
 * Every PNG under public/assets is the full-quality original. Beside it sits a
 * WebP a fraction of the size, made by `npm run pictures:shrink`, and that is
 * what the game asks for. The PNG keeps its name and stays on the server, so a
 * page opened before an update, an old save or an old link still finds it.
 * `npm run pictures:check` fails when a picture has no small copy, or an old one.
 */
export function smallPicture(url: string): string {
  return url.replace(/(assets\/[^?#]+)\.png(?=$|[?#])/, '$1.webp');
}
