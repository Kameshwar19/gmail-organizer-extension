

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
    }
};

let currentCategory = 'all';
let baseViewHash = '#inbox';
let activeSearchBaseHash = '';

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

function isMatchingActiveSearch(hash) {
    if (!activeSearchBaseHash) return false;
    const h = hash || '';
    return h === activeSearchBaseHash || h.startsWith(`${activeSearchBaseHash}/`);
}

function syncActiveChip() {
    const chips = document.querySelectorAll('.so-category-chip');
    chips.forEach(chip => {
        chip.classList.toggle('active', chip.dataset.category === currentCategory);
    });
}

function applyFilter(categoryId) {
    if (categoryId === 'all') {
        currentCategory = 'all';
        activeSearchBaseHash = '';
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
    const targetHash = buildSearchHash(categoryId, baseViewHash);
    activeSearchBaseHash = targetHash;
    syncActiveChip();

    if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
    }
}

function handleHashChange() {
    const currentHash = window.location.hash || '#inbox';
    if (isMatchingActiveSearch(currentHash)) {
        syncActiveChip();
        return;
    }

    if (currentCategory !== 'all' || activeSearchBaseHash) {
        currentCategory = 'all';
        activeSearchBaseHash = '';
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

    const staticCats = [
        { id: 'all', label: 'All', color: '#666' },
        { id: 'principal', label: 'Principal 🎓' },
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
            const chips = document.querySelectorAll('.so-category-chip');
            for (let c of chips) c.classList.remove('active');
            this.classList.add('active');

            applyFilter(cat.id);
        };

        bar.appendChild(chip);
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
});

observer.observe(document.body, {
    childList: true,
    subtree: true
});

// Keep interval as a low-frequency backup
setInterval(() => {
    if (!document.getElementById('student-organizer-bar')) injectTopBar();
}, 2000);

init();
