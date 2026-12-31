// Builds the static site:
//   work/*.md    -> projects/<slug>.html + projects/index.html (the Work page) + the featured card on index.html
//   posts/*.md   -> blog/<slug>.html
//   Substack feed -> blog/<slug>.html (full text, linked back to Substack), cached in substack.json
//   blog/index.html (the Writing page) + the pinned card on index.html
// Every page sits on the duotone Pietà (body.pieta), text in one column on the left.
// work/*.md may set `live:` (space-separated page URLs): the card shows one at random, running, instead of the loop.
// Markdown files start with frontmatter:  ---\nkey: value\n---
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { marked } from "marked";
import { createHash } from "node:crypto";

const SUBSTACK = "https://occupyjoshua.substack.com";
const FEATURED = "contrition"; // work slug shown in the intro hero
const PINNED = ["pride"]; // post slugs shown first, in this order
const STATUS = "NOW: JAN 2027 - AI GAME JAM BUILD (JAN 1-28) & WEEKLY LIVE DEV WORKSHOPS"; // medium-term focus shown in the Home marquee
// Per-section background statues in assets/hero/ (Home keeps Pietà via CSS default in style.css)
const STATUES = {
  work: { file: "good-shepherd-statue.webp", credit: "The Good Shepherd" },
  writing: { file: "st-paul-statue.webp", credit: "Apostle Paul" },
};

// ?v=<content hash> on assets, so browsers fetch a fresh copy whenever the file changes
const ver = (f) => createHash("md5").update(readFileSync(f)).digest("hex").slice(0, 8);
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fmt = (d) => new Date(d + "T00:00:00").toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

function readMd(dir, required) {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map((f) => {
      const src = readFileSync(`${dir}/${f}`, "utf8");
      const m = src.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
      if (!m) throw new Error(`${dir}/${f}: missing --- frontmatter ---`);
      const meta = Object.fromEntries(m[1].split("\n").map((l) => l.split(/:\s*(.*)/s).slice(0, 2)));
      for (const k of required) if (!meta[k]) throw new Error(`${dir}/${f}: needs ${k}`);
      return { ...meta, slug: f.slice(0, -3), html: marked.parse(m[2]) };
    });
}

// shortcut: regex RSS parsing, fine for Substack's fixed feed format; swap for an XML parser if it breaks.
function parseFeed(xml) {
  const tag = (s, name) => {
    const m = s.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
    return m ? m[1].replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, "$1").trim() : "";
  };
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, it]) => {
    const link = tag(it, "link");
    return {
      slug: link.split("/p/")[1].replace(/[^\w-]/g, ""),
      title: tag(it, "title"),
      date: new Date(tag(it, "pubDate")).toISOString().slice(0, 10),
      html: tag(it, "content:encoded"),
      link,
    };
  });
}

