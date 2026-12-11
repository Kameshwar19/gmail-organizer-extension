

const CATEGORIES = {
    devpost: {
        keywords: ['devpost'],
        senders: ['devpost', 'hackathon@devpost.com', 'info@devpost.com', 'no-reply@devpost.com', 'team@devpost.com'],
        color: '#003e54'
    },
    unstop: {
        keywords: ['unstop'],
        senders: ['unstop', 'team@unstop.com', 'support@unstop.com', 'updates@unstop.com'],
        color: '#1c4980'
    },
    hackathon: {
        keywords: ['hackathon', 'hackerearth', 'devfolio', 'ctf', 'coding', 'tournament', 'challenge', 'codechef', 'leetcode', 'hackerrank'],
        senders: ['hackerrank', 'codechef', 'leetcode', 'devfolio', 'hackerearth', 'kaggle', 'mlh'],
        color: 'var(--color-hackathon)'
    },
    competitions: {
        keywords: ['contest', 'prize', 'competition', 'award', 'swag'],
        senders: [],
        color: 'var(--color-competition)'
    },
    academics: {
        keywords: ['assignment', 'grade', 'exam', 'quiz', 'syllabus', 'canvas', 'moodle', 'lecture', 'class', 'course', 'faculty', 'coursera', 'udemy', 'edx', 'library', 'fees', 'finance', 'bursar', 'registrar'],
        senders: ['canvas', 'moodle', 'blackboard', 'coursera', 'edx', 'udemy', 'professor', 'university', 'instructure', 'admin', 'finance', 'library', 'bursar'],
        color: 'var(--color-academic)'
    },
    internships: {
        keywords: ['intern', 'internship', 'stipend', 'hiring', 'job', 'career', 'resume', 'summer analyst', 'recruitment', 'offer', 'linkedin', 'indeed'],
        senders: ['linkedin', 'indeed', 'glassdoor', 'handshake', 'careers', 'recruiting', 'hr@', 'talent'],
        color: 'var(--color-internship)'
    },
    general: {
        keywords: [], // Catch-all for everything else
        senders: [],
        color: '#757575'
    },
    principal: {
        keywords: [], // Strict: Sender only
        senders: ['principal@citchennai.net', 'officecox@citchennai.net'],
        color: '#d32f2f' // Red for importance
    },
    urgent: {
        keywords: [
            'days left', 'day left', 'hours left', 'hour left',
            'minutes left', 'minute left', 'days remaining', 'day remaining',
            'hours remaining', 'hour remaining', 'deadline', 'last date',
            'due date', 'ends in', 'expires in', 'closing soon',
            'final day', 'final hours', 'last day'
        ],
        senders: [],
        color: '#e11d48'
    }
};

let currentCategory = 'all';
let baseViewHash = '#inbox';
let activeSearchQuery = '';
let lastIndicatorRect = null;
let isSortingUrgent = false;

function getCleanBaseHash(hash) {
    const h = (hash || '#inbox').split('?')[0];
    if (h.startsWith('#search/')) return '#inbox';
    // Strip pagination (/p2) or thread IDs so returning to "All" lands on the folder list
    const parts = h.split('/');
    if (parts[0] === '#category' || parts[0] === '#label') {
        return parts.slice(0, 2).join('/');
    }
    return parts[0] || '#inbox';
}

function getViewScopePrefix(hash) {
    const clean = getCleanBaseHash(hash);
    if (clean === '#all') return '';
    if (clean === '#inbox' || clean === '#category/primary') return 'in:inbox';
    if (clean === '#starred') return 'is:starred';
    if (clean === '#sent') return 'in:sent';
    if (clean === '#drafts') return 'in:drafts';
    if (clean === '#imp') return 'is:important';
    if (clean === '#snoozed') return 'in:snoozed';
    if (clean === '#scheduled') return 'in:scheduled';
    if (clean === '#trash') return 'in:trash';
    if (clean === '#spam') return 'in:spam';
    if (clean.startsWith('#category/')) {
        const cat = clean.slice('#category/'.length);
        return `category:${cat}`;
    }
    if (clean.startsWith('#label/')) {
        const label = decodeURIComponent(clean.slice('#label/'.length));
        return `label:"${label}"`;
    }
    return 'in:inbox';
}

