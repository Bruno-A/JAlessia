import "./style.css";
import { startGameApp } from "./game";

const container = document.getElementById("viewport");
if (!container) throw new Error("Element #viewport introuvable");

startGameApp(container)
  .then((handle) => {
    (window as unknown as { __alessia?: unknown }).__alessia = handle.debug;
  })
  .catch((error: unknown) => {
    console.error(error);
    const boot = document.getElementById("boot-text");
    if (boot) boot.textContent = "Erreur de chargement — ouvrez la console du navigateur.";
  });
