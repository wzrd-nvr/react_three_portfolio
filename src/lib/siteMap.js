import { projects } from './projects';

export const HOME = { key: 'home', label: 'Home', to: '/' };

// The eight orbs of the first ring, clockwise from the top. `sections` become the second ring.
export const ORBIT_PAGES = [
  {
    key: 'about',
    label: 'About',
    to: '/about',
    sections: [
      { id: 'story', label: 'Story' },
      { id: 'skills', label: 'Skills' },
      { id: 'education', label: 'Education' },
    ],
  },
  {
    key: 'projects',
    label: 'Projects',
    to: '/projects',
    sections: [...projects].reverse().map((project) => ({
      id: project.slug,
      label: project.shortTitle ?? project.title,
    })),
  },
  { key: 'goals', label: 'Goals', to: '/goals', sections: [] },
  { key: 'resume', label: 'Resume', to: '/resume', sections: [] },
  { key: 'contact', label: 'Contact', to: '/contact', sections: [] },
  {
    key: 'trading',
    label: 'Trading',
    to: '/trading',
    sections: [
      { id: 'equity', label: 'Equity' },
      { id: 'positions', label: 'Positions' },
      { id: 'trades', label: 'Trades' },
      { id: 'runs', label: 'Recent runs' },
    ],
  },
  { key: 'github', label: 'GitHub', href: 'https://github.com/Lactoseandtolerance', sections: [] },
  {
    key: 'linkedin',
    label: 'LinkedIn',
    href: 'https://www.linkedin.com/in/angel-nivar-a00740275/',
    sections: [],
  },
];

export const pageForPath = (pathname) => ORBIT_PAGES.find((page) => page.to === pathname);
