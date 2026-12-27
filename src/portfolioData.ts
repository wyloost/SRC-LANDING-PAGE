/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * CENTRAL PORTFOLIO CONFIGURATION
 * --------------------------------------------------------------------------
 * All content, designer details, contact information, statistics, services,
 * and portfolio projects are managed in this single file.
 *
 * Replace placeholders here to personalize the entire website instantly.
 */

import type { Locale } from './i18n';
import {
  DESIGNER_PROFILE_ID,
  MARQUEE_ITEMS_ID,
  PRICING_PACKAGES_ID,
  PROCESS_STEPS_ID,
  PROJECTS_ID,
  SERVICES_ID,
  STATS_ID,
} from './portfolioData.id';

export interface ResponsiveImageAsset {
  fallback: string;
  webpSrcSet: string;
  avifSrcSet: string;
  width: number;
  height: number;
  blurDataURL?: string;
}

// Image Assets (Modern AVIF / WebP responsive variants + fallback)
export const PORTFOLIO_IMAGES = {
  portrait: '/images/profile-portrait-800.png?v=2',
  portraitCutout: '/images/hero-portrait-cutout.webp',
  portraitCutoutFallback: '/assets/aistudio/file_000000000c089211b201e7b0f01138d4_fc19beff.png',
  portraitAsset: {
    fallback: '/images/profile-portrait-800.png?v=2',
    webpSrcSet:
      '/images/profile-portrait-480.webp?v=2 480w, /images/profile-portrait-800.webp?v=2 800w',
    avifSrcSet:
      '/images/profile-portrait-480.avif?v=2 480w, /images/profile-portrait-800.avif?v=2 800w',
    width: 800,
    height: 800,
    blurDataURL:
      'data:image/webp;base64,UklGRh4BAABXRUJQVlA4IBIBAAAQBgCdASoYABgAPrVQoEynJKMiKAqo4BaJbACdM0dEL3AB51yGO2YpLXYMrJM+3A9sS/nxQkXhQzAA/sNYtqLYg1ezG3y91j5DPEtoibdL3MXfr6KtFyxuqPfLGoKOkeGyy74D2t7zAKsPg727roiW0I0WiabYS6urfn/r4d5nOColvf+SzzK7J0wX7hL0EOf+R5BxDeDPSQvf3tJXBdbY/iZi2b6T1+7L4aY/JLlx56fviw86zhW4L6IV0P+vyZs1PwnKmieJOtyYBt9xsudXCLtN8QIJbLX6SbXkPj+gx7kIfpnKFKwj5s9Ozoxg0MF34DYyMwjbWSjHnqJTx2EuncGWY63YpgJLzeyv75tVtAAA',
  } as ResponsiveImageAsset,
  aboutArtwork: {
    fallback: '/images/projects/project_digital_artwork_1793023104788.jpg',
    webpSrcSet:
      '/images/projects/project_digital_artwork_1793023104788-640.webp 640w, /images/projects/project_digital_artwork_1793023104788-1200.webp 1200w',
    avifSrcSet:
      '/images/projects/project_digital_artwork_1793023104788-640.avif 640w, /images/projects/project_digital_artwork_1793023104788-1200.avif 1200w',
    width: 1200,
    height: 896,
  } as ResponsiveImageAsset,
  projectBranding1: '/images/projects/project_luxury_branding_1793023103518.jpg',
  projectPackaging: '/images/projects/project_packaging_design_1793023104328.jpg',
  projectVisualSystems: '/images/projects/project_visual_systems_1793023104695.jpg',
  projectDigitalArt: '/images/projects/project_digital_artwork_1793023104788.jpg',
  projectStudioBranding: '/images/projects/project_editorial_preview_1793022428087.jpg',
  projectDataPlatform: '/images/projects/project_analytics_platform_1793022428578.jpg',
};

const buildProjectAsset = (jpgPath: string): ResponsiveImageAsset => {
  const base = jpgPath.replace(/\.jpg$/i, '');
  return {
    fallback: jpgPath,
    webpSrcSet: `${base}-640.webp 640w, ${base}-1200.webp 1200w`,
    avifSrcSet: `${base}-640.avif 640w, ${base}-1200.avif 1200w`,
    width: 1200,
    height: 896,
  };
};

