import { normalizeLaunchColor } from "../data/products/launch-names";
import { hasValidVariantPricing, pricingKey } from "../types/product";
import type { GroupedProduct } from "../types/product";

export interface WatchOption {
  id: string;
  label: string;
  hex: string;
}

export interface WatchCombination {
  color: string;
  case: WatchOption;
  band: WatchOption;
}

// IDs pertencem à dimensão, nunca ao tamanho ou à combinação comercial.
// O hex da caixa é independente do hex da pulseira em product.colors.
const black: Readonly<WatchOption> = { id: "black", label: "Preto", hex: "#1d1d1f" };
const natural: Readonly<WatchOption> = { id: "natural", label: "Natural", hex: "#c4b5a0" };
const darkBronze: Readonly<WatchOption> = { id: "dark-bronze", label: "Bronze Escuro", hex: "#5e4d3b" };
const lightGold: Readonly<WatchOption> = { id: "light-gold", label: "Dourado Claro", hex: "#dfd1b7" };
const spaceGray: Readonly<WatchOption> = { id: "space-gray", label: "Cinza Espacial", hex: "#86868b" };

const oceanBlack: Readonly<WatchOption> = { id: "ocean-translucent-black", label: "Preta Translúcida", hex: "#27282b" };
const oceanKelp: Readonly<WatchOption> = { id: "ocean-translucent-kelp", label: "Verde-alga Translúcida", hex: "#59614c" };
const oceanGray: Readonly<WatchOption> = { id: "ocean-translucent-gray", label: "Cinza Translúcida", hex: "#838b8d" };
const sportBurgundy: Readonly<WatchOption> = { id: "sport-burgundy", label: "Bordô", hex: "#713b49" };
const sportOlive: Readonly<WatchOption> = { id: "sport-olive", label: "Verde-oliva", hex: "#66674c" };
const sportNavy: Readonly<WatchOption> = { id: "sport-navy-blue", label: "Azul-marinho", hex: "#354258" };
const sportBlack: Readonly<WatchOption> = { id: "sport-black", label: "Preta", hex: "#252629" };
const sportSand: Readonly<WatchOption> = { id: "sport-sand", label: "Areia", hex: "#d4c9b5" };
const sportSucculent: Readonly<WatchOption> = { id: "sport-pale-succulent", label: "Verde-claro", hex: "#bbc5b4" };

type Dimensions = { readonly case: Readonly<WatchOption>; readonly band: Readonly<WatchOption> };

// Lista fechada e explícita: não inferir dimensões por separadores, regex,
// hex, imagens ou nomes de outros modelos (inclusive watches de pulseira fixa).
const combinations: Readonly<Record<string, Readonly<Record<string, Dimensions>>>> = {
  "apple-watch-ultra-4-ocean": {
    "Preto / Pulseira Oceano Preta Translúcida": { case: black, band: oceanBlack },
    "Preto / Pulseira Oceano Verde-alga Translúcida": { case: black, band: oceanKelp },
    "Preto / Pulseira Oceano Cinza Translúcida": { case: black, band: oceanGray },
    "Natural / Pulseira Oceano Preta Translúcida": { case: natural, band: oceanBlack },
    "Natural / Pulseira Oceano Verde-alga Translúcida": { case: natural, band: oceanKelp },
    "Natural / Pulseira Oceano Cinza Translúcida": { case: natural, band: oceanGray },
  },
  "apple-watch-series-12-sport-band": {
    "Bronze Escuro / Pulseira Esportiva Bordô": { case: darkBronze, band: sportBurgundy },
    "Bronze Escuro / Pulseira Esportiva Verde-oliva": { case: darkBronze, band: sportOlive },
    "Bronze Escuro / Pulseira Esportiva Azul-marinho": { case: darkBronze, band: sportNavy },
    "Bronze Escuro / Pulseira Esportiva Preta": { case: darkBronze, band: sportBlack },
    "Bronze Escuro / Pulseira Esportiva Areia": { case: darkBronze, band: sportSand },
    "Bronze Escuro / Pulseira Esportiva Verde-claro": { case: darkBronze, band: sportSucculent },
    "Dourado Claro / Pulseira Esportiva Bordô": { case: lightGold, band: sportBurgundy },
    "Dourado Claro / Pulseira Esportiva Verde-oliva": { case: lightGold, band: sportOlive },
    "Dourado Claro / Pulseira Esportiva Azul-marinho": { case: lightGold, band: sportNavy },
    "Dourado Claro / Pulseira Esportiva Preta": { case: lightGold, band: sportBlack },
    "Dourado Claro / Pulseira Esportiva Areia": { case: lightGold, band: sportSand },
    "Dourado Claro / Pulseira Esportiva Verde-claro": { case: lightGold, band: sportSucculent },
    "Preto / Pulseira Esportiva Bordô": { case: black, band: sportBurgundy },
    "Preto / Pulseira Esportiva Verde-oliva": { case: black, band: sportOlive },
    "Preto / Pulseira Esportiva Azul-marinho": { case: black, band: sportNavy },
    "Preto / Pulseira Esportiva Preta": { case: black, band: sportBlack },
    "Preto / Pulseira Esportiva Areia": { case: black, band: sportSand },
    "Preto / Pulseira Esportiva Verde-claro": { case: black, band: sportSucculent },
    "Cinza Espacial / Pulseira Esportiva Bordô": { case: spaceGray, band: sportBurgundy },
    "Cinza Espacial / Pulseira Esportiva Verde-oliva": { case: spaceGray, band: sportOlive },
    "Cinza Espacial / Pulseira Esportiva Azul-marinho": { case: spaceGray, band: sportNavy },
    "Cinza Espacial / Pulseira Esportiva Preta": { case: spaceGray, band: sportBlack },
    "Cinza Espacial / Pulseira Esportiva Areia": { case: spaceGray, band: sportSand },
    "Cinza Espacial / Pulseira Esportiva Verde-claro": { case: spaceGray, band: sportSucculent },
  },
};

