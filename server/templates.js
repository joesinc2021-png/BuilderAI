/**
 * Template catalog. Each template is a real, working starter built by the
 * same Local Starter Engine used for offline scaffolding, with its own brief.
 */

export const TEMPLATES = [
  {
    id: 'portfolio',
    name: 'Personal Portfolio',
    type: 'website',
    category: 'Websites',
    description: 'Clean single-page portfolio with hero, project showcase, about section and contact form.',
    prompt: 'A modern personal portfolio website for a product designer with a hero, project showcase, about section and contact form. Design style: minimal. Preferred colours: purple. Target devices: all screens. Main features: smooth scrolling, contact form.',
    settings: { designStyle: 'Minimal', colors: 'Purple accent (#8157FF), dark background', devices: 'All devices', features: 'Project showcase, contact form' },
  },
  {
    id: 'storefront',
    name: 'Storefront',
    type: 'webapp',
    category: 'Web applications',
    description: 'Product catalog with cart, quantities and a saved checkout summary.',
    prompt: 'An online store web application with a product catalog, shopping cart, quantity controls and checkout summary. Design style: bold. Preferred colours: purple. Target devices: all screens. Main features: shopping cart, saved cart state.',
    settings: { designStyle: 'Bold', colors: 'Purple accent (#8157FF), dark background', devices: 'All devices', features: 'Shopping cart, checkout summary' },
  },
  {
    id: 'taskboard',
    name: 'Task Board',
    type: 'webapp',
    category: 'Web applications',
    description: 'Personal productivity board with tasks, priorities, filters and saved progress.',
    prompt: 'A productivity task board web application with tasks, priorities, filters and saved progress. Design style: professional. Preferred colours: blue. Target devices: all screens. Main features: add and edit tasks, saved state.',
    settings: { designStyle: 'Professional', colors: 'Blue accent (#4B9DFF), dark background', devices: 'All devices', features: 'Task filters, persistent storage' },
  },
  {
    id: 'arcade',
    name: 'Arcade Reflex Game',
    type: 'game',
    category: 'Games',
    description: 'Fast keyboard and touch arcade game with menus, score, levels and sound toggle.',
    prompt: 'A fast arcade browser game where the player dodges obstacles and catches coins with keyboard and touch controls, with menus, score, levels and a mute toggle. Preferred colours: purple. Main features: high score, pause, restart.',
    settings: { designStyle: 'Arcade', colors: 'Purple accent (#8157FF)', devices: 'Keyboard and touch', features: 'Menus, score, levels, mute toggle' },
  },
  {
    id: 'clicker',
    name: 'Idle Clicker',
    type: 'game',
    category: 'Games',
    description: 'Idle clicker with upgrades, auto income and saved progress.',
    prompt: 'An idle clicker browser game with upgrades, auto income, achievements and saved progress. Preferred colours: green. Main features: upgrades, high score, restart.',
    settings: { designStyle: 'Playful', colors: 'Green accent (#2FD18B)', devices: 'Touch and mouse', features: 'Upgrades, saved progress' },
  },
  {
    id: 'habit-pwa',
    name: 'Habit Tracker PWA',
    type: 'mobile',
    category: 'Mobile apps',
    description: 'Installable mobile habit tracker with streaks, bottom tab navigation and offline shell.',
    prompt: 'A mobile habit tracker progressive web app with daily habits, streaks, statistics, settings and installable manifest. Design style: modern. Preferred colours: purple. Target devices: mobile phones. Main features: streaks, offline caching.',
    settings: { designStyle: 'Modern', colors: 'Purple accent (#8157FF)', devices: 'Mobile phones', features: 'Streaks, offline caching' },
  },
  {
    id: 'notes-pwa',
    name: 'Quick Notes PWA',
    type: 'mobile',
    category: 'Mobile apps',
    description: 'Installable notes app with search, tags and offline storage.',
    prompt: 'A mobile notes progressive web app with quick capture, search, tags, settings and installable manifest. Design style: minimal. Preferred colours: blue. Target devices: mobile phones. Main features: search, offline caching.',
    settings: { designStyle: 'Minimal', colors: 'Blue accent (#4B9DFF)', devices: 'Mobile phones', features: 'Search, offline caching' },
  },
  {
    id: 'landing',
    name: 'Product Landing Page',
    type: 'website',
    category: 'Websites',
    description: 'Conversion-focused landing page with features, pricing, FAQ and signup form.',
    prompt: 'A polished product landing page with hero, features, pricing, FAQ and a signup form. Design style: premium. Preferred colours: purple. Target devices: all screens. Main features: pricing section, FAQ accordion, signup form.',
    settings: { designStyle: 'Premium', colors: 'Purple accent (#8157FF), dark background', devices: 'All devices', features: 'Pricing, FAQ, signup form' },
  },
];

export function getTemplate(id) {
  return TEMPLATES.find((t) => t.id === id) || null;
}

export function templateCatalog() {
  return TEMPLATES.map((t) => ({
    id: t.id,
    name: t.name,
    type: t.type,
    category: t.category,
    description: t.description,
    prompt: t.prompt,
    settings: t.settings,
  }));
}
