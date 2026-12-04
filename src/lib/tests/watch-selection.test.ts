import test from "node:test";
import assert from "node:assert/strict";
import { appleWatchUltra4, appleWatchSeries12, iphoneDuo } from "../../data/products/launch-products";
import { appleWatchProducts } from "../../data/products/apple-watch";
import { launchColorAliases } from "../../data/products/launch-names";
import { pricingKey } from "../../types/product";
import type { GroupedProduct, VariantPricing } from "../../types/product";
import { sellableCatalogProduct } from "../sellableCatalogProduct";
import type { ActiveCatalogProduct } from "../sellableCatalogProduct";
import { getWatchCombination, getWatchCombinations, selectWatchCombination, watchAdjustmentNotice } from "../watchSelection";
import type { WatchOption } from "../watchSelection";

const price: VariantPricing = { pixPrice: "R$ 1.000,00", originalPrice: "R$ 1.200,00", installmentPrice: "R$ 100,00" };
const watches = [appleWatchUltra4, appleWatchSeries12];

function remote(product: GroupedProduct): ActiveCatalogProduct {
  const activeVariants = product.storages.flatMap((storage) =>
    product.colors.map((color) => ({ storage, color: color.name, isActive: true })));
  return { isActive: true, activeVariants, pricing: Object.fromEntries(
    activeVariants.map((variant) => [pricingKey(variant.storage, variant.color), { ...price }]),
  ) };
}

function sellable(product: GroupedProduct, source = remote(product)): GroupedProduct {
  const result = sellableCatalogProduct(product, source);
  assert.ok(result, "fixture deve ser vendável através do gate central");
  return result;
}

function subset(product: GroupedProduct, pairs: [string, string][]): GroupedProduct {
  return sellable(product, {
    isActive: true,
    activeVariants: pairs.map(([storage, color]) => ({ storage, color, isActive: true })),
    pricing: Object.fromEntries(pairs.map(([storage, color]) => [pricingKey(storage, color), { ...price }])),
  });
}

function freeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

const ultraBlack = "Preto / Pulseira Oceano Preta Translúcida";
const ultraKelp = "Preto / Pulseira Oceano Verde-alga Translúcida";
const naturalBlack = "Natural / Pulseira Oceano Preta Translúcida";
const naturalKelp = "Natural / Pulseira Oceano Verde-alga Translúcida";
const naturalGray = "Natural / Pulseira Oceano Cinza Translúcida";
const bronzeBurgundy = "Bronze Escuro / Pulseira Esportiva Bordô";
const bronzeOlive = "Bronze Escuro / Pulseira Esportiva Verde-oliva";
const goldBurgundy = "Dourado Claro / Pulseira Esportiva Bordô";
const goldOlive = "Dourado Claro / Pulseira Esportiva Verde-oliva";
const blackOlive = "Preto / Pulseira Esportiva Verde-oliva";

function dimensions(product: GroupedProduct, color: string) {
  const combination = getWatchCombination(product.slug, color);
  assert.ok(combination);
  return combination;
}

// Expectativas independentes: produto cartesiano autorizado, sem parsing dos nomes.
const cases: Record<string, WatchOption[]> = {
  [appleWatchUltra4.slug]: [
    { id: "black", label: "Preto", hex: "#1d1d1f" },
    { id: "natural", label: "Natural", hex: "#c4b5a0" },
  ],
  [appleWatchSeries12.slug]: [
    { id: "dark-bronze", label: "Bronze Escuro", hex: "#5e4d3b" },
    { id: "light-gold", label: "Dourado Claro", hex: "#dfd1b7" },
    { id: "black", label: "Preto", hex: "#1d1d1f" },
    { id: "space-gray", label: "Cinza Espacial", hex: "#86868b" },
  ],
};
const bands: Record<string, WatchOption[]> = {
  [appleWatchUltra4.slug]: [
    { id: "ocean-translucent-black", label: "Preta Translúcida", hex: "#27282b" },
    { id: "ocean-translucent-kelp", label: "Verde-alga Translúcida", hex: "#59614c" },
    { id: "ocean-translucent-gray", label: "Cinza Translúcida", hex: "#838b8d" },
  ],
  [appleWatchSeries12.slug]: [
    { id: "sport-burgundy", label: "Bordô", hex: "#713b49" },
    { id: "sport-olive", label: "Verde-oliva", hex: "#66674c" },
    { id: "sport-navy-blue", label: "Azul-marinho", hex: "#354258" },
    { id: "sport-black", label: "Preta", hex: "#252629" },
    { id: "sport-sand", label: "Areia", hex: "#d4c9b5" },
    { id: "sport-pale-succulent", label: "Verde-claro", hex: "#bbc5b4" },
  ],
};

