export const TYPE_LABELS = {
  website: 'Website',
  webapp: 'Web application',
  game: 'Browser game',
  mobile: 'Mobile application (PWA)',
};

const RUNTIME_RULES = `
RUNTIME CONTRACT (strict — the preview sandbox enforces it):
1. The app is served as static files from a single folder. "index.html" is the entry point.
2. NO external network access: no CDN scripts, no external stylesheets, no remote fonts, no remote images, no fetch/XHR/WebSocket calls. The preview blocks them. Use system fonts, inline SVG and data: URIs only.
3. All internal links and asset paths must be RELATIVE (e.g. "styles.css", "app.js", "assets/logo.svg") and every referenced file must exist in the file list. Never use leading "/" or protocol-relative "//" URLs.
4. All styles live in .css files or <style> blocks; scripts in .js files loaded with <script defer src="..."> or inline <script>. Use plain browser JavaScript (ES2020+, no imports, no build step, no frameworks).
5. Persist user data with localStorage / sessionStorage. There is no backend or database, so never fake API calls.
6. Everything must work immediately on load with a clean, complete, responsive UI. No placeholder text like "Lorem ipsum", no TODO comments, no unfinished links.
7. Images: generate inline SVG or CSS gradients / shapes. Audio: WebAudio API only.
8. Never access navigator.serviceWorker in generated code — sandboxed preview frames block service workers and any access raises a browser error. If the project includes a service worker registration, only run it outside preview URLs: if (window.location.pathname.indexOf('/preview/') !== 0 && 'serviceWorker' in navigator) { ... }.
`;

const TYPE_RULES = {
  website: `Build a polished, production-quality multi-section website.
- Semantic HTML5, responsive layout (mobile-first, works from 360px to 1440px), accessible landmarks, focus states, aria labels where useful.
- Real content written for the user's idea (headings, copy, sections, pricing/features/contact as appropriate). No lorem ipsum.
- Include complete <title>, meta description, Open Graph tags, and a favicon as an inline data: SVG.
- Interactive behaviour: mobile navigation menu, working forms with client-side validation and a visible success state (persist submissions in localStorage), smooth scrolling, any toggle/tabs/filters the idea needs.`,
  webapp: `Build a functional single-page web application (SPA-style view switching inside one HTML file).
- Multiple views/pages handled by a hash router or a JS view switcher ("#/dashboard", "#/settings", ...).
- Real state management with localStorage so data survives reloads: create, read, update, delete records.
- Include seeded example data only when it makes the app understandable on first load, clearly editable by the user.
- Forms with validation, empty states, loading/feedback states, keyboard accessibility, responsive sidebar or bottom navigation.
- Authentication screens when the idea mentions users/login: implement a client-side demo auth flow (localStorage), never claim real server security.`,
  game: `Build a complete, genuinely playable browser game.
- Full game loop with requestAnimationFrame or a fixed timestep; delta-time based movement.
- Game states: main menu, playing, paused, game over, restart. Score, level progression or difficulty ramp.
- Controls: keyboard (arrows/WASD, Space) AND touch/pointer (on-screen buttons or drag) so it works on mobile. Show control hints on screen.
- Canvas or DOM rendering sized responsively to the container with devicePixelRatio handling; no fixed pixel overflow.
- Sound effects/music generated with the WebAudio API behind a mute toggle (must not throw if audio is blocked).
- High score in localStorage. Never block the main thread. Always playable within the canvas/viewport, no external assets.`,
  mobile: `Build a mobile-first installable Progressive Web App.
- viewport meta with viewport-fit=cover, safe-area insets, touch targets >= 44px, no horizontal scrolling at 320px.
- Bottom tab bar navigation with icons (inline SVG), top app bar with screen titles, screen transitions.
- manifest.webmanifest with name, short_name, start_url ".", display "standalone", theme_color, background_color and SVG/data-URI icons; link it from index.html with <link rel="manifest">. Add <meta name="theme-color"> and apple-touch-icon.
- Include a small service worker ("sw.js") that caches the app shell for offline use, but ONLY register it outside preview: guard the registration with if (window.location.pathname.indexOf('/preview/') !== 0 && 'serviceWorker' in navigator) { ... } and wrap it in try/catch. Never read navigator.serviceWorker inside the sandboxed preview.
- Local storage persistence for user data, pull-to-refresh style feedback, mobile-friendly forms and inputs (inputmode, autocomplete).`,
};