function formatSearchTerm(term) {
    return /\s/.test(term) ? `"${term}"` : term;
}

function getCategoryTerms(catId) {
    const config = CATEGORIES[catId];
    if (!config) return [];

    const terms = new Set();
    (config.keywords || []).forEach(kw => terms.add(formatSearchTerm(kw)));
    (config.senders || []).forEach(sender => {
        if (!config.keywords || !config.keywords.includes(sender)) {
            terms.add(`from:${formatSearchTerm(sender)}`);
        }
    });
    return [...terms];
}

function buildCategoryQuery(catId) {
    if (catId === 'general') {
        const excluded = new Set();
        Object.keys(CATEGORIES).forEach(id => {
            if (id === 'general') return;
            getCategoryTerms(id).forEach(t => excluded.add(t));
        });
        return `-(${[...excluded].join(' OR ')})`;
    }

    const terms = getCategoryTerms(catId);
    return `(${terms.join(' OR ')})`;
}

function buildSearchHash(catId, viewHash) {
    const scope = getViewScopePrefix(viewHash);
    const catQuery = buildCategoryQuery(catId);
    const fullQuery = scope ? `${scope} ${catQuery}` : catQuery;
    return `#search/${encodeURIComponent(fullQuery)}`;
}

function normalizeSearchQuery(hash) {
    if (!hash || !hash.startsWith('#search/')) return '';
    const withoutPrefix = hash.slice('#search/'.length).split('?')[0];
    const queryPart = withoutPrefix.split('/')[0];
    try {
        return decodeURIComponent(queryPart.replace(/\+/g, ' ')).trim();
    } catch {
        return queryPart.trim();
    }
}

function isMatchingActiveSearch(hash) {
    if (!activeSearchQuery) return false;
    return normalizeSearchQuery(hash) === activeSearchQuery;
}

function updateActiveIndicator(immediate = false) {
    const bar = document.getElementById('student-organizer-bar');
    if (!bar) return;

    const indicator = bar.querySelector('.so-active-indicator');
    const activeChip = bar.querySelector(`.so-category-chip[data-category="${currentCategory}"]`);
    if (!indicator || !activeChip) return;

    const targetLeft = activeChip.offsetLeft;
    const targetWidth = activeChip.offsetWidth;
    const targetHeight = activeChip.offsetHeight;
    if (!targetWidth) return;

    if (immediate) {
        const prevTransition = indicator.style.transition;
        indicator.style.transition = 'none';
        indicator.style.width = `${targetWidth}px`;
        indicator.style.height = `${targetHeight}px`;
        indicator.style.transform = `translate3d(${targetLeft}px, -50%, 0)`;
        indicator.style.opacity = '1';
        indicator.getBoundingClientRect();
        indicator.style.transition = prevTransition;
    } else {
        indicator.style.width = `${targetWidth}px`;
        indicator.style.height = `${targetHeight}px`;
        indicator.style.transform = `translate3d(${targetLeft}px, -50%, 0)`;
        indicator.style.opacity = '1';
    }

    lastIndicatorRect = { left: targetLeft, width: targetWidth, height: targetHeight };
}

function syncActiveChip() {
    const chips = document.querySelectorAll('.so-category-chip');
    chips.forEach(chip => {
        chip.classList.toggle('active', chip.dataset.category === currentCategory);
    });
    updateActiveIndicator(false);
}