export interface DesignerProfile {
  name: string;
  wordmark: string;
  role: string;
  eyebrow: string;
  tagline: string;
  portrait: string;
  bio1: string;
  bio2: string;
  availability: string;
  location: string;
  email: string;
  whatsappNumber: string;
  whatsappUrl: string;
  socials: {
    behance: string;
    instagram: string;
    fiverr: string;
    linkedin: string;
  };
}

export const DESIGNER_PROFILE: DesignerProfile = {
  name: 'shakdsgn',
  wordmark: 'shakdsgn.',
  role: 'Graphic Designer & Visual Artist',
  eyebrow: 'INDEPENDENT GRAPHIC DESIGNER & VISUAL ARTIST',
  tagline: 'shakdsgn — Visuals That Make Brands Unforgettable.',
  portrait: PORTFOLIO_IMAGES.portrait,
  bio1: 'I am an independent graphic designer & Visual Artist dedicated to transforming brand ambitions into sharp, memorable aesthetics. My craft balances typographic discipline with clean, architectural storytelling.',
  bio2: 'From ambitious founders to established cultural brands, I develop comprehensive visual identities, tactile packaging, and digital art systems designed to command attention and endure.',
  availability: 'Available for Select Projects (Q4 / 2026)',
  location: 'Worldwide Remote / GMT+7',
  email: 'isaacdsgn22@gmail.com',
  whatsappNumber: '+62 896 8786 5737',
  whatsappUrl:
    'https://wa.me/6289687865737?text=Hi%20shak,%20I%20would%20like%20to%20discuss%20a%20design%20project!',
  socials: {
    behance: 'https://behance.net/shakdsgn',
    instagram: 'https://instagram.com/wyloocreative',
    fiverr: 'https://www.fiverr.com/shakdsgn',
    linkedin: 'https://linkedin.com/in/shakdsgn',
  },
};

export const MARQUEE_ITEMS = [
  'BRAND IDENTITY',
  'LOGO DESIGN',
  'VISUAL SYSTEMS',
  'DIGITAL ART',
  'CREATIVE DIRECTION',
  'PACKAGING DESIGN',
  'EDITORIAL LAYOUT',
  'TYPOGRAPHY',
];

export interface PortfolioStat {
  value: string;
  label: string;
  caption: string;
  targetSection: 'process' | 'projects' | 'contact';
  icon: 'clock' | 'layers' | 'award';
}

export const STATS: PortfolioStat[] = [
  {
    value: '08+',
    label: 'Years of Craft',
    caption: 'Dedicated visual identity & brand systems',
    targetSection: 'process',
    icon: 'clock',
  },
  {
    value: '120+',
    label: 'Brand Systems Built',
    caption: 'Tech, architecture, lifestyle & retail',
    targetSection: 'projects',
    icon: 'layers',
  },
  {
    value: '99%',
    label: 'Client Recommendation',
    caption: 'Post-launch satisfaction & repeat partners',
    targetSection: 'contact',
    icon: 'award',
  },
];

export interface Service {
  id: string;
  number: string;
  title: string;
  description: string;
  deliverables: string[];
  timeline: string;
}

