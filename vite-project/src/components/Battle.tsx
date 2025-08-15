// src/components/Battle.tsx
import React, { useMemo, useState } from "react";
import { usePokemonInfo } from "../hooks/usePokemonInfo";
import { useAbilityDetails } from "../hooks/useAbility";

// --- Types ---------------------------------------------------------------
type DamageCategory = "physical" | "special";

type Status =
  | "healthy"
  | "burn"
  | "poison"
  | "paralysis"
  | "sleep"
  | "freeze";

type Move = {
  name: string;
  type: (typeof TYPE_NAMES)[number];
  power: number; // base power
  category: DamageCategory;
  // Optional small status proc
  inflict?: { status: Exclude<Status, "healthy">; chance: number }; // 0..1
};

const TYPE_NAMES = [
  "normal","fire","water","electric","grass","ice","fighting","poison","ground","flying",
  "psychic","bug","rock","ghost","dragon","dark","steel","fairy"
] as const;

// --- Helpers -------------------------------------------------------------
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
const chance = (p: number) => Math.random() < p; // 0..1

const statValue = (pokemon: any, statName: string) => {
  // pokenode-ts pokemon.stats -> [{ base_stat, stat: { name } }]
  return (
    pokemon?.stats?.find((s: any) => s?.stat?.name === statName)?.base_stat ?? 1
  );
};

// Build 3 tiny moves from typing (very lightweight, avoids extra API calls)
const defaultMovesFor = (types: string[]): Move[] => {
  const primary = (types?.[0] ?? "normal") as Move["type"];
  const prettyPrimary = primary.charAt(0).toUpperCase() + primary.slice(1);

  const list: Move[] = [
    { name: "Quick Strike", type: "normal" as const, power: 40, category: "physical" },
    { name: `${prettyPrimary} Burst`, type: primary, power: 60, category: "special" },
    { name: "Guard Break", type: "fighting" as const, power: 50, category: "physical",
      inflict: { status: "burn" as const, chance: 0.2 } },
    { name: "Static Shock", type: "electric" as const, power: 40, category: "special",
      inflict: { status: "paralysis" as const, chance: 0.2 } },
  ];

  return list.slice(0, 3);
};

// Compute effectiveness using the pre-combined matchups list from the hook.
// NOTE: This uses 2× for weakness and 0.5× for resistance. Immunity = 0×.
const effectiveness = (
  attackingType: string,
  defender: { weaknesses: string[]; resistances: string[]; immunities: string[] }
) => {
  if (defender.immunities.includes(attackingType)) return 0;
  if (defender.weaknesses.includes(attackingType)) return 2;
  if (defender.resistances.includes(attackingType)) return 0.5;
  return 1;
};

// --- Battle state --------------------------------------------------------

type BattleMon = {
  name: string;
  sprite: string;
  types: string[];
  maxHP: number;
  hp: number;
  attack: number;
  defense: number;
  spAttack: number;
  spDefense: number;
  speed: number;
  status: Status;
  sleepTurnsLeft?: number;
  moves: Move[];
  abilities: string[];        // NEW: ability names from hook
  flashFireActive?: boolean;  // NEW: Flash Fire boost flag
};

// Construct a BattleMon from the hook output
function toBattleMon(pokemon: any, matchups: any, abilityNames: string[]): BattleMon | null {
  if (!pokemon || !matchups) return null;
  const name: string = pokemon.name;
  const sprite: string = pokemon.sprites?.other?.["official-artwork"]?.front_default
    ?? pokemon.sprites?.front_default
    ?? "";
  const types: string[] = pokemon.types?.map((t: any) => t.type?.name) ?? ["normal"];

  const hp = statValue(pokemon, "hp");
  const atk = statValue(pokemon, "attack");
  const def = statValue(pokemon, "defense");
  const spa = statValue(pokemon, "special-attack");
  const spd = statValue(pokemon, "special-defense");
  const spe = statValue(pokemon, "speed");

  return {
    name,
    sprite,
    types,
    maxHP: hp,
    hp,
    attack: atk,
    defense: def,
    spAttack: spa,
    spDefense: spd,
    speed: spe,
    status: "healthy",
    moves: defaultMovesFor(types),
    abilities: abilityNames ?? [],
  };
}

// Ability helpers
const hasAbility = (mon: BattleMon, a: string) =>
  mon.abilities?.some(x => x.toLowerCase() === a.toLowerCase());

