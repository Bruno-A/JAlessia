export interface Hud {
  setObjective(text: string): void;
  setHint(text: string): void;
}

export function createHud(): Hud {
  const objective = document.getElementById("hud-objective");
  const hint = document.getElementById("hud-hint");
  return {
    setObjective(text: string) {
      if (objective) objective.textContent = text;
    },
    setHint(text: string) {
      if (hint) hint.textContent = text;
    },
  };
}
