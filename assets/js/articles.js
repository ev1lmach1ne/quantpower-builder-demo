import { initNavigation } from "./ui.js";
import { initNewsletter, initPaginaNewsletter } from "./newsletter.js";

const year = document.getElementById("current-year");
if (year) year.textContent = new Date().getFullYear();
initNavigation();
initNewsletter();
initPaginaNewsletter();
