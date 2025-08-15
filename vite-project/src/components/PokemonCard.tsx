// src/components/PokemonCard.tsx
import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { usePokemonInfo } from "../hooks/usePokemonInfo";
import { useAbilityDetails } from "../hooks/useAbility";

function PokemonCard() {
  const { name } = useParams<{ name: string }>();
  const navigate = useNavigate();

  // Data (pokemon core + abilities + flavor + matchups + map of ability -> url)
  const {
    pokemon,
    abilities,
    flavorText,
    matchups,
    abilityUrlByName,
    loading,
    error,
  } = usePokemonInfo(name);

  // Ability modal state + caching/fetching
  const {
    openAbility,
    loadingAbility,
    abilityError,
    abilityCache,
    openAbilityModal,
    closeAbilityModal,
  } = useAbilityDetails(abilityUrlByName);

  // Local 3D flip state
  const [flipped, setFlipped] = useState(false);
  const toggleFlip = () => setFlipped((f) => !f);

  if (loading) return <p>Loading…</p>;
  if (error || !pokemon) return <p>{error ?? "No data"}</p>;

  return (
    <>
      {/* 3D flip wrapper */}
      <div
        className={`card3d ${flipped ? "flipped" : ""}`}
        onClick={toggleFlip}
        role="button"
        tabIndex={0}
        onKeyDown={(e: React.KeyboardEvent<HTMLDivElement>) => {
          if (e.key === "Enter" || e.key === " ") toggleFlip();
        }}
        aria-pressed={flipped}
      >
        {/* Back to list */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            navigate("/view-pokemon");
          }}
          onMouseDown={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
        >
          back to list
        </button>

        <div className="card3d-inner">
          {/* FRONT */}
          <div className="card3d-face front">
            <div
              className="pokemonDetailCard fade-in"
              style={{ position: "relative", cursor: "pointer" }}
            >
              <div className="pokeImage">
                <img
                  src={
                    pokemon?.sprites?.other?.["official-artwork"]?.front_default ??
                    pokemon?.sprites?.front_default ??
                    ""
                  }
                  alt={pokemon.name}
                  style={{ height: "150px", position: "relative", objectFit: "contain" }}
                />
              </div>

              <h2 style={{ color: "white", marginBottom: ".25rem" }}>
                {pokemon.name.toUpperCase()}
              </h2>

              <p
                className="flavor"
                style={{
                  color: "white",
                  fontStyle: "italic",
                  lineHeight: 1.3,
                  margin: "0 0 1rem",
                  textAlign: "center",
                }}
              >
                {flavorText}
              </p>

              <div className="section1">
                <div style={{ margin: "-2rem 0 0 0", color: "white" }}>
                  <h4 style={{ textDecoration: "underline" }}>Stats</h4>
                  <p>Height: {Math.floor(pokemon.height * 0.328)} ft</p>
                  <p>Weight: {pokemon.weight}</p>
                  <p>Base experience: {pokemon.base_experience}</p>
                  <p>
                    HP: {pokemon.stats.find((s: any) => s.stat.name === "hp")?.base_stat}
                  </p>
                </div>

                <div className="abilities" style={{ color: "white" }}>
                  <h4 style={{ textDecoration: "underline" }}>Abilities</h4>
                  <ul style={{ listStyleType: "none", margin: 0, padding: 0 }}>
                    {abilities.map((ability) => (
                      <li key={ability} style={{ marginBottom: 8 }}>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openAbilityModal(ability);
                          }}
                          onMouseDown={(e) => e.stopPropagation()}
                          onPointerDown={(e) => e.stopPropagation()}
                          onTouchStart={(e) => e.stopPropagation()}
                          style={{
                            background: "transparent",
                            border: "1px solid #fff",
                            color: "#fff",
                            padding: "4px 8px",
                            borderRadius: 8,
                            cursor: "pointer",
                            textTransform: "capitalize",
                            width: "100%",
                            textAlign: "left",
                          }}
                        >
                          {ability} →
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Corners (front) */}
              <div className="corner top-left" />
              <div className="corner top-right" />
              <div className="corner bottom-left" />
              <div className="corner bottom-right" />
            </div>
          </div>

          {/* BACK */}
          <div className="card3d-face back">
            <div className="cardBack">
              <h3 style={{ marginTop: 0, color: "white" }}>
                {pokemon.name.toUpperCase()} — Matchups
              </h3>

              {matchups ? (
                <div className="backGrid">
                  <div>
                    <h4>Types</h4>
                    <p>{matchups.types.join(" / ")}</p>
                  </div>
                  <div>
                    <h4>Weak to</h4>
                    <p>
                      {matchups.weaknesses.length
                        ? matchups.weaknesses.join(", ")
                        : "—"}
                    </p>
                  </div>
                  <div>
                    <h4>Resists</h4>
                    <p>
                      {matchups.resistances.length
                        ? matchups.resistances.join(", ")
                        : "—"}
                    </p>
                  </div>
                  <div>
                    <h4>Immune to</h4>
                    <p>
                      {matchups.immunities.length
                        ? matchups.immunities.join(", ")
                        : "—"}
                    </p>
                  </div>
                </div>
              ) : (
                <p style={{ color: "white" }}>Loading matchups…</p>
              )}

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFlip();
                }}
                onMouseDown={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                style={{ marginTop: "1rem" }}
              >
                Flip back
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ===== Ability Modal ===== */}
      {openAbility && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={closeAbilityModal}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            zIndex: 9999,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(480px, 92vw)",
              background:
                "linear-gradient(180deg, rgba(30,30,35,0.98), rgba(20,20,24,0.98))",
              border: "1px solid rgba(255,255,255,0.2)",
              borderRadius: 14,
              padding: "14px 16px",
              color: "white",
              boxShadow: "0 12px 40px rgba(0,0,0,0.45)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 8,
                alignItems: "center",
                marginBottom: 8,
              }}
            >
              <h3 style={{ margin: 0, textTransform: "capitalize" }}>
                {openAbility}
              </h3>
              <button
                onClick={closeAbilityModal}
                aria-label="Close"
                style={{
                  background: "transparent",
                  border: "1px solid rgba(255,255,255,0.45)",
                  color: "white",
                  borderRadius: 8,
                  padding: "2px 8px",
                  cursor: "pointer",
                }}
              >
                ✕
              </button>
            </div>

            {abilityError && (
              <div
                style={{
                  background: "#3b0f0f",
                  color: "#ffd4d4",
                  border: "1px solid #7a2424",
                  padding: "6px 8px",
                  borderRadius: 8,
                  marginBottom: 10,
                }}
              >
                {abilityError}
              </div>
            )}

            {loadingAbility ? (
              <p style={{ margin: 0, opacity: 0.9 }}>Loading…</p>
            ) : (
              (() => {
                const details = abilityCache[openAbility];
                return details ? (
                  <div style={{ lineHeight: 1.4 }}>
                    {details.flavor && (
                      <p style={{ marginTop: 0, fontStyle: "italic" }}>
                        {details.flavor}
                      </p>
                    )}
                    {details.shortEffect && (
                      <p style={{ marginBottom: 0 }}>
                        <strong>Effect:</strong> {details.shortEffect}
                      </p>
                    )}
                    {!details.flavor && !details.shortEffect && (
                      <p style={{ margin: 0 }}>No description available.</p>
                    )}
                  </div>
                ) : (
                  <p style={{ margin: 0 }}>No data.</p>
                );
              })()
            )}
          </div>
        </div>
      )}
    </>
  );
}

export default PokemonCard;
