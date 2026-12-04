import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Route, Routes, StaticRouter } from "react-router-dom";
import CategoryPage from "../../pages/CategoryPage";
import ProductPage from "../../pages/ProductPage";
import { categoryRegistry, findGroupedProductBySlug } from "../../data/categories";
import { sellableCatalogProduct } from "../sellableCatalogProduct";
import type { ActiveCatalogProduct } from "../sellableCatalogProduct";
import { resolveCatalogGallery } from "../catalogImages";
import { getVariantPrice, pricingKey } from "../../types/product";
import type { PricingMap, VariantPricing } from "../../types/product";

const iphone = findGroupedProductBySlug("iphone-17-pro-max")!.product;
const groupedCategories = Object.values(categoryRegistry).filter((category) => category.type === "grouped");
const price: VariantPricing = {
  pixPrice: "R$ 20.001,00",
  originalPrice: "R$ 22.001,00",
  installmentPrice: "R$ 2.001,00",
};

function remote(product = iphone, storages = product.storages.slice(0, 2)): ActiveCatalogProduct {
  const activeVariants = storages.flatMap((storage) => product.colors.map((color) => ({ storage, color: color.name, isActive: true })));
  return {
    isActive: true,
    activeVariants,
    pricing: Object.fromEntries(activeVariants.map((variant, index) => [pricingKey(variant.storage, variant.color), { ...price, pixPrice: `R$ ${20001 + index},00` }])),
  };
}

function setCatalog(activeProductsBySlug: Record<string, ActiveCatalogProduct> = {}, loading = false, error = false) {
  // O runner substitui apenas o hook de rede; páginas, cards, detalhe e helper são reais.
  Object.assign(globalThis, {
    __catalogAvailabilityState: {
      activeProductsBySlug,
      pricingBySlug: Object.fromEntries(Object.entries(activeProductsBySlug).map(([slug, product]) => [slug, product.pricing])),
      inactiveSlugs: new Set<string>(),
      loading,
      error,
    },
  });
}

function renderPage(path: string, detail = false): string {
  return renderToStaticMarkup(createElement(StaticRouter, { location: path },
    createElement(Routes, null,
      createElement(Route, { path: detail ? "/:category/:id" : "/:category", element: createElement(detail ? ProductPage : CategoryPage) }),
    ),
  ));
}

function detailPath(color = "Azul", storage = "2TB") {
  return `/iphones-novos/${iphone.slug}?storage=${storage}&color=${encodeURIComponent(color)}`;
}