export const SERVICES: Service[] = [
  {
    id: 'brand-identity',
    number: '01',
    title: 'Brand Identity Design',
    description:
      'Comprehensive identity systems including logomarks, typography hierarchies, custom color palettes, and comprehensive brand guidelines.',
    deliverables: [
      'Primary & secondary logomarks',
      'Typography system & pairing',
      'Color tokens & hierarchy',
      'Brand book & usage guidelines',
    ],
    timeline: '3 - 6 Weeks',
  },
  {
    id: 'logo-visual-systems',
    number: '02',
    title: 'Logo & Visual Systems',
    description:
      'Memorable, mathematically balanced logomarks paired with modular graphic assets, patterns, and dynamic vector frameworks.',
    deliverables: [
      'Vector logo lockups (SVG, EPS, AI)',
      'Dynamic geometric patterns',
      'Social avatar suite',
      'Trademark-ready files',
    ],
    timeline: '2 - 4 Weeks',
  },
  {
    id: 'packaging-design',
    number: '03',
    title: 'Packaging Design',
    description:
      'Tactile packaging, box unboxing architecture, custom label layouts, and realistic 3D photorealistic mockups ready for print production.',
    deliverables: [
      'Die-line engineering & print specs',
      'Foil, emboss & finish guides',
      '3D packshot visual renders',
      'Material recommendation',
    ],
    timeline: '3 - 5 Weeks',
  },
  {
    id: 'social-media-design',
    number: '04',
    title: 'Social Media Design',
    description:
      'Bespoke editorial templates, carousel systems, promotional motion banners, and campaign kits that differentiate your channels.',
    deliverables: [
      'Figma / Illustrator editable kits',
      'Story & feed carousel grids',
      'Campaign launch assets',
      'Component design system',
    ],
    timeline: '2 - 3 Weeks',
  },
  {
    id: 'digital-illustration',
    number: '05',
    title: 'Digital Illustration & Pixel Art',
    description:
      'High-character digital illustrations, isometric compositions, pixel artwork, and atmospheric editorial artwork for web and print.',
    deliverables: [
      'High-res raster & vector exports',
      'Layered source files',
      'Editorial licensing rights',
      'Custom palette variants',
    ],
    timeline: '2 - 4 Weeks',
  },
  {
    id: 'creative-direction',
    number: '06',
    title: 'Creative Direction',
    description:
      'Strategic creative guidance, photoshoots concepting, visual benchmarking, and aesthetic orchestration across all touchpoints.',
    deliverables: [
      'Art direction moodboards',
      'Photography & lighting briefs',
      'Cross-channel aesthetic audit',
      'Creative review sessions',
    ],
    timeline: 'Ongoing / Advisory',
  },
];

export interface Project {
  id: string;
  title: string;
  category: 'Branding' | 'Logo Design' | 'Packaging' | 'Digital Art';
  year: string;
  clientPlaceholder: string;
  summary: string;
  description: string;
  deliverables: string[];
  image: string;
  imageAsset: ResponsiveImageAsset;
  palette: string[];
}

