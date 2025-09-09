// src/hooks/useAbilityDetails.ts
import { useCallback, useState } from "react";
import type { AbilityDetails } from "./usePokemonInfo";

const clean = (s: string) =>
  s.replace(/\f/g, " ").replace(/\n/g, " ").replace(/\s+/g, " ").trim();

const newestEnglishFlavorFromAbility = (abilityJson: any): string | undefined => {
  const english = (abilityJson.flavor_text_entries ?? []).filter((e: any) => e.language?.name === "en");
  if (!english.length) return undefined;
  const getId = (e: any) => {
    const parts = String(e.version_group?.url ?? "").split("/").filter(Boolean);
    const last = parts[parts.length - 1];
    const n = parseInt(last, 10);
    return Number.isFinite(n) ? n : 0;
  };
  english.sort((a: any, b: any) => getId(b) - getId(a));
  return clean(english[0].flavor_text);
};

const englishShortEffectFromAbility = (abilityJson: any): string | undefined => {
  const entry = (abilityJson.effect_entries ?? []).find((e: any) => e.language?.name === "en");
  return entry?.short_effect ? clean(entry.short_effect) : undefined;
};

export function useAbilityDetails(abilityUrlByName: Record<string, string>) {
  const [openAbility, setOpenAbility] = useState<string | null>(null);
  const [loadingAbility, setLoadingAbility] = useState(false);
  const [abilityError, setAbilityError] = useState<string | null>(null);
  const [abilityCache, setAbilityCache] = useState<Record<string, AbilityDetails>>({});

  const openAbilityModal = useCallback(async (abilityName: string) => {
    setAbilityError(null);
    setOpenAbility(abilityName);

    if (abilityCache[abilityName]) return; // cache hit

    const url = abilityUrlByName[abilityName];
    if (!url) return;

    try {
      setLoadingAbility(true);
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Failed to fetch ability: ${abilityName}`);
      const data = await res.json();

      const details: AbilityDetails = {
        name: abilityName,
        flavor: newestEnglishFlavorFromAbility(data),
        shortEffect: englishShortEffectFromAbility(data),
      };

      setAbilityCache(prev => ({ ...prev, [abilityName]: details }));
    } catch (e: any) {
      setAbilityError(e?.message ?? "Failed to load ability info");
    } finally {
      setLoadingAbility(false);
    }
  }, [abilityCache, abilityUrlByName]);

  const closeAbilityModal = useCallback(() => {
    setOpenAbility(null);
    setAbilityError(null);
  }, []);

  return {
    openAbility,
    loadingAbility,
    abilityError,
    abilityCache,
    openAbilityModal,
    closeAbilityModal
  };
}
