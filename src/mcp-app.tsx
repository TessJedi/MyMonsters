// =============================================================================
// FICHIER .tsx = TypeScript + JSX
// -----------------------------------------------------------------------------
// .ts  = TypeScript (JavaScript typé)
// .tsx = TypeScript + JSX (syntaxe permettant d'écrire du HTML dans le code)
// JSX est compilé en appels React.createElement(...). C'est ce qui permet
// d'écrire <div>Hello</div> directement dans une fonction.
// =============================================================================


// -----------------------------------------------------------------------------
// IMPORTS
// -----------------------------------------------------------------------------
// `import type { ... }` : importe UNIQUEMENT des types TypeScript.
// Ces imports disparaissent à la compilation (zéro coût à l'exécution).
// On les utilise pour les `interface`, `type`, et signatures.
import type { App, McpUiHostContext } from "@modelcontextprotocol/ext-apps";

// `import { ... }` (sans `type`) : importe de vraies valeurs JavaScript
// (fonctions, classes, constantes) qui existent à l'exécution.
import { applyDocumentTheme, applyHostStyleVariables, applyHostFonts } from "@modelcontextprotocol/ext-apps";
import { useApp } from "@modelcontextprotocol/ext-apps/react";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

// Hooks React : fonctions spéciales qui ajoutent un "état" ou des "effets" à un composant.
// - useState  : stocke une valeur qui survit aux re-rendus du composant
// - useEffect : exécute du code en réaction à un changement de valeur
// - useCallback : mémorise une fonction pour qu'elle ne soit pas recréée à chaque rendu
// - StrictMode : composant qui aide à détecter les bugs en mode dev
import { StrictMode, useCallback, useEffect, useState } from "react";

// `createRoot` est l'API moderne (React 18+) pour monter une app React dans le DOM.
import { createRoot } from "react-dom/client";

// Import d'un fichier CSS : Vite/webpack injecte automatiquement les styles
// dans la page. La variable importée est typiquement vide ; c'est l'effet de
// bord (injection CSS) qui compte.
import "./mcp-app.css";


// -----------------------------------------------------------------------------
// INTERFACES TYPESCRIPT
// -----------------------------------------------------------------------------
// Une `interface` décrit la FORME (shape) d'un objet : quels champs il a
// et de quel type. C'est purement statique : ça aide l'éditeur et le
// compilateur, mais n'existe plus à l'exécution.
//
// Exemple : un objet `MonsterEntry` doit avoir `id` (nombre) et `name` (string).
interface MonsterEntry {
  id: number;
  name: string;
}

interface MonstersData {
  monsters: MonsterEntry[]; // `Type[]` = tableau de ce type
  logo: string;
}

interface MonsterStats {
  type: string;
  color: string;
  height: string;
  weight: string;
}

interface MonsterDetailData {
  name: string;
  title: string;
  stats: MonsterStats; // une interface peut en imbriquer une autre
  image: string;
}


// -----------------------------------------------------------------------------
// FONCTIONS UTILITAIRES
// -----------------------------------------------------------------------------
// Signature : `function nom(param: Type): TypeRetour { ... }`
// Ici on retourne `MonstersData | null` (union de types : soit l'un soit l'autre).
function extractMonstersData(result: CallToolResult): MonstersData | null {
  // `as MonstersData | undefined` est une ASSERTION DE TYPE : on dit au compilateur
  // « fais-moi confiance, ce champ est de ce type ». Aucune vérification à
  // l'exécution — c'est un contrat avec le développeur.
  const sc = result.structuredContent as MonstersData | undefined;

  // `?.` (optional chaining) : si `sc` est null/undefined, retourne undefined
  // au lieu de planter. Équivaut à `sc !== null && sc !== undefined && sc.monsters`.
  if (sc?.monsters) return sc;
  return null;
}

function extractMonsterDetailData(
  result: CallToolResult,
): MonsterDetailData | null {
  const sc = result.structuredContent as MonsterDetailData | undefined;
  if (sc?.name && sc?.stats) return sc;
  return null;
}