let pairCount = 0;
for (const product of watches) {
  const fixture = sellable(product);
  const bandFamily = product.slug === appleWatchUltra4.slug ? "Oceano" : "Esportiva";
  for (const storage of product.storages) {
    for (const watchCase of cases[product.slug]) for (const band of bands[product.slug]) {
      const color = `${watchCase.label} / Pulseira ${bandFamily} ${band.label}`;
      pairCount++;
      test(`variante vendável ${product.slug}: ${storage} — ${color}`, () => {
        const expected = { color, case: watchCase, band };
        assert.deepEqual(getWatchCombination(product.slug, color), expected);
        const aliases = launchColorAliases(product.slug, color);
        assert.equal(aliases.length, 2);
        assert.notEqual(aliases[0], aliases[1]);
        for (const alias of aliases) {
          assert.deepEqual(getWatchCombination(product.slug, alias), expected);
          assert.deepEqual(selectWatchCombination(fixture, storage, alias), expected);
        }
        assert.deepEqual(getWatchCombinations(fixture, storage).find((entry) => entry.color === color), expected);
        const sourceColor = fixture.colors.find((entry) => entry.name === color);
        assert.ok(sourceColor);
        assert.equal(sourceColor.hex, band.hex);
        assert.ok(sourceColor.image);
        assert.equal(sourceColor.gallery.length, 2);
        assert.deepEqual(fixture.pricing[pricingKey(storage, color)], price);
      });
    }
  }
}

test("30 combinações canônicas e todos os 54 pares tamanho-cor, na ordem comercial", () => {
  assert.equal(pairCount, 54);
  assert.equal(watches.reduce((sum, product) => sum + product.colors.length, 0), 30);
  let count = 0;
  for (const product of watches) for (const storage of product.storages) {
    const combinations = getWatchCombinations(sellable(product), storage);
    assert.deepEqual(combinations.map((entry) => entry.color), product.colors.map((entry) => entry.name));
    assert.equal(new Set(combinations.map((entry) => `${entry.case.id}:${entry.band.id}`)).size, product.colors.length);
    count += combinations.length;
  }
  assert.equal(count, 54);
});

test("mesma pulseira/hex em caixas diferentes mantém todas as identidades", () => {
  const a = dimensions(appleWatchUltra4, ultraBlack);
  const b = dimensions(appleWatchUltra4, naturalBlack);
  assert.deepEqual(a.band, b.band);
  assert.notEqual(a.case.id, b.case.id);
  assert.notEqual(a.case.hex, b.case.hex);
  const series = getWatchCombinations(sellable(appleWatchSeries12), "42mm");
  const olive = series.filter((entry) => entry.band.id === "sport-olive");
  assert.equal(olive.length, 4);
  assert.equal(new Set(olive.map((entry) => entry.case.id)).size, 4);
  assert.equal(new Set(olive.map((entry) => entry.band.hex)).size, 1);
});

test("IDs são estáveis por dimensão, tamanho e alias; caixa e pulseira têm hex independentes", () => {
  const fixture = sellable(appleWatchSeries12);
  assert.deepEqual(getWatchCombinations(fixture, "42mm"), getWatchCombinations(fixture, "46mm"));
  const ultra = dimensions(appleWatchUltra4, ultraBlack);
  const series = dimensions(appleWatchSeries12, blackOlive);
  assert.deepEqual(ultra.case, series.case);
  assert.notEqual(ultra.case.hex, ultra.band.hex);
  assert.notEqual(series.case.hex, series.band.hex);
});

