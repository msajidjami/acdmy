const text = (v: unknown, max: number) =>
  typeof v === 'string' ? v.trim().slice(0, max) : '';

const url = (v: unknown) => {
  const s = text(v, 500);
  return /^(https?:\/\/|\/(?!\/))/i.test(s) ? s : '';
};

export function articleExtras(body: Record<string, unknown>) {
  const writer = text(body.authorName, 80);
  const excerpt = text(body.excerpt, 200);
  return {
    ...(writer ? { authorName: writer, author: writer } : {}),
    ...(excerpt ? { excerpt } : {}),
    academyName: text(body.academyName, 120),
    academyUrl: url(body.academyUrl),
    thumbnail: url(body.thumbnail),
    seo: {
      metaTitle: text(body.metaTitle, 60),
      metaDescription: text(body.metaDescription, 160),
      canonicalUrl: '',
    },
  };
}
