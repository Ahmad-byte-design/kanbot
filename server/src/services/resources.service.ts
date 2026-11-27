/**
 * Todo analysis: maps a todo's title, description, labels and type to a small
 * set of hand-picked articles, docs and repos.
 *
 * The catalog is deterministic and offline on purpose. It gives useful,
 * working links in mock mode (no API key, no network) and never invents URLs,
 * which an LLM would do. Every link is a stable, well-known resource.
 */
import type { TodoRecord } from '../db/store.js';
import type { TodoAnalysisResponse, TodoResource } from '../types/api.js';

interface Topic {
  id: string;
  /** Shown in the UI, e.g. "authentication and JWT". */
  label: string;
  keywords: string[];
  resources: TodoResource[];
}

const article = (title: string, url: string, source: string, description: string): TodoResource => ({
  title,
  url,
  source,
  kind: 'article',
  description,
});

const docs = (title: string, url: string, source: string, description: string): TodoResource => ({
  title,
  url,
  source,
  kind: 'docs',
  description,
});

const repo = (title: string, url: string, source: string, description: string): TodoResource => ({
  title,
  url,
  source,
  kind: 'repo',
  description,
});

const TOPICS: Topic[] = [
  {
    id: 'auth',
    label: 'authentication and JWT',
    keywords: [
      'auth', 'authentication', 'authorization', 'login', 'signin', 'sign in', 'logout', 'jwt',
      'token', 'tokens', 'session', 'sessions', 'password', 'passwords', 'register', 'registration',
      'oauth', 'bearer', 'refresh token', 'credentials', 'unauthorized', 'permission', 'permissions',
    ],
    resources: [
      docs(
        'OWASP JSON Web Token Cheat Sheet',
        'https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_Cheat_Sheet.html',
        'OWASP',
        'How to validate, store and expire JWTs without the common security mistakes.',
      ),
      article(
        'Essential JWT Security Best Practices for Developers',
        'https://dev.to/rahuls24/essential-jwt-security-best-practices-for-developers-7k5',
        'dev.to',
        'Short read on expiry, signing algorithms and where to keep the token.',
      ),
      article(
        'JWT authentication: Best practices and when to use it',
        'https://blog.logrocket.com/jwt-authentication-best-practices/',
        'LogRocket',
        'A longer guide with the trade-offs of JWT-based sessions.',
      ),
      docs(
        'MDN: HTTP authentication',
        'https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Authentication',
        'MDN',
        'The HTTP-level view of credentials, challenges and the Authorization header.',
      ),
    ],
  },
  {
    id: 'react',
    label: 'React and component design',
    keywords: [
      'react', 'component', 'components', 'hook', 'hooks', 'jsx', 'tsx', 'props', 'state',
      'usestate', 'useeffect', 'usememo', 'usecallback', 'context', 'reducer', 'rendering', 'render',
      'effect', 'effects', 'side effect',
    ],
    resources: [
      docs(
        'React: Learn React',
        'https://react.dev/learn',
        'react.dev',
        'The official tutorial path: components, props, state and rendering.',
      ),
      docs(
        'React: Describing the UI',
        'https://react.dev/learn/describing-the-ui',
        'react.dev',
        'How to break a screen into components and pass data between them.',
      ),
      docs(
        'React: You Might Not Need an Effect',
        'https://react.dev/learn/you-might-not-need-an-effect',
        'react.dev',
        'Avoids the most common useEffect bugs and unnecessary re-renders.',
      ),
    ],
  },
  {
    id: 'typescript',
    label: 'TypeScript types',
    keywords: [
      'typescript', 'type', 'types', 'typing', 'typecheck', 'interface', 'interfaces', 'generic',
      'generics', 'tsconfig', 'tsx', 'typing', 'discriminated union', 'narrowing',
    ],
    resources: [
      docs(
        'TypeScript Handbook',
        'https://www.typescriptlang.org/docs/handbook/intro.html',
        'typescriptlang.org',
        'The official reference for everyday types, narrowing, generics and more.',
      ),
      article(
        'Beginner’s TypeScript tutorial',
        'https://www.totaltypescript.com/tutorials/beginners-typescript',
        'Total TypeScript',
        'Free interactive exercises for typing props, state and API data.',
      ),
    ],
  },
  {
    id: 'forms',
    label: 'forms and validation',
    keywords: [
      'form', 'forms', 'validation', 'validate', 'input', 'inputs', 'field', 'fields',
      'react hook form', 'react-hook-form', 'zod', 'schema', 'schemas', 'submit', 'submission',
      'error message', 'error messages',
    ],
    resources: [
      docs(
        'react-hook-form: Get Started',
        'https://react-hook-form.com/get-started',
        'react-hook-form.com',
        'Form state, field registration and validation errors without re-render noise.',
      ),
      docs(
        'Zod documentation',
        'https://zod.dev/',
        'zod.dev',
        'Schema-first validation that also infers the TypeScript type.',
      ),
      article(
        'Debouncing in React',
        'https://www.developerway.com/posts/debouncing-in-react',
        'Developer Way',
        'Debounce search and validation without stale results or extra requests.',
      ),
    ],
  },
  {
    id: 'data',
    label: 'API data fetching and caching',
    keywords: [
      'api', 'apis', 'fetch', 'fetching', 'axios', 'http', 'https', 'request', 'requests', 'rest',
      'endpoint', 'endpoints', 'query', 'queries', 'mutation', 'mutations', 'cache', 'caching',
      'tanstack', 'react query', 'data fetching', 'loading', 'error state', 'error states',
      'invalidate', 'invalidation', 'optimistic',
    ],
    resources: [
      docs(
        'TanStack Query: Overview',
        'https://tanstack.com/query/latest/docs/framework/react/overview',
        'TanStack',
        'Server-state caching, loading/error states and background refetching.',
      ),
      docs(
        'TanStack Query: Query Keys',
        'https://tanstack.com/query/latest/docs/framework/react/guides/query-keys',
        'TanStack',
        'How to structure keys so invalidation refreshes exactly the right data.',
      ),
      docs(
        'TanStack Query: Optimistic Updates',
        'https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates',
        'TanStack',
        'Update the UI immediately, then roll back if the request fails.',
      ),
      docs(
        'MDN: Using the Fetch API',
        'https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch',
        'MDN',
        'The browser fundamentals behind every API client.',
      ),
    ],
  },
  {
    id: 'dnd',
    label: 'drag and drop',
    keywords: [
      'drag', 'drop', 'drag and drop', 'dnd', 'sortable', 'reorder', 'reordering', 'kanban',
      'board', 'column', 'columns', 'move', 'moving',
    ],
    resources: [
      docs(
        'dnd-kit: Quickstart',
        'https://dndkit.com/react/quickstart',
        'dnd-kit',
        'Sensors, draggable and droppable: the smallest working drag-and-drop setup.',
      ),
      docs(
        'dnd-kit: Multiple Sortable Lists',
        'https://dndkit.com/react/guides/multiple-sortable-lists',
        'dnd-kit',
        'The kanban pattern: move items within a list and between lists.',
      ),
      article(
        'Build a Kanban board with dnd-kit and React',
        'https://blog.logrocket.com/build-kanban-board-dnd-kit-react/',
        'LogRocket',
        'A complete walkthrough with columns, cards and cross-column sorting.',
      ),
      docs(
        'dnd-kit: Accessibility',
        'https://dndkit.com/guides/accessibility',
        'dnd-kit',
        'Keyboard dragging and screen-reader announcements for every drag interaction.',
      ),
    ],
  },
  {
    id: 'testing',
    label: 'testing',
    keywords: [
      'test', 'tests', 'testing', 'unit', 'vitest', 'jest', 'coverage', 'mock', 'mocks', 'spec',
      'storybook', 'playwright', 'e2e', 'end to end', 'regression', 'assertion', 'assertions',
    ],
    resources: [
      docs(
        'Vitest Guide',
        'https://vitest.dev/guide/',
        'vitest.dev',
        'Fast unit tests with the Vite config you already have.',
      ),
      docs(
        'React Testing Library',
        'https://testing-library.com/docs/react-testing-library/intro/',
        'testing-library.com',
        'Test components the way a user uses them: roles, labels and text.',
      ),
      docs(
        'Playwright: Introduction',
        'https://playwright.dev/docs/intro',
        'playwright.dev',
        'End-to-end browser tests for the full sprint flow.',
      ),
      docs(
        'Storybook documentation',
        'https://storybook.js.org/docs',
        'storybook.js.org',
        'Build and review UI states in isolation before wiring them up.',
      ),
    ],
  },
  {
    id: 'a11y',
    label: 'accessibility',
    keywords: [
      'accessibility', 'a11y', 'aria', 'keyboard', 'screen reader', 'focus', 'wcag', 'contrast',
      'semantic', 'semantics', 'tab', 'tab order', 'skip link',
    ],
    resources: [
      docs(
        'WCAG 2.2 Quick Reference',
        'https://www.w3.org/WAI/WCAG22/quickref/',
        'W3C WAI',
        'The checklist behind keyboard access, contrast and screen-reader support.',
      ),
      docs(
        'W3C WAI Tutorials',
        'https://www.w3.org/WAI/tutorials/',
        'W3C WAI',
        'Practical guides for forms, menus, tables and page structure.',
      ),
      docs(
        'WAI-ARIA Authoring Practices: Dialog pattern',
        'https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/',
        'W3C WAI',
        'Focus trap, Escape to close and labelling a modal correctly.',
      ),
    ],
  },
  {
    id: 'styling',
    label: 'UI styling, layout and theming',
    keywords: [
      'css', 'style', 'styles', 'styling', 'tailwind', 'design', 'ui', 'layout', 'responsive',
      'mobile', 'breakpoint', 'breakpoints', 'grid', 'flex', 'flexbox', 'spacing', 'colour', 'color',
      'typography', 'theme', 'themes', 'dark mode', 'light mode', 'dark', 'light', 'rtl', 'sidebar',
    ],
    resources: [
      docs(
        'Tailwind CSS documentation',
        'https://tailwindcss.com/docs',
        'tailwindcss.com',
        'Utility classes, layout primitives and responsive variants.',
      ),
      docs(
        'web.dev: Learn CSS',
        'https://web.dev/learn/css',
        'web.dev',
        'The CSS mental model: the box model, selectors, layout and colour.',
      ),
      docs(
        'web.dev: Learn Design',
        'https://web.dev/learn/design',
        'web.dev',
        'Layout, typography and colour decisions for a clear interface.',
      ),
      docs(
        'Tailwind CSS: Dark mode',
        'https://tailwindcss.com/docs/dark-mode',
        'tailwindcss.com',
        'The class-based dark theme pattern used by many React apps.',
      ),
    ],
  },
  {
    id: 'performance',
    label: 'performance',
    keywords: [
      'performance', 'slow', 'speed', 'optimization', 'optimisation', 'bundle', 'lazy', 'lazy loading',
      'vitals', 'memo', 'memoization', 're-render', 'rerender', 'profile', 'profiling',
    ],
    resources: [
      docs(
        'Core Web Vitals',
        'https://web.dev/articles/vitals',
        'web.dev',
        'The three user-facing metrics to check before shipping.',
      ),
      docs(
        'web.dev: Learn Performance',
        'https://web.dev/learn/performance',
        'web.dev',
        'A structured course from loading to rendering and runtime cost.',
      ),
      docs(
        'MDN: Web performance',
        'https://developer.mozilla.org/en-US/docs/Web/Performance',
        'MDN',
        'Reference for lazy loading, caching and measuring real user experience.',
      ),
    ],
  },
  {
    id: 'security',
    label: 'web security',
    keywords: [
      'security', 'secure', 'owasp', 'xss', 'csrf', 'injection', 'sanitize', 'sanitization',
      'vulnerability', 'vulnerabilities', 'csp', 'content security policy', 'secrets', 'cors',
    ],
    resources: [
      docs(
        'OWASP Top 10',
        'https://owasp.org/www-project-top-ten/',
        'OWASP',
        'The most critical web application security risks and how to avoid them.',
      ),
      docs(
        'MDN: Types of attacks',
        'https://developer.mozilla.org/en-US/docs/Web/Security/Types_of_attacks',
        'MDN',
        'XSS, CSRF, clickjacking and the browser defences against them.',
      ),
    ],
  },
  {
    id: 'ai',
    label: 'AI and prompt engineering',
    keywords: [
      'ai', 'llm', 'openai', 'prompt', 'prompts', 'model', 'models', 'chatbot', 'assistant',
      'embedding', 'embeddings', 'completion', 'completions', 'anthropic', 'gemini', 'openrouter',
      'generation', 'summarize', 'summarise', 'summary',
    ],
    resources: [
      docs(
        'Prompt Engineering Guide',
        'https://www.promptingguide.ai/',
        'promptingguide.ai',
        'Techniques for clearer instructions, examples and structured JSON output.',
      ),
      docs(
        'OpenRouter: Quickstart',
        'https://openrouter.ai/docs/quickstart',
        'OpenRouter',
        'One OpenAI-compatible API for many models and providers.',
      ),
      docs(
        'react-markdown',
        'https://github.com/remarkjs/react-markdown',
        'GitHub',
        'Render Markdown replies as React elements; raw HTML stays disabled.',
      ),
    ],
  },
  {
    id: 'database',
    label: 'databases and SQL',
    keywords: [
      'database', 'databases', 'sql', 'postgres', 'postgresql', 'mysql', 'sqlite', 'prisma', 'orm',
      'migration', 'migrations', 'index', 'indexes', 'transaction', 'transactions', 'relation',
      'relations', 'foreign key',
    ],
    resources: [
      docs(
        'PostgreSQL Tutorial',
        'https://www.postgresql.org/docs/current/tutorial.html',
        'postgresql.org',
        'Tables, joins, transactions and indexes from the official docs.',
      ),
      docs(
        'Prisma: Getting started',
        'https://www.prisma.io/docs/getting-started',
        'prisma.io',
        'A typed ORM workflow: schema, migrations and queries.',
      ),
      docs(
        'SQLBolt',
        'https://sqlbolt.com/',
        'sqlbolt.com',
        'Interactive SQL lessons if you want to practise the basics first.',
      ),
    ],
  },
  {
    id: 'backend',
    label: 'Node.js and Express',
    keywords: [
      'backend', 'server', 'node', 'nodejs', 'express', 'route', 'routes', 'routing', 'middleware',
      'controller', 'controllers', 'endpoint', 'endpoints', 'rest', 'handler', 'handlers',
    ],
    resources: [
      docs(
        'Express: Routing',
        'https://expressjs.com/en/guide/routing.html',
        'expressjs.com',
        'Route params, handlers and splitting routes into routers.',
      ),
      docs(
        'Node.js: Learn',
        'https://nodejs.org/en/learn',
        'nodejs.org',
        'The Node runtime, modules, async work and the built-in APIs.',
      ),
    ],
  },
  {
    id: 'devops',
    label: 'Git, CI and deployment',
    keywords: [
      'git', 'github', 'commit', 'commits', 'branch', 'branches', 'merge', 'pull request', 'pull requests',
      'ci', 'cd', 'pipeline', 'pipelines', 'deploy', 'deployment', 'docker', 'container', 'containers',
      'kubernetes', 'vercel', 'netlify', 'release', 'releases',
    ],
    resources: [
      docs(
        'Pro Git book',
        'https://git-scm.com/book/en/v2',
        'git-scm.com',
        'Branches, merging and undoing mistakes, explained from the ground up.',
      ),
      docs(
        'GitHub Actions: Quickstart',
        'https://docs.github.com/en/actions/quickstart',
        'GitHub Docs',
        'A first workflow that installs, tests and builds on every push.',
      ),
      docs(
        'Docker: Get started',
        'https://docs.docker.com/get-started/',
        'docker.com',
        'Package the app and its runtime into a repeatable container.',
      ),
    ],
  },
  {
    id: 'i18n',
    label: 'localization and RTL',
    keywords: [
      'i18n', 'localization', 'localisation', 'translate', 'translation', 'translations', 'locale',
      'locales', 'rtl', 'arabic', 'language', 'languages', 'multilingual', 'direction',
    ],
    resources: [
      docs(
        'MDN: Intl',
        'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl',
        'MDN',
        'Locale-aware dates, numbers and collation with the built-in Intl API.',
      ),
      docs(
        'W3C Internationalization Quick Tips',
        'https://www.w3.org/International/quicktips/',
        'W3C',
        'Short, practical rules for language tags, direction and text layout.',
      ),
    ],
  },
  {
    id: 'markdown',
    label: 'Markdown rendering',
    keywords: ['markdown', 'md', 'commonmark', 'rich text', 'richtext', 'mdx'],
    resources: [
      docs(
        'CommonMark: Markdown reference',
        'https://commonmark.org/help/',
        'commonmark.org',
        'The syntax cheat sheet for headings, lists, code and links.',
      ),
      repo(
        'react-markdown',
        'https://github.com/remarkjs/react-markdown',
        'GitHub',
        'Safely render Markdown in React without injecting raw HTML.',
      ),
    ],
  },
  {
    id: 'animation',
    label: 'animation and motion',
    keywords: [
      'animation', 'animations', 'animate', 'motion', 'framer', 'framer motion', 'transition',
      'transitions', 'microinteraction', 'microinteractions', 'spring',
    ],
    resources: [
      docs(
        'Motion for React',
        'https://motion.dev/docs',
        'motion.dev',
        'Enter/exit animations, layout transitions and gesture support.',
      ),
      docs(
        'MDN: prefers-reduced-motion',
        'https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion',
        'MDN',
        'Respect the user setting that asks for less motion.',
      ),
    ],
  },
  {
    id: 'routing',
    label: 'routing and navigation',
    keywords: [
      'router', 'routing', 'route', 'routes', 'navigation', 'navigate', 'url', 'urls', 'deep link',
      'redirect', 'guard', 'guards', 'protected route', 'protected routes', 'nested route',
    ],
    resources: [
      docs(
        'React Router: Routing',
        'https://reactrouter.com/start/data/routing',
        'reactrouter.com',
        'Nested routes, layout routes and URL parameters.',
      ),
      docs(
        'React Router: Navigating',
        'https://reactrouter.com/start/data/navigating',
        'reactrouter.com',
        'Links, programmatic navigation and redirects after an action.',
      ),
    ],
  },
  {
    id: 'search',
    label: 'search, filters and pagination',
    keywords: [
      'search', 'filter', 'filters', 'filtering', 'pagination', 'paginate', 'page', 'pages', 'sort',
      'sorting', 'debounce', 'debouncing', 'query string', 'query params',
    ],
    resources: [
      article(
        'Debouncing in React',
        'https://www.developerway.com/posts/debouncing-in-react',
        'Developer Way',
        'Debounce a search box without stale results or wasted requests.',
      ),
      docs(
        'MDN: URLSearchParams',
        'https://developer.mozilla.org/en-US/docs/Web/API/URLSearchParams',
        'MDN',
        'Keep filters and pagination in the URL so links and reloads work.',
      ),
    ],
  },
  {
    id: 'dates',
    label: 'dates and timelines',
    keywords: [
      'date', 'dates', 'calendar', 'timeline', 'gantt', 'time', 'timezone', 'timezones', 'duration',
      'due date', 'deadline', 'schedule', 'scheduling',
    ],
    resources: [
      docs(
        'date-fns: Getting Started',
        'https://date-fns.org/docs/Getting-Started',
        'date-fns.org',
        'Formatting, differences and immutable date arithmetic.',
      ),
      docs(
        'MDN: Intl.DateTimeFormat',
        'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat',
        'MDN',
        'Locale-aware date formatting without a library.',
      ),
    ],
  },
  {
    id: 'files',
    label: 'file and image upload',
    keywords: [
      'upload', 'uploads', 'file', 'files', 'image', 'images', 'avatar', 'avatars', 'attachment',
      'attachments', 'picture', 'photo', 'camera',
    ],
    resources: [
      docs(
        'MDN: Using files from web applications',
        'https://developer.mozilla.org/en-US/docs/Web/API/File_API/Using_files_from_web_applications',
        'MDN',
        'File inputs, drag-and-drop uploads and reading files in the browser.',
      ),
    ],
  },
  {
    id: 'realtime',
    label: 'notifications and real-time updates',
    keywords: [
      'notification', 'notifications', 'toast', 'toasts', 'alert', 'alerts', 'websocket', 'websockets',
      'realtime', 'real time', 'sse', 'server sent events', 'push', 'polling',
    ],
    resources: [
      docs(
        'MDN: WebSockets API',
        'https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API',
        'MDN',
        'A persistent two-way connection for live updates.',
      ),
      docs(
        'MDN: Notifications API',
        'https://developer.mozilla.org/en-US/docs/Web/API/Notifications_API',
        'MDN',
        'Browser notifications, including the permission prompt.',
      ),
    ],
  },
  {
    id: 'debugging',
    label: 'debugging and fixing bugs',
    keywords: [
      'bug', 'bugs', 'fix', 'fixes', 'error', 'errors', 'crash', 'crashes', 'debug', 'debugging',
      'issue', 'issues', 'broken', 'fail', 'failure', 'failures', 'regression',
    ],
    resources: [
      docs(
        'Chrome DevTools',
        'https://developer.chrome.com/docs/devtools',
        'Chrome for Developers',
        'Breakpoints, the console, network inspection and performance panels.',
      ),
      docs(
        'MDN: Debugging JavaScript',
        'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Debugging_JavaScript',
        'MDN',
        'A gentle introduction to reading errors and stepping through code.',
      ),
    ],
  },
];