test("gate central remove inativas, sem preço e preço inválido antes da seleção", () => {
  const source = remote(appleWatchSeries12);
  const [inactive, missing, invalid] = source.activeVariants;
  inactive.isActive = false;
  delete source.pricing[pricingKey(missing.storage, missing.color)];
  source.pricing[pricingKey(invalid.storage, invalid.color)].pixPrice = "R$ 0,00";
  const fixture = sellable(appleWatchSeries12, source);
  assert.equal(getWatchCombinations(fixture, "42mm").length, 21);
  assert.equal(getWatchCombinations(fixture, "46mm").length, 24);
  for (const variant of [inactive, missing, invalid]) {
    assert.equal(getWatchCombinations(fixture, variant.storage).some((entry) => entry.color === variant.color), false);
    assert.notEqual(selectWatchCombination(fixture, variant.storage, variant.color)?.color, variant.color);
  }
});

test("produto local sem disponibilidade/preço não expõe combinações", () => {
  for (const product of watches) for (const storage of product.storages) {
    assert.deepEqual(getWatchCombinations(product, storage), []);
    assert.equal(selectWatchCombination(product, storage, product.colors[0].name), null);
  }
});

test("exige storage existente mesmo se mapping e preço forem fornecidos", () => {
  const fixture = sellable(appleWatchUltra4);
  const absent = { ...fixture, colorsByStorage: { "99mm": fixture.colors.map((entry) => entry.name) },
    pricing: { [pricingKey("99mm", ultraBlack)]: price } };
  for (const storage of ["", "49MM", "99mm", "toString", "__proto__"]) {
    assert.deepEqual(getWatchCombinations(absent, storage), []);
    assert.equal(selectWatchCombination(absent, storage, ultraBlack), null);
  }
});

test("mapping ausente libera cores precificadas; mapa existente sem storage ou vazio bloqueia", () => {
  const fixture = sellable(appleWatchSeries12);
  assert.equal(getWatchCombinations({ ...fixture, colorsByStorage: undefined }, "42mm").length, 24);
  const maps: Record<string, string[]>[] = [{}, { "46mm": fixture.colors.map((entry) => entry.name) }, { "42mm": [] }];
  for (const map of maps) {
    assert.deepEqual(getWatchCombinations({ ...fixture, colorsByStorage: map }, "42mm"), []);
    assert.equal(selectWatchCombination({ ...fixture, colorsByStorage: map }, "42mm", bronzeBurgundy), null);
  }
});

test("interseção exata de product.colors, mapping e preço, mantendo ordem do produto", () => {
  const fixture = sellable(appleWatchUltra4);
  const filtered = { ...fixture, colorsByStorage: { "49mm": [naturalKelp, "cor inexistente", ultraBlack] } };
  assert.deepEqual(getWatchCombinations(filtered, "49mm").map((entry) => entry.color), [ultraBlack, naturalKelp]);
  const reduced = { ...filtered, colors: fixture.colors.filter((entry) => entry.name !== naturalKelp) };
  assert.deepEqual(getWatchCombinations(reduced, "49mm").map((entry) => entry.color), [ultraBlack]);
});

test("sem fallback de preço por storage ou alias; preço exato inválido não ganha substituto", () => {
  const fixture = sellable(appleWatchUltra4);
  const alias = launchColorAliases(fixture.slug, ultraBlack)[1];
  for (const pricing of [
    { "49mm": price },
    { [pricingKey("49mm", alias)]: price, "49mm": price },
    { [pricingKey("49mm", ultraBlack)]: { ...price, pixPrice: "R$ 0,00" }, "49mm": price },
  ]) {
    assert.deepEqual(getWatchCombinations({ ...fixture, pricing }, "49mm"), []);
  }
});

for (const field of ["pixPrice", "originalPrice", "installmentPrice"] as const) {
  test(`preço exato exige ${field} monetário positivo`, () => {
    const fixture = sellable(appleWatchUltra4);
    for (const invalid of ["", "R$ 0,00", "R$ -10,00", "NaN", "Infinity", "texto 500", "R$ 1,00x"]) {
      const pricing = { [pricingKey("49mm", ultraBlack)]: { ...price, [field]: invalid }, "49mm": price };
      assert.deepEqual(getWatchCombinations({ ...fixture, pricing }, "49mm"), []);
    }
  });
}

test("aliases EN na origem remota passam pelo gate e retornam nomes PT reais do produto", () => {
  for (const product of watches) {
    const source = remote(product);
    source.activeVariants = source.activeVariants.map((entry) => ({ ...entry, color: launchColorAliases(product.slug, entry.color)[1] }));
    source.pricing = Object.fromEntries(source.activeVariants.map((entry) => [pricingKey(entry.storage, entry.color), price]));
    const fixture = sellable(product, source);
    for (const storage of product.storages) {
      assert.deepEqual(getWatchCombinations(fixture, storage).map((entry) => entry.color), product.colors.map((entry) => entry.name));
    }
  }
});

