// A text route preserves the crawler rules and supports Daum's verification comment.
export const dynamic = "force-static";

export function GET() {
  return new Response(
    [
      "User-Agent: *",
      "Allow: /",
      "Disallow: /api/",
      "Disallow: /auth/",
      "Disallow: /login",
      "Disallow: /settings/",
      "Disallow: /watchlist",
      "Disallow: /history",
      "",
      "Host: https://ornscore.com",
      "Sitemap: https://ornscore.com/sitemap.xml",
      "",
      "#DaumWebMasterTool:406a1214961129ca6f4102183ea9f1377a7ddf0822a41e90e6159ed58da58624:oW+yrwCS+9DULdsqgYwCxw==",
      "",
    ].join("\n"),
    { headers: { "Content-Type": "text/plain; charset=utf-8" } },
  );
}
