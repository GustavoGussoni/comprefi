import type { GroupedProduct } from "../types/product";
import {
  getWatchCombinations,
  selectWatchCombination,
  type WatchCombination,
  type WatchOption,
} from "../lib/watchSelection";

interface WatchColorSelectorProps {
  product: GroupedProduct;
  storage: string;
  selected: WatchCombination;
  onChange: (combination: WatchCombination) => void;
  compact?: boolean;
}

/** Duas dimensões visuais; a seleção continua sendo uma única cor comercial exata. */
export default function WatchColorSelector({
  product, storage, selected, onChange, compact = false,
}: WatchColorSelectorProps) {
  const combinations = getWatchCombinations(product, storage);
  const cases = [...new Map(combinations.map((item) => [item.case.id, item.case])).values()];
  const bands = [...new Map(combinations
    .filter((item) => item.case.id === selected.case.id)
    .map((item) => [item.band.id, item.band])).values()];

  const renderOptions = (dimension: "case" | "band", options: WatchOption[]) => {
    const value = selected[dimension];
    const label = dimension === "case" ? "Cor da caixa" : "Cor da pulseira";
    return (
      <fieldset className="min-w-0">
        <legend className={`text-gray-400 mb-2 ${compact ? "text-xs" : "text-sm font-medium"}`}>
          {label}: <span className="text-gray-200">{value.label}</span>
        </legend>
        <div className={`flex flex-wrap ${compact ? "gap-2" : "gap-3"}`}>
          {options.map((option) => {
            const isSelected = value.id === option.id;
            return (
              <button
                key={option.id}
                type="button"
                title={option.label}
                aria-label={`Selecionar ${dimension === "case" ? "caixa" : "pulseira"} ${option.label}`}
                aria-pressed={isSelected}
                className={`${compact ? "w-8 h-8 rounded-full" : "flex items-center gap-2 px-3 py-2 rounded-lg"} border-2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff6100] ${isSelected ? "border-[#ff6100] bg-[#ff610015]" : "border-gray-600 hover:border-gray-400"}`}
                style={compact ? { backgroundColor: option.hex } : undefined}
                onClick={() => {
                  const next = selectWatchCombination(product, storage, selected.color,
                    dimension === "case" ? { caseId: option.id } : { bandId: option.id });
                  if (next) onChange(next);
                }}
              >
                {!compact && <>
                  <span className="w-5 h-5 shrink-0 rounded-full border border-gray-500" style={{ backgroundColor: option.hex }} />
                  <span className={`text-sm ${isSelected ? "text-white" : "text-gray-300"}`}>{option.label}</span>
                </>}
              </button>
            );
          })}
        </div>
      </fieldset>
    );
  };

  return (
    <div className={compact ? "space-y-3 mb-3" : "space-y-4 mb-6"} data-watch-selector>
      {renderOptions("case", cases)}
      {renderOptions("band", bands)}
    </div>
  );
}
