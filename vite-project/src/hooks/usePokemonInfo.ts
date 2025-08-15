// src/hooks/usePokemonInfo.ts
import { useEffect, useMemo, useState } from "react";
import { PokemonClient } from "pokenode-ts";

type Matchups = {
  types: string[];
  weaknesses: string[];
  resistances: string[];
  immunities: string[];
};

export type AbilityDetails = {
  name: string;
  flavor?: string;
  shortEffect?: string;
};

const TYPE_NAMES = [
  "normal","fire","water","electric","grass","ice","fighting","poison","ground","flying",
  "psychic","bug","rock","ghost","dragon","dark","steel","fairy"
] as const;

const clean = (s: string) =>
  s.replace(/\f/g, " ").replace(/\n/g, " ").replace(/\s+/g, " ").trim();

const englishFlavor = (entries: any[]) =>
  entries.find(e => e.language?.name === "en")?.flavor_text ?? "";

const combineDefensiveMultipliers = (perTypeMaps: Array<Record<string, number>>) => {
  const combined: Record<string, number> = Object.fromEntries(
    TYPE_NAMES.map(t => [t, 1])
  );
  for (const map of perTypeMaps) {
    for (const atk of TYPE_NAMES) combined[atk] *= map[atk] ?? 1;
  }
  return combined;
};

const buildDefensiveMapFromRelations = (rel: any): Record<string, number> => {
  const m: Record<string, number> = Object.fromEntries(
    TYPE_NAMES.map(t => [t, 1])
  );
  for (const t of rel.double_damage_from ?? []) m[t.name] = 2;
  for (const t of rel.half_damage_from ?? [])   m[t.name] = 0.5;
  for (const t of rel.no_damage_from ?? [])     m[t.name] = 0;
  return m;
};

export function usePokemonInfo(name: string | undefined) {
  const [pokemon, setPokemon] = useState<any>(null);
  const [abilities, setAbilities] = useState<string[]>([]);
  const [flavorText, setFlavorText] = useState<string>("");
  const [matchups, setMatchups] = useState<Matchups | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isCancelled = false;
    const client = new PokemonClient();

    const run = async () => {
      if (!name) return;
      setLoading(true);
      setError(null);
      try {
        // 1) Pokémon core
        const p = await client.getPokemonByName(name);
        if (isCancelled) return;
        setPokemon(p);
        setAbilities(p.abilities.map((a: any) => a.ability.name));

        // 2) Species flavor
        try {
          const species = await client.getPokemonSpeciesByName(name);
          if (!isCancelled) {
            setFlavorText(clean(englishFlavor(species.flavor_text_entries)));
          }
        } catch {
          if (!isCancelled) setFlavorText("");
        }

        // 3) Types -> matchups
        const typeUrls: string[] = p.types.map((t: any) => t.type.url);
        const typeData = await Promise.all(
          typeUrls.map(async (url) => {
            const res = await fetch(url);
            if (!res.ok) throw new Error(`Failed to fetch type: ${url}`);
            return res.json();
          })
        );

        if (isCancelled) return;

        const perTypeMaps = typeData.map((td: any) =>
          buildDefensiveMapFromRelations(td.damage_relations)
        );
        const combined = combineDefensiveMultipliers(perTypeMaps);

        const weaknesses = TYPE_NAMES.filter(t => combined[t] > 1);
        const resistances = TYPE_NAMES.filter(t => combined[t] > 0 && combined[t] < 1);
        const immunities = TYPE_NAMES.filter(t => combined[t] === 0);
        const types = p.types.map((t: any) => t.type.name);

        setMatchups({ types, weaknesses, resistances, immunities });
      } catch (e: any) {
        if (!isCancelled) setError(e?.message ?? "Failed to load Pokémon");
      } finally {
        if (!isCancelled) setLoading(false);
      }
    };

    run();
    return () => { isCancelled = true; };
  }, [name]);

  const abilityUrlByName = useMemo(() => {
    const map: Record<string, string> = {};
    for (const a of abilities) map[a] = `https://pokeapi.co/api/v2/ability/${a}`;
    return map;
  }, [abilities]);

  return { pokemon, abilities, flavorText, matchups, abilityUrlByName, loading, error };
}
