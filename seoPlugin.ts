/**
 * Plugin Vite de SEO/GEO.
 *
 * No build:
 *  - index.html (home React): injeta JSON-LD da empresa e um HTML estático em #root
 *    para robôs que não executam JavaScript (o React substitui ao montar).
 *  - Gera as páginas estáticas de src/pages/content.ts em /<slug>/index.html,
 *    com HTML completo, schema por página, breadcrumbs e links internos.
 *  - Gera sitemap.xml e llms.txt a partir da mesma lista de páginas.
 *
 * SITE_NOINDEX=true marca tudo como noindex (versão de teste).
 */
import type { Plugin, ResolvedConfig } from 'vite';
import { BUSINESS as B, FAQ, PRODUCTS } from './src/seoContent';
import { CONTENT_UPDATED, PAGES, whatsappLink, type PageFaq, type SitePage } from './src/pages/content';
import { FOOTER_GROUPS, HEADER_LINKS } from './src/pages/nav';
import { GALLERY_PAGES } from './src/pages/galleryPages';
import { readFileSync } from 'node:fs';
import { blogIndexPage, dataPorExtenso, loadBlogPosts, type BlogPost } from './blogLoader';

const SITE = B.url; // domínio oficial (canonical), com barra final
// Datas reais de revisão (não a data do build): o Google ignora lastmod que muda sem o conteúdo mudar.
const modifiedOf = (p: { updated?: string; article?: { date: string; updated?: string } }) =>
  p.article ? (p.article.updated ?? p.article.date) : (p.updated ?? CONTENT_UPDATED);

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ld = (obj: unknown) =>
  `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

const BUSINESS_ID = `${SITE}#empresa`;

// Páginas fixas + blog (recarregado a cada build a partir de src/blog/posts).
let POSTS: BlogPost[] = [];
let ALL: SitePage[] = PAGES;
function refreshBlog() {
  POSTS = loadBlogPosts();
  ALL = [...PAGES, blogIndexPage(POSTS), ...POSTS];
}
const bySlug = (slug: string): SitePage => {
  const p = ALL.find((x) => x.slug === slug);
  if (!p) throw new Error(`Página não encontrada: ${slug}`);
  return p;
};
const articleOf = (p: SitePage) => (p as Partial<BlogPost>).article;