// Start-of-turn status effects; returns { canAct, log }
function applyStatusStart(
  mon: BattleMon
): { canAct: boolean; log: string[] } {
  const logs: string[] = [];
  let canAct = true;
  switch (mon.status) {
    case "burn": {
      const dot = Math.max(1, Math.floor(mon.maxHP / 16));
      mon.hp = clamp(mon.hp - dot, 0, mon.maxHP);
      logs.push(`${mon.name} is hurt by its burn! (-${dot})`);
      break;
    }
    case "poison": {
      const dot = Math.max(1, Math.floor(mon.maxHP / 8));
      mon.hp = clamp(mon.hp - dot, 0, mon.maxHP);
      logs.push(`${mon.name} is hurt by poison! (-${dot})`);
      break;
    }
    case "paralysis": {
      if (chance(0.25)) {
        canAct = false;
        logs.push(`${mon.name} is paralyzed! It can't move!`);
      }
      break;
    }
    case "sleep": {
      if (mon.sleepTurnsLeft && mon.sleepTurnsLeft > 0) {
        mon.sleepTurnsLeft -= 1;
        canAct = false;
        logs.push(`${mon.name} is fast asleep.`);
      } else {
        mon.status = "healthy";
        logs.push(`${mon.name} woke up!`);
      }
      break;
    }
    case "freeze": {
      if (chance(0.2)) {
        mon.status = "healthy";
        logs.push(`${mon.name} thawed out!`);
      } else {
        canAct = false;
        logs.push(`${mon.name} is frozen solid!`);
      }
      break;
    }
  }
  return { canAct, log: logs };
}

function applyStatusOnHit(target: BattleMon, move: Move, log: string[], attacker?: BattleMon) {
  if (!move.inflict) return;
  const { status, chance: p } = move.inflict;
  if (target.status !== "healthy") return; // don't stack
  if (!chance(p)) return;

  // Type-based immunities
  if (status === "paralysis" && target.types.includes("ground")) return;
  if (status === "burn" && move.type === "fire") return;
  if (status === "freeze" && move.type !== "ice") return;

  target.status = status;
  if (status === "sleep") target.sleepTurnsLeft = 1 + Math.floor(rand(1, 3));
  log.push(`${target.name} is ${status}!`);

  // Synchronize: bounce back burn/poison/paralysis to attacker
  if (attacker && hasAbility(target, "synchronize")) {
    if (status === "burn" || status === "poison" || status === "paralysis") {
      if (attacker.status === "healthy") {
        attacker.status = status;
        log.push(`${attacker.name} was ${status} by Synchronize!`);
      }
    }
  }
}

function atkAfterStatus(mon: BattleMon, category: DamageCategory) {
  let atk = category === "physical" ? mon.attack : mon.spAttack;
  // Burn halves physical unless the attacker has Guts
  if (category === "physical" && mon.status === "burn" && !hasAbility(mon, "guts")) {
    atk = Math.floor(atk * 0.5);
  }
  // Guts: 1.5× physical when statused
  if (category === "physical" && hasAbility(mon, "guts") && mon.status !== "healthy") {
    atk = Math.floor(atk * 1.5);
  }
  return Math.max(1, atk);
}

function spdAfterStatus(mon: BattleMon) {
  let spd = mon.speed;
  if (mon.status === "paralysis") spd = Math.floor(spd * 0.5);
  return Math.max(1, spd);
}

function stabMultiplier(move: Move, mon: BattleMon) {
  return mon.types.includes(move.type) ? 1.5 : 1;
}

// Defender-side ability checks before damage
function abilityPreHit(attacker: BattleMon, defender: BattleMon, move: Move, log: string[]): "blocked" | "ok" {
  // Levitate: immune to Ground
  if (hasAbility(defender, "levitate") && move.type === "ground") {
    log.push(`${defender.name} is unaffected due to Levitate!`);
    return "blocked";
  }
  // Water Absorb: immune to Water, heal 25%
  if (hasAbility(defender, "water-absorb") && move.type === "water") {
    const heal = Math.floor(defender.maxHP * 0.25);
    defender.hp = clamp(defender.hp + heal, 0, defender.maxHP);
    log.push(`${defender.name} absorbed the water and healed ${heal} HP!`);
    return "blocked";
  }
  // Volt Absorb: immune to Electric, heal 25%
  if (hasAbility(defender, "volt-absorb") && move.type === "electric") {
    const heal = Math.floor(defender.maxHP * 0.25);
    defender.hp = clamp(defender.hp + heal, 0, defender.maxHP);
    log.push(`${defender.name} absorbed the electricity and healed ${heal} HP!`);
    return "blocked";
  }
  // Flash Fire: immune to Fire; attacker gets FF boost for Fire moves later
  if (hasAbility(defender, "flash-fire") && move.type === "fire") {
    attacker.flashFireActive = true;
    log.push(`${defender.name} powered up the foe's Fire-type moves with Flash Fire! (no damage)`);
    return "blocked";
  }
  return "ok";
}