const FALLBACK_RESOURCES: TodoResource[] = [
  docs(
    'MDN Web Docs',
    'https://developer.mozilla.org/en-US/docs/Web',
    'MDN',
    'The reference for HTML, CSS, JavaScript and browser APIs.',
  ),
  docs(
    'web.dev: Learn',
    'https://web.dev/learn',
    'web.dev',
    'Structured courses on CSS, JavaScript, accessibility and performance.',
  ),
  article(
    'freeCodeCamp News',
    'https://www.freecodecamp.org/news/',
    'freeCodeCamp',
    'Practical tutorials and explanations from working developers.',
  ),
];

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'in', 'into', 'is', 'it', 'of',
  'on', 'or', 'our', 'that', 'the', 'their', 'then', 'this', 'to', 'up', 'use', 'using', 'we', 'with',
  'add', 'create', 'make', 'new', 'update', 'build', 'implement', 'support', 'allow', 'show', 'page',
]);

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9+#.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokensOf(value: string): Set<string> {
  return new Set(
    normalize(value)
      .split(' ')
      .filter((token) => token.length > 1 && !STOP_WORDS.has(token)),
  );
}

interface ScoredTopic {
  topic: Topic;
  score: number;
}

function scoreTopic(
  topic: Topic,
  title: string,
  all: string,
  titleTokens: Set<string>,
  allTokens: Set<string>,
  labelTokens: Set<string>,
): number {
  let score = 0;

  for (const keyword of topic.keywords) {
    if (keyword.includes(' ')) {
      if (title.includes(keyword)) score += 3;
      else if (all.includes(keyword)) score += 2;
      if (labelTokens.has(keyword)) score += 2;
      continue;
    }

    // Match simple plurals both ways: "test" ↔ "tests", "column" ↔ "columns".
    const variants = [keyword, keyword.replace(/s$/, ''), `${keyword.replace(/s$/, '')}s`];
    const inTitle = variants.some((variant) => titleTokens.has(variant));
    const inAll = variants.some((variant) => allTokens.has(variant));
    const inLabels = variants.some((variant) => labelTokens.has(variant));

    if (inTitle) score += 2;
    else if (inAll) score += 1;
    if (inLabels) score += 2;
  }

  return score;
}

