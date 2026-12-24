import html from '../index.html?raw';

// Social apps only fetch absolute URLs, and a missing picture fails silently.
it('points shared links at a preview picture that exists', () => {
  const url = /<meta property="og:image" content="https:\/\/kylecastro\.vercel\.app(\/[^"]+)"/.exec(html)?.[1];
  expect(Object.keys(import.meta.glob('/public/assets/*.jpg'))).toContain(`/public${url}`);
  expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />');
});