// Fotos da galeria (Supabase) marcadas no painel para cada página, buscadas no build.
// Sem acesso ao banco, usa a cópia em src/pages/gallerySnapshot.json.
interface GalleryRow { url: string; category: string; order: number | null; pages: string[] | null; alt: string | null }
const CATEGORY_ORDER = ['rural', 'civil', 'paisagismo', 'ideias'];
let PAGE_PHOTOS: Record<string, { url: string; alt: string }[]> = {};
async function loadGalleries(): Promise<void> {
  let rows: GalleryRow[] = [];
  let origem = 'cópia local';
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY;
  if (url && key) {
    try {
      const res = await fetch(`${url}/rest/v1/gallery?select=url,category,order,pages,alt`, {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) {
        rows = (await res.json()) as GalleryRow[];
        origem = 'Supabase';
      }
    } catch {
      /* usa a cópia */
    }
  }
  if (origem !== 'Supabase') {
    rows = JSON.parse(readFileSync(new URL('./src/pages/gallerySnapshot.json', import.meta.url), 'utf8')).rows;
  }
  rows = rows
    .filter((r) => /^https:\/\//.test(r.url) && r.pages?.length)
    .sort((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) || (a.order ?? 1e9) - (b.order ?? 1e9));
  PAGE_PHOTOS = {};
  for (const gp of GALLERY_PAGES) {
    PAGE_PHOTOS[gp.key] = rows
      .filter((r) => r.pages!.includes(gp.key))
      .map((r, i) => ({ url: r.url, alt: r.alt?.trim() || `${gp.altBase} pela ${B.name}, foto ${i + 1}` }));
  }
  console.log(`[seo] fotos por página (${origem}): ${GALLERY_PAGES.map((g) => `${g.key}=${PAGE_PHOTOS[g.key].length}`).join(' ')}`);
}
const galleryPageOf = (p: SitePage) => GALLERY_PAGES.find((g) => g.slug === p.slug);
const galleryOf = (p: SitePage) => PAGE_PHOTOS[galleryPageOf(p)?.key ?? ''] ?? [];

function videoHtml(p: SitePage, base: string): string {
  const v = p.video;
  if (!v) return '';
  const passos = `<details class="video-passos"><summary>Passo a passo do vídeo, em texto</summary><ol>${v.chapters
    .map((c) => `<li><strong>${esc(c.title)}</strong> (${esc(c.time)}): ${esc(c.text)}</li>`)
    .join('')}</ol></details>`;
  if (v.youtube) {
    return `<section class="video-sec" aria-labelledby="video-titulo"><h2 id="video-titulo">${esc(v.heading)}</h2>
<a class="video-yt" href="https://youtu.be/${v.youtube}" target="_blank" rel="noopener" aria-label="Assistir no YouTube: ${esc(v.title)}"><img src="${base}${v.poster}" alt="" loading="lazy" width="1280" height="720"><span class="video-yt-play" aria-hidden="true"><svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></span><span class="video-yt-label">Assistir no YouTube</span></a>
${passos}</section>`;
  }
  return `<section class="video-sec" aria-labelledby="video-titulo"><h2 id="video-titulo">${esc(v.heading)}</h2>
<video controls preload="none" playsinline poster="${base}${v.poster}" width="1280" height="720" aria-label="${esc(v.title)}">
<source src="${base}${v.file}" type="video/mp4">
Seu navegador não reproduz vídeo. <a href="${base}${v.file}">Baixe o vídeo (MP4)</a>.
</video>
<details class="video-passos"><summary>Passo a passo do vídeo, em texto</summary><ol>${v.chapters
    .map((c) => `<li><strong>${esc(c.title)}</strong> (${esc(c.time)}): ${esc(c.text)}</li>`)
    .join('')}</ol></details></section>`;
}

function galleryHtml(p: SitePage): string {
  const imgs = galleryOf(p);
  if (!imgs.length) return '';
  return `<section class="galeria" aria-labelledby="galeria-titulo"><h2 id="galeria-titulo">${esc(galleryPageOf(p)!.title)}</h2>
<div class="galeria-grid">${imgs
    .map(
      (img, i) =>
        `<a href="${esc(img.url)}" target="_blank" rel="noopener"><img src="${esc(img.url)}" alt="${esc(img.alt)}" loading="${i < 2 ? 'eager' : 'lazy'}" decoding="async" width="400" height="300"></a>`,
    )
    .join('')}</div>
<p class="nota">Fotos de obras feitas com madeira da Eucalyptus Tratados. Toque para ampliar.</p></section>`;
}

function businessLd() {
  return {
    '@type': ['LocalBusiness', 'HomeAndConstructionBusiness'],
    '@id': BUSINESS_ID,
    name: B.name,
    alternateName: 'Eucalyptus Tratados Laranjal Paulista',
    url: SITE,
    logo: `${SITE}logo-eucalyptus-original.png`,
    image: `${SITE}og-image.jpg`,
    description:
      'Fornecedor de eucalipto citriodora tratado em autoclave com CCA, conforme ABNT NBR 9480: postes, mourões, esticadores, palanques e madeira serrada, com 10 anos de garantia.',
    telephone: B.phone,
    email: B.email,
    foundingDate: B.foundingYear,
    priceRange: '$$',
    address: {
      '@type': 'PostalAddress',
      streetAddress: B.street,
      addressLocality: B.city,
      addressRegion: B.region,
      addressCountry: 'BR',
    },
    hasMap: B.mapsUrl,
    sameAs: [B.reviewsUrl],
    areaServed: [
      { '@type': 'State', name: 'São Paulo' },
      { '@type': 'Country', name: 'Brasil' },
    ],
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: `+${B.whatsapp}`,
      contactType: 'sales',
      availableLanguage: 'Portuguese',
      url: `https://wa.me/${B.whatsapp}`,
    },
    knowsAbout: [
      'Eucalyptus citriodora',
      'eucalipto tratado em autoclave',
      'tratamento CCA',
      'ABNT NBR 9480',
      'postes de eucalipto',
      'mourões para cerca',
      'construção rural',
    ],
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Eucalipto citriodora tratado',
      itemListElement: PRODUCTS.map((p) => ({
        '@type': 'Offer',
        itemOffered: {
          '@type': 'Product',
          name: p.name,
          description: p.description,
          material: 'Eucalyptus citriodora tratado em autoclave (CCA)',
          brand: { '@type': 'Brand', name: B.name },
        },
      })),
    },
  };
}

const faqLd = (url: string, items: PageFaq[]) => ({
  '@type': 'FAQPage',
  '@id': `${url}#faq`,
  inLanguage: 'pt-BR',
  mainEntity: items.filter((f) => f.a).map((f) => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: { '@type': 'Answer', text: f.a.replace(/\n\n/g, ' ') },
  })),
});

/** Todas as perguntas do site (home + páginas), sem duplicatas. */
function allFaq(): PageFaq[] {
  const seen = new Set<string>();
  return [...FAQ, ...PAGES.flatMap((p) => p.faq ?? [])].filter((f) =>
    seen.has(f.q) ? false : (seen.add(f.q), true),
  );
}

// ───────────────────────── Home (index.html) ─────────────────────────

