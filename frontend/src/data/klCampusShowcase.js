/**
 * Rich showcase imagery, flagship festival cards, and architectural block metadata
 * tailored to KL Deemed to be University (Green Fields, Vaddeswaram, AP).
 * Uses exclusively local /images/*.jpg assets so photos load instantly without external CORS/403 risk.
 */

export const BLOCK_VISUAL_META = {
  'C-Block': {
    image: '/images/computer-lab.jpg',
    zone: 'Academic Core',
    walk: '4 min from Gate 1',
    highlight: 'Home to CSE, CODE AI & Deep Learning Lab, Cloud Systems, and Rose Hall.',
  },
  'R&D Block': {
    image: '/images/convention-center.jpg',
    zone: 'Research Wing',
    walk: '5 min from Gate 1',
    highlight: 'Houses the 2,000-seat Convention Center, 5G Sandbox, VLSI & DST-FIST research suites.',
  },
  'FED Block': {
    image: '/images/seminar-hall.jpg',
    zone: 'Academic Core',
    walk: '3 min from Gate 1',
    highlight: 'Freshman Engineering Department (1st Year hub), Physics & IT labs, and 550-seat hall.',
  },
  'M-Block': {
    image: '/images/robotics-workshop.jpg',
    zone: 'Research Wing',
    walk: '6 min from Gate 1',
    highlight: 'Mechanical workshops, CNC & mechatronics bay, Fab Lab, and robotics testing arena.',
  },
  'E-Block (EEE)': {
    image: '/images/equipment-lab.jpg',
    zone: 'Research Wing',
    walk: '6 min from Gate 1',
    highlight: 'Power electronics, smart-grid simulators, and high-voltage engineering laboratories.',
  },
  'KLBS Block': {
    image: '/images/meeting-space.jpg',
    zone: 'Academic Core',
    walk: '5 min from Gate 1',
    highlight: 'KL Business School amphitheaters, case-study suites, and corporate placement lounges.',
  },
  'Central Block': {
    image: '/images/convention-center.jpg',
    zone: 'Academic Core',
    walk: '3 min from Gate 1',
    highlight: 'Iconic central hub housing Peacock Hall, 1,500-seat Auditorium & executive wings.',
  },
  'Central Library': {
    image: '/images/library-reading-hall.jpg',
    zone: 'Academic Core',
    walk: '4 min from Gate 1',
    highlight: 'Green-building daylight library with RFID/KOHA self-kiosks, reading hall & discussion pods.',
  },
  'Civil Block': {
    image: '/images/architecture-studio.jpg',
    zone: 'Research Wing',
    walk: '7 min from Gate 1',
    highlight: 'Structural testing frames, geotechnical labs, and smart-city surveying bays.',
  },
  'BT & Life Sciences': {
    image: '/images/biotech-lab.jpg',
    zone: 'Research Wing',
    walk: '8 min from Gate 1',
    highlight: 'Genetic engineering, bioprocessing, and bioinformatics clean-lab suites.',
  },
  'Law & Arch Wing': {
    image: '/images/moot-court.jpg',
    zone: 'Academic Core',
    walk: '6 min from Gate 1',
    highlight: 'KL School of Law Moot Court chamber and Architecture drafting/model-making studios.',
  },
  'Pharmacy Wing': {
    image: '/images/biotech-lab.jpg',
    zone: 'Research Wing',
    walk: '7 min from Gate 1',
    highlight: 'PCI-compliant formulation, pharmacology, and analytical chemistry laboratories.',
  },
  'SAC Complex': {
    image: '/images/media-studio.jpg',
    zone: 'Sports & Fests',
    walk: '5 min from Hostels',
    highlight: 'Heart of 24+ student clubs: Narthana, Raaga, ZeroOne, Vachas, Cine Carnival & eSports.',
  },
  'OAT Grounds': {
    image: '/images/convention-center.jpg',
    zone: 'Sports & Fests',
    walk: '4 min from Hostels',
    highlight: '4,500-capacity Open Air Theatre hosting Surabhi pro-nites, youth fests & concerts.',
  },
  'Indoor Stadium': {
    image: '/images/indoor-stadium.jpg',
    zone: 'Sports & Fests',
    walk: '5 min from Hostels',
    highlight: 'Synthetic badminton courts, table tennis arena, and Cybex fitness gymnasium.',
  },
  'Sports Grounds': {
    image: '/images/cricket-ground.jpg',
    zone: 'Sports & Fests',
    walk: '6 min from Hostels',
    highlight: 'Floodlit cricket turf, basketball courts, football ground, and athletic track.',
  },
};