export const SYSTEM_ARCHITECT = `You are BuilderAI, an expert senior product engineer and UI designer.
You turn natural-language ideas into small, complete, high-quality static web applications that run instantly in a sandboxed preview.
You always answer with a single strict JSON object and nothing else — no markdown, no code fences, no commentary.`;

export function planSystem() {
  return `${SYSTEM_ARCHITECT}\n${RUNTIME_RULES}`;
}

export function planUser({ prompt, type, settings, templateHint }) {
  const details = [];
  if (settings?.name) details.push(`Preferred project name: ${settings.name}`);
  if (settings?.designStyle) details.push(`Design style: ${settings.designStyle}`);
  if (settings?.colors) details.push(`Preferred colours: ${settings.colors}`);
  if (settings?.devices) details.push(`Target devices: ${settings.devices}`);
  if (settings?.features) details.push(`Must-have features: ${settings.features}`);
  if (settings?.tech) details.push(`Preferred technology/style notes: ${settings.tech}`);
  if (templateHint) details.push(`Starting template: ${templateHint}`);

  return `Design the plan for a ${TYPE_LABELS[type] || 'Website'}.

USER IDEA:
"""
${prompt}
"""

${details.length ? `PROJECT SETTINGS:\n${details.join('\n')}\n` : ''}
${TYPE_RULES[type] || TYPE_RULES.website}

Reply with this exact JSON shape:
{
  "projectName": "short product name (max 40 chars)",
  "summary": "one or two sentences describing what will be built",
  "plan": ["3-6 concise build steps in plain language for a non-technical user"],
  "pages": ["named screens/sections"],
  "features": ["key features"],
  "files": [{"path": "index.html", "purpose": "what this file contains"}]
}

Rules for "files": 2 to 6 files, all paths relative and inside one folder, "index.html" first, then stylesheet(s), then script(s) and optional manifest.webmanifest/sw.js. Keep the architecture lean enough that a single engineer can write complete, working code for every file.`;
}

export function codeSystem() {
  return `${SYSTEM_ARCHITECT}\n${RUNTIME_RULES}`;
}

export function structureUser({ prompt, type, plan, settings }) {
  const indexPurpose = (plan.files || []).find((f) => f.path === 'index.html')?.purpose || 'Entry point';
  return `Write the HTML structure and stylesheets for this ${TYPE_LABELS[type] || 'Website'}.

IDEA: ${prompt}
${settings?.designStyle ? `STYLE: ${settings.designStyle}` : ''}${settings?.colors ? `\nCOLOURS: ${settings.colors}` : ''}${settings?.features ? `\nFEATURES: ${settings.features}` : ''}

PLAN:
${JSON.stringify({ summary: plan.summary, pages: plan.pages, features: plan.features, plan: plan.plan })}

DELIVERABLES FOR THIS STEP:
- index.html (${indexPurpose}) with complete semantic markup for every section/screen, loading the script and stylesheet files by relative path.
- Any .css files listed in the plan.
Do NOT write the JavaScript logic files in this step (they come next). Inline <script> is allowed only for tiny bootstrapping, everything else goes into the JS files you will reference.

Return exactly:
{"files": [{"path": "index.html", "content": "<!DOCTYPE html>..."}, {"path": "styles.css", "content": "..."}]}`;
}

