/**
 * Theme preference. Dark is the default; a visitor's own choice is remembered.
 *
 * The key is specific to this site on purpose: the project pages live on the
 * same origin, and one of them stores its own setting under plain "theme".
 */
export const THEME_KEY = "amolharsh-theme";

/** Browser chrome color (mobile address bar) for each theme; matches the top of the page. */
export const THEME_COLOR = { dark: "#08090c", light: "#fbfcfd" } as const;

/**
 * Runs in <head> before first paint, so a stored light preference never flashes
 * dark. The server markup already carries the "dark" class. The "js" class lets
 * CSS hide scroll-reveal content only when the script that reveals it can run.
 */
export const themeScript = `(function(d){d.classList.add("js");try{if(localStorage.getItem("${THEME_KEY}")==="light")d.classList.remove("dark")}catch(e){}})(document.documentElement)`;
