import type { APIRoute } from "astro";
import { CMS_SLUG_BY_PATH } from "../data/cms-pages";
import { communeSeoItems, getCommunePageDescription } from "../data/communes-seo";
import { getOptionalPageContent } from "../data/content";
import { getDefaultPageSeo } from "../data/seo";
import { navItems, serviceAreas, serviceCards, siteConfig } from "../data/site";

interface LlmsLink {
  path: string;
  label: string;
  description: string;
}

const navLabel = (href: string) => navItems.find((item) => item.href === href)?.label ?? href;

function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

// Même source que la balise meta description de la page : le champ SEO de
// l'admin, sinon la valeur par défaut. Une page masquée dans l'admin (noindex
// ou dépubliée) est écartée, comme dans le sitemap.
async function cmsLink(path: string, label: string): Promise<LlmsLink | null> {
  const slug = CMS_SLUG_BY_PATH[path];
  const page = slug ? await getOptionalPageContent(slug) : null;
  if (page?.seoNoindex) return null;
  return {
    path,
    label,
    description: page?.seoDescription?.trim() || getDefaultPageSeo(path).description,
  };
}

function staticLink(path: string, label: string): LlmsLink {
  return { path, label, description: getDefaultPageSeo(path).description };
}

function renderSection(title: string, links: Array<LlmsLink | null>): string {
  const lines = links
    .filter((link): link is LlmsLink => link !== null)
    .map((link) => `- [${link.label}](${siteConfig.url}${link.path}): ${oneLine(link.description)}`);
  return lines.length > 0 ? `## ${title}\n\n${lines.join("\n")}` : "";
}

export const GET: APIRoute = async () => {
  const home = await getOptionalPageContent(CMS_SLUG_BY_PATH["/"]);
  const summary = home?.seoDescription?.trim() || getDefaultPageSeo("/").description;

  const prestations = await Promise.all([
    cmsLink("/prestations/", navLabel("/prestations/")),
    ...serviceCards.map((card) => cmsLink(card.href, card.title)),
    cmsLink("/menopause/", "Naturopathie et ménopause"),
    cmsLink("/tarifs/", navLabel("/tarifs/")),
  ]);

  const zones = [
    staticLink("/zones-desservies/", "Zones desservies"),
    staticLink("/ouest-lyonnais/", "Naturopathe dans l'Ouest lyonnais"),
    ...communeSeoItems.map((commune) => ({
      path: `/communes/${commune.slug}/`,
      label: commune.name,
      description: getCommunePageDescription(commune),
    })),
  ];

  const about = await Promise.all([
    cmsLink("/qui-suis-je/", navLabel("/qui-suis-je/")),
    cmsLink("/actualites/", navLabel("/actualites/")),
    cmsLink("/mon-cercle/", navLabel("/mon-cercle/")),
    cmsLink("/contact/", navLabel("/contact/")),
  ]);

  const facts = [
    `- Cabinet : ${siteConfig.city}`,
    `- Communes desservies : ${serviceAreas.localCommunes.join(", ")}`,
    `- Secteur : ${serviceAreas.regionalAreas.join(", ")} ; ${serviceAreas.nationalLabel}`,
    `- Téléphone : ${siteConfig.phone}`,
    `- Prise de rendez-vous en ligne : ${siteConfig.bookingUrl}`,
  ];

  const body = [
    `# ${siteConfig.name}`,
    `> ${oneLine(summary)}`,
    facts.join("\n"),
    renderSection("Prestations", prestations),
    renderSection("Zones desservies", zones),
    renderSection("À propos et contact", about),
  ]
    .filter(Boolean)
    .join("\n\n");

  return new Response(`${body}\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