/** Picks the topics that best match the todo, best first. */
function matchTopics(todo: TodoRecord, sprintGoal: string): ScoredTopic[] {
  const allText = [todo.title, todo.description, ...todo.labels, todo.type, sprintGoal].join(' ');
  const title = normalize(todo.title);
  const all = normalize(allText);
  const titleTokens = tokensOf(todo.title);
  const allTokens = tokensOf(allText);
  const labelTokens = tokensOf(todo.labels.join(' '));

  return TOPICS.map((topic) => ({
    topic,
    score: scoreTopic(topic, title, all, titleTokens, allTokens, labelTokens),
  }))
    .filter((scored) => scored.score > 0)
    .sort((a, b) => b.score - a.score || a.topic.label.localeCompare(b.topic.label))
    .slice(0, 3);
}

function searchLinks(todo: TodoRecord, sprintGoal: string): TodoResource[] {
  const goalWords = normalize(sprintGoal).split(' ').filter(Boolean).slice(0, 4).join(' ');
  const query = [todo.title, ...todo.labels.slice(0, 3), goalWords]
    .filter(Boolean)
    .join(' ')
    .trim()
    .slice(0, 100);
  const encoded = encodeURIComponent(query);

  return [
    {
      title: `Search dev.to for “${query}”`,
      url: `https://dev.to/search?q=${encoded}`,
      source: 'dev.to',
      kind: 'search',
      description: 'Community articles and tutorials about this exact topic.',
    },
    {
      title: `Search GitHub for “${query}”`,
      url: `https://github.com/search?q=${encoded}&type=repositories`,
      source: 'GitHub',
      kind: 'search',
      description: 'Repositories and example projects you can read or clone.',
    },
    {
      title: `Search Stack Overflow for “${query}”`,
      url: `https://stackoverflow.com/search?q=${encoded}`,
      source: 'Stack Overflow',
      kind: 'search',
      description: 'Answers to concrete problems other developers already hit.',
    },
  ];
}

