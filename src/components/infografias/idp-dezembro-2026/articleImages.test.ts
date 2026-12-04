import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import parse from "html-react-parser";
import { getArticleParserOptions } from "@/infografias/articleImages";
import { parserOptions } from "@/utils/wpParsing";

jest.mock("@/services/config", () => ({
  WP_URL: "https://backend.paginaum.pt/",
}));
jest.mock("@/components/infografias/InfografiaInline", () => ({
  InfografiaInline: () => null,
}));
jest.mock("./IdpGraphic", () => ({
  IdpGraphic: ({ graphic }: { graphic: string }) =>
    createElement("section", { "data-graphic": graphic }),
}));

const story =
  "pedro-nuno-santos-e-o-pior-deputado-paulo-muacho-e-o-melhor-no-indice-parlamentar-do-pagina-um";
const media = "https://p1-media-uploads.s3-accelerate.amazonaws.com/2026/12/";
const img = (file: string) => `<img src="${media}${file}-image.png" alt="" />`;

const figure = (file: string) => `<figure>${img(file)}</figure>`;

test("overrides only the published article and its eleven attachments", async () => {
  expect(await getArticleParserOptions("outra-noticia")).toBeUndefined();
  const normal = parserOptions;
  const photos = [
    "K9UmABfr",
    "VJSKYAt4",
    "lF0x0WQP",
    "29hQcTBx",
    "NoK3pxzv",
    "yGtNaHuG",
    "cO2kgbU9",
  ]
    .map(figure)
    .join("");
  const before = "<p>A notícia.</p>" + photos;
  const after = "<figcaption>A legenda.</figcaption><p>O fim.</p>";
  const originals = [
    "XDrj0Ieo",
    "G3JzaZmU",
    "NtaU4BSK",
    "wCbT8Cq0",
    "y3tpRANX",
    "Liz0DTP7",
    "XCHpnQPI",
    "GtHCWwE3",
    "qqjmrbn2",
    "mBEIVzN8",
    "g6qsBeVm",
  ]
    .map(figure)
    .join("");
  const options = await getArticleParserOptions(story);
  const html = renderToStaticMarkup(parse(before + originals + after, options));
  const graphics = [
    "method",
    "national-top",
    "national-bottom",
    "parties",
    "PSD-top",
    "PSD-bottom",
    "CH-top",
    "CH-bottom",
    "PS-top",
    "PS-bottom",
    "bureau",
  ];
  expect(html).toBe(
    renderToStaticMarkup(parse(before, normal)) +
      graphics
        .map(
          (id) => `<figure><section data-graphic="${id}"></section></figure>`
        )
        .join("") +
      renderToStaticMarkup(parse(after, normal))
  );
  expect(renderToStaticMarkup(parse(originals, normal))).not.toContain(
    "data-graphic"
  );
});

test("retains captions and adjacent photos, unwraps the lightbox and handles resized images", async () => {
  const options = await getArticleParserOptions(story);
  const src = media + "G3JzaZmU-image";
  const block = `<figure class="wp-block-gallery"><figure><a href="${src}.png"><picture><source srcset="${src}-300x169.png"/><img src="${src}-1024x576.png" /></picture></a><figcaption>Legenda original.</figcaption></figure>${figure("K9UmABfr")}</figure>`;
  const actual = renderToStaticMarkup(parse(block, options));
  expect(actual).toContain(
    '<figure class="wp-block-gallery"><figure><section data-graphic="national-top"></section><figcaption>Legenda original.</figcaption></figure>'
  );
  expect(actual).toContain("K9UmABfr-image.png");
  expect(actual).not.toContain("G3JzaZmU");
});

test("leaves inline images and editorial links to other destinations untouched", async () => {
  const options = await getArticleParserOptions(story);
  const html = `<p>Antes. ${img("NtaU4BSK")} Depois.</p><figure><a href="/projectos/caderno-parlamentar">${img("G3JzaZmU")}Ficha do projecto</a></figure>`;
  expect(renderToStaticMarkup(parse(html, options))).toBe(
    renderToStaticMarkup(parse(html, parserOptions))
  );
});