async function substackPosts() {
  try {
    const res = await fetch(`${SUBSTACK}/feed`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const posts = parseFeed(await res.text());
    if (!posts.length) throw new Error("feed has no items");
    writeFileSync("substack.json", JSON.stringify(posts, null, 1));
    return posts;
  } catch (e) {
    if (!existsSync("substack.json")) throw new Error(`Substack feed failed (${e.message}) and no substack.json cache`);
    console.warn(`Substack feed failed (${e.message}); using substack.json cache`);
    return JSON.parse(readFileSync("substack.json", "utf8"));
  }
}

// inner pages reuse the home footer (hand-edited in index.html), with relative links pointed up one level
const foot = readFileSync("index.html", "utf8").match(/<footer class="foot">[\s\S]*?<\/footer>/)[0]
  .replace(/(href|src)="(?!https?:|#|\/)/g, '$1="../')
  .replace(/href="\.\.\/\.\//g, 'href="../');
// site bar on every page (synced into index.html by the build too): pre = path to the site root, on = current page
const bar = (pre, on) =>
  `<nav class="tmux" aria-label="Site"><span>joshua@occupy.network</span>${[[pre || "./", "0:home"], [`${pre}projects/`, "1:work"], [`${pre}blog/`, "2:writing"]]
    .map(([href, t], i) => `<a href="${href}"${i === on ? ' class="on"' : ""}>${t}</a>`).join("")}</nav>`;
// the ticker that runs across the top of the page (repeat must be even so -50% loops seamlessly)
const pauseBtn = `<button class="marquee-toggle" type="button" aria-pressed="false" aria-label="Pause scrolling banner" title="Pause scrolling banner">[||]</button>`;
const ticker = (words, { label = "", repeat = 6, dur = "" } = {}) => {
  const chunk = words
    .map((w) => (typeof w === "string" ? `<b>+ ${esc(w.toUpperCase())}</b>` : `<b class="${w.cls}">+ ${esc(w.text.toUpperCase())}</b>`))
    .join("");
  const track = `<span class="track" aria-hidden="true">${Array(repeat).fill(chunk).join("")}</span>`;
  const style = dur ? ` style="--marquee-dur:${dur}"` : "";
  return label
    ? `<div class="marquee" role="region" aria-label="${esc(label)}"${style}><span class="sr-only">${esc(label)}</span>${track}${pauseBtn}</div>`
    : `<div class="marquee"${style}>${track}${pauseBtn}</div>`;
};
const page = ({ title, description = "", canonical = "", on, statue = null }, body) => {
  const s = typeof statue === "string" ? STATUES[statue] : statue;
  const bodyAttr = s ? ` style="--statue: url(../assets/hero/${s.file}?v=${ver(`assets/hero/${s.file}`)})"` : "";
  const credit = s ? s.credit : "Pietà — Michelangelo, 1499";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="darkreader-lock">
<title>${esc(title)}</title>
${description ? `<meta name="description" content="${esc(description)}">\n` : ""}${canonical ? `<link rel="canonical" href="${canonical}">\n` : ""}<link rel="icon" href="../assets/favicon.png?v=2">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Press+Start+2P&family=Space+Grotesk:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../assets/style.css?v=${ver("assets/style.css")}">
</head>
<body class="pieta"${bodyAttr}>
<a class="home" href="../">+ Joshua</a>
${credit ? `<span class="credit">${esc(credit)}</span>\n` : ""}<main class="wrap">
${body}
</main>
${body.includes('class="label"') ? foot.replace("(01)", "(02)") : foot /* each page numbers its own boxes: the footer follows the page's (01) */}
${bar("../", on)}
<script src="../assets/previews.js?v=${ver("assets/previews.js")}" defer></script>
</body>
</html>
`;
};

const replaceBlock = (html, name, content) => {
  const re = new RegExp(`<!-- ${name}:start -->[\\s\\S]*?<!-- ${name}:end -->`);
  if (!re.test(html)) throw new Error(`index.html: ${name} markers missing`);
  return html.replace(re, `<!-- ${name}:start -->\n    ${content}\n    <!-- ${name}:end -->`);
};

// Group consecutive text blocks in articles into .prose so localized scrims sit only behind text (never behind videos, covers, galleries, or full-page)
const MEDIA_BLOCK = /^(?:<p>\s*<(?:video|img)\b[^>]*>(?:<\/video>)?\s*<\/p>|<div class="(?:gallery|live|books)"\b|<script\b)/i;
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
function wrapProse(html) {
  const blocks = [];
  let start = 0, depth = 0;
  const tagRe = /<\/?([a-z][a-z0-9]*)\b[^>]*>/gi;
  let m;
  while ((m = tagRe.exec(html))) {
    const raw = m[0], name = m[1].toLowerCase();
    const close = raw[1] === "/", self = raw.endsWith("/>") || VOID.has(name);
    if (depth === 0 && !close) {
      const pre = html.slice(start, m.index).trim();
      if (pre) blocks.push(pre);
      start = m.index;
    }
    if (!self) depth += close ? -1 : 1;
    if (depth <= 0) {
      depth = 0;
      const chunk = html.slice(start, tagRe.lastIndex).trim();
      if (chunk) blocks.push(chunk);
      start = tagRe.lastIndex;
    }
  }
  const tail = html.slice(start).trim();
  if (tail) blocks.push(tail);
  const out = [];
  let buf = [];
  const flush = () => { if (buf.length) { out.push(`<div class="prose">\n${buf.join("\n")}\n</div>`); buf = []; } };
  for (const b of blocks) {
    if (MEDIA_BLOCK.test(b)) { flush(); out.push(b); }
    else buf.push(b);
  }
  flush();
  return out.join("\n");
}

// --- work ---
const work = readMd("work", ["title", "summary", "poster", "loop"]).sort((a, b) => (a.order || 99) - (b.order || 99));
rmSync("projects", { recursive: true, force: true });
mkdirSync("projects");
for (const w of work) {
  const workHtml = w.html.replace(/\.\.\/assets\/(bible-embed\.js)(\?v=\w+)?"/g, (_, f) => `../assets/${f}?v=${ver(`assets/${f}`)}"`);
  writeFileSync(
    `projects/${w.slug}.html`,
    page({ title: `${w.title} — Joshua`, description: w.summary, on: 1, statue: "work" }, `${ticker(["Work", w.title, "Soli Deo Gloria"])}\n<article class="project">\n<header class="head"><h1>${esc(w.title)}</h1>\n<p class="date">${esc(w.tag || "")}</p></header>\n${wrapProse(workHtml)}</article>`),
  );
}
// Work page: one row per project, the same preview + text layout as the intro hero, staggered across the screen
const cards = `<div class="projects">\n${work
  .map(
    (w) => `      <div class="spot left">
        <a class="preview" href="${w.slug}.html" tabindex="-1" aria-hidden="true"${w.live ? ` data-live="${esc(w.live.split(" ").map((u) => "../" + u).join(" "))}"` : ""}><video muted loop playsinline preload="none" poster="../assets/media/${w.poster}" src="../assets/media/${w.loop}"></video></a>
        <div class="feature">
          ${w.tag ? `<div class="chips"><span class="tag">${esc(w.tag)}</span></div>` : ""}
          <h3><a href="${w.slug}.html">${esc(w.title)}</a></h3>
          <p>${esc(w.summary)}</p>
          <p class="go"><a class="read" href="${w.slug}.html">Project page</a></p>
        </div>
      </div>`,
  )
  .join("\n")}\n    </div>`;
writeFileSync(
  "projects/index.html",
  page(
    { title: "Work — Joshua", on: 1, statue: "work" },
    `<section id="work">\n${ticker(["Work", ...work.map((w) => w.title)])}\n<h2 class="label"><span>(01)</span><span>Work</span></h2>\n${cards}\n<p class="prompt idle" aria-hidden="true">~/work $ <span class="cur"></span></p>\n</section>`,
  ),
);

// --- writing ---
const local = readMd("posts", ["title", "date"])
  .filter((p) => p.draft !== "true")
  .map((p) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date)) throw new Error(`posts/${p.slug}.md: date must be YYYY-MM-DD`);
    return p;
  });
