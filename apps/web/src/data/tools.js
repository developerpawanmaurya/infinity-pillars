// Free tools listed on /tools. `href` is either an internal route (hosted
// here) or an absolute URL (runs on its own server).
export const TOOLS = [
  {
    slug: 'interview-coach',
    name: 'Interview Coach',
    tagline: 'Walk in knowing what they’ll ask.',
    description:
      'Paste your resume and a job description. Get a match score, the questions this interviewer is likely to ask with answers built from your own experience, a timed mock interview with feedback, and a one-page cheat sheet.',
    features: ['Fit report & match score', 'Predicted questions with full answers', 'Mock interview with scoring', 'Cheat sheet & STAR stories'],
    href: '/tools/interview-coach',
    cta: 'Start prepping',
    secondary: { label: 'Run it inside Claude', href: 'https://claude.ai/artifact/8ztgBbwv8brfXBaZk5xkx1' },
    tag: 'AI · Careers',
  },
  {
    slug: 'hookreel',
    name: 'HookReel',
    tagline: 'Clip live streams while they’re still live.',
    description:
      'Turn long videos and Twitch, Kick or YouTube streams into captioned vertical clips for Shorts, Reels and TikTok. AI finds the moments worth clipping, adds word-by-word captions and a hook, and can post them for you. Free and open source: run it on your own computer or server, with your own AI key.',
    features: ['Clips VODs and live streams', 'Word-by-word captions, 9:16', 'Auto-posting with daily caps', 'Self-host free, any AI provider'],
    // Our hosted instance is private (sign-up limited to us), so this is a
    // showcase: the landing page shows it off, GitHub is how people use it.
    // TODO: switch to https://hookreel.infinitypillars.com once the DNS record
    // and HOOKREEL_DOMAIN change on the Oracle server are live.
    href: 'https://130-210-19-159.sslip.io',
    cta: 'See it in action',
    secondary: { label: 'Get it free on GitHub', href: 'https://github.com/developerpawanmaurya/HookReel' },
    tag: 'AI · Video',
  },
];