test("produto com nomes comerciais EN conserva nomes exatos em colors, pricing e seleção", () => {
  for (const product of watches) {
    const legacy = { ...product, colors: product.colors.map((entry) => ({ ...entry, name: launchColorAliases(product.slug, entry.name)[1] })) };
    const fixture = sellable(legacy);
    for (const storage of fixture.storages) {
      const combinations = getWatchCombinations(fixture, storage);
      assert.deepEqual(combinations.map((entry) => entry.color), fixture.colors.map((entry) => entry.name));
      for (const combination of combinations) {
        const canonical = getWatchCombination(fixture.slug, combination.color)!;
        assert.notEqual(canonical.color, combination.color);
        assert.deepEqual(selectWatchCombination(fixture, storage, canonical.color), combination);
        assert.ok(fixture.pricing[pricingKey(storage, combination.color)]);
      }
    }
  }
});

test("sem change e com objeto vazio resolve seleção atual, inclusive alias", () => {
  const fixture = sellable(appleWatchUltra4);
  for (const current of launchColorAliases(fixture.slug, naturalKelp)) {
    assert.equal(selectWatchCombination(fixture, "49mm", current)?.color, naturalKelp);
    assert.equal(selectWatchCombination(fixture, "49mm", current, {})?.color, naturalKelp);
  }
});

test("troca de caixa preserva pulseira em todas as caixas e tamanhos válidos", () => {
  for (const product of watches) {
    const fixture = sellable(product);
    for (const storage of product.storages) for (const current of getWatchCombinations(fixture, storage)) {
      for (const watchCase of cases[product.slug]) {
        const selected = selectWatchCombination(fixture, storage, current.color, { caseId: watchCase.id });
        assert.ok(selected);
        assert.equal(selected.case.id, watchCase.id);
        assert.equal(selected.band.id, current.band.id);
      }
    }
  }
});

test("troca de tamanho preserva combinação atual quando disponível", () => {
  const fixture = sellable(appleWatchSeries12);
  for (const current of getWatchCombinations(fixture, "42mm")) {
    assert.deepEqual(selectWatchCombination(fixture, "46mm", current.color), current);
  }
});

test("troca de tamanho sem combinação exata preserva caixa antes de pulseira", () => {
  const fixture = subset(appleWatchSeries12, [["42mm", bronzeOlive], ["46mm", goldOlive], ["46mm", bronzeBurgundy]]);
  assert.equal(selectWatchCombination(fixture, "46mm", bronzeOlive)?.color, bronzeBurgundy);
});

test("troca de tamanho preserva pulseira se a caixa desapareceu", () => {
  const fixture = subset(appleWatchSeries12, [["42mm", bronzeOlive], ["46mm", goldBurgundy], ["46mm", blackOlive]]);
  assert.equal(selectWatchCombination(fixture, "46mm", bronzeOlive)?.color, blackOlive);
});

test("fallback usa primeira válida quando nenhuma dimensão permanece ou cor é desconhecida", () => {
  const fixture = subset(appleWatchSeries12, [["42mm", bronzeOlive], ["46mm", goldBurgundy]]);
  assert.equal(selectWatchCombination(fixture, "46mm", bronzeOlive)?.color, goldBurgundy);
  assert.equal(selectWatchCombination(fixture, "46mm", "cor desconhecida")?.color, goldBurgundy);
});

test("troca de caixa sem pulseira antiga escolhe primeira válida somente da caixa pedida", () => {
  const fixture = subset(appleWatchUltra4, [["49mm", ultraKelp], ["49mm", naturalBlack], ["49mm", naturalGray]]);
  assert.equal(selectWatchCombination(fixture, "49mm", ultraKelp, { caseId: "natural" })?.color, naturalBlack);
});

test("caixa solicitada inválida ou sem oferta retorna null, nunca outra caixa", () => {
  const fixture = subset(appleWatchUltra4, [["49mm", ultraKelp]]);
  for (const caseId of ["natural", "silver", "", "toString", "__proto__"]) {
    assert.equal(selectWatchCombination(fixture, "49mm", ultraKelp, { caseId }), null);
    assert.equal(selectWatchCombination(fixture, "49mm", ultraKelp, { caseId, bandId: "ocean-translucent-kelp" }), null);
  }
});