const substack = await substackPosts();
const clash = substack.find((s) => local.some((p) => p.slug === s.slug));
if (clash) throw new Error(`posts/${clash.slug}.md has the same slug as a Substack post`);
const pin = (p) => (PINNED.includes(p.slug) ? PINNED.indexOf(p.slug) : PINNED.length);
const posts = [...local, ...substack].sort((a, b) => pin(a) - pin(b) || b.date.localeCompare(a.date));

rmSync("blog", { recursive: true, force: true });
mkdirSync("blog");
for (const p of posts) {
  const viaSubstack = p.link
    ? `<p class="substack">This is also on Substack. <a href="${p.link}">Comment there</a> or <a href="${SUBSTACK}/subscribe">subscribe</a>.</p>\n`
    : p.x
      ? `<p class="substack">This is also on X. <a href="${esc(p.x)}">Reply there</a>.</p>\n`
      : "";
  writeFileSync(
    `blog/${p.slug}.html`,
    page({ title: p.title, description: p.summary || "", canonical: p.link || p.x, on: 2, statue: "writing" }, `${ticker(["Writing", p.title, "Christ is King"])}\n<article>\n<header class="head"><h1>${esc(p.title)}</h1>\n<p class="date">${fmt(p.date)}</p></header>\n${wrapProse(`${p.html}\n${viaSubstack}`)}</article>`),
  );
}

