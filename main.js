import { loadStoredOrSeed } from "./db.js";
import { hydrateTransactions, loadPreferences, subscribe } from "./state.js";
import { render } from "./ui.js";

if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  sessionStorage.setItem("trackalytics_intro_v1", "1");
}

loadPreferences();
subscribe(() => render());
hydrateTransactions(loadStoredOrSeed());