// =============================================================================
// COMPOSANT REACT PRINCIPAL
// -----------------------------------------------------------------------------
// Un composant React est juste une fonction qui retourne du JSX.
// Par convention, le nom commence par une MAJUSCULE (React fait la distinction
// entre <div> = balise HTML native et <MonComposant> = composant utilisateur).
// =============================================================================
function MeetTheMonstersApp() {
  // useState<T>(valeurInitiale) retourne un tuple [valeur, setter].
  // - `toolResult` : la valeur actuelle
  // - `setToolResult` : la fonction qui change la valeur et déclenche un re-rendu
  // Le `<CallToolResult | null>` est un GÉNÉRIQUE TypeScript : on précise
  // le type de la valeur stockée. Si on l'omet, TS l'infère de l'initialisateur.
  const [toolResult, setToolResult] = useState<CallToolResult | null>(null);
  const [hostContext, setHostContext] = useState<McpUiHostContext | undefined>();

  // `useApp` est un hook fourni par le SDK MCP Apps : il initialise la
  // connexion entre l'iframe (notre UI) et l'hôte (Claude, ChatGPT, etc.).
  // Il retourne un objet avec `app` (l'instance) et `error` (le cas échéant).
  const { app, error } = useApp({
    appInfo: { name: "My Monsters", version: "1.0.0" },
    capabilities: {},

    // `onAppCreated` est un callback appelé une fois la connexion établie.
    // On y enregistre les handlers d'événements de l'app MCP.
    onAppCreated: (app) => {
      // Handler appelé quand l'hôte demande à fermer l'app
      app.onteardown = async () => {
        return {};
      };

      // Handler appelé quand l'outil MCP renvoie un résultat à afficher.
      // On le stocke dans le state pour déclencher un re-rendu.
      app.ontoolresult = async (result) => {
        setToolResult(result);
      };

      app.ontoolcancelled = (params) => {
        console.info("Tool call cancelled:", params.reason);
      };

      app.onerror = console.error;

      // Le "host context" contient le thème, les couleurs, les polices, etc.
      // de l'application hôte. On l'écoute pour adapter l'UI dynamiquement.
      app.onhostcontextchanged = (params) => {
        // Mise à jour avec la forme « functional » de setState :
        // (prev) => nouvelle valeur basée sur la précédente.
        // `{ ...prev, ...params }` : spread operator, fusion de deux objets
        // (les champs de `params` écrasent ceux de `prev`).
        setHostContext((prev) => ({ ...prev, ...params }));
        if (params.theme) applyDocumentTheme(params.theme);
        if (params.styles?.variables) applyHostStyleVariables(params.styles.variables);
        if (params.styles?.css?.fonts) applyHostFonts(params.styles.css.fonts);
      };
    },
  });

  // useEffect(callback, [dépendances]) :
  // - Exécute `callback` APRÈS chaque rendu où une dépendance a changé.
  // - Ici, le tableau `[app]` veut dire « relance quand `app` change ».
  // - Si le tableau est vide `[]`, l'effet ne s'exécute qu'une fois au montage.
  useEffect(() => {
    if (app) {
      const ctx = app.getHostContext();
      setHostContext(ctx);
      if (ctx?.theme) applyDocumentTheme(ctx.theme);
      if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
      if (ctx?.styles?.css?.fonts) applyHostFonts(ctx.styles.css.fonts);
    }
  }, [app]);

  // ---------- RENDU CONDITIONNEL ----------
  // Un composant React doit retourner du JSX (ou null).
  // Ici on fait du « early return » selon l'état.

  // En JSX, on utilise les accolades `{ }` pour insérer du JavaScript.
  // `{error.message}` lit la propriété `message` de l'objet `error`.
  if (error) return <div><strong>ERROR:</strong> {error.message}</div>;
  if (!app) return <div>Connecting...</div>;

  // On délègue le rendu principal à un sous-composant.
  // Les attributs JSX (`app={app}`, etc.) sont des PROPS : des paramètres
  // passés au composant enfant.
  return (
    <MonstersInner app={app} toolResult={toolResult} hostContext={hostContext} />
  );
}


// -----------------------------------------------------------------------------
// SOUS-COMPOSANT : LISTE DES MONSTRES + VUE DÉTAIL
// -----------------------------------------------------------------------------
// On définit d'abord la FORME des props attendues via une interface.
// Le `?` après un nom de champ le rend OPTIONNEL (peut être undefined).
interface MonstersInnerProps {
  app: App;
  toolResult: CallToolResult | null;
  hostContext?: McpUiHostContext; // optionnel
}