/** GET /todos/:todoId/analysis — curated learning resources for one todo. */
export function analyzeTodo(todo: TodoRecord, sprintGoal?: string): TodoAnalysisResponse {
  const goal = sprintGoal?.trim() ?? '';
  const matches = matchTopics(todo, goal);
  const topics = matches.map((match) => match.topic.label);

  const seen = new Set<string>();
  const resources: TodoResource[] = [];

  for (const match of matches) {
    for (const resource of match.topic.resources) {
      if (seen.has(resource.url)) continue;
      seen.add(resource.url);
      resources.push(resource);
      if (resources.length === 6) break;
    }
    if (resources.length === 6) break;
  }

  if (resources.length < 3) {
    for (const resource of FALLBACK_RESOURCES) {
      if (seen.has(resource.url)) continue;
      seen.add(resource.url);
      resources.push(resource);
      if (resources.length === 3) break;
    }
  }

  const goalContext = goal ? ` It also uses the sprint goal “${goal}” for context.` : '';
  const summary =
    topics.length > 0
      ? `Hand-picked resources about ${topics.join(', ')}.${goalContext}`
      : `No specific topic was detected for “${todo.title}”. Use the search links to look it up.${goalContext}`;

  return {
    todoId: todo.id,
    todoKey: todo.key,
    title: todo.title,
    ...(goal ? { sprintGoal: goal } : {}),
    summary,
    topics,
    resources,
    searchLinks: searchLinks(todo, goal),
  };
}
