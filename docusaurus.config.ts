import type * as Preset from '@docusaurus/preset-classic';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { Config } from '@docusaurus/types';
import { themes as prismThemes } from 'prism-react-renderer';
import { isEnglishBuild, LOCALES, ROOT_ONLY_FILES } from './src/lib/seo';
import type { ProcessBlogPostsFn } from '@docusaurus/plugin-content-blog';
import { isLive } from './plugins/vehicle-pages/publishDate';
import {
  clampLastmod,
  publishDates,
} from './plugins/vehicle-pages/sitemapLastmod';

// Scheduled publishing for blog instances: posts dated after the build date
// (UTC) are dropped from pages, feeds and the sitemap until a later build.
const dropScheduledPosts: ProcessBlogPostsFn = async ({ blogPosts }) =>
  blogPosts.filter(post => isLive(new Date(post.metadata.date).toISOString()));

// Docs, blog, vehicle pages, guides, privacy and terms stay English.
// Docusaurus builds each locale separately, so non-English builds drop them
// entirely: nothing to index as a duplicate under a locale prefix, and links
// to them go through englishHref.
const englishBuild = isEnglishBuild(process.env.DOCUSAURUS_CURRENT_LOCALE);

const config: Config = {
  title: 'DIMO Build',
  tagline: 'The vehicle data platform that puts privacy first',
  favicon: 'img/favicon.ico',

  // Future flags, see https://docusaurus.io/docs/api/docusaurus-config#future
  future: {
    // All Docusaurus v4 behavior: Rspack/SWC/Lightning CSS via
    // @docusaurus/faster, SSG worker threads, namespaced localStorage keys,
    // and no MDX 1 compatibility. Content must use MDX syntax:
    // `:::tip[Title]` for admonition titles, `{/* comment */}` not `<!-- -->`.
    v4: true,
    faster: {
      // Docusaurus 3.10.2 bug: the eager Git strategy keys file history by
      // absolute path, but pages and blog routes look up their sitemap
      // lastmod with a site-relative path, so those URLs lose <lastmod>.
      // Docs are unaffected. Re-enable once that lookup is fixed upstream.
      gitEagerVcs: false,
    },
  },

  // Set the production url of your site here
  // Canonical host is the apex domain; www.dimo.org 301/308-redirects to it.
  url: 'https://dimo.org',
  // Set the /<baseUrl>/ pathname under which your site is served
  // For GitHub pages deployment, it is often '/<projectName>/'
  baseUrl: '/',

  // One canonical URL shape: no trailing slash. Keeps canonical tags,
  // sitemap entries, and hreflang alternates in agreement (the audit found
  // /compliance vs /compliance/ both indexable).
  trailingSlash: false,

  // GitHub pages deployment config.
  // If you aren't using GitHub pages, you don't need these.
  organizationName: 'DIMO-Network', // Usually your GitHub org/user name.
  projectName: 'dimo-org', // Usually your repo name.

  onBrokenLinks: 'throw',

  i18n: {
    defaultLocale: 'en',
    locales: LOCALES,
    // baseUrl is what a full build infers anyway. Spelling it out keeps a
    // single-locale build (npm run build -- --locale ja) under /ja/ too,
    // where Docusaurus would otherwise serve it from / and the canonical and
    // hreflang URLs would point at paths that build doesn't have.
    localeConfigs: {
      en: { label: 'English', htmlLang: 'en' },
      es: { label: 'Español', htmlLang: 'es', baseUrl: '/es/' },
      ja: { label: '日本語', htmlLang: 'ja', baseUrl: '/ja/' },
      'zh-Hans': {
        label: '简体中文',
        htmlLang: 'zh-Hans',
        baseUrl: '/zh-Hans/',
      },
      'zh-Hant': {
        label: '繁體中文',
        htmlLang: 'zh-Hant',
        baseUrl: '/zh-Hant/',
      },
    },
  },

  presets: [
    [
      'classic',
      {
        docs: englishBuild && {
          sidebarPath: './sidebars.ts',
          showLastUpdateTime: true,
        },
        blog: englishBuild && {
          showReadingTime: true,
          // Substack-style list: one column of title, subtitle and byline rows.
          blogListComponent: '@site/src/components/BlogList',
          blogSidebarTitle: 'Recent Posts',
          blogSidebarCount: 0,
          blogDescription:
            'Developer insights on vehicle data APIs, connected-car infrastructure, session-based consent, and mobility engineering from the DIMO team.',
          processBlogPosts: dropScheduledPosts,
        },
        pages: englishBuild
          ? {}
          : {
              exclude: [
                // Docusaurus defaults, which a custom exclude replaces
                '**/_*.{js,jsx,ts,tsx,md,mdx}',
                '**/_*/**',
                '**/*.test.{js,jsx,ts,tsx}',
                '**/__tests__/**',
                'privacy.md',
                'terms.md',
              ],
            },
        theme: {
          customCss: './src/css/custom.css',
        },
        gtag: {
          trackingID: 'G-6V2WFWB2N7',
          anonymizeIP: true,
        },
        sitemap: {
          lastmod: 'date',
          changefreq: null,
          priority: null,
          ignorePatterns: [
            '/search',
            '/markdown-page',
            '/blog/archive',
            '/blog/authors',
            '/blog/tags/**',
            '/resources/archive',
            '/resources/authors',
            '/resources/tags/**',
          ],
          // A locale's home is /zh-Hans/ to Docusaurus but /zh-Hans to the
          // canonical (trailingSlash: false); list the canonical form.
          createSitemapItems: async ({
            defaultCreateSitemapItems,
            ...params
          }) =>
            clampLastmod(
              await defaultCreateSitemapItems(params),
              publishDates(process.cwd())
            ).map(item => ({
              ...item,
              url: item.url.replace(/^(\w+:\/\/[^/]+\/.+)\/$/, '$1'),
            })),
        },
      } satisfies Preset.Options,
    ],
  ],

  themes: ['@docusaurus/theme-mermaid'],

  customFields: {
    // Cloudflare Turnstile site key for the lead forms (public by design).
    // Unset: forms submit without a Turnstile token.
    turnstileSiteKey: process.env.TURNSTILE_SITE_KEY ?? '',
  },

  plugins: [
    // static/ is copied into every locale build; llms.txt, llms-full.txt and
    // robots.txt are English and only mean anything at the root.
    () => ({
      name: 'root-only-static-files',
      async postBuild({ outDir }) {
        if (englishBuild) return;
        await Promise.all(
          ROOT_ONLY_FILES.map(file =>
            rm(join(outDir, file), { recursive: true, force: true })
          )
        );
      },
    }),
    // AEO vehicle pages (/vehicles/**) generated from src/data/vehicles/records.
    englishBuild && './plugins/vehicle-pages/index.ts',
    // Hand-edited AEO guides (MDX), published on their `date`.
    englishBuild && [
      '@docusaurus/plugin-content-blog',
      {
        id: 'resources',
        path: 'resources',
        routeBasePath: 'resources',
        blogTitle: 'Resources',
        // Guides use the same layout as the vehicle pages; /blog keeps the
        // theme's post layout.
        blogPostComponent: '@site/src/components/ResourcePage',
        blogListComponent: '@site/src/components/ResourcePage/ResourceList',
        blogDescription:
          'Guides for building with DIMO vehicle data: signals, events, connection options and the DIMO API.',
        blogSidebarTitle: 'Recent guides',
        // One index page for every guide, so there's no thin /resources/page/2.
        postsPerPage: 'ALL',
        blogSidebarCount: 10,
        showReadingTime: true,
        processBlogPosts: dropScheduledPosts,
      },
    ],
  ],

  markdown: {
    mermaid: true,
    hooks: {
      onBrokenMarkdownLinks: 'throw',
    },
  },

  // Funnel Display and Funnel Sans are self-hosted via @fontsource-variable
  // (imported in custom.css) — no render-blocking Google Fonts stylesheet, no external
  // font round-trips. The gtag preset plugin injects its own init snippet,
  // so no manual dataLayer bootstrap is needed here.
  headTags: [],

  themeConfig: {
    // Replace with your project's social card
    image: 'img/dimo-social-card.png',
    navbar: {
      logo: {
        alt: 'DIMO',
        src: 'img/dimo-build-logo.svg',
        srcDark: 'img/dimo-build-logo-dark.svg',
        href: '/',
      },
      items: [
        {
          type: 'search',
          position: 'right',
        },
        {
          to: 'https://console.dimo.org/sign-in',
          label: 'Log In',
          position: 'right',
          className: 'header-login-button',
        },
        {
          to: 'https://github.com/DIMO-Network',
          position: 'right',
          className: 'header-github-link',
          'aria-label': 'GitHub',
        },
      ],
    },
    docs: {
      sidebar: {
        hideable: true,
        autoCollapseCategories: true,
      },
    },
    colorMode: {
      defaultMode: 'dark',
      disableSwitch: false,
      respectPrefersColorScheme: false,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
    },
    algolia: {
      appId: '1UPBW4N7NX',
      apiKey: '19eb8461516e41ddb1580e426cd5f92a',
      indexName: 'DIMO Docs Crawler',
      // Search is English-only (docs and blog); contextual search would
      // filter by the current locale and return nothing on translated pages.
      contextualSearch: false,
      // Docs, blog, vehicle and guide hits are English-only pages; on
      // translated builds send them to the English URL instead of prefixing
      // the locale (a 404).
      ...(!englishBuild && {
        externalUrlRegex:
          'dimo\\.org/(?:docs|blog|vehicles|resources|privacy|terms)(?:[/?#]|$)',
      }),
      searchPagePath: 'search',

      // DocSearch v4 features
      insights: true, // Enable search insights

      // AskAI configuration (optional - requires Algolia AskAI assistant)
      // Uncomment and configure when you have an AskAI assistant set up
      // See: https://www.algolia.com/doc/guides/ai-search/
      // askAi: {
      //   assistantId: 'YOUR_ASSISTANT_ID',
      //   enabled: true,
      // },
    },
  } satisfies Preset.ThemeConfig,

  clientModules: [require.resolve('./src/clientModules/analytics.ts')],
};

export default config;
