import { defineMiddleware } from "void";

/**
 * 1 階層の静的ファイル（/robots.txt、/favicon.ico、/logo.png）を public/ から返す。
 * ページの [lang] は /robots.txt のような 1 階層にも当たり、そこで 404 になると
 * Void は静的ファイルを探しに行かないため、ページに渡る前にここで取る。
 * ファイル名らしいもの（"." を含む）だけが対象で、/ja や /en は通常どおりページへ行く
 */
export default defineMiddleware(async (c, next) => {
  const { pathname } = new URL(c.req.url);
  const isRootFile = /^\/[^/]+\.[^/]+$/.test(pathname);
  const assets = c.env?.ASSETS;
  if (
    !isRootFile ||
    !assets ||
    (c.req.method !== "GET" && c.req.method !== "HEAD")
  )
    return next();

  const asset = await assets.fetch(c.req.raw);
  return asset.status === 404 ? next() : asset;
});
