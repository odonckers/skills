import { defineConfig } from "blume";
import { orama } from "blume/search";

export default defineConfig({
  title: "ostack — Owen's Stack",
  description:
    "Owen's Stack (ostack): multi-harness engineering skills, playbooks, principles, orchestrator mode, and native installer for 10 AI coding harnesses.",
  github: {
    owner: "odonckers",
    repo: "skills",
    branch: "main",
    dir: "site",
  },
  theme: {
    accent: "teal",
    radius: "md",
    mode: "system",
  },
  search: orama(),
  markdown: {
    imageZoom: true,
    externalLinks: true,
    code: {
      icons: true,
      wrap: false,
      theme: {
        light: "github-light",
        dark: "github-dark",
      },
    },
  },
  agents: {
    llmsTxt: true,
    catalog: true,
    skillMd: true,
  },
  seo: {
    og: { enabled: true },
    sitemap: true,
    robots: true,
    structuredData: true,
  },
  deployment: {
    site: "https://skills.odonckers.dev",
  },
  footer: {
    copyright: "© Owen Donckers",
    links: [
      { label: "Install", href: "/install" },
      { label: "ostack", href: "/ostack" },
      { label: "Conventions", href: "https://github.com/odonckers/conventions" },
    ],
  },
});
