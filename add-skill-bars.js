const fs = require('fs');
const js = 'pages/assets/js/home.js', css = 'pages/assets/css/site.css';
let code = fs.readFileSync(js, 'utf8');
if (code.includes('skillItems(')) { console.log('Skill bars are already added.'); process.exit(); }
const old = /<div class="chips">\$\{String\(g\.items \|\| ''\)\.split\(','\).*?\.join\(''\)\}<\/div>/;
if (!old.test(code)) { console.log('Could not find the skills code. Nothing was changed.'); process.exit(1); }
code = code.replace(old, () => '${skillItems(g.items)}');
const fn = `// "Networking:80" shows a bar; a name without a number stays a tag
const skillItems = (items) => {
  let bars = '', chips = '';
  String(items || '').split(',').map((x) => x.trim()).filter(Boolean).forEach((x) => {
    const m = x.match(/^(.*?):\\s*(\\d{1,3})\\s*%?$/);
    if (!m) { chips += \`<span class="chip">\${esc(x)}</span>\`; return; }
    const n = Math.min(Number(m[2]), 100);
    bars += \`<label class="skill-bar"><span>\${esc(m[1])}</span><span>\${n}%</span><progress max="100" value="\${n}"></progress></label>\`;
  });
  return \`\${bars}<div class="chips">\${chips}</div>\`;
};

`;
code = code.replace('const projects = ', () => fn + 'const projects = ');
fs.writeFileSync(js, code);
fs.appendFileSync(css, `
/* ===== Skill bars ===== */
.skill-bar { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .25rem; margin-bottom: .9rem; font-weight: 500; }
.skill-bar progress { appearance: none; -webkit-appearance: none; width: 100%; height: 8px; border: 0; border-radius: 8px; overflow: hidden; background: var(--surface-2); }
.skill-bar progress::-webkit-progress-bar { background: var(--surface-2); }
.skill-bar progress::-webkit-progress-value { background: var(--accent); border-radius: 8px; }
.skill-bar progress::-moz-progress-bar { background: var(--accent); }
`);
console.log('Skill bars added.');