function calcDamage(
  move: Move,
  attacker: BattleMon,
  defender: BattleMon,
  defenderMatchups: { weaknesses: string[]; resistances: string[]; immunities: string[] }
) {
  const level = 50; // fixed level for simplicity
  const A = atkAfterStatus(attacker, move.category);
  const D = move.category === "physical" ? defender.defense : defender.spDefense;
  const base = Math.floor(((2 * level) / 5 + 2) * move.power * (A / Math.max(1, D)) / 50) + 2;

  const stab = stabMultiplier(move, attacker);
  const eff = effectiveness(move.type, defenderMatchups);
  const ff = attacker.flashFireActive && move.type === "fire" ? 1.5 : 1; // Flash Fire boost

  const variance = rand(0.85, 1);
  const dmg = Math.max(1, Math.floor(base * stab * eff * ff * variance));
  return { dmg, eff };
}

// --- UI Component --------------------------------------------------------
export default function Battle() {
  // RANDOM matchup on mount
  const getRandomId = () => Math.floor(Math.random() * 898) + 1; // tweak range as you like
  const [leftName, setLeftName] = useState(String(getRandomId()));
  const [rightName, setRightName] = useState(() => {
    let id;
    do id = getRandomId(); while (id === Number(leftName));
    return String(id);
  });

  // Load both Pokémon using your hooks
  const L = usePokemonInfo(leftName);
  const R = usePokemonInfo(rightName);

  const left = useMemo(
    () => toBattleMon(L.pokemon, L.matchups, L.abilities),
    [L.pokemon, L.matchups, L.abilities]
  );
  const right = useMemo(
    () => toBattleMon(R.pokemon, R.matchups, R.abilities),
    [R.pokemon, R.matchups, R.abilities]
  );

  // Ability modal support (read-only, for flavor)
  const {
    openAbility, loadingAbility, abilityError,
    abilityCache, openAbilityModal, closeAbilityModal
  } = useAbilityDetails(L.abilityUrlByName);

  const [state, setState] = useState<{
    left: BattleMon | null;
    right: BattleMon | null;
    turn: "left" | "right";
    log: string[];
    winner?: "left" | "right";
  }>({ left: null, right: null, turn: "left", log: [] });

  // Initialize once both sides are loaded
  React.useEffect(() => {
    if (left && right && !state.left && !state.right) {
      const first = spdAfterStatus(left) >= spdAfterStatus(right) ? "left" : "right";
      setState({
        left: { ...left },
        right: { ...right },
        turn: first,
        log: [`A battle between ${left.name} and ${right.name} begins!`]
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, right]);

  const reroll = () => {
    const a = getRandomId();
    let b;
    do b = getRandomId(); while (b === a);
    setLeftName(String(a));
    setRightName(String(b));
    setState({ left: null, right: null, turn: "left", log: [] });
  };

  if (L.loading || R.loading || !state.left || !state.right) {
    return (
      <div style={{ padding: 16 }}>
        Loading battle...
        <div><button onClick={reroll} style={{ marginTop: 8 }}>Random Battle</button></div>
      </div>
    );
  }

  if (L.error || R.error) {
    return (
      <div style={{ color: "crimson", padding: 16 }}>
        {L.error || R.error}
        <div><button onClick={reroll} style={{ marginTop: 8 }}>Try another matchup</button></div>
      </div>
    );
  }

  const doMove = (who: "left" | "right", move: Move) => {
    setState((prev) => {
      if (!prev.left || !prev.right || prev.winner) return prev;
      const me = who === "left" ? { ...prev.left } : { ...prev.right };
      const opp = who === "left" ? { ...prev.right } : { ...prev.left };
      const oppMatch = who === "left" ? R.matchups! : L.matchups!;
      const logs: string[] = [];

      // Start-of-turn statuses on attacker
      const { canAct, log: preLogs } = applyStatusStart(me);
      logs.push(...preLogs);
      if (me.hp <= 0) {
        const winner = who === "left" ? "right" : "left";
        logs.push(`${me.name} fainted! ${opp.name} wins!`);
        return { ...prev, left: who === "left" ? me : opp, right: who === "left" ? opp : me, log: [...prev.log, ...logs], winner };
      }
      if (!canAct) {
        const next: "left" | "right" = who === "left" ? "right" : "left";
        return { ...prev, left: who === "left" ? me : opp, right: who === "left" ? opp : me, turn: next, log: [...prev.log, ...logs] };
      }

      // Defender ability checks that can block or transform the hit
      const pre = abilityPreHit(me, opp, move, logs);
      if (pre === "blocked") {
        const next: "left" | "right" = who === "left" ? "right" : "left";
        return { ...prev, left: who === "left" ? me : opp, right: who === "left" ? opp : me, turn: next, log: [...prev.log, ...logs] };
      }

      // Damage
      const { dmg, eff } = calcDamage(move, me, opp, oppMatch);
      opp.hp = clamp(opp.hp - dmg, 0, opp.maxHP);

      logs.push(`${me.name} used ${move.name}! It dealt ${dmg} damage.`);
      if (eff === 0) logs.push("It had no effect...");
      else if (eff > 1) logs.push("It's super effective!");
      else if (eff < 1) logs.push("It's not very effective...");

      // Possible status proc on hit (move effect)
      applyStatusOnHit(opp, move, logs, me);

      // Defender reactive ability: Static (very simplified contact proc for any physical hit)
      if (move.category === "physical" && hasAbility(opp, "static") && me.status === "healthy" && chance(0.3)) {
        me.status = "paralysis";
        logs.push(`${me.name} was paralyzed by Static!`);
      }

      // Check faint
      let winner: "left" | "right" | undefined = undefined;
      if (opp.hp <= 0) {
        winner = who;
        logs.push(`${opp.name} fainted! ${me.name} wins!`);
      }

      const next: "left" | "right" = who === "left" ? "right" : "left";
      return {
        ...prev,
        left: who === "left" ? me : opp,
        right: who === "left" ? opp : me,
        turn: winner ? prev.turn : next,
        winner,
        log: [...prev.log, ...logs],
      };
    });
  };

  const { left: LMon, right: RMon, turn, log, winner } = state;

  const takeTurn = (who: "left" | "right", moveIdx: number) => () => {
    if (winner) return;
    const actor = who === "left" ? LMon! : RMon!;
    const move = actor.moves[moveIdx];
    doMove(who, move);
  };

  return (
    <div style={styles.root}>
      <Side mon={LMon!} side="left" matchups={L.matchups!} abilityNames={L.abilities} onOpenAbility={openAbilityModal} />

      <div style={styles.centerCol}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ fontWeight: 700 }}>Turn: {turn === "left" ? LMon!.name : RMon!.name}</div>
          <button onClick={reroll}>Random Battle</button>
        </div>
        {winner ? (
          <div style={{ fontSize: 18, fontWeight: 700, color: "#0a7" }}>Winner: {winner === "left" ? LMon!.name : RMon!.name}</div>
        ) : (
          <div style={styles.movesRow}>
            {(turn === "left" ? LMon! : RMon!).moves.map((m, i) => (
              <button key={i} onClick={takeTurn(turn, i)} style={styles.moveBtn}>
                <div style={{ fontWeight: 700 }}>{m.name}</div>
                <div style={{ fontSize: 12 }}>Type: {m.type} • Pow: {m.power} • {m.category}</div>
                {m.inflict ? (
                  <div style={{ fontSize: 11, opacity: 0.8 }}>
                    Chance to inflict {m.inflict.status} ({Math.round(m.inflict.chance * 100)}%)
                  </div>
                ) : null}
              </button>
            ))}
          </div>
        )}

        <div style={styles.log}>
          {log.map((line, idx) => (
            <div key={idx}>• {line}</div>
          ))}
        </div>
      </div>

      <Side mon={RMon!} side="right" matchups={R.matchups!} abilityNames={R.abilities} onOpenAbility={openAbilityModal} />

      {/* Ability modal (left side abilities for quick demo) */}
      {openAbility && (
        <div style={styles.modalBackdrop} onClick={closeAbilityModal}>
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, textTransform: "capitalize" }}>{openAbility}</h3>
              <button onClick={closeAbilityModal}>Close</button>
            </div>
            {loadingAbility ? (
              <div>Loading ability...</div>
            ) : abilityError ? (
              <div style={{ color: "crimson" }}>{abilityError}</div>
            ) : (
              (() => {
                const d = abilityCache[openAbility];
                if (!d) return <div>No details cached.</div>;
                return (
                  <div>
                    {d.flavor ? <p style={{ marginTop: 8 }}>{d.flavor}</p> : null}
                    {d.shortEffect ? <p style={{ fontStyle: "italic" }}>{d.shortEffect}</p> : null}
                  </div>
                );
              })()
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Side({ mon, side, matchups, abilityNames, onOpenAbility }: {
  mon: BattleMon;
  side: "left" | "right";
  matchups: { types: string[]; weaknesses: string[]; resistances: string[]; immunities: string[] };
  abilityNames: string[];
  onOpenAbility: (name: string) => void;
}) {
  return (
    <div style={styles.side}>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <img src={mon.sprite} alt={mon.name} style={{ width: 112, height: 112, imageRendering: "pixelated" as const }} />
        <div>
          <div style={{ fontWeight: 800, fontSize: 18, textTransform: "capitalize" }}>{mon.name}</div>
          <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
            {mon.types.map((t) => (
              <span key={t} style={styles.typePill}>{t}</span>
            ))}
          </div>
          <HPBar hp={mon.hp} max={mon.maxHP} status={mon.status} />
        </div>
      </div>

      <div style={styles.kvRow}><b>ATK</b> {mon.attack} • <b>DEF</b> {mon.defense} • <b>SpA</b> {mon.spAttack} • <b>SpD</b> {mon.spDefense} • <b>SPE</b> {mon.speed}</div>

      <div style={{ marginTop: 6 }}>
        <div style={{ fontWeight: 700, marginBottom: 4 }}>Abilities</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {abilityNames.map((a) => (
            <button key={a} style={styles.abilityChip} onClick={() => onOpenAbility(a)}>{a}</button>
          ))}
        </div>
      </div>

      <div style={{ marginTop: 8, fontSize: 12, opacity: 0.9 }}>
        <b>Matchups vs incoming attacks:</b>
        <div>Weak: {matchups.weaknesses.join(", ") || "—"}</div>
        <div>Resist: {matchups.resistances.join(", ") || "—"}</div>
        <div>Immune: {matchups.immunities.join(", ") || "—"}</div>
      </div>
    </div>
  );
}

function HPBar({ hp, max, status }: { hp: number; max: number; status: Status }) {
  const pct = clamp((hp / max) * 100, 0, 100);
  let color = "#2ecc71";
  if (pct <= 50) color = "#f1c40f";
  if (pct <= 20) color = "#e74c3c";
  const outline = status !== "healthy" ? "0 0 0 2px rgba(0,0,0,0.25), 0 0 0 4px rgba(255,0,0,0.2)" : undefined;
  return (
    <div style={{ width: 220, height: 14, background: "#eee", borderRadius: 999, overflow: "hidden", boxShadow: outline }}>
      <div style={{ width: `${pct}%`, height: "100%", background: color, transition: "width 250ms" }} />
    </div>
  );
}

// --- Styles --------------------------------------------------------------
const styles: Record<string, React.CSSProperties> = {
  root: {
    display: "grid",
    gridTemplateColumns: "1fr 1.5fr 1fr",
    gap: 16,
    padding: 16,
    alignItems: "start",
  },
  side: {
    border: "1px solid #ddd",
    borderRadius: 16,
    padding: 12,
    boxShadow: "0 2px 10px rgba(0,0,0,0.05)",
    background: "#fff",
  },
  centerCol: {
    display: "flex",
    flexDirection: "column",
    alignItems: "stretch",
    gap: 12,
  },
  movesRow: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: 8,
  },
  moveBtn: {
    padding: 10,
    borderRadius: 12,
    border: "1px solid #ddd",
    background: "#fafafa",
    cursor: "pointer",
    textAlign: "left",
  },
  log: {
    height: 220,
    overflow: "auto",
    border: "1px solid #eee",
    borderRadius: 12,
    padding: 8,
    background: "#fff",
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
    fontSize: 12,
    lineHeight: 1.4,
  },
  typePill: {
    padding: "2px 8px",
    borderRadius: 999,
    background: "#eef",
    border: "1px solid #dde",
    textTransform: "capitalize",
    fontSize: 12,
  },
  kvRow: {
    marginTop: 6,
    fontSize: 12,
    color: "#333",
  },
  abilityChip: {
    padding: "4px 8px",
    borderRadius: 999,
    background: "#f6f6ff",
    border: "1px solid #dcdcff",
    cursor: "pointer",
    textTransform: "capitalize" as const,
    fontSize: 12,
  },
  modalBackdrop: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.3)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 50,
  },
  modal: {
    width: 520,
    maxWidth: "90vw",
    background: "#fff",
    borderRadius: 16,
    boxShadow: "0 10px 30px rgba(0,0,0,0.2)",
    padding: 16,
  },
};
