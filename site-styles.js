// Styles are embedded in each downloaded page, without remote fonts or assets.
window.SiteStyles = String.raw`* { box-sizing:border-box }
[hidden] { display:none !important }
body {
  --bg:#faf9f5; --text:#171720; --dim:#53535e; --paper:#fff;
  --line:color-mix(in srgb,var(--text) 16%,transparent);
  --soft:color-mix(in srgb,var(--accent) 32%,#fffbeb);
  margin:0; background:var(--bg); color:var(--text);
  font:16px/1.55 Arial,Helvetica,sans-serif; overflow-wrap:anywhere;
}
body.dark { --bg:#101116; --text:#f8f7f3; --dim:#c2c3ca; --paper:#1c1e25; color-scheme:dark }
header, main, footer { width:min(89%,1250px); margin:auto }
header, footer, .row, .logo, .tools, nav { display:flex; align-items:center; gap:18px }
header, footer, .row { justify-content:space-between }
header { padding:21px 0; position:relative; z-index:2; border-bottom:1px solid var(--line); font-size:14px }
a { color:inherit; text-decoration:none }
nav { margin-left:auto; gap:clamp(15px,2.4vw,44px); font-weight:600; flex-wrap:wrap; justify-content:flex-end }
nav a:hover, footer a:hover, .text-link { text-decoration:underline; text-underline-offset:5px }
.logo { gap:10px; font-size:clamp(19px,2vw,27px); font-weight:700; letter-spacing:-.05em; line-height:1.05; min-width:0; max-width:45% }
.logo svg { flex:none }
.tools { gap:7px; flex-wrap:wrap; justify-content:flex-end; max-width:49% }
.tools:has(>button:only-child) { display:none }
#menu-button { display:none }
button, input, textarea { font:inherit; color:inherit; max-width:100% }
button, .pill {
  border:1px solid var(--line); border-radius:100px; font-size:14px; font-weight:600;
  padding:10px 18px; background:transparent; cursor:pointer; line-height:1.4;
}
button:hover { color:var(--bg); background:var(--text) }
:focus-visible { outline:3px solid var(--text); outline-offset:3px }
.pill {
  display:inline-flex; align-items:center; justify-content:center; gap:20px; padding:13px 23px;
  max-width:100%; color:var(--on-accent); background:var(--accent); border:0; text-align:left;
}
.pill span { font-size:22px; line-height:1 }
.pill:hover { color:var(--bg); background:var(--text) }
h1, h2, h3, p, figure { margin:0 }
h1, h2 { font:var(--weight) clamp(38px,5vw,76px)/1 var(--display); letter-spacing:-.061em; text-wrap:balance }
h1 { font-size:clamp(48px,7.4vw,109px); line-height:.98; margin:26px 0 }
.long h1 { font-size:clamp(37px,5vw,76px) }
em { font-family:Georgia,'Times New Roman',serif; font-weight:400; letter-spacing:-.07em }
h2 { font-size:clamp(35px,4.4vw,62px); margin-top:18px }
h3 { font-size:clamp(21px,2vw,30px); letter-spacing:-.04em; line-height:1.15 }
p { color:var(--dim); max-width:58ch }
.hero, .split { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.03fr); gap:6%; align-items:center }
.hero { padding:clamp(44px,5.5vw,88px) 0 }
.hero p { font-size:clamp(17px,1.45vw,21px); max-width:42ch; margin-bottom:30px }
.cap { font-size:11px; line-height:1.5; letter-spacing:.155em; text-transform:uppercase; font-weight:700; display:flex; align-items:center; gap:10px }
.cap i { width:11px; height:11px; background:var(--accent); border-radius:50%; flex:none; box-shadow:inset 0 0 0 1px var(--line) }
.image { overflow:hidden; border-radius:clamp(16px,2.3vw,32px); background:var(--soft) }
.art { display:block; width:100%; height:auto }
.center .hero { display:flex; flex-direction:column; text-align:center; gap:40px }
.center .intro { max-width:900px }
.center .intro p { margin-inline:auto }
.center .cap { justify-content:center }
.center .heading { text-align:center }
.center .visual { width:100%; max-height:520px; display:flex; align-items:center }
section { padding:clamp(40px,6vw,80px) 0; border-top:1px solid var(--line); scroll-margin-top:12px }
.heading { margin-bottom:32px }
.split { align-items:start }
.split .heading { margin-bottom:0 }
.body-copy { font-size:clamp(19px,2.05vw,30px); letter-spacing:-.025em; line-height:1.42 }
.body-copy p { color:var(--text) }
.text-link { display:inline-block; margin-top:20px; font-weight:600; font-size:15px }
.grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:20px }
article { border:1px solid var(--line); border-radius:20px; background:var(--paper); overflow:hidden }
article .image { border-radius:0 }
.stock-tools {display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:22px 0}
.stock-tools span{color:var(--dim);font-size:13px;max-width:100%}
.edit-fast {display:block;width:fit-content;font-size:14px}
#catalog-grid img{width:100%;aspect-ratio:640/540;object-fit:contain;display:block}
#catalog-grid .row{flex-wrap:wrap;gap:6px}
#catalog-grid button + button{margin-left:6px}
#catalog-grid article{overflow-wrap:anywhere}
#product-editor{width:min(460px,94vw);max-height:90dvh;overflow-y:auto}
#product-editor[open]{display:grid;gap:13px;grid-template-columns:minmax(0,1fr)}
#product-editor input,#product-editor textarea,#product-editor label{min-width:0;max-width:100%;font-size:16px}
#product-editor small{color:var(--dim)}
#clear-label{grid-template-columns:auto 1fr}
#product-warning{color:var(--text);font-size:14px}
#product-warning:empty{display:none}
#product-photo{font-size:13px;padding:10px}
#delete-product{border-color:#e46a65}
.stock-tools .pill{min-height:44px}
.v1 { --accent:#ef935f; --soft:#ffefd0 }
.v2 { --accent:#76bfae; --soft:#dbf2ff }
.v1 svg { transform:scale(1.18) rotate(-5deg) }
.v2 svg { transform:scale(1.18) rotate(6deg) }
.item { padding:clamp(18px,2vw,30px) }
.item p { margin-top:12px }
.number { display:block; margin-bottom:35px; font:13px monospace; color:var(--dim) }
.item button { margin-top:18px }
.item strong { white-space:nowrap; font-variant-numeric:tabular-nums }
.list { display:block }
.list article { border:0; border-top:1px solid var(--line); border-radius:0; background:transparent }
.list .item { padding-inline:0 }
.list .number { display:none }
.skills { display:flex; gap:10px; flex-wrap:wrap }
.skills span { border:1px solid var(--line); border-radius:40px; padding:9px 18px }
details { border-bottom:1px solid var(--line); padding:18px 0 }
details p { margin-top:14px }
summary { font-size:18px; cursor:pointer; font-weight:600 }
label { display:grid; gap:6px; font-size:14px; font-weight:600 }
input, textarea { display:block; width:100%; border-radius:10px; padding:13px; background:var(--paper); border:1px solid var(--line); font-weight:400; font-size:16px; resize:vertical }
form { display:grid; gap:16px; grid-template-columns:minmax(0,1fr) }
form .pill { justify-self:start }
small { display:block; color:var(--dim) }
output { white-space:pre-wrap; overflow-wrap:anywhere }
output:empty { display:none }
form a { text-decoration:underline }
.finder { max-width:480px; margin-bottom:16px }
#search-status { display:block; margin-bottom:14px }
dialog { width:min(90%,440px); max-height:85vh; color:var(--text); background:var(--paper); border-radius:20px; padding:24px; border:1px solid var(--line) }
dialog::backdrop { background:#13101d88 }
dialog h2 { margin:0; font-size:30px }
dialog ul { padding:0; list-style:none }
dialog li { padding:10px 0; border-bottom:1px solid var(--line); display:flex; justify-content:space-between; align-items:center; gap:10px }
dialog p { margin-bottom:10px }
.sr { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%) }
footer { border-top:1px solid var(--line); padding:25px 0 42px; font-size:14px }
footer a { flex:none }
@media(max-width:1000px) {
  .grid { grid-template-columns:repeat(2,minmax(0,1fr)) }
  header { flex-wrap:wrap }
  nav { flex-basis:100%; order:3; justify-content:flex-start }
}
@media(max-width:760px) {
  header, main, footer { width:89% }
  .hero, .split { grid-template-columns:minmax(0,1fr); gap:30px }
  .intro p { font-size:17px }
  h1 { font-size:clamp(43px,11.3vw,76px); margin:22px 0 }
  .hero .visual { max-width:570px; width:100%; margin:auto }
  .tools:has(>button:only-child), .tools { display:flex }
  #menu-button { display:inline-block }
  header { padding:15px 0; gap:10px }
  nav { display:none; padding-top:10px; width:100% }
  nav.open { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:0 12px; border-top:1px solid var(--line) }
  nav a { padding:9px 0 }
  .tools button { font-size:13px; padding:8px 12px }
  .logo svg { width:28px; height:28px }
  .logo { font-size:18px; gap:6px }
}
@media(max-width:620px) {
  .grid { grid-template-columns:minmax(0,1fr) }
  .number { margin-bottom:16px }
  .row { flex-wrap:wrap; gap:8px }
  .logo { max-width:calc(100% - 86px) }
  .tools:has(button:nth-child(2)) { max-width:100% }
  .tools { margin-left:auto }
  .tools:has(button:nth-child(3)) { width:100%; justify-content:space-between }
  .tools:has(button:nth-child(3)) #menu-button { margin-left:auto }
}
@media(prefers-reduced-motion:no-preference) {
  html { scroll-behavior:smooth }
  .pill, button { transition:background .18s,color .18s }
}`;

