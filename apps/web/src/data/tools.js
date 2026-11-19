// Public tools listed at /tools. Add a new tool here and give it a route in App.jsx.
export const TOOLS = [
  {
    slug: 'interview-coach',
    path: '/tools/interview-coach',
    name: 'Interview Coach',
    tagline: 'Turn any interview question into an answer you can actually say out loud.',
    description:
      'Paste the question, add a line about your background if you like, and get a natural, first-person answer: no bullet points, no textbook phrasing. Behavioral, technical, system design and HR questions.',
    tags: ['AI', 'Careers', 'Free'],
    status: 'Live',
  },
  {
    slug: 'hookreel',
    path: '/tools/hookreel',
    name: 'HookReel',
    tagline: 'Long videos and live streams in, captioned vertical clips out.',
    description:
      'Open-source clipping studio. Paste a YouTube, Twitch or Kick link and HookReel finds the moments worth clipping, cuts them to 9:16, adds word-by-word captions and a hook, and can post them for you.',
    tags: ['Video', 'Open source', 'Self-hosted'],
    status: 'Open source',
    icon: '/images/tools/hookreel/icon.svg',
  },
];