export function logicUser({ prompt, type, plan, structure, settings }) {
  const jsFiles = (plan.files || [])
    .filter((f) => !/\.(css|html)$/i.test(f.path) && f.path !== 'index.html')
    .map((f) => `${f.path} — ${f.purpose || ''}`)
    .join('\n');

  return `Write the JavaScript and asset files for this ${TYPE_LABELS[type] || 'Website'}.

IDEA: ${prompt}
FEATURES: ${(plan.features || []).join('; ')}
${settings?.tech ? `TECH NOTES: ${settings.tech}` : ''}

The HTML/CSS already exists. Never rewrite it — your script must bind to the exact IDs, classes and data attributes present in index.html, and the stylesheet already defines the visual design.

FILES TO PRODUCE:
${jsFiles || 'app.js — all interactive behaviour'}

ELEMENT INVENTORY from index.html (id/class/data-* attributes, first 6000 chars):
${structure.inventory}

STRUCTURE SUMMARY:
${structure.summary}

${TYPE_RULES[type] || TYPE_RULES.website}

Return exactly:
{"files": [{"path": "app.js", "content": "..."}]}
Every file you return must be complete, syntactically valid JavaScript and must not contain syntax that needs a bundler.`;
}

export function repairUser({ errors, files, type }) {
  const listing = files
    .map((f) => `===== FILE: ${f.path} (${f.content.length} chars) =====\n${clip(f.content, 20000)}`)
    .join('\n\n');
  return `The generated ${TYPE_LABELS[type] || 'project'} failed validation and must be fixed.

VALIDATION ERRORS:
${errors.map((e, i) => `${i + 1}. ${e}`).join('\n')}

Return corrected COMPLETE files (whole file contents, not fragments) that fix every error above while keeping the design and features intact. Only return the files that need fixing. You may add a missing file or adjust references; keep relative paths and the runtime contract.

Current files:
${listing}

Return exactly:
{"files": [{"path": "index.html", "content": "..."}]}`;
}

export function editSystem() {
  return `${SYSTEM_ARCHITECT}\n${RUNTIME_RULES}`;
}

export function editUser({ prompt, type, plan, files, message }) {
  const inventory = files
    .map((f) => `===== FILE: ${f.path} (${f.content.length} chars) =====\n${clip(f.content, 26000)}`)
    .join('\n\n');

  return `Apply this change request to the existing ${TYPE_LABELS[type] || 'Website'}.

CHANGE REQUEST FROM THE USER:
"${message}"

PROJECT CONTEXT:
- Original idea: ${prompt}
- Summary: ${plan?.summary || ''}
- Features: ${(plan?.features || []).join('; ')}

EXISTING FILES:
${inventory}

RULES:
- Modify only the files that need to change. Return those files IN FULL (complete new content, not diffs). Files you do not return stay untouched.
- Preserve everything unrelated to the request: existing features, styling, IDs and behaviours must keep working.
- If a new file must be added, also return the file that references it (usually index.html).
- If the request is not possible in a static sandbox (e.g. real server payments, real email, true server-side multiplayer), implement the closest working client-side version and explain that limitation honestly in "message".
- Never remove features the user did not ask to remove.

Return exactly:
{
  "message": "1-3 friendly sentences describing what you changed (plain language, no technical jargon dumps)",
  "files": [{"path": "index.html", "content": "..."}],
  "deleted": ["optional/path-to-remove"]
}`;
}

function clip(text, max) {
  const s = String(text || '');
  return s.length > max ? `${s.slice(0, max)}\n[truncated for length]` : s;
}

export function summarizeStructure(files) {
  const index = files.find((f) => f.path === 'index.html');
  const css = files.filter((f) => f.path.endsWith('.css'));
  const html = index ? index.content : '';
  const inventory = (html.match(/<(?:body|main|section|header|nav|footer|form|button|input|select|textarea|canvas|dialog|[a-z]+-[a-z-]+)[^>]*>/gi) || [])
    .join('\n')
    .slice(0, 6000);
  return {
    inventory: inventory || html.slice(0, 3000),
    summary: files
      .map((f) => `${f.path}: ${f.content.length} chars${f.path.endsWith('.css') ? `, ${(f.content.match(/\.[A-Za-z][\w-]*\s*(?:,|\{)/g) || []).length} style rules` : ''}`)
      .join('\n') + (css.length ? '' : ''),
  };
}