function homeStatic(base: string): string {
  const products = PRODUCTS.map(
    (p) => `<li><strong>${esc(p.name)}</strong>: ${esc(p.description)}</li>`,
  ).join('');
  const links = FOOTER_GROUPS.map(
    (g) =>
      `<h3>${esc(g.title)}</h3><ul>${g.links
        .map((l) => `<li><a href="${base}${l.slug}/">${esc(l.name)}</a></li>`)
        .join('')}</ul>`,
  ).join('');
  return `<div class="seo-static">
<header><p>${esc(B.name)}, qualidade e confiabilidade desde ${B.foundingYear}</p></header>
<main>
<h1>Eucalipto Citriodora Tratado em Autoclave | Postes e Mourões em ${esc(B.city)} (SP)</h1>
<p>A ${esc(B.name)}, em ${esc(B.city)} (SP), fornece postes, mourões, palanques e madeira serrada de eucalipto citriodora tratado em autoclave com CCA, conforme a ABNT NBR 9480, com 10 anos de garantia. Mais de 30 anos de mercado e 100% madeira de reflorestamento.</p>
<h2>Por que eucalipto citriodora?</h2>
<ul><li>Fibras retorcidas que aumentam a resistência estrutural</li><li>Praticamente não racha, sem precisar de chapas anti-rachadura</li><li>Densidade alta e resistência mecânica superior, suporta altas cargas</li><li>Melhor absorção do preservativo CCA</li><li>Ideal para ambientes externos e rurais</li><li>Durabilidade superior a 20 a 30 anos em contato com o solo e laudo de retenção de CCA emitido pelo IPT (6,8 a 10,4 kg/m³ nas amostras ensaiadas)</li></ul>
<h2>Produtos</h2><ul>${products}</ul>
<h2>Perguntas frequentes</h2><p><a href="${base}perguntas-frequentes/">Veja as perguntas frequentes sobre eucalipto tratado</a>.</p>
<h2>Contato e orçamento</h2>
<p>WhatsApp: <a href="https://wa.me/${B.whatsapp}">${esc(B.whatsappDisplay)}</a>. Telefone: ${esc(B.phoneDisplay)}. E-mail: <a href="mailto:${B.email}">${esc(B.email)}</a>. Endereço: ${esc(B.street)}, ${esc(B.city)} - ${B.region}.</p>
${POSTS.length ? `<h2>Do blog</h2><ul>${POSTS.slice(0, 5).map((p) => `<li><a href="${base}${p.slug}/">${esc(p.title)}</a></li>`).join('')}</ul>` : ''}
<nav aria-label="Páginas do site">${links}</nav>
</main>
</div>`;
}

function homeLd(): string {
  return ld({
    '@context': 'https://schema.org',
    '@graph': [
      businessLd(),
      {
        '@type': 'WebSite',
        '@id': `${SITE}#site`,
        url: SITE,
        name: B.name,
        inLanguage: 'pt-BR',
        publisher: { '@id': BUSINESS_ID },
      },
    ],
  });
}

// ───────────────────────── Páginas estáticas ─────────────────────────

const pageUrl = (slug: string) => `${SITE}${slug}/`;

function pageLd(p: SitePage, faq: PageFaq[]): string {
  const url = pageUrl(p.slug);
  const crumbs = [
    { name: 'Início', url: SITE },
    ...(p.parent ? [{ name: p.parent.name, url: pageUrl(p.parent.slug) }] : []),
    { name: p.h1, url },
  ];
  const graph: unknown[] = [
    {
      '@type': articleOf(p) ? 'BlogPosting' : p.slug === 'blog' ? 'Blog' : p.slug === 'contato' ? 'ContactPage' : p.slug === 'sobre-a-empresa' ? 'AboutPage' : p.slug === 'perguntas-frequentes' ? 'FAQPage' : 'WebPage',
      '@id': `${url}#pagina`,
      url,
      name: p.title,
      description: p.description,
      inLanguage: 'pt-BR',
      isPartOf: { '@id': `${SITE}#site` },
      about: { '@id': BUSINESS_ID },
      dateModified: modifiedOf(p as Partial<BlogPost>),
      ...(articleOf(p)
        ? {
            headline: p.h1,
            datePublished: articleOf(p)!.date,
            articleSection: articleOf(p)!.category,
            author: { '@id': BUSINESS_ID },
            publisher: { '@id': BUSINESS_ID },
            image: `${SITE}og-image.jpg`,
            mainEntityOfPage: url,
            timeRequired: `PT${articleOf(p)!.readMinutes}M`,
          }
        : {}),
      ...(p.slug === 'blog'
        ? { blogPost: POSTS.map((x) => ({ '@type': 'BlogPosting', headline: x.h1, url: pageUrl(x.slug), datePublished: x.article.date })) }
        : {}),
      ...(p.slug === 'perguntas-frequentes'
        ? {
            mainEntity: faq.filter((f) => f.a).map((f) => ({
              '@type': 'Question',
              name: f.q,
              acceptedAnswer: { '@type': 'Answer', text: f.a.replace(/\n\n/g, ' ') },
            })),
          }
        : {}),
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map((c, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: c.name,
        item: c.url,
      })),
    },
  ];
  if (p.slug === 'sobre-a-empresa' || p.slug === 'contato' || articleOf(p) || p.slug === 'blog') graph.push(businessLd());
  // Product sem offers/review/aggregateRating é marcado como inválido no Search Console;
  // os produtos ficam descritos no OfferCatalog da empresa. Reativar quando houver preço público.
  if (p.video) {
    graph.push({
      '@type': 'VideoObject',
      '@id': `${url}#video`,
      name: p.video.title,
      description: p.video.description,
      thumbnailUrl: `${SITE}${p.video.poster}`,
      ...(p.video.youtube ? { embedUrl: `https://www.youtube.com/embed/${p.video.youtube}`, url: `https://youtu.be/${p.video.youtube}` } : { contentUrl: `${SITE}${p.video.file}` }),
      uploadDate: p.video.uploadDate,
      duration: `PT${Math.floor(p.video.seconds / 60)}M${p.video.seconds % 60}S`,
      inLanguage: 'pt-BR',
      publisher: { '@id': BUSINESS_ID },
    });
  }
  if (faq.length && p.slug !== 'perguntas-frequentes') graph.push(faqLd(url, faq));
  return ld({ '@context': 'https://schema.org', '@graph': graph });
}

