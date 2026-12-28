import {
  QUESTS,
  SHOP_BAIE_PRICE,
  SHOP_BELL_PRICE,
  activeStepQuestForNpc,
  currentQuestStep,
  itemCount,
  type GameState,
  type QuestId,
  type ShopId,
} from "./state";
import { REVEAL_ZONES, type RevealZoneId } from "./exploration";

/** Dialogues des habitants (arbre simple, actions interpretrees par le controleur). */

export type DialogAction =
  | { type: "accept"; quest: QuestId }
  | { type: "turnin"; quest: QuestId }
  /** Franchit l'etape de dialogue `step` d'une quete a etapes (objets remis au PNJ). */
  | { type: "story"; quest: QuestId; step: number }
  | { type: "open_shop"; shop?: ShopId }
  | { type: "open_animalerie" }
  | { type: "reveal"; zone: RevealZoneId }
  | { type: "forge_bell" }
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

  /** Etape de dialogue courante qui attend ce PNJ (quete a etapes), s'il y en a une. */
  const activeStep = activeStepQuestForNpc(state, npcId);
  const storyAction = (quest: QuestId, step: number): DialogAction => ({ type: "story", quest, step });

  /**
   * Enigme a choix multiples : bonne reponse -> action de quete et felicitations ;
   * mauvaise reponse -> indice puis « Réessayer » (retour immediat a la meme enigme).
   */
  const riddle = (
    text: string,
    choices: string[],
    correct: number,
    hint: string,
    successText: string,
    action: DialogAction,
  ): DialogNode => {
    const success = node(successText, [closeOption("D'accord")]);
    let retry: DialogNode | null = null;
    const riddleNode: DialogNode = node(text, []);
    retry = node(hint, [
      { label: "Réessayer", primary: true, next: riddleNode },
      closeOption("Plus tard"),
    ]);
    riddleNode.options = choices.map((label, i) =>
      i === correct
        ? { label, primary: true, action, next: success }
        : { label, next: retry ?? closeOption("Plus tard") },
    );
    return riddleNode;
  };

  /** Rappel texte de l'etape en cours pour une quete a etapes active. */
  const stepHint = (quest: QuestId): string => currentQuestStep(state, quest)?.step.text ?? "";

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
                "Le sanctuaire est éveillé, et d'autres horizons s'ouvrent : le verger à l'ouest, le bocage à l'est, la colline aux carillons et les sources du Grand Renard. Nos amis Yuzu, Tetsu, Nao, Aki et Haru sauront te guider !",
                [closeOption("Avec joie")],
              ),
            },
          ],
        );
      }
      // --- Nouvelle chaine (q11 a q16) : Sayuri donne q11, q15 et q16 ---
      const q11 = state.quests.q11;
      const q15 = state.quests.q15;
      const q16 = state.quests.q16;
      if (q11 === "available") {
        return say(
          "Le village de Yukimura, au nord des sources, m'a envoyé des nouvelles… J'ai une lettre à faire porter à l'Ancienne Yukino. Prends le sentier des sources, puis passe le grand torii de Yukimura. Accepteras-tu ?",
          [
            { label: "J'accepte : « La lettre pour Yukimura »", primary: true, action: { type: "accept", quest: "q11" } },
            closeOption("Plus tard"),
          ],
        );
      }
      if (q11 === "active") {
        return say(`Pour la lettre pour Yukimura : ${stepHint("q11")}.`, [closeOption("J'y vais")]);
      }
      if (q11 === "ready") {
        return say(
          "Te voilà de retour des villages du nord et de l'est ! Les cristaux de givre de Yukimura sont entre de bonnes mains.",
          [
            {
              label: "Terminer : « La lettre pour Yukimura »",
              primary: true,
              action: { type: "turnin", quest: "q11" },
              next: node(
                "Prends ces kobans. J'ai reçu une réponse de Yukino : elle a un sablier de givre à confier à l'Ancienne Hoshi, à Akatsuki. Retourne la voir à Yukimura !",
                [closeOption("J'y vais")],
              ),
            },
          ],
        );
      }
      if (q15 === "available") {
        return say(
          "Les tambours de Yukimura et d'Akatsuki sont prêts, et le Grand Renard veille. Prépare la fête avec moi : fais vibrer les tambours des deux villages, puis allume la grande lanterne de la place. Tu veux bien ?",
          [
            { label: "J'accepte : « La fête des lanternes »", primary: true, action: { type: "accept", quest: "q15" } },
            closeOption("Plus tard"),
          ],
        );
      }
      if (q15 === "active") {
        return say(`Pour la fête des lanternes : ${stepHint("q15")}.`, [closeOption("J'y vais")]);
      }
      if (q15 === "ready") {
        return say(
          "La grande lanterne brille déjà comme un petit soleil ! La fête peut commencer.",
          [
            {
              label: "Terminer : « La fête des lanternes »",
              primary: true,
              action: { type: "turnin", quest: "q15" },
              next: node(
                "Prends ces kobans. Il reste un dernier vœu à confier au Grand Renard : montre le cristal de givre aux deux Anciennes, fais vibrer les tambours du sanctuaire et allume la lanterne du vœu. Je te confie ce dernier secret.",
                [closeOption("Avec joie")],
              ),
            },
          ],
        );
      }
      if (q16 === "available") {
        return say(
          "Le grand moment est venu : le vœu du Grand Renard. Présente le cristal de givre à Yukino et à Hoshi, fais vibrer les deux tambours du sanctuaire avec la Mélodie du tambour, puis allume la lanterne du vœu près du sanctuaire avec la Lueur d'aurore. Acceptes-tu ?",
          [
            { label: "J'accepte : « Le vœu du Grand Renard »", primary: true, action: { type: "accept", quest: "q16" } },
            closeOption("Plus tard"),
          ],
        );
      }
      if (q16 === "active") {
        return say(`Pour le vœu du Grand Renard : ${stepHint("q16")}.`, [closeOption("J'y vais")]);
      }
      if (q16 === "ready") {
        return say(
          "Le Grand Renard a entendu ton vœu… Le pays tout entier brille de sa lumière. Tu as ramené la paix et la joie à Vicus Kitsune, à Yukimura et à Akatsuki.",
          [
            {
              label: "Terminer : « Le vœu du Grand Renard »",
              primary: true,
              action: { type: "turnin", quest: "q16" },
              next: node(
                "Merci, jeune kitsune. Grâce à toi, les villages sont réunis et la fête durera longtemps. Prends ces kobans : ils ne suffiront jamais à te remercier.",
                [closeOption("Merci l'Ancienne Sayuri")],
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
      return say(
        "Le village est en paix grâce à toi, jeune kitsune. Explore le verger à l'ouest, le bocage à l'est, la colline aux carillons et les sources : nos amis ont encore besoin de toi !",
        [closeOption()],
      );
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
        "Bienvenue à mon étal ! J'ai des baies sucrées pour amadouer les familiers, un collier à grelot qui rend leur pouvoir plus vif, et des vêtements à essayer avant d'acheter.",
        [
          { label: "Voir la boutique", primary: true, action: { type: "open_shop", shop: "kenta" } },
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
      // q3 terminee : le hibou-lanterne (nouvelle quete q9) puis l'animalerie
      const q9 = state.quests.q9;
      if (q9 === "available") {
        return node(
          "Ton familier est superbe ! Dis, un hibou-lanterne s'est posé sur une souche, près du sanctuaire, de l'autre côté du pont. Il est timide : offre-lui deux baies de renard pour l'apprivoiser. Tu veux essayer ?",
          [
            { label: "J'accepte : « Le hibou-lanterne »", primary: true, action: { type: "accept", quest: "q9" } },
            { label: "Plus tard" },
            animalerie(),
          ],
        );
      }
      if (q9 === "active") {
        return node(
          "Le hibou-lanterne t'attend sur sa souche, près du sanctuaire. Offre-lui deux baies de renard : il finira par te suivre et volera à tes côtés.",
          [animalerie(), closeOption("Compris")],
        );
      }
      if (q9 === "ready") {
        return node(
          "Il te suit déjà ? Magnifique ! Le hibou-lanterne est un compagnon fidèle.",
          [
            {
              label: "Terminer : « Le hibou-lanterne »",
              primary: true,
              action: { type: "turnin", quest: "q9" },
              next: node("Merci de veiller sur lui ! Prends ces kobans et quelques baies. Si tu veux changer son pelage, l'animalerie est ouverte.", [closeOption("Avec joie")]),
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
        text = "Ouah, tu as rallumé toutes les lanternes ! Tu es un vrai sorcier kitsune. Tu as vu la colline aux carillons, à l'est du bois ?";
      }
      return node(text, [closeOption("À plus tard")]);
    }

    case "ren": {
      return node(
        "La rivière est basse aujourd'hui… Le pont mène au Bois du Grand Renard et au sanctuaire. Tout au fond du bois, entre deux rochers, le sentier descend vers les sources. Et à l'est du village, passe voir Tetsu à la forge !",
        [closeOption("Merci du conseil")],
      );
    }

    // --- Salon de thé du verger (ouest) : Yuzu ---
    case "yuzu": {
      if (activeStep && activeStep.id === "q14") {
        return riddle(
          "Le Tambour d'or ? Hmmm… Les anciens disent qu'on le garde à l'ombre du grand arbre où veillent les braseros. Sauras-tu me dire où il se trouve ?",
          ["Au sanctuaire du Grand Renard", "Au milieu du verger", "Sur la place de Vicus Kitsune"],
          0,
          "Indice : les braseros veillent au sanctuaire du Grand Renard, de l'autre côté du pont, dans le bois.",
          "Exact ! Le grand arbre du sanctuaire garde le Tambour d'or. Va demander à Tetsu, le forgeron du bocage : il connaît cet arbre par cœur.",
          storyAction("q14", activeStep.index),
        );
      }
      const q5 = state.quests.q5;
      if (q5 === "available") {
        return node(
          "Bienvenue au salon de thé du verger ! Pour préparer ma spécialité, il me faut quatre jeunes feuilles de thé. Elles poussent sur les théiers tout autour du salon et près de la serre. Tu veux bien m'en cueillir quatre ?",
          [
            { label: "J'accepte : « Le thé des vergers »", primary: true, action: { type: "accept", quest: "q5" } },
            closeOption("Plus tard"),
          ],
        );
      }
      if (q5 === "active") {
        return node(
          "Les théiers sont dans le verger, autour du salon et près de la serre de Kenji. Approche-toi d'un théier et cueille ses jeunes feuilles : elles sont toutes tendres.",
          [closeOption("Je m'y mets")],
        );
      }
      if (q5 === "ready") {
        return node("Quatre feuilles bien tendres ! Le thé va embaumer tout le verger.", [
          {
            label: "Terminer : « Le thé des vergers »",
            primary: true,
            action: { type: "turnin", quest: "q5" },
            next: node("Merci ! Prends ces kobans et une baie de renard pour tes amis les familiers.", [closeOption("De rien")]),
          },
        ]);
      }
      return node(
        "Le thé du verger est prêt ! Reviens le goûter quand tu veux. Si tu croises Kenji près de la serre, il connaît tous les sentiers du verger.",
        [closeOption("À bientôt")],
      );
    }

    // --- Jardiniers des vergers (ouest) : Kenji ---
    case "kenji": {
      const q5 = state.quests.q5;
      const sourcesConnu = Boolean(state.flags.reveal_sources);
      const revealSources: DialogOption = {
        label: "Le sentier des sources ?",
        action: sourcesConnu ? undefined : { type: "reveal", zone: "sources" },
        next: node(
          sourcesConnu
            ? "Les sources du Grand Renard sont au fond du bois, après le carrefour. Tu les as déjà sur ta vue."
            : "Au fond du bois, après le carrefour, un sentier passe entre deux grands rochers : c'est le chemin des sources du Grand Renard. Je t'ai marqué l'endroit sur ta vue.",
          [closeOption("Merci Kenji")],
        ),
      };
      const text =
        q5 === "active"
          ? "Les théiers du salon de Yuzu ? Ils aiment l'eau claire et la lumière douce. Les feuilles les plus tendres sont autour du salon et près de la serre."
          : q5 === "done"
            ? "Le verger est généreux cette année ! Les théiers repoussent vite, Yuzu ne manquera jamais de feuilles."
            : "Le verger est calme aujourd'hui. Yuzu, au salon de thé, cherche des mains agiles pour ses jeunes feuilles.";
      return node(text, [revealSources, closeOption("Au revoir")]);
    }

    // --- Éclaireuse du bocage (est) : Nao ---
    case "nao": {
      const q8 = state.quests.q8;
      const sourcesConnu = Boolean(state.flags.reveal_sources);
      const collineConnu = Boolean(state.flags.reveal_colline);
      const revealSources: DialogOption = {
        label: "Où sont les sources ?",
        action: sourcesConnu ? undefined : { type: "reveal", zone: "sources" },
        next: node(
          sourcesConnu
            ? "Les sources du Grand Renard sont au fond du bois, tout droit après le carrefour. Tu les as déjà sur ta vue."
            : "Les sources du Grand Renard se cachent au fond du bois, tout droit après le carrefour, entre deux grands rochers. Je t'ai marqué l'endroit sur ta vue.",
          [closeOption("Merci Nao")],
        ),
      };
      const revealColline: DialogOption = {
        label: "Et la colline aux carillons ?",
        action: collineConnu ? undefined : { type: "reveal", zone: "colline" },
        next: node(
          collineConnu
            ? "La colline aux carillons est au bout du sentier du bosquet de bambous, à l'est du bois. Tu l'as déjà sur ta vue."
            : "Au carrefour du bois, prends le sentier du bosquet de bambous vers l'est : il grimpe jusqu'à la colline aux carillons. Je t'ai marqué l'endroit sur ta vue.",
          [closeOption("Merci Nao")],
        ),
      };
      if (q8 === "available") {
        return node(
          "Je suis Nao, l'éclaireuse du village. Deux endroits restent cachés dans la brume : les sources du Grand Renard, au fond du bois, et la colline aux carillons, à l'est du bois. Je peux les marquer sur ta vue. Et si tu croises une nappe de brume, souffle dessus avec le Souffle (touche G) ! Tu veux m'aider à éclaircir les chemins ?",
          [
            { label: "J'accepte : « Le grand brouillard »", primary: true, action: { type: "accept", quest: "q8" } },
            revealSources,
            revealColline,
            closeOption("Plus tard"),
          ],
        );
      }
      if (q8 === "active") {
        return node(
          "Les nappes de brume flottent sur les chemins : une à l'entrée des sources, une sur le sentier de la colline, une autre près de l'étang des sources. Approche-toi et lance le Souffle (touche G ou bouton Souffle).",
          [revealSources, revealColline, closeOption("J'y vais")],
        );
      }
      if (q8 === "ready") {
        return node("La brume s'est levée ! On y voit clair jusqu'aux sources maintenant.", [
          {
            label: "Terminer : « Le grand brouillard »",
            primary: true,
            action: { type: "turnin", quest: "q8" },
            next: node("Merci ! Grâce à toi, les chemins sont sûrs. Prends ces kobans.", [closeOption("Avec plaisir")]),
          },
        ]);
      }
      return node(
        q8 === "done"
          ? "Les chemins sont clairs comme au premier matin ! Les sources et la colline n'ont plus de secrets pour toi."
          : "Je suis Nao, l'éclaireuse. Le bocage de l'est est calme, et la colline aux carillons n'attend que de bons marcheurs.",
        [revealSources, revealColline, closeOption("À bientôt")],
      );
    }

    // --- Forgeron du bocage (est) : Tetsu ---
    case "tetsu": {
      if (activeStep && activeStep.id === "q14") {
        return riddle(
          "Le grand arbre du sanctuaire ? Tout le monde le connaît ici : les anciens l'appellent l'arbre sacré. Mais dis-moi, quel arbre veille sur le sanctuaire ?",
          ["L'arbre sacré", "Un théier du verger", "Un bambou du bosquet"],
          0,
          "Indice : c'est l'arbre sacré, celui qui pousse au milieu du sanctuaire du Grand Renard.",
          "C'est bien l'arbre sacré ! Haru, sur la colline aux carillons, sait où son feuillage cache le tambour. Va la voir.",
          storyAction("q14", activeStep.index),
        );
      }
      const collineConnu = Boolean(state.flags.reveal_colline);
      const forgeOption: DialogOption | null = state.bellOwned
        ? null
        : {
            label: "Forger un collier à grelot (2 baies)",
            primary: true,
            action: { type: "forge_bell" },
          };
      const revealColline: DialogOption = {
        label: "La colline aux carillons ?",
        action: collineConnu ? undefined : { type: "reveal", zone: "colline" },
        next: node(
          collineConnu
            ? "La colline aux carillons est au bout du sentier du bosquet de bambous, à l'est du bois. Tu l'as déjà sur ta vue."
            : "La colline aux carillons ? Prends le sentier du bosquet de bambous, au carrefour du bois. Je t'ai marqué l'endroit sur ta vue.",
          [closeOption("Merci Tetsu")],
        ),
      };
      const text = state.bellOwned
        ? "Ton familier porte déjà un collier à grelot : il carillonne quand il court ! La forge est prête pour d'autres commandes."
        : "Bienvenue à la forge ! Je fabrique des grelots pour les familiers. Avec deux baies de renard, je peux te forger un collier à grelot : le pouvoir de ton familier se rechargera plus vite.";
      const options: DialogOption[] = [];
      if (forgeOption) options.push(forgeOption);
      options.push(revealColline, closeOption("Au revoir"));
      return node(text, options);
    }

    // --- Sources du Grand Renard (fond du bois) : Aki ---
    case "aki": {
      const q7 = state.quests.q7;
      const q10 = state.quests.q10;
      if (q7 === "available") {
        return node(
          "Je suis Aki, la gardienne des sources. Depuis la grande tempête, les fleurs de lune restent fermées. La Lueur (touche H ou bouton Lueur) peut les faire éclore. Tu veux essayer ?",
          [
            { label: "J'accepte : « Les fleurs de lune »", primary: true, action: { type: "accept", quest: "q7" } },
            closeOption("Plus tard"),
          ],
        );
      }
      if (q7 === "active") {
        return node(
          "Les fleurs de lune poussent près de l'étang et sous les grands arbres, autour des sources. Approche-toi de l'une d'elles et lance la Lueur (touche H ou bouton Lueur).",
          [closeOption("Je m'y mets")],
        );
      }
      if (q7 === "ready") {
        return node("Les fleurs de lune brillent comme des petites lunes ! Les sources retrouvent leur magie.", [
          {
            label: "Terminer : « Les fleurs de lune »",
            primary: true,
            action: { type: "turnin", quest: "q7" },
            next: node("Merci, jeune kitsune. Prends ces kobans et deux herbes-lune pour Hana.", [closeOption("Avec plaisir")]),
          },
        ]);
      }
      if (q10 === "available") {
        return node(
          "Maintenant que les fleurs brillent, il reste les trois lanternes des sources, éteintes elles aussi. Le Feu-follet (touche F ou bouton Feu-follet) peut les rallumer. Tu t'en occupes ?",
          [
            { label: "J'accepte : « Les lanternes des sources »", primary: true, action: { type: "accept", quest: "q10" } },
            closeOption("Plus tard"),
          ],
        );
      }
      if (q10 === "active") {
        return node(
          "Les lanternes des sources bordent le sentier autour de l'étang. Approche-toi de l'une d'elles et lance ton Feu-follet (touche F ou bouton Feu-follet).",
          [closeOption("J'y vais")],
        );
      }
      if (q10 === "ready") {
        return node("Les sources chantent de nouveau ! Le Grand Renard veille sur nous.", [
          {
            label: "Terminer : « Les lanternes des sources »",
            primary: true,
            action: { type: "turnin", quest: "q10" },
            next: node("Tu as ramené la lumière aux sources. Reçois ces kobans, tu les as bien mérités.", [closeOption("Merci Aki")]),
          },
        ]);
      }
      return node(
        q7 === "done" && q10 === "done"
          ? "Les sources étincellent grâce à toi. Reste écouter leur chant quand tu veux, jeune kitsune."
          : "Les sources du Grand Renard apaisent ceux qui s'y arrêtent. Reviens quand tu veux.",
        [closeOption("À bientôt")],
      );
    }

    // --- Colline aux carillons (est du bois) : Haru ---
    case "haru": {
      if (activeStep && activeStep.id === "q14") {
        return riddle(
          "Le Tambour d'or ? Le vent m'a chuchoté qu'il dort dans une cachette de feuillage, tout au pied de l'arbre sacré, près du sanctuaire. Où faut-il le chercher ?",
          ["Dans une cachette de feuillage, au pied de l'arbre sacré", "Sous les carillons de la colline", "Dans le puits du village"],
          0,
          "Indice : une cachette de feuillage, tout au pied de l'arbre sacré, près du sanctuaire. Approche-toi et utilise le Flair de ton familier (touche R).",
          "Oui ! Une cachette de feuillage au pied de l'arbre sacré. Approche-toi avec ton familier et appuie sur R (Flair) pour la fouiller.",
          storyAction("q14", activeStep.index),
        );
      }
      const q6 = state.quests.q6;
      if (q6 === "available") {
        return node(
          "Je m'occupe des carillons de la colline. Le vent ne les fait plus chanter : il faut le Souffle d'un kitsune (touche G ou bouton Souffle). Tu veux faire chanter les trois carillons ?",
          [
            { label: "J'accepte : « Le chant des carillons »", primary: true, action: { type: "accept", quest: "q6" } },
            closeOption("Plus tard"),
          ],
        );
      }
      if (q6 === "active") {
        return node(
          "Les carillons sont plantés sur la colline : près du sentier, au milieu de la pente et vers le sommet. Approche-toi et lance le Souffle (touche G ou bouton Souffle).",
          [closeOption("Je m'y mets")],
        );
      }
      if (q6 === "ready") {
        return node("On les entend jusqu'à la vallée ! Tu as fait chanter la colline.", [
          {
            label: "Terminer : « Le chant des carillons »",
            primary: true,
            action: { type: "turnin", quest: "q6" },
            next: node("Merci ! Prends ces kobans. Si tu passes au verger, demande à Yuzu son thé : il est fameux.", [closeOption("Avec plaisir")]),
          },
        ]);
      }
      return node(
        q6 === "done"
          ? "Les carillons chantent à chaque souffle de vent. C'est la plus belle musique de la colline !"
          : "La colline aux carillons est un bel endroit pour observer le bois. Les carillons attendent leur premier souffle.",
        [closeOption("À bientôt")],
      );
    }

    // --- Yukimura (nord, au-dela des sources) : Ancienne Yukino ---
    case "yukino": {
      const q11 = state.quests.q11;
      const q12 = state.quests.q12;
      if (activeStep && activeStep.id === "q11") {
        return node("Une lettre de Sayuri ? Vite, donne-la-moi, je t'en prie.", [
          {
            label: "Remettre la lettre pour Yukimura",
            primary: true,
            action: storyAction("q11", activeStep.index),
            next: node(
              "Merci ! Sayuri m'écrit que les lanternes de Vicus brillent de nouveau. Ici, les cristaux de givre ont perdu leur éclat : approche-toi de l'un d'eux et lance le Souffle de givre (touche T ou bouton Souffle de givre) pour les glacer.",
              [closeOption("J'y vais")],
            ),
          },
        ]);
      }
      if (activeStep && activeStep.id === "q16") {
        return node("Montre-moi ce cristal de givre… Il brille encore de la lumière des sources.", [
          {
            label: "Montrer le cristal de givre",
            primary: true,
            action: storyAction("q16", activeStep.index),
            next: node("Emporte-le maintenant jusqu'à Akatsuki : l'Ancienne Hoshi doit le voir elle aussi.", [closeOption("J'y vais")]),
          },
        ]);
      }
      if (q11 === "locked" || q11 === "available") {
        return node(
          "Bienvenue à Yukimura, le village de la neige, au nord des sources. L'Ancienne Sayuri, de Vicus Kitsune, devait m'envoyer une lettre… Si tu la vois, dis-lui que je l'attends.",
          [closeOption("Je lui dirai")],
        );
      }
      if (q11 === "active") {
        return node(`Pour la lettre pour Yukimura : ${stepHint("q11")}.`, [closeOption("Compris")]);
      }
      if (q11 === "ready") {
        return node("Le cristal de givre est prêt ? Retourne vite voir l'Ancienne Sayuri à Vicus Kitsune, elle t'attend.", [closeOption("J'y vais")]);
      }
      if (q12 === "available") {
        return node(
          "Merci d'avoir porté ma lettre. J'ai un service à te demander : ce sablier de givre doit parvenir à l'Ancienne Hoshi, à Akatsuki, à l'est de la colline aux carillons. Là-bas, les miroirs d'aurore se sont assoupis et les tambours attendent la fête. Tu t'en charges ?",
          [
            { label: "J'accepte : « Le sablier de givre »", primary: true, action: { type: "accept", quest: "q12" } },
            closeOption("Plus tard"),
          ],
        );
      }
      if (q12 === "active") {
        return node(`Pour le sablier de givre : ${stepHint("q12")}.`, [closeOption("Compris")]);
      }
      if (q12 === "ready") {
        return node(
          "Tu as retrouvé la graine d'aurore ! Hoshi saura quoi en faire : elle prépare les lanternes célestes d'Akatsuki.",
          [
            {
              label: "Terminer : « Le sablier de givre »",
              primary: true,
              action: { type: "turnin", quest: "q12" },
              next: node("Prends ces kobans et ces baies. L'Ancienne Hoshi, à Akatsuki, avait encore besoin de toi : retourne la voir.", [closeOption("J'y vais")]),
            },
          ],
        );
      }
      return node(
        "Le village de Yukimura te dit merci, jeune kitsune. Les cristaux de givre brillent et les lanternes célestes décorent le ciel.",
        [closeOption("Au revoir")],
      );
    }

    // --- Yukimura : Tsuru, couturiere et marchande ---
    case "tsuru": {
      if (activeStep && activeStep.id === "q11") {
        return node("Oh, un cristal de givre ! Je sais quoi en faire : une lanterne de fête comme celles d'Akatsuki. Tu me le confies ?", [
          {
            label: "Donner le cristal de givre",
            primary: true,
            action: storyAction("q11", activeStep.index),
            next: node("Merci ! Porte le cristal restant à l'Ancienne Sayuri, à Vicus Kitsune : elle t'attend.", [closeOption("J'y vais")]),
          },
        ]);
      }
      return node(
        "Bienvenue à l'échoppe de Tsuru ! J'ai des vêtements chauds pour l'hiver de Yukimura, et des baies de renard pour tes familiers.",
        [
          { label: "Voir la boutique", primary: true, action: { type: "open_shop", shop: "tsuru" } },
          closeOption("Partir"),
        ],
      );
    }

    // --- Yukimura : Tobio, petit tambourinaire (quete q14) ---
    case "tobio": {
      const q14 = state.quests.q14;
      if (q14 === "available") {
        return node(
          "Tu sais quoi ? Le Tambour d'or de la fête a disparu ! Personne ne sait où il est caché. Yuzu, Tetsu et Haru ont chacun une énigme à raconter… Tu m'aiderais à le retrouver ?",
          [
            { label: "J'accepte : « Le Tambour d'or »", primary: true, action: { type: "accept", quest: "q14" } },
            closeOption("Plus tard"),
          ],
        );
      }
      if (q14 === "active") {
        return node(`Pour retrouver le Tambour d'or : ${stepHint("q14")}.`, [closeOption("Je m'y mets")]);
      }
      if (q14 === "ready") {
        return node("Tu l'as retrouvé ! Le Tambour d'or ! Il pourra résonner pour la fête !", [
          {
            label: "Terminer : « Le Tambour d'or »",
            primary: true,
            action: { type: "turnin", quest: "q14" },
            next: node("Merci mille fois ! Prends ces kobans et ces baies. L'Ancienne Sayuri voulait te parler pour la fête, je crois !", [closeOption("Avec joie")]),
          },
        ]);
      }
      return node(
        q14 === "done"
          ? "Le Tambour d'or est prêt pour la fête ! J'apprends un nouveau rythme."
          : "Quand la fête approchera, j'aurai besoin de toi pour retrouver le Tambour d'or de Yukimura.",
        [closeOption("À bientôt")],
      );
    }

    // --- Akatsuki (est, au-dela de la colline) : Ancienne Hoshi ---
    case "hoshi": {
      const q12 = state.quests.q12;
      const q13 = state.quests.q13;
      if (activeStep && activeStep.id === "q12") {
        if (activeStep.index === 0) {
          return node("Un sablier de givre envoyé par Yukino ! Il est encore froid comme la neige de là-bas. Merci, jeune kitsune.", [
            {
              label: "Remettre le sablier à Hoshi",
              primary: true,
              action: storyAction("q12", activeStep.index),
              next: node(
                "Ici, les miroirs d'aurore d'Akatsuki se sont assoupis. L'Éclat de miroir (touche Y ou bouton Éclat de miroir) peut les réveiller : approche-toi de l'un d'eux et lance-le.",
                [closeOption("J'y vais")],
              ),
            },
          ]);
        }
        return riddle(
          "Tu as réveillé tous les miroirs ! Pour te remercier, je vais te confier un secret : la graine d'aurore qui manque à nos lanternes est cachée près de la vieille lanterne, à l'est d'Akatsuki. Où dois-tu la chercher ?",
          ["Près de la vieille lanterne, à l'est d'Akatsuki", "Sous les carillons de la colline", "Au fond du verger de l'ouest"],
          0,
          "Indice : près de la vieille lanterne, à l'est d'Akatsuki. Approche-toi de la cachette et utilise le Flair de ton familier (touche R).",
          "C'est exact ! Va fouiller cette cachette avec le Flair de ton familier (touche R) : la graine d'aurore t'y attend.",
          storyAction("q12", activeStep.index),
        );
      }
      if (activeStep && activeStep.id === "q16") {
        return node("Ce cristal de givre… Il porte la lumière des sources et des neiges de Yukimura.", [
          {
            label: "Montrer le cristal de givre",
            primary: true,
            action: storyAction("q16", activeStep.index),
            next: node("Le Grand Renard sera touché de ce présent. Retourne au sanctuaire avec le cristal.", [closeOption("J'y vais")]),
          },
        ]);
      }
      if (q13 === "available") {
        return node(
          "Grâce à toi, la graine d'aurore est sauvée ! Avec elle et deux feuilles de thé du verger, Sumire, notre marchande, fabriquera des lanternes célestes. Il faudra ensuite les allumer au-dessus d'Akatsuki et de Yukimura avec la Lueur d'aurore (touche U). Tu veux m'aider ?",
          [
            { label: "J'accepte : « Les lanternes célestes »", primary: true, action: { type: "accept", quest: "q13" } },
            closeOption("Plus tard"),
          ],
        );
      }
      if (q13 === "active") {
        return node(`Pour les lanternes célestes : ${stepHint("q13")}.`, [closeOption("J'y vais")]);
      }
      if (q13 === "ready") {
        return node("Les lanternes célestes brillent au-dessus d'Akatsuki et de Yukimura ! Le ciel est une fête.", [
          {
            label: "Terminer : « Les lanternes célestes »",
            primary: true,
            action: { type: "turnin", quest: "q13" },
            next: node("Prends ces kobans et ces baies. Le petit Tobio, à Yukimura, cherche quelqu'un pour le Tambour d'or : va le voir !", [closeOption("J'y vais")]),
          },
        ]);
      }
      return node(
        q12 === "done"
          ? "Akatsuki t'accueille, jeune kitsune. Nos lanternes célestes et nos tambours attendent la fête."
          : "Akatsuki, le village de l'aurore, se dresse près de la colline aux carillons. L'Ancienne Hoshi garde ses miroirs et ses lanternes.",
        [closeOption("Au revoir")],
      );
    }

    // --- Akatsuki : Sumire, marchande d'etoffes ---
    case "sumire": {
      if (activeStep && activeStep.id === "q13") {
        const hasGraine = itemCount(state, "graine") >= 1;
        const hasThe = itemCount(state, "the") >= 2;
        if (hasGraine && hasThe) {
          return node("Une graine d'aurore et deux feuilles de thé ! Parfait : je vais en faire des lanternes célestes qui brilleront toute la nuit.", [
            {
              label: "Confier la graine et le thé",
              primary: true,
              action: storyAction("q13", activeStep.index),
              next: node("Voilà ! Allume les trois lanternes célestes d'Akatsuki puis les deux de Yukimura avec la Lueur d'aurore (touche U).", [closeOption("J'y vais")]),
            },
          ]);
        }
        const missing = !hasGraine
          ? "Il me manque la graine d'aurore : fouille la cachette près de la vieille lanterne avec le Flair de ton familier (touche R)."
          : "Il me manque encore deux feuilles de thé : cueille-les sur les théiers du verger, à l'ouest de Vicus Kitsune.";
        return node(`Pour les lanternes célestes : ${stepHint("q13")}. ${missing}`, [closeOption("J'y vais")]);
      }
      return node(
        "Bienvenue chez Sumire ! J'ai des étoffes et des parures d'aurore à essayer : chapeau de fête, éventail et kimono d'Akatsuki.",
        [
          { label: "Voir la boutique", primary: true, action: { type: "open_shop", shop: "sumire" } },
          closeOption("Partir"),
        ],
      );
    }

    // --- Akatsuki : Riku, apprenti musicien ---
    case "riku": {
      return node(
        "Ici, c'est Akatsuki ! L'Ancienne Hoshi garde les miroirs d'aurore, près du grand torii. Quand les tambours résonneront, toute la colline les entendra !",
        [closeOption("Merci Riku")],
      );
    }

    default:
      return node("…", [closeOption()]);
  }
}

/** Marqueur de quete au-dessus d'un PNJ : quete a accepter, a rendre, ou etape a lui remettre. */
export function npcHasQuestMarker(npcId: string, state: GameState): "quest" | "turnin" | null {
  for (const id of Object.keys(QUESTS) as QuestId[]) {
    const def = QUESTS[id];
    if (def.giver !== npcId) continue;
    if (state.quests[id] === "available") return "quest";
    if (state.quests[id] === "ready") return "turnin";
  }
  if (activeStepQuestForNpc(state, npcId)) return "turnin";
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