// `{ app, toolResult, hostContext }` est une DÉSTRUCTURATION :
// on extrait directement les champs de l'objet `props` en variables locales.
// Le `: MonstersInnerProps` annote le type du paramètre.
function MonstersInner({ app, toolResult, hostContext }: MonstersInnerProps) {
  // État local du composant : liste des monstres, logo SVG, monstre sélectionné.
  const [monsters, setMonsters] = useState<MonsterEntry[]>([]);
  const [logo, setLogo] = useState<string>("");
  const [selectedMonster, setSelectedMonster] =
    useState<MonsterDetailData | null>(null);

  // `??` = NULLISH COALESCING : utilise la valeur de droite si celle de gauche
  // est `null` ou `undefined`. Différent de `||` qui se déclenche aussi pour
  // 0, "", false. Ici, si `displayMode` est absent, on prend "inline".
  //
  // Le `as "inline" | "fullscreen"` restreint le type à ces deux chaînes.
  const displayMode = (hostContext?.displayMode ?? "inline") as
    | "inline"
    | "fullscreen";

  // Effet : à chaque nouveau `toolResult`, on extrait et stocke les données.
  useEffect(() => {
    if (toolResult) {
      const data = extractMonstersData(toolResult);
      if (data) {
        setMonsters(data.monsters);
        setLogo(data.logo);
      }
    }
  }, [toolResult]);

  // useCallback(fn, [deps]) : mémorise la fonction. Tant que les deps ne
  // changent pas, React retourne la MÊME instance de fonction entre les rendus.
  // Utile pour éviter de re-rendre inutilement les composants enfants qui
  // reçoivent cette fonction en prop.
  //
  // `async` : la fonction retourne implicitement une Promise.
  // `await` : attend qu'une Promise se résolve avant de continuer.
  const handleMonsterClick = useCallback(
    async (name: string) => {
      try {
        // Appel d'un outil MCP côté serveur. Documenté dans la SDK MCP Apps :
        // https://github.com/modelcontextprotocol/ext-apps
        const result = await app.callServerTool({
          name: "get-monster-stats",
          arguments: { name },
        });
        const detail = extractMonsterDetailData(result);
        if (detail) {
          setSelectedMonster(detail);
        }
      } catch (e) {
        console.error("Failed to get monster stats:", e);
      }
    },
    [app], // dépendance : si `app` change, on recrée la fonction
  );

  // Pas de paramètre ici → `()`. Pas de dépendance externe non plus → `[]`.
  const handleBack = useCallback(() => {
    setSelectedMonster(null);
  }, []);

  const handleShowCard = useCallback(async () => {
    if (!selectedMonster) return;
    try {
      // `sendMessage` injecte un message dans la conversation côté hôte,
      // comme si l'utilisateur l'avait tapé. Cela permet à l'app de
      // déclencher des actions LLM-side depuis l'UI.
      await app.sendMessage({
        role: "user",
        content: [
          {
            type: "text",
            // Backticks `` ` `` = TEMPLATE LITERAL : permet l'interpolation
            // de variables avec `${...}`.
            text: `Show the monster card for ${selectedMonster.name}`,
          },
        ],
      });
    } catch (e) {
      console.error("Failed to send message:", e);
    }
  }, [app, selectedMonster]);

  const handleToggleDisplay = useCallback(async () => {
    // Opérateur TERNAIRE : `condition ? siVrai : siFaux`
    const newMode = displayMode === "fullscreen" ? "inline" : "fullscreen";
    try {
      await app.requestDisplayMode({ mode: newMode });
    } catch (e) {
      console.error("Failed to toggle display mode:", e);
    }
  }, [app, displayMode]);

  // Variable booléenne dérivée du host context.
  // `?.includes(...)` retourne undefined si le tableau n'existe pas.
  const canFullscreen =
    hostContext?.availableDisplayModes?.includes("fullscreen");

  // ============================================================
  // RENDU JSX
  // ============================================================
  // Règles clés du JSX :
  //  - Une seule balise racine par return (ou utiliser <>...</> = Fragment)
  //  - `className` au lieu de `class` (car `class` est un mot-clé JS)
  //  - `htmlFor` au lieu de `for`
  //  - Attributs en camelCase : `onClick`, `onChange`, `tabIndex`
  //  - `{...}` pour insérer du JavaScript dans le markup
  //  - Auto-fermeture obligatoire pour les balises vides : <img />, <br />
  // ============================================================
  return (
    <main
      // Template literal pour composer dynamiquement les classes CSS.
      className={`monsters-main ${displayMode === "fullscreen" ? "fullscreen" : ""}`}
      // `style={{ ... }}` : le premier `{` est JSX, le second est l'objet JS.
      // Les propriétés CSS sont en camelCase : `paddingTop` au lieu de `padding-top`.
      style={{
        paddingTop: hostContext?.safeAreaInsets?.top,
        paddingRight: hostContext?.safeAreaInsets?.right,
        paddingBottom: hostContext?.safeAreaInsets?.bottom,
        paddingLeft: hostContext?.safeAreaInsets?.left,
      }}
    >
      {/* RENDU CONDITIONNEL avec `&&` : si la condition est vraie,
          on rend l'élément ; sinon on rend `false` (que React ignore). */}
      {canFullscreen && (
        <button
          className="display-toggle"
          // En JSX, on passe une RÉFÉRENCE de fonction à onClick, pas un appel.
          // `onClick={handleToggleDisplay}` ← bon (référence)
          // `onClick={handleToggleDisplay()}` ← mauvais (appelle au rendu)
          onClick={handleToggleDisplay}
          aria-label={
            displayMode === "fullscreen"
              ? "Exit fullscreen"
              : "Enter fullscreen"
          }
        >
          {/* RENDU CONDITIONNEL avec ternaire : on choisit entre deux SVG */}
          {displayMode === "fullscreen" ? (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="4 14 10 14 10 20" />
              <polyline points="20 10 14 10 14 4" />
              <line x1="14" y1="10" x2="21" y2="3" />
              <line x1="3" y1="21" x2="10" y2="14" />
            </svg>
          ) : (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="15 3 21 3 21 9" />
              <polyline points="9 21 3 21 3 15" />
              <line x1="21" y1="3" x2="14" y2="10" />
              <line x1="3" y1="21" x2="10" y2="14" />
            </svg>
          )}
        </button>
      )}

      {/* Branche conditionnelle principale : vue détail VS vue liste */}
      {selectedMonster ? (
        // --------- VUE DÉTAIL D'UN MONSTRE ---------
        <section className="stats-inline" aria-label={`${selectedMonster.name} details`}>
          <img
            className="monster-image"
            src={selectedMonster.image}
            alt={`${selectedMonster.name} illustration`}
          />
          <h1 className="monster-name">{selectedMonster.name}</h1>
          <p className="monster-title">{selectedMonster.title}</p>

          <table className="stats-table" aria-label={`${selectedMonster.name} stats`}>
            <tbody>
              <tr>
                <th scope="row">Type</th>
                <td>{selectedMonster.stats.type}</td>
              </tr>
              <tr>
                <th scope="row">Color</th>
                <td>{selectedMonster.stats.color}</td>
              </tr>
              <tr>
                <th scope="row">Height</th>
                <td>{selectedMonster.stats.height}</td>
              </tr>
              <tr>
                <th scope="row">Weight</th>
                <td>{selectedMonster.stats.weight}</td>
              </tr>
            </tbody>
          </table>

          <div className="stats-actions">
            <button className="back-button" onClick={handleBack}>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
              Back
            </button>
            <button className="show-card-button" onClick={handleShowCard}>
              Show Monster Card
            </button>
          </div>
        </section>
      ) : (
        // --------- VUE LISTE DES MONSTRES ---------
        // `<>...</>` est un FRAGMENT : groupe plusieurs éléments sans ajouter
        // de balise wrapper dans le DOM final. Utile car un composant ne peut
        // retourner qu'un seul élément racine.
        <>
          {logo && (
            <div
              className="logo"
              // `dangerouslySetInnerHTML` injecte du HTML brut. Le nom est
              // volontairement effrayant : c'est une porte ouverte aux failles
              // XSS si la source n'est pas sûre. Ici le SVG vient de notre
              // propre serveur, donc c'est OK.
              dangerouslySetInnerHTML={{ __html: logo }}
              aria-label="Lil Monsters logo"
            />
          )}

          {/* Ternaire : message de chargement OU liste */}
          {monsters.length === 0 ? (
            <p className="loading-text">Loading monsters...</p>
          ) : (
            <nav aria-label="Monster list">
              <ul className="monster-list" role="list">
                {/* RENDU D'UNE LISTE avec `.map()` :
                    on transforme chaque élément du tableau en un <li>.
                    Le `key={...}` est OBLIGATOIRE pour React : il lui permet
                    d'identifier chaque item de manière stable entre les rendus.
                    Sans key, React ne sait pas distinguer les items et peut
                    re-rendre toute la liste inutilement. */}
                {monsters.map((monster) => (
                  <li key={monster.id}>
                    <button
                      className="monster-button"
                      // Ici on a BESOIN d'une fonction fléchée qui ENROBE
                      // l'appel, car on veut passer `monster.name` en argument.
                      // `() => handleMonsterClick(monster.name)` crée une
                      // nouvelle fonction qui sera appelée au clic.
                      onClick={() => handleMonsterClick(monster.name)}
                    >
                      {monster.name}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </>
      )}
    </main>
  );
}


// =============================================================================
// POINT D'ENTRÉE DE L'APPLICATION
// -----------------------------------------------------------------------------
// `document.getElementById("root")` retourne `HTMLElement | null`.
// Le `!` est une ASSERTION NON-NULL : on promet à TypeScript que ce n'est
// pas null (on sait que <div id="root"> existe dans le HTML).
// À utiliser avec parcimonie : ça contourne la vérification.
//
// `createRoot(...).render(...)` monte l'arbre React dans le DOM.
//
// `<StrictMode>` n'a aucun effet visuel : c'est un outil de dev qui
// double-invoque certains hooks pour détecter les effets de bord cachés.
// =============================================================================
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MeetTheMonstersApp />
  </StrictMode>,
);