function assertNoOffer(html: string) {
  // O texto institucional de economia não é uma oferta de produto.
  const withoutMarketing = html.replace("Economia de até R$20.000 em comparação com lojas oficiais", "");
  assert.doesNotMatch(withoutMarketing, /Comprar agora|no PIX|Por 12x|R\$/);
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

test("fixture real: iPhone 17 Pro Max tem 3 cores, 4 capacidades e 12 preços locais", () => {
  assert.deepEqual(iphone.storages, ["256GB", "512GB", "1TB", "2TB"]);
  assert.deepEqual(iphone.colors.map((color) => color.name), ["Prata", "Azul", "Laranja"]);
  assert.equal(Object.keys(iphone.pricing).length, 12);
  assert.equal(iphone.requiresCatalogAvailability, undefined);
});

test("API só 256/512: 1TB/2TB ausentes nunca recuperam preços locais", () => {
  const r = remote();
  const active = sellableCatalogProduct(iphone, r);
  assert.ok(active);
  assert.deepEqual(active.storages, ["256GB", "512GB"]);
  assert.deepEqual(active.colors, iphone.colors);
  assert.deepEqual(active.colorsByStorage, { "256GB": ["Prata", "Azul", "Laranja"], "512GB": ["Prata", "Azul", "Laranja"] });
  assert.deepEqual(active.pricing, r.pricing);
  assert.equal(Object.keys(active.pricing).length, 6);
  for (const storage of ["1TB", "2TB"]) for (const color of iphone.colors) {
    assert.equal(getVariantPrice(active.pricing, storage, color.name), null);
  }
});

test("variantes 1TB/2TB explicitamente inativas ficam fora mesmo com preços remotos", () => {
  const r = remote(iphone, iphone.storages);
  r.activeVariants = r.activeVariants.map((variant) => ({ ...variant, isActive: ["256GB", "512GB"].includes(variant.storage) }));
  const active = sellableCatalogProduct(iphone, r);
  assert.ok(active);
  assert.deepEqual(active.storages, ["256GB", "512GB"]);
  assert.equal(Object.keys(active.pricing).length, 6);
  assert.ok(Object.keys(active.pricing).every((key) => !/^(1TB|2TB)-/.test(key)));
});

test("grupo ausente/inativo, lista de variantes vazia/inativa e preço ausente barram oferta", () => {
  const r = remote();
  const scenarios = [undefined, { ...r, isActive: false }, { ...r, activeVariants: [] }, { ...r, activeVariants: r.activeVariants.map((variant) => ({ ...variant, isActive: false })) }, { ...r, pricing: {} }];
  for (const scenario of scenarios) assert.equal(sellableCatalogProduct(iphone, scenario), null);
});

test("todos os três valores de preço são obrigatórios, positivos e válidos", () => {
  const r = remote();
  const first = r.activeVariants[0];
  const key = pricingKey(first.storage, first.color);
  for (const field of ["pixPrice", "originalPrice", "installmentPrice"] as const) {
    for (const invalid of ["", "R$ 0,00", "R$ -1,00", "NaN", "Infinity", "texto 500", "R$ 1,00x"]) {
      assert.equal(sellableCatalogProduct(iphone, { ...r, activeVariants: [first], pricing: { [key]: { ...price, [field]: invalid } } }), null, `${field}: ${invalid}`);
    }
    const missing: Partial<VariantPricing> = { ...price };
    delete missing[field];
    assert.equal(sellableCatalogProduct(iphone, { ...r, activeVariants: [first], pricing: { [key]: missing as VariantPricing } }), null, field);
  }
});

test("somente pares ativos e com chave exata válida; sem fallback por storage ou outra cor", () => {
  const r = remote();
  r.activeVariants = [
    { storage: "256GB", color: "Azul", isActive: true },
    { storage: "512GB", color: "Laranja", isActive: true },
    { storage: "512GB", color: "Prata", isActive: true },
  ];
  r.pricing["512GB-Prata"] = { ...price, pixPrice: "R$ 0,00" };
  r.pricing["512GB"] = price;
  const active = sellableCatalogProduct(iphone, r);
  assert.ok(active);
  assert.deepEqual(active.colorsByStorage, { "256GB": ["Azul"], "512GB": ["Laranja"] });
  assert.deepEqual(active.colors.map((color) => color.name), ["Azul", "Laranja"]);
  assert.deepEqual(Object.keys(active.pricing), ["256GB-Azul", "512GB-Laranja"]);
  assert.equal(getVariantPrice(active.pricing, "256GB", "Laranja"), null);
  assert.equal(getVariantPrice(active.pricing, "512GB", "Azul"), null);
  assert.equal(getVariantPrice(active.pricing, "512GB", "Prata"), null);
  assert.equal(sellableCatalogProduct(iphone, { ...r, pricing: { "256GB": price, "512GB": price } }), null);
});

test("preços remotos exatos, identidade, metadados e imagens por cor são preservados sem mutação", () => {
  const local = deepFreeze(structuredClone(iphone));
  const r = deepFreeze(remote());
  const before = JSON.stringify({ local, r });
  const active = sellableCatalogProduct(local, r);
  assert.ok(active);
  for (const field of ["slug", "model", "category", "details", "battery", "specs"] as const) assert.equal(active[field], local[field]);
  assert.notEqual(active, local);
  for (const storage of active.storages) for (const color of active.colors) {
    const key = pricingKey(storage, color.name);
    assert.equal(getVariantPrice(active.pricing, storage, color.name), r.pricing[key]);
    assert.notDeepEqual(active.pricing[key], local.pricing[key]);
    assert.deepEqual(resolveCatalogGallery(active, storage, color.name), [color.image, ...color.gallery]);
  }
  assert.equal(JSON.stringify({ local, r }), before);
});

test("todas as categorias agrupadas mostram loading/erro sem ofertas, mesmo com estado remoto anterior", () => {
  for (const category of groupedCategories) {
    const products = [...(category.groupedProducts || []), ...(category.groupedSections || []).flatMap((section) => section.products)];
    assert.ok(products.length > 0, category.slug);
    const product = products.find((entry) => !entry.requiresCatalogAvailability) || products[0];
    const previous = { [product.slug]: remote(product) };
    for (const [loading, error] of [[true, false], [false, true], [true, true]]) {
      setCatalog(previous, loading, error);
      for (const [path, detail] of [[`/${category.slug}`, false], [`/${category.slug}/${product.slug}`, true]] as const) {
        const html = renderPage(path, detail);
        assert.match(html, /role="status"/);
        assert.match(html, loading ? /Consultando a disponibilidade/ : /Não foi possível consultar/);
        assertNoOffer(html);
      }
    }
  }
});

test("todas as categorias agrupadas barram grupo ausente/inativo na vitrine e no link direto", () => {
  for (const category of groupedCategories) {
    const products = [...(category.groupedProducts || []), ...(category.groupedSections || []).flatMap((section) => section.products)];
    const product = products.find((entry) => !entry.requiresCatalogAvailability) || products[0];
    for (const response of [{}, { [product.slug]: { ...remote(product), isActive: false } }]) {
      setCatalog(response);
      assertNoOffer(renderPage(`/${category.slug}`));
      const html = renderPage(`/${category.slug}/${product.slug}`, true);
      assert.match(html, /Produto não encontrado/);
      assertNoOffer(html);
    }
  }
});

test("vitrine real recebe só capacidades 256/512 e preços remotos; não mantém 1TB/2TB locais", () => {
  const r = remote();
  setCatalog({ [iphone.slug]: r });
  const html = renderPage("/iphones-novos");
  assert.match(html, /iPhone 17 Pro Max/);
  assert.match(html, /256GB/);
  assert.match(html, /512GB/);
  assert.doesNotMatch(html, />1TB<|>2TB<|storage=(?:1TB|2TB)/);
  assert.match(html, /R\$ 20001,00/);
  for (const local of Object.values(iphone.pricing)) assert.ok(!html.includes(local.pixPrice));
});

test("link direto 2TB de cada cor usa seleção efetiva válida e preço remoto, nunca preço local", () => {
  const r = remote();
  for (const color of iphone.colors) {
    setCatalog({ [iphone.slug]: r });
    const html = renderPage(detailPath(color.name), true);
    assert.match(html, /256GB/);
    assert.ok(html.includes(color.name));
    assert.doesNotMatch(html, /1TB|2TB/);
    assert.ok(html.includes(r.pricing[pricingKey("256GB", color.name)].pixPrice));
    for (const local of Object.values(iphone.pricing)) assert.ok(!html.includes(local.pixPrice));
  }
});

test("link direto preserva os seis pares ativos, suas imagens e preço exato", () => {
  const r = remote();
  for (const variant of r.activeVariants) {
    setCatalog({ [iphone.slug]: r });
    const html = renderPage(detailPath(variant.color, variant.storage), true);
    assert.ok(html.includes(r.pricing[pricingKey(variant.storage, variant.color)].pixPrice));
    const color = iphone.colors.find((entry) => entry.name === variant.color)!;
    for (const image of [color.image, ...color.gallery]) assert.ok(html.includes(image));
    assert.match(html, /Comprar agora/);
  }
});

test("link direto com par cruzado indisponível usa par válido, sem outra cor ou fallback local", () => {
  const r = remote();
  r.activeVariants = [
    { storage: "256GB", color: "Azul", isActive: true },
    { storage: "512GB", color: "Laranja", isActive: true },
  ];
  setCatalog({ [iphone.slug]: r });
  const html = renderPage(detailPath("Azul", "512GB"), true);
  assert.ok(html.includes(r.pricing["512GB-Laranja"].pixPrice));
  assert.ok(!html.includes(r.pricing["512GB-Azul"].pixPrice));
});

test("preço remoto inválido/ausente bloqueia vitrine e detalhe sem ressuscitar preço local", () => {
  const invalidPricing: PricingMap[] = [{}, { "256GB-Azul": { ...price, pixPrice: "R$ 0,00" } }, { "256GB": price }];
  for (const pricing of invalidPricing) {
    setCatalog({ [iphone.slug]: { ...remote(), pricing } });
    assertNoOffer(renderPage("/iphones-novos"));
    const html = renderPage(detailPath(), true);
    assert.match(html, /Produto não encontrado/);
    assertNoOffer(html);
  }
});

test("produtos flat continuam fora do gate e seminovos continuam no catálogo por unidade", () => {
  const flatCategory = Object.values(categoryRegistry).find((category) => category.type === "flat")!;
  const flat = [...(flatCategory.products || []), ...(flatCategory.sections || []).flatMap((section) => section.products)][0];
  assert.ok(flat);
  for (const [loading, error] of [[true, false], [false, true]]) {
    setCatalog({}, loading, error);
    // O fluxo flat numérico existente não depende do catálogo agrupado.
    const html = renderPage(`/ipads/${flat.id}`, true);
    assert.ok(html.includes(flat.model));
    assert.doesNotMatch(html, /role="status"/);
    assert.equal(renderPage(`/iphones-seminovos/${flat.id}`, true), "");
  }
});

test("páginas usam caminho único sellableCatalogProduct, sem mergePricing ou exceção por modelo", () => {
  const root = process.cwd();
  for (const path of ["src/pages/CategoryPage.tsx", "src/pages/ProductPage.tsx"]) {
    const source = readFileSync(`${root}/${path}`, "utf8");
    assert.doesNotMatch(source, /mergePricing|pricingBySlug|inactiveSlugs|requiresCatalogAvailability/);
    assert.equal((source.match(/sellableCatalogProduct\(/g) || []).length, 1, path);
    assert.match(source, /activeProductsBySlug\[.*\.slug\]/);
    assert.match(source, /loading \|\| error/);
    assert.doesNotMatch(source, /category(?:Slug)? === "macbooks"/);
  }
  assert.match(readFileSync(`${root}/src/pages/CategoryPage.tsx`, "utf8"), /config\.type === "grouped" && \(loading \|\| error\)/);
});
