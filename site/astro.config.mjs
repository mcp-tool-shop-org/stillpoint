// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  site: 'https://mcp-tool-shop-org.github.io',
  base: '/stillpoint',
  integrations: [
    starlight({
      title: 'Stillpoint',
      description: 'Ambient soundscape mixer for focus and nervous system regulation',
      favicon: '/favicon.svg',
      social: [
        { icon: 'github', label: 'GitHub', href: 'https://github.com/mcp-tool-shop-org/stillpoint' },
      ],
      sidebar: [
        {
          label: 'Studio',
          items: [
            { label: 'Interactive Soundscape Studio', link: '/#studio' },
          ],
        },
        {
          label: 'Handbook',
          items: [{ autogenerate: { directory: 'handbook' } }],
        },
        {
          label: 'Policy',
          items: [
            { label: 'Privacy Policy', link: '/privacy/' },
          ],
        },
      ],
      customCss: ['./src/styles/starlight-custom.css'],
      disable404Route: true,
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