function extractTimeLeftMinutes(text) {
    if (!text) return Number.POSITIVE_INFINITY;
    const t = text.toLowerCase();
    const candidates = [];

    const unitRules = [
        { regex: /(\d+)\s*(?:min|mins|minute|minutes)\s*(?:left|remaining)/g, mult: 1 },
        { regex: /(\d+)\s*(?:hr|hrs|hour|hours)\s*(?:left|remaining)/g, mult: 60 },
        { regex: /(\d+)\s*(?:day|days)\s*(?:left|remaining)/g, mult: 1440 },
        { regex: /(\d+)\s*(?:wk|wks|week|weeks)\s*(?:left|remaining)/g, mult: 10080 },
        { regex: /(?:ends|ending|expires|expiring|due|closes|closing)\s*(?:in)?\s*(\d+)\s*(?:min|mins|minute|minutes)/g, mult: 1 },
        { regex: /(?:ends|ending|expires|expiring|due|closes|closing)\s*(?:in)?\s*(\d+)\s*(?:hr|hrs|hour|hours)/g, mult: 60 },
        { regex: /(?:ends|ending|expires|expiring|due|closes|closing)\s*(?:in)?\s*(\d+)\s*(?:day|days)/g, mult: 1440 },
        { regex: /(?:ends|ending|expires|expiring|due|closes|closing)\s*(?:in)?\s*(\d+)\s*(?:wk|wks|week|weeks)/g, mult: 10080 }
    ];

    for (const rule of unitRules) {
        let match;
        while ((match = rule.regex.exec(t)) !== null) {
            const val = parseInt(match[1], 10);
            if (!Number.isNaN(val)) candidates.push(val * rule.mult);
        }
    }

    if (/(?:final\s*hours?|last\s*few\s*hours?|closing\s*soon)/.test(t)) candidates.push(120);
    if (/(?:last\s*day|final\s*day|due\s*today|ends\s*today|expires\s*today)/.test(t)) candidates.push(720);
    if (/(?:due\s*tomorrow|ends\s*tomorrow|expires\s*tomorrow)/.test(t)) candidates.push(1440);

    return candidates.length > 0 ? Math.min(...candidates) : Number.POSITIVE_INFINITY;
}

function sortUrgentRows() {
    if (currentCategory !== 'urgent' || isSortingUrgent) return;

    const tbodies = new Set();
    document.querySelectorAll('tr.zA, tr[role="row"]').forEach(row => {
        if (row.querySelector('span.bog') && row.parentElement && row.parentElement.tagName === 'TBODY') {
            tbodies.add(row.parentElement);
        }
    });

    if (tbodies.size === 0) return;

    isSortingUrgent = true;
    try {
        tbodies.forEach(tbody => {
            const rows = Array.from(tbody.children).filter(el => el.tagName === 'TR');
            if (rows.length < 2) return;

            const scored = rows.map((row, index) => ({
                row,
                index,
                minutes: extractTimeLeftMinutes(row.innerText)
            }));

            const sorted = [...scored].sort((a, b) => {
                if (a.minutes !== b.minutes) return a.minutes - b.minutes;
                return a.index - b.index;
            });

            const alreadySorted = scored.every((item, idx) => item.row === sorted[idx].row);
            if (alreadySorted) return;

            sorted.forEach(item => tbody.appendChild(item.row));
        });
    } finally {
        isSortingUrgent = false;
    }
}

function applyFilter(categoryId) {
    if (categoryId === 'all') {
        currentCategory = 'all';
        activeSearchQuery = '';
        syncActiveChip();

        if ((window.location.hash || '').startsWith('#search/')) {
            window.location.hash = baseViewHash || '#inbox';
        }
        return;
    }

    if (!isMatchingActiveSearch(window.location.hash)) {
        baseViewHash = getCleanBaseHash(window.location.hash);
    }

    currentCategory = categoryId;
    const scope = getViewScopePrefix(baseViewHash);
    const catQuery = buildCategoryQuery(categoryId);
    const fullQuery = scope ? `${scope} ${catQuery}` : catQuery;
    const targetHash = `#search/${encodeURIComponent(fullQuery)}`;

    activeSearchQuery = fullQuery.trim();
    syncActiveChip();

    if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
    }

    if (categoryId === 'urgent') {
        setTimeout(sortUrgentRows, 400);
    }
}