test("troca de pulseira válida fica dentro da caixa atual", () => {
  const fixture = sellable(appleWatchUltra4);
  assert.equal(selectWatchCombination(fixture, "49mm", naturalBlack, { bandId: "ocean-translucent-kelp" })?.color, naturalKelp);
  const alias = launchColorAliases(fixture.slug, naturalBlack)[1];
  assert.equal(selectWatchCombination(fixture, "49mm", alias, { bandId: "ocean-translucent-kelp" })?.color, naturalKelp);
});

test("pulseira existente só em outra caixa é no-op, nunca muda caixa para atendê-la", () => {
  const fixture = subset(appleWatchUltra4, [["49mm", ultraBlack], ["49mm", naturalKelp]]);
  assert.equal(selectWatchCombination(fixture, "49mm", ultraBlack, { bandId: "ocean-translucent-kelp" })?.color, ultraBlack);
  assert.equal(selectWatchCombination(fixture, "49mm", naturalKelp, { bandId: "ocean-translucent-black" })?.color, naturalKelp);
});

test("pulseira inválida, vazia ou de outra família mantém seleção e caixa", () => {
  const fixture = sellable(appleWatchUltra4);
  for (const bandId of ["invalid", "", "sport-olive", "toString", "__proto__"]) {
    assert.equal(selectWatchCombination(fixture, "49mm", naturalKelp, { bandId })?.color, naturalKelp);
  }
});

test("pulseira inválida após mudança de tamanho conserva caixa reconciliada", () => {
  const fixture = subset(appleWatchSeries12, [["42mm", bronzeOlive], ["46mm", bronzeBurgundy], ["46mm", goldOlive]]);
  assert.equal(selectWatchCombination(fixture, "46mm", bronzeOlive, { bandId: "sport-olive" })?.color, bronzeBurgundy);
});

test("change com ambas dimensões prioriza caixa pedida e só aceita pulseira nela", () => {
  const fixture = sellable(appleWatchUltra4);
  assert.equal(selectWatchCombination(fixture, "49mm", ultraBlack, { caseId: "natural", bandId: "ocean-translucent-kelp" })?.color, naturalKelp);
  assert.equal(selectWatchCombination(fixture, "49mm", ultraBlack, { caseId: "natural", bandId: "sport-olive" })?.color, naturalBlack);
});

test("metadados aceitam só os 30 nomes e aliases exatos, sem parsing permissivo", () => {
  for (const color of ["Preto", "Black", ultraBlack.toLowerCase(), ` ${ultraBlack}`, `${ultraBlack} `,
    "Preto/Pulseira Oceano Preta Translúcida", "Preto / Pulseira Esportiva Verde-oliva", "__proto__", "constructor", "toString"]) {
    assert.equal(getWatchCombination(appleWatchUltra4.slug, color), null);
  }
  for (const slug of ["__proto__", "constructor", "toString", "APPLE-WATCH-ULTRA-4-OCEAN", "apple-watch-ultra-4"])
    assert.equal(getWatchCombination(slug, ultraBlack), null);
});

test("nomes desconhecidos em product.colors não viram combinações apesar de preço e mapping", () => {
  const fixture = sellable(appleWatchUltra4);
  const color = "Preto / Pulseira customizada";
  const customized = { ...fixture, colors: [{ ...fixture.colors[0], name: color }],
    pricing: { [pricingKey("49mm", color)]: price }, colorsByStorage: { "49mm": [color] } };
  assert.deepEqual(getWatchCombinations(customized, "49mm"), []);
  assert.equal(selectWatchCombination(customized, "49mm", color), null);
});

test("watches antigos de pulseira fixa e Duo ficam fora do escopo sem alterações", () => {
  for (const product of [...appleWatchProducts.filter((entry) => !watches.includes(entry)), iphoneDuo]) {
    const fixture = freeze(sellable(product));
    const before = structuredClone(fixture);
    for (const storage of fixture.storages) for (const color of fixture.colors) {
      assert.equal(getWatchCombination(fixture.slug, color.name), null);
      assert.deepEqual(getWatchCombinations(fixture, storage), []);
      for (const change of [undefined, { caseId: "black" }, { bandId: "sport-black" }])
        assert.equal(selectWatchCombination(fixture, storage, color.name, change), null);
    }
    assert.deepEqual(fixture, before);
  }
});

