// The site's own visual recipe, written by the design stage and owned by the
// site's engineer from then on. PageRenderer links it in every page's <head>;
// the platform ships no stylesheet of its own, so the site's look is this
// recipe and the styles its engineer writes. Rules that fetch, execute or
// cover the page are not allowed in it.
export const recipeStyles: string = ":root{--background:#DCEA91;--surface:#FFFFFF;--text:#19291B;--accent:#23552B;--secondary:#EFF3E6;--gap:24px}*{box-sizing:border-box}body{margin:0;color:var(--text);background:var(--background);font:17px/1.55 'Schibsted Grotesk',Arial,sans-serif}h1,h2,h3,.lead{text-wrap:balance}p,li,figcaption{text-wrap:pretty}p{max-width:72ch}button,input,select{font:inherit;min-height:46px;border-radius:6px}button{background:var(--accent);color:white;border:0;padding:8px 22px}button:hover{background:#194320}button:active{background:#102E16}:focus-visible{outline:3px solid #19291B;outline-offset:3px}button:disabled,button[aria-disabled=true]{background:#CAD7C6;color:#334D34}img{max-width:100%}";