function handleHashChange() {
    const currentHash = window.location.hash || '#inbox';
    if (isMatchingActiveSearch(currentHash)) {
        syncActiveChip();
        if (currentCategory === 'urgent') {
            setTimeout(sortUrgentRows, 300);
        }
        return;
    }

    if (currentCategory !== 'all' || activeSearchQuery) {
        currentCategory = 'all';
        activeSearchQuery = '';
        syncActiveChip();
    }

    if (!currentHash.startsWith('#search/')) {
        baseViewHash = getCleanBaseHash(currentHash);
    }
}

function init() {
    if (!window.location.hash.startsWith('#search/')) {
        baseViewHash = getCleanBaseHash(window.location.hash);
    }
    injectTopBar();
    window.addEventListener('hashchange', handleHashChange);
}

function renderChips(bar) {
    bar.innerHTML = '';

    const indicator = document.createElement('div');
    indicator.className = 'so-active-indicator';
    if (lastIndicatorRect) {
        indicator.style.width = `${lastIndicatorRect.width}px`;
        indicator.style.height = `${lastIndicatorRect.height}px`;
        indicator.style.transform = `translate3d(${lastIndicatorRect.left}px, -50%, 0)`;
    } else {
        indicator.style.opacity = '0';
    }
    bar.appendChild(indicator);

    const staticCats = [
        { id: 'all', label: 'All', color: '#666' },
        { id: 'principal', label: 'Principal 🎓' },
        { id: 'urgent', label: 'Urgent ⏰' },
        { id: 'devpost', label: 'Devpost 🚀' },
        { id: 'unstop', label: 'Unstop 🎯' },
        { id: 'hackathon', label: 'Hackathon 👨‍💻' },
        { id: 'competitions', label: 'Competitions 🏆' },
        { id: 'academics', label: 'Academics 📚' },
        { id: 'internships', label: 'Internships 💼' },
        { id: 'general', label: 'General 🗂️' }, // Replaces Admin
    ];

    staticCats.forEach(cat => {
        const chip = document.createElement('button');
        chip.className = 'so-category-chip';
        chip.innerText = cat.label;
        chip.dataset.category = cat.id;
        if (currentCategory === cat.id) chip.classList.add('active');

        chip.onclick = function (e) {
            e.preventDefault();
            applyFilter(cat.id);
        };

        bar.appendChild(chip);
    });

    requestAnimationFrame(() => {
        updateActiveIndicator(!lastIndicatorRect);
    });
}

function injectTopBar() {
    if (document.getElementById('student-organizer-bar')) return;

    const bar = document.createElement('div');
    bar.id = 'student-organizer-bar';
    renderChips(bar);

    // Strategy 1: Toolbar Sibling (Preferred)
    const toolbar = document.querySelector('div[gh="tm"]');
    if (toolbar && toolbar.parentNode) {
        toolbar.parentNode.insertBefore(bar, toolbar);
        return;
    }

    // Strategy 2: Content Wrapper (.aeF)
    const mainWrapper = document.querySelector('.aeF');
    if (mainWrapper) {
        mainWrapper.insertBefore(bar, mainWrapper.firstChild);
        return;
    }

    // Strategy 3: Scroll Container (.AO)
    const mainDetails = document.querySelector('.AO');
    if (mainDetails) {
        mainDetails.insertBefore(bar, mainDetails.firstChild);
    }
}

// Robust Observer to handle Gmail's dynamic navigation/pagination
const observer = new MutationObserver(() => {
    if (!document.getElementById('student-organizer-bar')) {
        injectTopBar();
    }
    if (currentCategory === 'urgent' && !isSortingUrgent) {
        sortUrgentRows();
    }
});

observer.observe(document.body, {
    childList: true,
    subtree: true
});

// Keep interval as a low-frequency backup
setInterval(() => {
    if (!document.getElementById('student-organizer-bar')) injectTopBar();
    if (currentCategory === 'urgent' && !isSortingUrgent) sortUrgentRows();
}, 2000);

init();