const logoHtml = `<span class="flex items-center gap-3">
<span class="flex flex-col justify-between h-[28px] w-[32px]" aria-hidden="true"><span class="h-[6px] w-full bg-[#A1C913]"></span><span class="h-[6px] w-full bg-[#A1C913]"></span><span class="h-[6px] w-full bg-[#A1C913]"></span></span>
<span class="flex flex-col justify-center" style="font-family:Arial,sans-serif"><span class="text-[#FDF8E7] font-black text-[22px] leading-[0.85] tracking-wide">EUCALYPTUS</span> <span class="text-[#D8B990] text-[10px] tracking-[0.45em] leading-none ml-[2px] mt-[3px]">TRATADOS</span></span>
</span>`;

function faqHtml(items: PageFaq[], title: string): string {
  if (!items.length) return '';
  return `<section class="faq" aria-labelledby="faq-titulo"><h2 id="faq-titulo">${esc(title)}</h2>${items
    .map((f) => `<details><summary><h3>${esc(f.q)}</h3></summary>${f.a ? f.a.split('\n\n').map((x) => `<p>${esc(x)}</p>`).join('') : '<p><em>Resposta em breve. Se precisar agora, chame a gente no WhatsApp.</em></p>'}</details>`)
    .join('')}</section>`;
}



// Google Analytics (GA4): código de instalação fornecido pela conta do Analytics do cliente.
const gaHead = () =>
  `<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-PL97H227"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
</script>
<script src="https://painel.gallyzon.com/js/leads.js" data-gz="gz_59yepy69jthntbeweo5wdw4e" async></script>`;

// Gallyzon Leads (acima, junto do Analytics): envia ao painel os formulários e cliques no WhatsApp, com a origem da visita.

// Google Tag Manager (carregado só após a primeira interação, para não pesar no desempenho).
const GTM_IDS = ['GTM-PDCM58V', 'GTM-MXXZJT9F'];
const gtmHead = () =>
  `<script>window.dataLayer=window.dataLayer||[];(function(w,d,s,l,ids){var ok=false,ev=['scroll','mousemove','touchstart','keydown','click'];function go(){if(ok)return;ok=true;ev.forEach(function(e){w.removeEventListener(e,go)});w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0];ids.forEach(function(i){var j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f)})}ev.forEach(function(e){w.addEventListener(e,go,{passive:true})});w.addEventListener('load',function(){setTimeout(go,10000)})})(window,document,'script','dataLayer',${JSON.stringify(GTM_IDS)});</script>`;
const gtmBody = () =>
  GTM_IDS.map((i) => `<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${i}" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>`).join('');

function rodizioScript(): string {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) return '';
  const cfg = JSON.stringify({ u: url, k: key, d: B.whatsapp }).replace(/</g, '\\u003c');
  return `<script>(function(){var C=${cfg};document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[href^="https://wa.me/"]');if(!a||a.hasAttribute('data-sem-rodizio')||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey)return;var h=a.getAttribute('href');var m=h.match(/^https:\\/\\/wa\\.me\\/(\\d+)(\\?.*)?$/);if(!m||m[1]!==C.d)return;e.preventDefault();var q=m[2]||'';var t='';try{t=new URLSearchParams(q).get('text')||''}catch(x){}var w=/Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent)?null:window.open('','_blank');var done=false;function go(f){if(done)return;done=true;var u='https://wa.me/'+f+q;if(w)w.location.href=u;else location.href=u}var tm=setTimeout(function(){go(C.d)},2500);fetch(C.u+'/rest/v1/rpc/assign_whatsapp_lead',{method:'POST',headers:{apikey:C.k,Authorization:'Bearer '+C.k,'Content-Type':'application/json'},body:JSON.stringify({p_source:'pagina_'+location.pathname.replace(/^\\/|\\/$/g,'').split('/').pop(),p_message:t||null})}).then(function(r){return r.json()}).then(function(d){clearTimeout(tm);var r=Array.isArray(d)?d[0]:d;var f=String(r&&r.phone||'').replace(/\\D/g,'');go(f.length>=10&&f.length<=15?f:C.d)}).catch(function(){clearTimeout(tm);go(C.d)})},true)})();</script>`;
}

