import {
  QUESTS,
  SHOP_BAIE_PRICE,
  SHOP_BELL_PRICE,
  itemCount,
  type GameState,
  type QuestId,
} from "./state";
import { REVEAL_ZONES, type RevealZoneId } from "./exploration";

/** Dialogues des habitants de Vicus Kitsune (arbre simple, actions interpretrees par le controleur). */

export type DialogAction =
  | { type: "accept"; quest: QuestId }
  | { type: "turnin"; quest: QuestId }
  | { type: "open_shop" }
  | { type: "open_animalerie" }
  | { type: "reveal"; zone: RevealZoneId }
  | { type: "close" };

export interface DialogOption {
  label: string;
  primary?: boolean;
  action?: DialogAction;
  next?: DialogNode;
}

export interface DialogNode {
  speakerId: string;
  text: string;
  options: DialogOption[];
}

const closeOption = (label = "Fermer"): DialogOption => ({ label, action: { type: "close" } });

export function buildDialog(npcId: string, state: GameState): DialogNode {
  const node = (text: string, options: DialogOption[], speaker = npcId): DialogNode => ({ speakerId: speaker, text, options });

  /** Replique qui revele une zone connue (sans y etre alle) : marquee sur la vue du joueur. */
  const revealOption = (zone: RevealZoneId, label: string, text: string): DialogOption => {
    const def = REVEAL_ZONES[zone];
    const already = Boolean(state.flags[def.flag]);
    return {
      label,
      action: already ? undefined : { type: "reveal", zone },
      next: node(text, [closeOption("Merci")]),
    };
  };

  switch (npcId) {
    case "sayuri": {
      const q1 = state.quests.q1;
      const q3 = state.quests.q3;
      const q4 = state.quests.q4;
      const sanctuaireConnu = Boolean(state.flags.reveal_sanctuaire);
      const woods = revealOption(
        "sanctuaire",
        "Le Bois du Grand Renard ?",
        sanctuaireConnu
          ? "Le sanctuaire du Grand Renard se dresse au fond du bois, tout droit après le pont. Tu l'as déjà sur ta vue."
          : "De l'autre côté du pont, tout au fond du bois, se dresse le sanctuaire du Grand Renard. Je t'ai marqué l'endroit sur ta vue.",
      );
      const withWoods = (n: DialogNode): DialogNode => ({ ...n, options: [...n.options, woods] });
      const say = (text: string, options: DialogOption[]): DialogNode => withWoods(node(text, options));
      if (q1 === "available") {
        return say(
          "Sois le bienvenu à Vicus Kitsune, jeune kitsune. Depuis la grande tempête, les trois lanternes du village se sont éteintes et les esprits s'inquiètent. Accepteras-tu de les rallumer ?",
          [
            { label: "J'accepte : « Les lanternes éteintes »", primary: true, action: { type: "accept", quest: "q1" } },
            closeOption("Plus tard"),
          ],
        );
      }
      if (q1 === "active") {
        return say(
          "Les lanternes éteintes sont près de la pagode, du petit sanctuaire de la place et de la maison de Hana. Approche-toi de l'une d'elles et lance ton Feu-follet (touche F ou bouton Feu-follet).",
          [closeOption("J'y vais")],
        );
      }
      if (q1 === "ready") {
        return say(
          "Oh ! Le village brille de nouveau… Tu as le feu de ta lignée, jeune kitsune.",
          [
            {
              label: "Terminer : « Les lanternes éteintes »",
              primary: true,
              action: { type: "turnin", quest: "q1" },
              next: node(
                "Prends ces kobans, tu les as bien mérités. Va voir Tamako à l'animalerie : un renardeau rôde dans le bois et elle cherche une âme patiente pour l'apprivoiser.",
                [closeOption("À tout à l'heure")],
              ),
            },
          ],
        );
      }
      // q1 est terminée
      if (q4 === "available") {
        return say(
          "Le sanctuaire du Grand Renard, de l'autre côté du pont, garde trois braseros éteints depuis des années. Avec un familier à tes côtés, tu pourrais les éveiller. Le feras-tu ?",
          [
            { label: "J'accepte : « L'éveil du sanctuaire »", primary: true, action: { type: "accept", quest: "q4" } },
            closeOption("Plus tard"),
          ],
        );
      }
      if (q4 === "active") {
        return say(
          "Traverse le pont et entre dans le sanctuaire. Quand tu es près d'un brasero, appelle ton familier (touche R ou bouton Familier) : son feu-follet l'éveillera.",
          [closeOption("J'y vais")],
        );
      }
      if (q4 === "ready") {
        return say(
          "Le sanctuaire chante ! Tu as éveillé le Bois du Grand Renard et ramené la lumière sur Vicus Kitsune.",
          [
            {
              label: "Terminer : « L'éveil du sanctuaire »",
              primary: true,
              action: { type: "turnin", quest: "q4" },
              next: node(
                "Le village est en paix, et ton nom sera gravé sur le parchemin. Reviens quand tu veux, l'aventure continue !",
                [closeOption("Avec joie")],
              ),
            },
          ],
        );
      }
      if (q3 !== "done") {
        return say(
          "Les lanternes brillent, le village revit. Si tu veux aider davantage, Tamako cherche quelqu'un pour un petit renardeau craintif.",
          [closeOption()],
        );
      }
      return say("Le village est en paix grâce à toi, jeune kitsune. Reviens quand tu veux !", [closeOption()]);
    }

    case "hana": {
      const q2 = state.quests.q2;
      if (q2 === "available") {
        return node(
          "Bonjour ! Il me faut quatre herbes-lune pour soigner les anciens du village. Elles poussent de l'autre côté du pont : près du bosquet de bambous et le long de la berge. Tu peux m'en rapporter ?",
          [
            { label: "J'accepte : « Le remède de Hana »", primary: true, action: { type: "accept", quest: "q2" } },
            closeOption("Plus tard"),
          ],
        );
      }
      if (q2 === "active") {
        return node(
          "Les herbes-lune ont une petite fleur pâle qui brille doucement. Cherche-les dans le Bois du Grand Renard, après le pont.",
          [closeOption("Je m'y mets")],
        );
      }
      if (q2 === "ready") {
        return node("Quatre belles herbes-lune ! Tu as l'œil d'une herboriste.", [
          {
            label: "Terminer : « Le remède de Hana »",
            primary: true,
            action: { type: "turnin", quest: "q2" },
            next: node("Merci beaucoup ! Prends ces kobans et quelques baies de renard pour tes futures rencontres.", [closeOption("De rien")]),
          },
        ]);
      }
      return node("Merci encore pour les herbes ! Les infusions embaument tout le village.", [closeOption()]);
    }

    case "kenta": {
      const q2Active = state.quests.q2 === "active";
      const q3Active = state.quests.q3 === "active";
      const bosquetConnu = Boolean(state.flags.reveal_bosquet);
      const hint = q3Active
        ? "On dit qu'un renardeau timide se cache près du grand terrier, au fond du bois. Les baies de renard le font craquer, crois-moi !"
        : q2Active
          ? "Si tu cherches les herbes-lune, elles poussent près des bambous, de l'autre côté du pont."
          : "On dit qu'un renardeau timide se cache dans la clairière, au fond du bois. Une bonne réserve de baies ne sera pas de trop.";
      const bosquetLine = bosquetConnu
        ? " Tu as déjà le bosquet de bambous sur ta vue."
        : " Tiens, j'ai marqué le bosquet de bambous sur ta vue : au nord-est, juste après le pont.";
      return node(
        "Bienvenue à mon étal ! J'ai des baies sucrées pour amadouer les familiers, et un collier à grelot qui rend leur pouvoir plus vif.",
        [
          { label: "Voir la boutique", primary: true, action: { type: "open_shop" } },
          {
            label: "Une rumeur ?",
            action: bosquetConnu ? undefined : { type: "reveal", zone: "bosquet" },
            next: node(hint + bosquetLine, [closeOption("Merci Kenta")]),
          },
          closeOption("Partir"),
        ],
      );
    }

    case "tamako": {
      const q3 = state.quests.q3;
      const animalerie = (primary = false): DialogOption => ({ label: "L'animalerie (échanger, vendre, pelage)", action: { type: "open_animalerie" }, primary });
      if (q3 === "locked") {
        return node(
          "Sois le bienvenu à l'animalerie ! Je m'occupe des familiers du village. Va d'abord aider l'Ancienne Sayuri : elle a bien besoin de toi.",
          [animalerie(), closeOption("Au revoir")],
        );
      }
      if (q3 === "available") {
        return node(
          "Un renardeau des brumes rôde près du grand terrier, dans le bois après le pont. Il est craintif : offre-lui trois baies de renard pour l'apprivoiser. Tu veux essayer ?",
          [
            { label: "J'accepte : « Le renardeau craintif »", primary: true, action: { type: "accept", quest: "q3" } },
            { label: "Plus tard" },
            animalerie(),
          ],
        );
      }
      if (q3 === "active") {
        return node(
          "Le renardeau aime les baies de renard : cueille-les sur les buissons du bois, ou achète-en chez Kenta. Une fois apprivoisé, il te suivra partout !",
          [animalerie(), closeOption("Compris")],
        );
      }
      if (q3 === "ready") {
        return node(
          "Il te suit déjà ? Magnifique ! Prends soin de lui. Ici, tu peux changer son pelage, échanger un familier actif contre un inactif, ou vendre un inactif.",
          [
            {
              label: "Terminer : « Le renardeau craintif »",
              primary: true,
              action: { type: "turnin", quest: "q3" },
              next: node("Merci de lui avoir offert un foyer ! Prends ces kobans. L'Ancienne Sayuri voulait te parler, je crois.", [closeOption("J'y vais")]),
            },
            animalerie(),
          ],
        );
      }
      return node("Ton familier est superbe ! Ici, tu peux changer son pelage, échanger un actif contre un inactif, ou vendre un inactif.", [
        animalerie(true),
        closeOption("Au revoir"),
      ]);
    }

    case "taro": {
      let text = "Tu as vu les lanternes ? Quand elles sont éteintes, même les renards baissent les oreilles !";
      if (state.quests.q1 === "active") {
        text = "J'ai vu une lanterne éteinte près de la maison de Hana, à l'ouest de la place !";
      } else if (state.quests.q1 === "done") {
        text = "Ouah, tu as rallumé toutes les lanternes ! Tu es un vrai sorcier kitsune.";
      }
      return node(text, [closeOption("À plus tard")]);
    }

    case "ren": {
      return node(
        "La rivière est basse aujourd'hui… Le pont mène au Bois du Grand Renard et au sanctuaire. Ne traverse jamais à la nage : l'eau est bien trop froide, même pour un kitsune.",
        [closeOption("Merci du conseil")],
      );
    }

    default:
      return node("…", [closeOption()]);
  }
}

/** Texte d'aide pour un PNJ (affiche dans l'invite d'interaction). */
export function npcHasQuestMarker(npcId: string, state: GameState): "quest" | "turnin" | null {
  for (const id of Object.keys(QUESTS) as QuestId[]) {
    const def = QUESTS[id];
    if (def.giver !== npcId) continue;
    if (state.quests[id] === "available") return "quest";
    if (state.quests[id] === "ready") return "turnin";
  }
  return null;
}

export function shopLines(state: GameState): { name: string; price: number; desc: string; kind: "baie" | "grelot"; owned?: boolean; disabled?: boolean; disabledReason?: string }[] {
  return [
    {
      name: "Baie de renard",
      price: SHOP_BAIE_PRICE,
      desc: "Amadoue les familiers sauvages. Vous en avez " + itemCount(state, "baie") + ".",
      kind: "baie",
    },
    {
      name: "Collier à grelot",
      price: SHOP_BELL_PRICE,
      desc: "Équipe votre familier : son pouvoir se recharge plus vite.",
      kind: "grelot",
      owned: state.bellOwned,
      disabled: state.bellOwned,
      disabledReason: "Déjà possédé",
    },
  ];
}