export const PROJECTS: Project[] = [
  {
    id: 'aurum-co',
    title: 'Aurum & Co. Architectural Atelier',
    category: 'Branding',
    year: '2026',
    clientPlaceholder: 'Sample Project Placeholder',
    summary:
      'Luxury brand identity with metallic foil embossing, bespoke typography, and stationery system for a contemporary architecture practice.',
    description:
      'Crafted a timeless identity balancing classical geometric proportions with Swiss minimalist layout rules. The tactile stationery combines dark textured slate cardstock with clean metallic foil stamping.',
    deliverables: ['Full Brand Identity', 'Print Stationery Suite', 'Typography System', 'Brand Guidelines'],
    image: PORTFOLIO_IMAGES.projectBranding1,
    imageAsset: buildProjectAsset(PORTFOLIO_IMAGES.projectBranding1),
    palette: ['#23363a', '#62e4a4', '#9eecc6', '#f2f2f2'],
  },
  {
    id: 'aromatica-alchemy',
    title: 'Aromatica Nocturnal Alchemy',
    category: 'Packaging',
    year: '2025',
    clientPlaceholder: 'Sample Project Placeholder',
    summary:
      'Minimalist luxury fragrance bottles with matte dark charcoal glass, crisp typography, and tactile unboxing experience.',
    description:
      'Created an unboxing ritual centered around dark matte finishes and balanced typographic labels. Each bottle features hand-numbered label details and custom seal ribbons.',
    deliverables: ['Packaging Suite', 'Bottle Label Architecture', 'Print Production Dielines', '3D Visual Renders'],
    image: PORTFOLIO_IMAGES.projectPackaging,
    imageAsset: buildProjectAsset(PORTFOLIO_IMAGES.projectPackaging),
    palette: ['#1b2a2d', '#23363a', '#62e4a4', '#f2f2f2'],
  },
  {
    id: 'synergy-visual-system',
    title: 'Synergy Swiss Layout & Poster System',
    category: 'Logo Design',
    year: '2026',
    clientPlaceholder: 'Sample Project Placeholder',
    summary:
      'Modular typographic identity and gallery exhibition poster series exploring modern grid structures and color blocking.',
    description:
      'Engineered a dynamic design system using 12-column Swiss grids, oversized geometric type, and structured contrast to bring consistency to a multi-city design conference.',
    deliverables: ['Logo & Sub-brand Marks', 'Poster Series (6x)', 'Wayfinding Design', 'Digital Screen Assets'],
    image: PORTFOLIO_IMAGES.projectVisualSystems,
    imageAsset: buildProjectAsset(PORTFOLIO_IMAGES.projectVisualSystems),
    palette: ['#23363a', '#62e4a4', '#46646a', '#f2f2f2'],
  },
  {
    id: 'solaris-lumina',
    title: 'Solaris Lumina Cinematic Visual Art',
    category: 'Digital Art',
    year: '2025',
    clientPlaceholder: 'Sample Project Placeholder',
    summary:
      'Abstract glowing geometric light structures navigating deep spatial voids, exploring luminescence and digital dimensionality.',
    description:
      'A personal generative art and digital painting project exploring how radiant light cuts through deep architectural darkness. Exhibited in digital galleries and licensed for album art.',
    deliverables: ['Limited Edition Prints', '4K Digital Wallpapers', 'Animated Loop Visuals', 'Vector Composition Suite'],
    image: PORTFOLIO_IMAGES.projectDigitalArt,
    imageAsset: buildProjectAsset(PORTFOLIO_IMAGES.projectDigitalArt),
    palette: ['#19272a', '#23363a', '#62e4a4', '#f2f2f2'],
  },
  {
    id: 'monolith-creative',
    title: 'Monolith Creative Platform & Studio',
    category: 'Branding',
    year: '2025',
    clientPlaceholder: 'Sample Project Placeholder',
    summary:
      'Editorial brand identity and digital presence for a multidisciplinary interior architecture studio.',
    description:
      'Developed a stripped-back, confident brand language with high typographic contrast and natural editorial photography staging.',
    deliverables: ['Brand Direction', 'Logomark System', 'Editorial Lookbook', 'Web Identity'],
    image: PORTFOLIO_IMAGES.projectStudioBranding,
    imageAsset: buildProjectAsset(PORTFOLIO_IMAGES.projectStudioBranding),
    palette: ['#23363a', '#536e73', '#62e4a4', '#f2f2f2'],
  },
  {
    id: 'nexus-telemetry',
    title: 'Nexus Precision Data Identity',
    category: 'Logo Design',
    year: '2026',
    clientPlaceholder: 'Sample Project Placeholder',
    summary:
      'High-contrast logo system, iconography framework, and visual language for a next-generation real-time telemetry console.',
    description:
      'Designed an iconography language and technical symbol set engineered for high-density displays, dark mode environments, and instant readability.',
    deliverables: ['Core Logomark', '120+ Custom UI Icons', 'Dark Interface Theme', 'Component Guidelines'],
    image: PORTFOLIO_IMAGES.projectDataPlatform,
    imageAsset: buildProjectAsset(PORTFOLIO_IMAGES.projectDataPlatform),
    palette: ['#182629', '#23363a', '#62e4a4', '#f2f2f2'],
  },
];

export interface ProcessStep {
  step: string;
  name: string;
  duration: string;
  summary: string;
  activities: string[];
}

export const PROCESS_STEPS: ProcessStep[] = [
  {
    step: '01',
    name: 'Discover',
    duration: 'Week 1',
    summary:
      'Uncovering the authentic character and market positioning of your brand through deep inquiry.',
    activities: [
      'Brand discovery questionnaire & alignment session',
      'Competitor visual audit and white-space analysis',
      'Audience archetype definition',
      'Curated aesthetic moodboards & creative direction',
    ],
  },
  {
    step: '02',
    name: 'Concept',
    duration: 'Week 2 - 3',
    summary:
      'Developing distinct visual directions exploring typography, mark making, and compositional rhythm.',
    activities: [
      '2 - 3 divergent creative design directions',
      'Logomark, typography & color system studies',
      'Real-world mockups (packaging, cards, digital)',
      'Collaborative review & direction convergence',
    ],
  },
  {
    step: '03',
    name: 'Refine',
    duration: 'Week 3 - 4',
    summary:
      'Stress-testing the chosen direction across every physical and digital touchpoint with surgical precision.',
    activities: [
      'Typographic kerning, optical balancing & vector geometry',
      'Color space calibration (CMYK, Pantone, RGB, HEX)',
      'Sub-brand lockups and responsive variations',
      'Two rounds of iterative feedback and tuning',
    ],
  },
  {
    step: '04',
    name: 'Deliver',
    duration: 'Week 4 - 5',
    summary:
      'Packaging all production files and guidelines so your brand looks pristine from day one.',
    activities: [
      'Master vector files (AI, EPS, SVG, PDF, PNG)',
      'Print-ready specifications & die-line guides',
      'Comprehensive Brand Style Guide document',
      '30 days of post-handoff creative support',
    ],
  },
];