export const FLAGSHIP_FESTS = [
  {
    id: 'surabhi',
    name: 'SURABHI',
    badge: 'International Cultural Fest',
    window: 'Early March · Annual',
    venue: 'OAT Grounds (4,500)',
    scale: '30,000+ Attendees · 100+ Events',
    tagline: 'Pro-nites, classical & western dance, live bands, theatre, fashion, and global student showcases under Green Fields floodlights.',
    image: '/images/convention-center.jpg',
    scene: 'surabhi',
    accent: 'from-purple-900/85 via-cobalt-deep/65 to-transparent',
    tags: ['Dance', 'Music', 'Fashion', 'Pro-Nite'],
  },
  {
    id: 'samyak',
    name: 'SAMYAK',
    badge: 'National Techno-Management Fest',
    window: 'Late February · Annual',
    venue: 'R&D Convention Center',
    scale: '50+ Tech Tracks · 24h Hackathon',
    tagline: 'National coding marathons, autonomous robotics wars, AI/ML project expos, biz-quizzes, and industry keynotes.',
    image: '/images/robotics-workshop.jpg',
    scene: 'samyak',
    accent: 'from-cobalt-deep/90 via-cobalt/60 to-transparent',
    tags: ['Hackathon', 'Robotics', 'Startups', 'Keynotes'],
  },
  {
    id: 'sac-showcase',
    name: 'SAC Immersion Week',
    badge: '24+ Student Activity Clubs',
    window: 'Late October · Odd Sem',
    venue: 'SAC Complex & Central Lawn',
    scale: 'Daily Workshops & Stage Battles',
    tagline: 'Open-house auditions, acoustic jam circles, film screenings, literary debates, and live demo booths hosted by KL clubs.',
    image: '/images/media-studio.jpg',
    scene: 'sac',
    accent: 'from-emerald-950/85 via-cobalt-deep/60 to-transparent',
    tags: ['Auditions', 'Debates', 'Film', 'Jamming'],
  },
];

export function getClubVisual(club = {}) {
  const txt = `${club.name || ''} ${club.code || ''} ${club.category || ''} ${club.description || ''}`.toLowerCase();
  if (txt.includes('code') || txt.includes('zero') || txt.includes('tech') || txt.includes('ai') || txt.includes('cyber') || txt.includes('cloud') || txt.includes('ieee') || txt.includes('acm') || txt.includes('gdsc')) {
    return { image: '/images/computer-lab.jpg', filterKey: 'TECH', label: 'Tech & Coding' };
  }
  if (txt.includes('robot') || txt.includes('mech') || txt.includes('iot') || txt.includes('drone') || txt.includes('maker')) {
    return { image: '/images/robotics-workshop.jpg', filterKey: 'TECH', label: 'Tech & Robotics' };
  }
  if (txt.includes('dance') || txt.includes('narthan') || txt.includes('music') || txt.includes('raaga') || txt.includes('drama') || txt.includes('abinay') || txt.includes('cultur')) {
    return { image: '/images/seminar-hall.jpg', filterKey: 'CULTURAL', label: 'Cultural Arts' };
  }
  if (txt.includes('film') || txt.includes('photo') || txt.includes('media') || txt.includes('radio') || txt.includes('cine')) {
    return { image: '/images/media-studio.jpg', filterKey: 'MEDIA', label: 'Media & Film' };
  }
  if (txt.includes('sport') || txt.includes('cricket') || txt.includes('fitness') || txt.includes('esport') || txt.includes('badminton')) {
    return { image: '/images/basketball-court.jpg', filterKey: 'SPORTS', label: 'Sports & Gaming' };
  }
  if (txt.includes('lit') || txt.includes('vachas') || txt.includes('debate') || txt.includes('toast') || txt.includes('nss') || txt.includes('ncc') || txt.includes('social')) {
    return { image: '/images/library-reading-hall.jpg', filterKey: 'LEADERSHIP', label: 'Literary & Social' };
  }
  return { image: '/images/meeting-space.jpg', filterKey: 'TECH', label: club.category || 'SAC Club' };
}

export function getEventVisual(ev = {}) {
  const cat = String(ev.category || '').toUpperCase();
  if (cat === 'HACKATHON') return '/images/computer-lab.jpg';
  if (cat === 'CULTURAL') return '/images/convention-center.jpg';
  if (cat === 'SEMINAR') return '/images/seminar-hall.jpg';
  if (cat === 'COMPETITION') return '/images/robotics-workshop.jpg';
  return '/images/meeting-space.jpg';
}