/** Metadados canônicos PT; somente os aliases exatos EN/PT já autorizados. */
export function getWatchCombination(slug: string, color: string): WatchCombination | null {
  if (!Object.prototype.hasOwnProperty.call(combinations, slug)) return null;
  const canonical = normalizeLaunchColor(slug, color);
  const productCombinations = combinations[slug];
  if (!Object.prototype.hasOwnProperty.call(productCombinations, canonical)) return null;
  const dimensions = productCombinations[canonical];
  // Cópias impedem que uma seleção altere os metadados de futuras chamadas.
  return { color: canonical, case: { ...dimensions.case }, band: { ...dimensions.band } };
}

/** Disponibilidade e preço exatos, mantendo nomes e ordem do produto vendável. */
export function getWatchCombinations(product: GroupedProduct, storage: string): WatchCombination[] {
  if (!product.storages.includes(storage)) return [];
  const available = product.colorsByStorage;
  if (available && !Object.prototype.hasOwnProperty.call(available, storage)) return [];

  const result: WatchCombination[] = [];
  for (const color of product.colors) {
    if (available && !available[storage].includes(color.name)) continue;
    const key = pricingKey(storage, color.name);
    if (!Object.prototype.hasOwnProperty.call(product.pricing, key) ||
        !hasValidVariantPricing(product.pricing[key])) continue;
    const combination = getWatchCombination(product.slug, color.name);
    if (combination) result.push({ ...combination, color: color.name });
  }
  return result;
}

/** Reconcilia tamanho/disponibilidade sem mudar a identidade comercial da oferta. */
export function selectWatchCombination(
  product: GroupedProduct,
  storage: string,
  currentColor: string,
  change?: { caseId?: string; bandId?: string },
): WatchCombination | null {
  const available = getWatchCombinations(product, storage);
  if (!available.length) return null;
  const previous = getWatchCombination(product.slug, currentColor);
  const current = available.find((option) => option.color === currentColor) ??
    (previous && available.find((option) =>
      option.case.id === previous.case.id && option.band.id === previous.band.id)) ??
    (previous && available.find((option) => option.case.id === previous.case.id)) ??
    (previous && available.find((option) => option.band.id === previous.band.id)) ??
    available[0];

  if (change?.caseId !== undefined) {
    const requestedCase = available.filter((option) => option.case.id === change.caseId);
    // Pedido de caixa é obrigatório: nunca retornar outra caixa silenciosamente.
    if (!requestedCase.length) return null;
    return requestedCase.find((option) => option.band.id === change.bandId) ??
      requestedCase.find((option) => option.band.id === (previous ?? current).band.id) ??
      requestedCase[0];
  }

  if (change?.bandId !== undefined) {
    // Só procurar dentro da caixa atual reconciliada; uma pulseira inválida é no-op.
    return available.find((option) =>
      option.case.id === current.case.id && option.band.id === change.bandId) ?? current;
  }
  return current;
}

/** Aviso de reconciliação; aliases e tamanho não são dimensões desta comparação. */
export function watchAdjustmentNotice(
  previous: WatchCombination | null,
  next: WatchCombination | null,
): string {
  if (!previous || !next) return "";
  const caseChanged = previous.case.id !== next.case.id;
  const bandChanged = previous.band.id !== next.band.id;
  if (caseChanged && bandChanged) return "Caixa e pulseira ajustadas conforme a disponibilidade.";
  if (bandChanged) return "Pulseira ajustada conforme a disponibilidade.";
  if (caseChanged) return "Caixa ajustada conforme a disponibilidade.";
  return "";
}
