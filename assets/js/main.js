import { initBuilder } from "./builder.js";
import { initGallery } from "./gallery.js";
import { initDownloadFeedback, initReleases } from "./releases.js?v=20261231-beta2";
import { initExportExample, initNavigation } from "./ui.js";
import { initAnalyzer } from "./analyzer.js";
import { initVentaja } from "./ventaja.js";
import { initPasarela } from "./pasarela.js";
import { initReloj } from "./reloj.js";
import "./discord.js";

document.getElementById("current-year").textContent = new Date().getFullYear();
initNavigation();
initReloj();
initBuilder();
initExportExample();
initDownloadFeedback();
await Promise.allSettled([initGallery(), initReleases(), initAnalyzer(), initVentaja(), initPasarela()]);
