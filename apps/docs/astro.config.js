import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import starlightLinksValidator from 'starlight-links-validator';

const repository = 'https://github.com/vtabary/suivre-mon-intermittence';

export default defineConfig({
  site: 'https://suivre-mon-intermittence.fr',
  // The public website is served from the parent folder: see .github/workflows/pages.yml.
  base: '/docs',
  trailingSlash: 'always',
  server: { host: '127.0.0.1', port: 5175 },
  integrations: [
    starlight({
      title: 'Suivre mon intermittence',
      description:
        'Documentation de Suivre mon intermittence : installation, administration et utilisation.',
      // A single language, served without a prefix in the addresses.
      locales: { root: { label: 'Français', lang: 'fr' } },
      logo: {
        light: '../../docs/images/logo-light.svg',
        dark: '../../docs/images/logo-dark.svg',
        alt: '',
      },
      // The fonts are served with the documentation: no request to another website.
      customCss: [
        '@fontsource-variable/bricolage-grotesque/opsz.css',
        '@fontsource-variable/geist/wght.css',
        './src/theme.css',
      ],
      social: [{ icon: 'github', label: 'GitHub', href: repository }],
      editLink: { baseUrl: `${repository}/edit/main/apps/docs/` },
      sidebar: [
        { label: 'Présentation', link: '/' },
        {
          label: 'Installer',
          items: [
            'installer/installation',
            'installer/sauvegarde',
            'installer/reglages',
            'installer/base-de-donnees',
            'installer/proxy-https',
            'installer/fournisseur-identite',
            'installer/e-mails',
          ],
        },
        {
          label: 'Administrer',
          items: [
            'administrer/inviter',
            'administrer/captcha',
            'administrer/comptes',
            'administrer/mentions-legales',
            'administrer/mesure-d-audience',
          ],
        },
        {
          label: 'Utiliser',
          items: [
            'utiliser/premiers-pas',
            'utiliser/installer-sur-un-appareil',
            'utiliser/accueil',
            'utiliser/contrats',
            'utiliser/import',
            'utiliser/calendrier',
            'utiliser/paiements',
            'utiliser/absences-et-formations',
            'utiliser/droits',
            'utiliser/profil-et-employeurs',
            'utiliser/export',
          ],
        },
        {
          label: 'Compte et sécurité',
          items: ['compte/connexion', 'compte/double-authentification', 'compte/confidentialite'],
        },
        {
          label: 'Comprendre',
          items: [
            'comprendre/calcul-des-heures',
            'comprendre/calcul-de-l-allocation',
            'comprendre/allocation-mensuelle',
            'comprendre/droit-d-option',
          ],
        },
      ],
      // The build fails when a link leads to a page or a heading that does not exist.
      plugins: [starlightLinksValidator({ errorOnLocalLinks: false })],
    }),
  ],
});
