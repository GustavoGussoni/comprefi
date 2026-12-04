/**
 * Hook para consultar preços e disponibilidade do catálogo central.
 *
 * Produtos agrupados devem aguardar a consulta e usar sellableCatalogProduct;
 * dados locais fornecem imagens/metadados, nunca fallback de oferta em loading,
 * erro ou ausência de grupo/variante ativa e precificada na API.
 */
import { useEffect, useState } from "react";
import type { PricingMap, VariantPricing } from "../types/product";
import { apiService } from "../services/api";

interface BackendProduct {
  slug: string;
  model: string;
  category: string;
  section: string | null;
  isActive: boolean;
  specs?: string | null;
  details?: string | null;
  battery?: string | null;
  storages: string[];
  pricing: Record<string, VariantPricing>;
  activeVariants: { storage: string; color: string; isActive: boolean }[];
}

interface CatalogPricesResult {
  /** Map de slug → pricing atualizado do backend */
  pricingBySlug: Record<string, PricingMap>;
  /** Somente produtos ativos devolvidos pela API pública */
  activeProductsBySlug: Record<string, BackendProduct>;
  /** Slugs de produtos inativos no backend */
  inactiveSlugs: Set<string>;
  /** Se está carregando */
  loading: boolean;
  /** Se houve erro (produtos agrupados não devem exibir ofertas locais) */
  error: boolean;
}

export function useCatalogPrices(
  category: string,
  { enabled = true }: { enabled?: boolean } = {},
): CatalogPricesResult {
  const [pricingBySlug, setPricingBySlug] = useState<
    Record<string, PricingMap>
  >({});
  const [activeProductsBySlug, setActiveProductsBySlug] = useState<
    Record<string, BackendProduct>
  >({});
  const [inactiveSlugs, setInactiveSlugs] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    if (!enabled) {
      setLoading(false);
      setError(false);
      return () => {
        cancelled = true;
      };
    }

    async function fetchPrices() {
      setLoading(true);
      setError(false);
      try {
        const products = await apiService.request<BackendProduct[]>(
          `/catalog/products/${encodeURIComponent(category)}`,
        );

        if (cancelled) return;

        const newPricing: Record<string, PricingMap> = {};
        const newActive: Record<string, BackendProduct> = {};
        const newInactive = new Set<string>();

        for (const product of products) {
          if (!product.isActive) {
            newInactive.add(product.slug);
            continue;
          }
          newActive[product.slug] = product;

          // Só sobrescreve se tem pricing válido
          if (product.pricing && Object.keys(product.pricing).length > 0) {
            newPricing[product.slug] = product.pricing;
          }
        }

        setPricingBySlug(newPricing);
        setActiveProductsBySlug(newActive);
        setInactiveSlugs(newInactive);
        setError(false);
      } catch (err) {
        // Consumidores agrupados bloqueiam ofertas enquanto houver erro.
        console.warn(
          "[CompreFi] Não foi possível atualizar preços do backend:",
          err,
        );
        if (!cancelled) {
          setPricingBySlug({});
          setActiveProductsBySlug({});
          setInactiveSlugs(new Set());
          setError(true);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchPrices();

    return () => {
      cancelled = true;
    };
  }, [category, enabled]);

  return { pricingBySlug, activeProductsBySlug, inactiveSlugs, loading, error };
}

/**
 * Mescla o pricing local com o pricing do backend.
 * O backend tem prioridade — se existir preço no backend, ele sobrescreve o local.
 */
export function mergePricing(
  localPricing: PricingMap,
  backendPricing: PricingMap | undefined,
): PricingMap {
  if (!backendPricing || Object.keys(backendPricing).length === 0) {
    return localPricing;
  }

  // Backend sobrescreve tudo
  return { ...localPricing, ...backendPricing };
}