test("inputs, identidades, preços, imagens, galerias e aliases não são mutados", () => {
  for (const product of watches) {
    const local = freeze(structuredClone(product));
    const source = freeze(remote(local));
    const localBefore = structuredClone(local);
    const remoteBefore = structuredClone(source);
    const fixture = freeze(sellable(local, source));
    const before = structuredClone(fixture);
    const change = freeze({ caseId: "black", bandId: "sport-olive" });
    for (const storage of fixture.storages) for (const color of fixture.colors) {
      const aliases = launchColorAliases(fixture.slug, color.name);
      const aliasesBefore = [...aliases];
      getWatchCombinations(fixture, storage);
      for (const alias of aliases) {
        getWatchCombination(fixture.slug, alias);
        selectWatchCombination(fixture, storage, alias);
        selectWatchCombination(fixture, storage, alias, change);
      }
      assert.deepEqual(aliases, aliasesBefore);
    }
    assert.deepEqual(fixture, before);
    assert.deepEqual(local, localBefore);
    assert.deepEqual(source, remoteBefore);
    assert.deepEqual(change, { caseId: "black", bandId: "sport-olive" });
  }
});

test("mutação dos resultados não contamina os metadados nem chamadas futuras", () => {
  const fixture = sellable(appleWatchUltra4);
  const before = structuredClone(fixture);
  const expected = dimensions(fixture, ultraBlack);
  const direct = dimensions(fixture, ultraBlack);
  direct.case.label = "alterado";
  direct.band.hex = "#ffffff";
  const all = getWatchCombinations(fixture, "49mm");
  all[0].case.id = "alterado";
  all[0].band.label = "alterada";
  const selected = selectWatchCombination(fixture, "49mm", ultraBlack)!;
  selected.case.hex = "#ffffff";
  assert.deepEqual(getWatchCombination(fixture.slug, ultraBlack), expected);
  assert.deepEqual(getWatchCombinations(fixture, "49mm")[0], expected);
  assert.deepEqual(selectWatchCombination(fixture, "49mm", ultraBlack), expected);
  assert.deepEqual(fixture, before);
});

test("aviso vazio para seleção igual, aliases e mudança de tamanho sem alteração de dimensões", () => {
  const previous = freeze(dimensions(appleWatchUltra4, ultraBlack));
  assert.equal(watchAdjustmentNotice(previous, previous), "");
  const legacy = { ...previous, color: launchColorAliases(appleWatchUltra4.slug, ultraBlack)[1] };
  assert.equal(watchAdjustmentNotice(previous, legacy), "");
  const fixture = sellable(appleWatchSeries12);
  const from42 = selectWatchCombination(fixture, "42mm", bronzeOlive);
  const to46 = selectWatchCombination(fixture, "46mm", bronzeOlive);
  assert.equal(watchAdjustmentNotice(from42, to46), "");
});

test("aviso de caixa quando só caixa mudou", () => {
  assert.equal(watchAdjustmentNotice(
    freeze(dimensions(appleWatchUltra4, ultraBlack)),
    freeze(dimensions(appleWatchUltra4, naturalBlack)),
  ), "Caixa ajustada conforme a disponibilidade.");
});

test("aviso de pulseira quando só pulseira mudou", () => {
  assert.equal(watchAdjustmentNotice(
    freeze(dimensions(appleWatchUltra4, ultraBlack)),
    freeze(dimensions(appleWatchUltra4, ultraKelp)),
  ), "Pulseira ajustada conforme a disponibilidade.");
});

test("aviso de caixa e pulseira quando ambas mudaram", () => {
  assert.equal(watchAdjustmentNotice(
    freeze(dimensions(appleWatchUltra4, ultraBlack)),
    freeze(dimensions(appleWatchUltra4, naturalKelp)),
  ), "Caixa e pulseira ajustadas conforme a disponibilidade.");
});

test("sem aviso na seleção inicial, seleção indisponível ou ambos null", () => {
  const current = dimensions(appleWatchUltra4, ultraBlack);
  assert.equal(watchAdjustmentNotice(null, current), "");
  assert.equal(watchAdjustmentNotice(current, null), "");
  assert.equal(watchAdjustmentNotice(null, null), "");
});