// first ~160 chars of the post as plain text; tags are stripped and entities left as-is (they contain no spaces, so the word cut never splits one)
const excerpt = (html, n = 160) => {
  const t = html.replace(/<[^>]+>|&#9;|&nbsp;|&#160;/g, " ").replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, t.lastIndexOf(" ", n)) + "…" : t;
};
const list = (items, prefix, withExcerpt = false) =>
  items.length
    ? `<ul class="posts">\n${items.map((p) => `  <li><time datetime="${p.date}">${fmt(p.date)}</time><a href="${prefix}${p.slug}.html">${esc(p.title)}</a>${PINNED.includes(p.slug) ? ' <span class="pinned">Pinned</span>' : ""}${withExcerpt ? `<p class="excerpt">${p.summary ? esc(p.summary) : excerpt(p.html)}</p>` : ""}</li>`).join("\n")}\n</ul>`
    : `<p class="handle">Nothing yet.</p>`;
writeFileSync(
  "blog/index.html",
  page(
    { title: "Writing — Joshua", on: 2, statue: "writing" },
    `<section id="writing">\n${ticker(["Writing", "Theology", "AI", "Video games"])}\n<h2 class="label"><span>(01)</span><span>Writing</span></h2>\n<p class="prompt" aria-hidden="true">~/writing $ ls -t</p>\n${list(posts, "", true)}\n<p class="more"><a href="${SUBSTACK}/subscribe">Subscribe on Substack</a></p>\n</section>`,
  ),
);

let home = readFileSync("index.html", "utf8");
home = home.replace(/assets\/(style\.css|previews\.js)(\?v=\w+)?"/g, (m, f) => `assets/${f}?v=${ver(`assets/${f}`)}"`);
home = home.replace(/<nav class="tmux"[\s\S]*?<\/nav>/, bar("", 0));
home = replaceBlock(
  home,
  "marquee",
  ticker([{ text: STATUS, cls: "status" }, "Christ is King", "Soli Deo Gloria"], { label: STATUS, repeat: 8, dur: "120s" }),
);
// intro hero, left: the featured project, linking on to Work
const star = work.find((w) => w.slug === FEATURED);
home = replaceBlock(home, "spot", star
  ? `<div class="spot left">
      <a class="preview" href="projects/${star.slug}.html" tabindex="-1" aria-hidden="true"><video muted loop playsinline preload="none" poster="assets/media/${star.poster}" src="assets/media/${star.loop}"></video></a>
      <div class="feature">
        <div class="chips"><span class="pinned">Featured</span>${star.tag ? `<span class="tag">${esc(star.tag)}</span>` : ""}</div>
        <h3><a href="projects/${star.slug}.html">${esc(star.title)}</a></h3>
        <p>${esc(star.summary)}</p>
        <p class="go"><a class="read" href="projects/${star.slug}.html">Project page</a><a class="read" href="projects/">All work</a></p>
      </div>
    </div>`
  : "");
// intro hero, right: the first pinned post, linking on to Writing
const lead = posts.find((p) => PINNED.includes(p.slug));
home = replaceBlock(home, "pinned", lead
  ? `<div class="spot right">
      <div class="feature">
        <div class="chips"><span class="pinned">Pinned</span><time datetime="${lead.date}">${fmt(lead.date)}</time></div>
        <h3><a href="blog/${lead.slug}.html">${esc(lead.title)}</a></h3>
        <p>${lead.summary ? esc(lead.summary) : excerpt(lead.html, 400)}</p>
        <p class="go"><a class="read" href="blog/${lead.slug}.html">Read</a>${lead.link ? `<a class="read" href="${esc(lead.link)}">On Substack</a>` : ""}<a class="read" href="blog/">All writing</a></p>
      </div>
    </div>`
  : "");
writeFileSync("index.html", home);

console.log(`built ${work.length} project(s), ${local.length} local + ${substack.length} Substack post(s)`);