export interface PricingPackage {
  id: 'starter' | 'growth' | 'premium';
  name: string;
  tagline: string;
  priceLabel: string;
  price: string;
  budgetOption: string;
  featured?: boolean;
  badge?: string;
  ctaLabel: string;
  features: string[];
}

export const PRICING_PACKAGES: PricingPackage[] = [
  {
    id: 'starter',
    name: 'STARTER',
    tagline: 'For new small businesses looking for a serious, confident launch.',
    priceLabel: 'Starting from',
    price: '$89',
    budgetOption: 'Starter — Starting from $89',
    ctaLabel: 'Choose Starter',
    features: [
      'Primary Logo',
      'Mini Brand Guide',
      '1 revision',
    ],
  },
  {
    id: 'growth',
    name: 'GROWTH',
    tagline: 'Best value for ambitious brands ready to scale consistently.',
    priceLabel: 'Starting from',
    price: '$189',
    budgetOption: 'Growth — Starting from $189',
    featured: true,
    badge: 'Most Popular',
    ctaLabel: 'Choose Growth',
    features: [
      'Full Logo Suite',
      'Brand Identity',
      'Social Media Kit',
      '3 revisions',
    ],
  },
  {
    id: 'premium',
    name: 'PREMIUM',
    tagline: 'An exclusive, complete brand system crafted with priority care.',
    priceLabel: 'Starting from',
    price: '$449',
    budgetOption: 'Premium — Starting from $449',
    ctaLabel: 'Choose Premium',
    features: [
      'Full Brand Identity',
      'Complete Brand Book',
      'Mockups',
      'Priority Support',
      'Unlimited minor revisions',
    ],
  },
];

export function getLocalizedProfile(locale: Locale): DesignerProfile {
  if (locale === 'id') {
    return { ...DESIGNER_PROFILE, ...DESIGNER_PROFILE_ID };
  }
  return DESIGNER_PROFILE;
}

export function getLocalizedMarqueeItems(locale: Locale): string[] {
  if (locale === 'id' && MARQUEE_ITEMS_ID.length > 0) {
    return MARQUEE_ITEMS_ID;
  }
  return MARQUEE_ITEMS;
}

export function getLocalizedStats(locale: Locale): PortfolioStat[] {
  if (locale === 'id') {
    return STATS.map((stat, idx) => ({ ...stat, ...(STATS_ID[idx] ?? {}) }));
  }
  return STATS;
}

export function getLocalizedServices(locale: Locale): Service[] {
  if (locale === 'id') {
    return SERVICES.map((service) => ({
      ...service,
      ...(SERVICES_ID[service.id] ?? {}),
    }));
  }
  return SERVICES;
}

export function getLocalizedProjects(locale: Locale): Project[] {
  if (locale === 'id') {
    return PROJECTS.map((project) => ({
      ...project,
      ...(PROJECTS_ID[project.id] ?? {}),
    }));
  }
  return PROJECTS;
}

export function getLocalizedProcessSteps(locale: Locale): ProcessStep[] {
  if (locale === 'id') {
    return PROCESS_STEPS.map((step) => ({
      ...step,
      ...(PROCESS_STEPS_ID[step.step] ?? {}),
    }));
  }
  return PROCESS_STEPS;
}

export function getLocalizedPricingPackages(locale: Locale): PricingPackage[] {
  if (locale === 'id') {
    return PRICING_PACKAGES.map((pkg) => ({
      ...pkg,
      ...(PRICING_PACKAGES_ID[pkg.id] ?? {}),
    }));
  }
  return PRICING_PACKAGES;
}