function renderPage(p: SitePage, ctx: { base: string; css: string[]; gtm: string; noindex: boolean }): string {
  const { base } = ctx;
  const href = (slug: string) => (slug ? `${base}${slug}/` : base);
  const resolve = (html: string) => html.replace(/\{\{BASE\}\}/g, base).replace(/\{\{WA\}\}/g, wa).replace(/\{\{([a-z0-9/-]+)\}\}/g, (_, slug) => href(bySlug(slug).slug));
  const isFaqPage = p.slug === 'perguntas-frequentes';
  const faq = isFaqPage ? allFaq() : (p.faq ?? []);
  const wa = whatsappLink(p.whatsappText);
  const canonical = pageUrl(p.slug);

  const crumbs = [
    `<a href="${base}">Início</a>`,
    ...(p.parent ? [`<a href="${href(p.parent.slug)}">${esc(p.parent.name)}</a>`] : []),
    `<span aria-current="page">${esc(p.nav)}</span>`,
  ].join('<span aria-hidden="true"> › </span>');

  const nav = HEADER_LINKS.map(
    (l) =>
      `<a href="${href(l.slug)}"${l.slug === p.slug ? ' aria-current="page"' : ''} class="text-stone-200 hover:text-white font-medium transition-colors">${esc(l.name)}</a>`,
  ).join('');

  const related = p.related
    .map((slug) => bySlug(slug))
    .map((r) => `<a class="card" href="${href(r.slug)}"><h3>${esc(r.nav)}</h3><p>${esc(r.description)}</p></a>`)
    .join('');

  const footer = FOOTER_GROUPS.map(
    (g) => `<div><h2 class="text-white font-bold mb-3">${esc(g.title)}</h2><ul class="space-y-1">${g.links
      .map((l) => `<li><a class="inline-block py-1.5 hover:text-white" href="${href(l.slug)}">${esc(l.name)}</a></li>`)
      .join('')}</ul></div>`,
  ).join('');

  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
${gaHead()}
${gtmHead()}
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
<meta name="robots" content="${ctx.noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1'}">
<link rel="canonical" href="${canonical}">
<meta name="theme-color" content="#183e26">
<meta property="og:type" content="${p.product ? 'product' : 'article'}">${articleOf(p) ? `\n<meta property="article:published_time" content="${articleOf(p)!.date}">` : ''}
<meta property="og:site_name" content="${esc(B.name)}">
<meta property="og:locale" content="pt_BR">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${SITE}og-image.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${base}favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="96x96" href="${base}favicon-96x96.png">
<link rel="icon" type="image/png" sizes="192x192" href="${base}favicon-192x192.png">
<link rel="icon" type="image/svg+xml" href="${base}favicon.svg">
<link rel="apple-touch-icon" href="${base}apple-touch-icon.png">
<link rel="alternate" type="application/rss+xml" title="Blog Eucalyptus Tratados" href="${base}blog/feed.xml">
${ctx.css.map((c) => `<link rel="stylesheet" href="${base}${c}">`).join('\n')}
${pageLd(p, faq)}
${ctx.gtm}
</head>
<body class="bg-white text-stone-800 antialiased">${gtmBody()}
<a href="#conteudo" class="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 bg-white text-stone-900 px-4 py-2 rounded">Pular para o conteúdo</a>
<header class="sticky top-0 w-full z-50 bg-[#183e26]/95 backdrop-blur-md border-b border-[#183e26]">
<div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
<a href="${base}" aria-label="Eucalyptus Tratados, página inicial">${logoHtml}</a>
<nav aria-label="Principal" class="hidden lg:flex space-x-3.5 xl:space-x-8 ml-4 items-center">${nav}<a href="${href('contato')}" class="bg-[#A1C913] text-[#183e26] px-5 py-2 rounded-full font-bold hover:bg-[#8eb311] transition-colors">Orçamento</a></nav>
<details class="lg:hidden relative menu-mobile"><summary class="list-none cursor-pointer text-stone-200 p-2.5 -mr-2.5 rounded-lg" aria-label="Abrir menu"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></summary>
<nav aria-label="Menu" class="absolute right-0 top-12 w-60 bg-[#183e26] rounded-xl shadow-xl p-3 flex flex-col gap-1">${HEADER_LINKS.map((l) => `<a class="block px-3 py-3 text-stone-100 hover:text-white" href="${href(l.slug)}">${esc(l.name)}</a>`).join('')}<a class="block px-3 py-3 text-[#A1C913] font-bold" href="${href('contato')}">Orçamento</a></nav></details>
</div>
</header>
<nav aria-label="Você está em" class="${['produtos', 'tratamento-em-autoclave'].includes(p.slug) ? 'max-w-6xl' : 'max-w-3xl'} mx-auto px-4 pt-6 text-sm text-stone-600 breadcrumbs">${crumbs}</nav>
<main id="conteudo" class="${['produtos', 'tratamento-em-autoclave'].includes(p.slug) ? 'max-w-6xl products-page'  : 'max-w-3xl'} mx-auto px-4 pb-16">
<article class="conteudo">
${p.slug === 'tratamento-em-autoclave' ? `<section class="products-hero" aria-labelledby="treatment-title"><div><span class="catalog-eyebrow">Tecnologia e cuidado com a madeira</span><h1 id="treatment-title">${esc(p.h1)}</h1><p>Da seleção do citriodora à fixação do preservativo: conheça o cuidado por trás de cada peça.</p><a href="#etapas">Conheça o processo ↓</a></div><img src="${base}autoclave-real.webp" alt="Autoclave com toras de eucalipto tratado carregadas na Eucalyptus Tratados" style="object-fit:cover" width="1200" height="849" fetchpriority="high"></section><div class="catalog-trust"><span>Citriodora selecionado</span><span>Tratamento em autoclave</span><span>10 anos de garantia</span></div>` : p.slug === 'produtos' ? `<section class="products-hero" aria-labelledby="products-title"><div class="products-hero-copy"><span class="catalog-eyebrow">Catálogo de madeira tratada</span><h1 id="products-title">${esc(p.h1)}</h1><p>${esc(p.intro)}</p><a href="#catalog-title">Explorar produtos <span aria-hidden="true">↓</span></a></div><img src="https://ycnxgshttjdlsyabhcks.supabase.co/storage/v1/object/public/images/gallery/1782393973214-y15ypq.webp" alt="Estrutura construída com pilares e vigas de eucalipto tratado" width="640" height="480" fetchpriority="high"></section>` : `<h1>${esc(p.h1)}</h1>${articleOf(p) ? `\n<p class="nota">${esc(articleOf(p)!.category)} · <time datetime="${articleOf(p)!.date}">${dataPorExtenso(articleOf(p)!.date)}</time>${articleOf(p)!.updated ? ` · atualizado em <time datetime="${articleOf(p)!.updated}">${dataPorExtenso(articleOf(p)!.updated!)}</time>` : ''} · ${articleOf(p)!.readMinutes} min de leitura</p>` : ''}<p class="lead">${esc(p.intro)}</p>`}
${videoHtml(p, base)}
${galleryHtml(p)}
${resolve(p.body)}
${faqHtml(faq, isFaqPage ? 'Todas as perguntas' : 'Perguntas frequentes')}
${p.slug === 'contato' ? '' : `<aside class="cta-box" aria-label="Orçamento">
<h2>Peça seu orçamento</h2>
<p>Informe a peça, a medida (comprimento e diâmetro), a quantidade e a cidade de entrega. Atendimento pelo WhatsApp <strong>${esc(B.whatsappDisplay)}</strong>.</p>
<p><a class="cta" href="${wa}">Pedir orçamento</a></p>
</aside>`}
</article>
<section aria-labelledby="rel-titulo" class="mt-12"><h2 id="rel-titulo" class="text-2xl font-bold text-stone-900 mb-4">Veja também</h2><div class="cards">${related}</div></section>
</main>
<footer class="bg-[#183e26] text-stone-300 py-12">
<div class="max-w-6xl mx-auto px-4 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 text-sm">
<div><a href="${base}" aria-label="Eucalyptus Tratados, página inicial">${logoHtml}</a>
<p class="mt-4"><a class="inline-block py-1.5 hover:text-white" href="${B.mapsUrl}" target="_blank" rel="noopener" aria-label="Ver ${esc(B.street)}, ${esc(B.city)}, no Google Maps">${esc(B.street)}<br>${esc(B.city)} - ${B.region}</a></p>
<p class="mt-2 flex flex-col items-start"><a class="inline-block py-1.5 hover:text-white" href="https://wa.me/${B.whatsapp}">WhatsApp ${esc(B.whatsappDisplay)}</a><a class="inline-block py-1.5 hover:text-white" href="tel:${B.phone}">Tel. ${esc(B.phoneDisplay)}</a><a class="inline-block py-1.5 hover:text-white break-all" href="mailto:${B.email}">${esc(B.email)}</a><a class="inline-block py-1.5 text-[#A1C913] hover:text-white font-semibold" href="${B.reviewsUrl}" rel="noopener">★ Avaliações no Google</a></p></div>
${footer}
</div>
<p class="max-w-6xl mx-auto px-4 mt-10 text-xs text-stone-400 flex items-center gap-2">© ${new Date().getFullYear()} ${esc(B.name)}. Eucalipto citriodora tratado desde ${B.foundingYear}. <a href="${base}#acesso-restrito" rel="nofollow" class="inline-flex p-2 -m-1 opacity-70 hover:opacity-100" aria-label="Acesso restrito" title="Acesso restrito"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></a></p>
</footer>
<aside aria-label="Contato rápido pelo WhatsApp"><a href="${wa}" class="fixed bottom-6 right-6 z-50 bg-[#25D366] text-white p-4 rounded-full shadow-2xl hover:bg-[#128C7E]" aria-label="Falar no WhatsApp"><svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg></a></aside>
${rodizioScript()}
</body>
</html>`;
}

// ───────────────────────── sitemap e llms.txt ─────────────────────────

function sitemap(): string {
  const urls = [
    `<url><loc>${SITE}</loc><lastmod>${[CONTENT_UPDATED, ...POSTS.map((x) => x.article.date)].sort().pop()}</lastmod><image:image><image:loc>${SITE}og-image.jpg</image:loc></image:image><image:image><image:loc>${SITE}citriodora-optimized.webp</image:loc></image:image></url>`,
    ...ALL.map((p) => `<url><loc>${pageUrl(p.slug)}</loc><lastmod>${modifiedOf(p as Partial<BlogPost>)}</lastmod>${p.video ? `<video:video><video:thumbnail_loc>${SITE}${p.video.poster}</video:thumbnail_loc><video:title>${esc(p.video.title)}</video:title><video:description>${esc(p.video.description)}</video:description>${p.video.youtube ? `<video:player_loc>https://www.youtube.com/embed/${p.video.youtube}</video:player_loc>` : `<video:content_loc>${SITE}${p.video.file}</video:content_loc>`}<video:duration>${p.video.seconds}</video:duration></video:video>` : ''}${galleryOf(p).map((img) => `<image:image><image:loc>${esc(img.url)}</image:loc></image:image>`).join('')}</url>`),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${urls.join('\n')}
</urlset>
`;
}

function llms(): string {
  const section = (title: string, slugs: string[]) =>
    `## ${title}\n\n${slugs
      .map((s) => bySlug(s))
      .map((p) => `- [${p.nav}](${pageUrl(p.slug)}): ${p.description}`)
      .join('\n')}\n`;
  return `# ${B.name}

> Fornecedor de eucalipto citriodora (Corymbia citriodora, antes Eucalyptus citriodora) tratado em autoclave com CCA, conforme a norma ABNT NBR 9480. Postes, mourões, esticadores, palanques, varas e madeira serrada com 10 anos de garantia. No mercado desde ${B.foundingYear}, em ${B.city} (SP), Brasil.

## Fatos principais

- Espécie: só eucalipto citriodora nas peças roliças, a espécie de eucalipto que praticamente não racha, com densidade alta e fibras retorcidas que suportam cargas altas.
- Tratamento: autoclave pelo processo de célula cheia, pressão de até 18 kg/cm², preservativo CCA. Secagem de 30 a 60 dias antes e 20 dias de fixação depois.
- Norma: ABNT NBR 9480. A medida de venda é o diâmetro do topo (ponta fina).
- Garantia: 10 anos. Durabilidade superior a 20 a 30 anos em contato com o solo.
- Laudo de retenção de CCA emitido pelo IPT (Instituto de Pesquisas Tecnológicas), Relatório de Ensaio nº 1 129 012-203, de 25/11/2026: retenção total de 6,8 a 10,4 kg/m³ nas 4 amostras ensaiadas (ABNT NBR 6232:2013). Laudo completo: ${SITE}laudos/laudo-retencao-cca-ipt-2026-11.pdf
- Origem: 100% madeira de reflorestamento.

${section('Produtos', PAGES.filter((p) => p.slug.startsWith('produtos')).map((p) => p.slug))}
${section('Guias técnicos', ['eucalipto-citriodora', 'tratamento-em-autoclave', 'norma-nbr-9480', 'cerca-de-eucalipto-tratado', 'construcoes-com-eucalipto-tratado'])}
${section('Empresa', ['sobre-a-empresa', 'perguntas-frequentes', 'contato'])}
${POSTS.length ? section('Blog (artigos)', ['blog', ...POSTS.map((p) => p.slug)]) : ''}
## Contato

- WhatsApp: +55 15 99685-4945 (https://wa.me/${B.whatsapp})
- Telefone: +55 15 3283-1253
- E-mail: ${B.email}
- Endereço: ${B.street}, ${B.city} - ${B.region}, Brasil
- Site: ${SITE}
`;
}

function notFound(base: string, css: string[]): string {
  const links = [['produtos', 'Produtos'], ['eucalipto-citriodora', 'Eucalipto citriodora'], ['blog', 'Blog'], ['perguntas-frequentes', 'Perguntas frequentes'], ['contato', 'Contato e orçamento']]
    .map(([slug, name]) => `<li><a href="${base}${slug}/">${name}</a></li>`)
    .join('');
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Página não encontrada | ${esc(B.name)}</title>
<meta name="robots" content="noindex">
<link rel="icon" href="${base}favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="96x96" href="${base}favicon-96x96.png">
<link rel="icon" type="image/png" sizes="192x192" href="${base}favicon-192x192.png">
<link rel="icon" type="image/svg+xml" href="${base}favicon.svg">
<link rel="apple-touch-icon" href="${base}apple-touch-icon.png">
${css.map((c) => `<link rel="stylesheet" href="${base}${c}">`).join('\n')}
</head>
<body class="bg-white text-stone-800 antialiased">
<main class="max-w-3xl mx-auto px-4 py-20 conteudo">
<p><a href="${base}" aria-label="Eucalyptus Tratados, página inicial">${logoHtml}</a></p>
<h1>Página não encontrada</h1>
<p class="lead">O endereço pode ter mudado. Veja abaixo as páginas principais ou fale com a gente pelo WhatsApp.</p>
<ul>${links}</ul>
<p><a class="cta" href="https://wa.me/${B.whatsapp}">Falar no WhatsApp ${esc(B.whatsappDisplay)}</a></p>
</main>
</body>
</html>`;
}

function rss(): string {
  const items = POSTS.map(
    (p) => `<item><title>${esc(p.title)}</title><link>${pageUrl(p.slug)}</link><guid>${pageUrl(p.slug)}</guid><pubDate>${new Date(p.article.date + 'T12:00:00-03:00').toUTCString()}</pubDate><category>${esc(p.article.category)}</category><description>${esc(p.description)}</description></item>`,
  ).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>Blog Eucalyptus Tratados</title>
<link>${SITE}blog/</link>
<description>Guias práticos de eucalipto citriodora tratado: cercas, postes, tratamento em autoclave e medidas.</description>
<language>pt-BR</language>
${items}
</channel></rss>
`;
}

const VIRTUAL_ID = 'virtual:blog-latest';

// ───────────────────────── Plugin ─────────────────────────

export function seoPlugin(): Plugin {
  let config: ResolvedConfig;
  let gtm = '';
  const noindex = () => process.env.SITE_NOINDEX === 'true';

  return {
    name: 'eucalyptus-seo',
    configResolved(c) {
      config = c;
    },
    async buildStart() {
      refreshBlog();
      await loadGalleries();
    },
    // Módulo virtual com os 3 artigos mais recentes, usado na home React.
    resolveId(id) {
      return id === VIRTUAL_ID ? '\0' + VIRTUAL_ID : null;
    },
    load(id) {
      if (id !== '\0' + VIRTUAL_ID) return null;
      refreshBlog();
      const latest = POSTS.slice(0, 3).map((p) => ({
        slug: p.slug,
        title: p.title,
        description: p.description,
        category: p.article.category,
        date: p.article.date,
        dateLabel: dataPorExtenso(p.article.date),
      }));
      return `export default ${JSON.stringify(latest)};`;
    },
    transformIndexHtml(html) {
      const m = html.match(/<!-- Google Tag Manager \(adiado[\s\S]*?<!-- End Google Tag Manager -->/);
      gtm = m ? m[0] : '';
      if (noindex()) {
        html = html.replace(/<meta name="robots"[^>]*>/, '<meta name="robots" content="noindex, nofollow">');
      }
      return html
        .replace('</head>', `  <link rel="alternate" type="application/rss+xml" title="Blog Eucalyptus Tratados" href="${config.base}blog/feed.xml">\n  </head>`)
        .replace('<!--SEO_JSONLD-->', homeLd())
        .replace('<div id="root"></div>', `<div id="root">${homeStatic(config.base)}</div>`);
    },
    generateBundle(_, bundle) {
      const css = Object.keys(bundle).filter((f) => f.endsWith('.css') && f.startsWith('assets/index'));
      for (const p of ALL) {
        this.emitFile({
          type: 'asset',
          fileName: `${p.slug}/index.html`,
          source: renderPage(p, { base: config.base, css, gtm, noindex: noindex() }),
        });
      }
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap() });
      this.emitFile({ type: 'asset', fileName: 'llms.txt', source: llms() });
      this.emitFile({ type: 'asset', fileName: 'blog/feed.xml', source: rss() });
      this.emitFile({ type: 'asset', fileName: '404.html', source: notFound(config.base, css) });
    },
  };
}
