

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
let maskTimer = null;
let lastFilterChangeAt = 0;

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
        return decodeURIComponent(queryPart.replace(/\+/g, ' ')).replace(/\s+/g, ' ').trim();
    } catch {
        return queryPart.replace(/\s+/g, ' ').trim();
    }
}

function isMatchingActiveSearch(hash) {
    if (!activeSearchQuery) return false;
    return normalizeSearchQuery(hash) === activeSearchQuery;
}

function restoreCategoryFromHash(hash) {
    if (!hash || !hash.startsWith('#search/')) return false;
    const normalized = normalizeSearchQuery(hash);
    if (!normalized) return false;

    for (const catId of Object.keys(CATEGORIES)) {
        const catQuery = buildCategoryQuery(catId).replace(/\s+/g, ' ').trim();
        if (normalized === catQuery || normalized.endsWith(` ${catQuery}`)) {
            const prefix = normalized === catQuery ? '' : normalized.slice(0, normalized.length - catQuery.length).trim();
            if (prefix === 'in:inbox' || prefix === '') baseViewHash = '#inbox';
            else if (prefix === 'in:sent') baseViewHash = '#sent';
            else if (prefix === 'is:starred') baseViewHash = '#starred';
            else if (prefix === 'in:drafts') baseViewHash = '#drafts';
            else if (prefix === 'is:important') baseViewHash = '#imp';
            else if (prefix === 'in:trash') baseViewHash = '#trash';
            else if (prefix === 'in:spam') baseViewHash = '#spam';
            else if (prefix.startsWith('category:')) baseViewHash = `#category/${prefix.slice('category:'.length)}`;

            currentCategory = catId;
            activeSearchQuery = normalized;
            lastFilterChangeAt = Date.now() - 1500;
            return true;
        }
    }
    return false;
}

function updateActiveIndicator(immediate = false) {
    const bar = document.getElementById('student-organizer-bar');
    if (!bar) return;

    const indicator = bar.querySelector('.so-active-indicator');
    const activeChip = bar.querySelector(`.so-category-chip[data-category="${currentCategory}"]`);
    if (!indicator || !activeChip) return;

    const targetLeft = activeChip.offsetLeft;
    const targetTop = activeChip.offsetTop;
    const targetWidth = activeChip.offsetWidth;
    const targetHeight = activeChip.offsetHeight;
    if (!targetWidth) return;

    if (immediate) {
        const prevTransition = indicator.style.transition;
        indicator.style.transition = 'none';
        indicator.style.width = `${targetWidth}px`;
        indicator.style.height = `${targetHeight}px`;
        indicator.style.transform = `translate3d(${targetLeft}px, ${targetTop}px, 0)`;
        indicator.style.opacity = '1';
        indicator.getBoundingClientRect();
        indicator.style.transition = prevTransition;
    } else {
        indicator.style.width = `${targetWidth}px`;
        indicator.style.height = `${targetHeight}px`;
        indicator.style.transform = `translate3d(${targetLeft}px, ${targetTop}px, 0)`;
        indicator.style.opacity = '1';
    }

    lastIndicatorRect = { left: targetLeft, top: targetTop, width: targetWidth, height: targetHeight };
}

function syncActiveChip() {
    const chips = document.querySelectorAll('.so-category-chip');
    chips.forEach(chip => {
        chip.classList.toggle('active', chip.dataset.category === currentCategory);
    });
    updateActiveIndicator(false);
}

function extractTimeLeft(text) {
    if (!text) return { minutes: Number.POSITIVE_INFINITY, label: '' };
    const t = text.toLowerCase();
    const candidates = [];

    const addCandidate = (minutes, label) => {
        if (!Number.isNaN(minutes) && minutes >= 0) {
            candidates.push({ minutes, label });
        }
    };

    const formatLabel = (val, unit) => `${val}${unit} left`;

    const unitRules = [
        { regex: /(\d+)\s*(?:m|min|mins|minute|minutes)\s*(?:left|remaining|to go|more)\b/g, mult: 1, unit: 'm' },
        { regex: /(\d+)\s*(?:h|hr|hrs|hour|hours)\s*(?:left|remaining|to go|more)\b/g, mult: 60, unit: 'h' },
        { regex: /(\d+)\s*(?:d|day|days)\s*(?:left|remaining|to go|more)\b/g, mult: 1440, unit: 'd' },
        { regex: /(\d+)\s*(?:w|wk|wks|week|weeks)\s*(?:left|remaining|to go|more)\b/g, mult: 10080, unit: 'w' },
        { regex: /(?:ends|ending|expires|expiring|due|closes|closing|only|just)\s*(?:in|:)?\s*(\d+)\s*(?:m|min|mins|minute|minutes)\b/g, mult: 1, unit: 'm' },
        { regex: /(?:ends|ending|expires|expiring|due|closes|closing|only|just)\s*(?:in|:)?\s*(\d+)\s*(?:h|hr|hrs|hour|hours)\b/g, mult: 60, unit: 'h' },
        { regex: /(?:ends|ending|expires|expiring|due|closes|closing|only|just)\s*(?:in|:)?\s*(\d+)\s*(?:d|day|days)\b/g, mult: 1440, unit: 'd' },
        { regex: /(?:ends|ending|expires|expiring|due|closes|closing|only|just)\s*(?:in|:)?\s*(\d+)\s*(?:w|wk|wks|week|weeks)\b/g, mult: 10080, unit: 'w' }
    ];

    for (const rule of unitRules) {
        let match;
        while ((match = rule.regex.exec(t)) !== null) {
            const val = parseInt(match[1], 10);
            addCandidate(val * rule.mult, formatLabel(val, rule.unit));
        }
    }

    if (/(?:final\s*hours?|last\s*few\s*hours?|closing\s*soon)/.test(t)) addCandidate(120, 'Soon');
    if (/(?:last\s*day|final\s*day|due\s*today|ends\s*today|expires\s*today)/.test(t)) addCandidate(720, 'Today');
    if (/(?:due\s*tomorrow|ends\s*tomorrow|expires\s*tomorrow)/.test(t)) addCandidate(1440, '1d left');

    // Parse explicit deadline dates like "deadline: Dec 15" or "due 15 Dec"
    const months = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
    const now = new Date();
    const dateRegex1 = /(?:deadline|due|last\s*date|closes|closing|ends|by)\s*(?:on|date|:)?\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:,?\s*(\d{4}))?/gi;
    const dateRegex2 = /(?:deadline|due|last\s*date|closes|closing|ends|by)\s*(?:on|date|:)?\s*(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:,?\s*(\d{4}))?/gi;

    let dm;
    while ((dm = dateRegex1.exec(t)) !== null) {
        const m = months[dm[1].slice(0, 3)];
        const d = parseInt(dm[2], 10);
        const y = dm[3] ? parseInt(dm[3], 10) : now.getFullYear();
        const target = new Date(y, m, d, 23, 59, 59);
        const diffMins = Math.round((target.getTime() - now.getTime()) / 60000);
        if (diffMins >= 0 && diffMins <= 365 * 1440) {
            const days = Math.max(1, Math.ceil(diffMins / 1440));
            addCandidate(diffMins, `${days}d left`);
        }
    }
    while ((dm = dateRegex2.exec(t)) !== null) {
        const d = parseInt(dm[1], 10);
        const m = months[dm[2].slice(0, 3)];
        const y = dm[3] ? parseInt(dm[3], 10) : now.getFullYear();
        const target = new Date(y, m, d, 23, 59, 59);
        const diffMins = Math.round((target.getTime() - now.getTime()) / 60000);
        if (diffMins >= 0 && diffMins <= 365 * 1440) {
            const days = Math.max(1, Math.ceil(diffMins / 1440));
            addCandidate(diffMins, `${days}d left`);
        }
    }

    if (candidates.length === 0) return { minutes: Number.POSITIVE_INFINITY, label: '' };
    candidates.sort((a, b) => a.minutes - b.minutes);
    return candidates[0];
}

function clearUrgentBadges() {
    document.querySelectorAll('.so-urgent-badge').forEach(el => el.remove());
}

function applyUrgentBadge(row, label) {
    const existing = row.querySelector('.so-urgent-badge');
    if (!label) {
        if (existing) existing.remove();
        return;
    }
    if (existing) {
        if (existing.textContent !== `⏰ ${label}`) {
            existing.textContent = `⏰ ${label}`;
        }
        return;
    }
    const target = row.querySelector('span.bog') || row.querySelector('[role="link"]') || row.querySelector('td:nth-child(5), td:nth-child(6)');
    if (!target || !target.parentElement) return;

    const badge = document.createElement('span');
    badge.className = 'so-urgent-badge';
    badge.textContent = `⏰ ${label}`;
    target.parentElement.insertBefore(badge, target);
}

function sortUrgentRows() {
    if (currentCategory !== 'urgent' || isSortingUrgent) return;

    const containers = new Set();
    const scopeRoot = document.querySelector('div[role="main"]') || document;
    scopeRoot.querySelectorAll('tr.zA, tr[role="row"], div[role="row"]').forEach(row => {
        if (row.parentElement && (row.parentElement.tagName === 'TBODY' || row.getAttribute('role') === 'row')) {
            containers.add(row.parentElement);
        }
    });

    if (containers.size === 0) return;

    isSortingUrgent = true;
    try {
        containers.forEach(container => {
            const rows = Array.from(container.children).filter(el =>
                el.matches('tr.zA, tr[role="row"], div[role="row"]')
            );
            if (rows.length === 0) return;

            const scored = rows.map((row, index) => {
                const parsed = extractTimeLeft(row.innerText);
                applyUrgentBadge(row, parsed.label);
                return { row, index, minutes: parsed.minutes };
            });

            if (rows.length < 2) return;

            const sorted = [...scored].sort((a, b) => {
                if (a.minutes !== b.minutes) return a.minutes - b.minutes;
                return a.index - b.index;
            });

            const alreadySorted = scored.every((item, idx) => item.row === sorted[idx].row);
            if (alreadySorted) return;

            sorted.forEach(item => container.appendChild(item.row));
        });
    } finally {
        isSortingUrgent = false;
    }
}

function getSearchInputs() {
    return document.querySelectorAll('form[role="search"] input[name="q"], input[name="q"][aria-label*="Search"], input[aria-label="Search mail"]');
}

function maskSearchBox() {
    if (currentCategory === 'all' || !activeSearchQuery) return;

    getSearchInputs().forEach(searchInput => {
        if (document.activeElement !== searchInput && searchInput.value) {
            const val = searchInput.value.replace(/\s+/g, ' ').trim();
            if (
                val === activeSearchQuery ||
                val.includes(' OR ') ||
                val.startsWith('in:') ||
                val.startsWith('is:') ||
                val.startsWith('category:') ||
                val.startsWith('label:') ||
                val.startsWith('-(')
            ) {
                searchInput.value = '';
            }
        }
    });
}

function maskAddressBar() {
    if (currentCategory === 'all' || !activeSearchQuery) return;
    if (Date.now() - lastFilterChangeAt < 1200) return;

    const currentHash = window.location.hash || '';
    if (currentHash.startsWith('#search/') && isMatchingActiveSearch(currentHash)) {
        const cleanUrl = `${window.location.pathname}${window.location.search}${baseViewHash || '#inbox'}`;
        window.history.replaceState(null, '', cleanUrl);
    }
}

function scheduleAddressBarMask() {
    if (maskTimer) clearTimeout(maskTimer);
    maskTimer = setTimeout(() => {
        maskAddressBar();
        maskSearchBox();
    }, 1250);
}

function applyFilter(categoryId) {
    if (maskTimer) {
        clearTimeout(maskTimer);
        maskTimer = null;
    }

    if (categoryId === 'all') {
        const wasFiltered = currentCategory !== 'all' || Boolean(activeSearchQuery);
        currentCategory = 'all';
        activeSearchQuery = '';
        lastFilterChangeAt = Date.now();
        clearUrgentBadges();
        syncActiveChip();

        const target = baseViewHash || '#inbox';
        if ((window.location.hash || '').startsWith('#search/')) {
            window.location.hash = target;
        } else if (wasFiltered) {
            window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#_so_reset`);
            window.location.hash = target;
        }
        return;
    }

    if (categoryId !== 'urgent') {
        clearUrgentBadges();
    }

    if (!isMatchingActiveSearch(window.location.hash) && !window.location.hash.startsWith('#search/')) {
        baseViewHash = getCleanBaseHash(window.location.hash);
    }

    currentCategory = categoryId;
    lastFilterChangeAt = Date.now();
    const scope = getViewScopePrefix(baseViewHash);
    const catQuery = buildCategoryQuery(categoryId);
    const fullQuery = scope ? `${scope} ${catQuery}` : catQuery;
    const targetHash = `#search/${encodeURIComponent(fullQuery)}`;

    activeSearchQuery = fullQuery.replace(/\s+/g, ' ').trim();
    syncActiveChip();

    if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
    }

    setTimeout(maskSearchBox, 100);
    setTimeout(maskSearchBox, 350);
    setTimeout(maskSearchBox, 750);
    scheduleAddressBarMask();
    if (categoryId === 'urgent') {
        setTimeout(sortUrgentRows, 400);
        setTimeout(sortUrgentRows, 1000);
    }
}

function handleHashChange() {
    const currentHash = window.location.hash || '#inbox';
    if (currentHash === '#_so_reset') return;

    if (isMatchingActiveSearch(currentHash)) {
        syncActiveChip();
        setTimeout(maskSearchBox, 150);
        scheduleAddressBarMask();
        if (currentCategory === 'urgent') {
            setTimeout(sortUrgentRows, 300);
        }
        return;
    }

    if (restoreCategoryFromHash(currentHash)) {
        syncActiveChip();
        setTimeout(maskSearchBox, 150);
        scheduleAddressBarMask();
        if (currentCategory === 'urgent') {
            setTimeout(sortUrgentRows, 300);
        }
        return;
    }

    if (currentCategory !== 'all' || activeSearchQuery) {
        if (maskTimer) {
            clearTimeout(maskTimer);
            maskTimer = null;
        }
        currentCategory = 'all';
        activeSearchQuery = '';
        clearUrgentBadges();
        syncActiveChip();
    }

    if (!currentHash.startsWith('#search/')) {
        baseViewHash = getCleanBaseHash(currentHash);
    }
}

function init() {
    if (window.location.hash.startsWith('#search/')) {
        restoreCategoryFromHash(window.location.hash);
    } else {
        baseViewHash = getCleanBaseHash(window.location.hash);
    }
    injectTopBar();
    if (currentCategory !== 'all') {
        setTimeout(maskSearchBox, 150);
        setTimeout(maskSearchBox, 600);
        setTimeout(maskAddressBar, 1250);
        if (currentCategory === 'urgent') {
            setTimeout(sortUrgentRows, 400);
        }
    }
    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('resize', () => updateActiveIndicator(true));
    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => updateActiveIndicator(true));
    }
    document.addEventListener('click', (e) => {
        const navLink = e.target.closest && e.target.closest('div[role="navigation"] a[href*="#"]');
        if (navLink && currentCategory !== 'all') {
            if (maskTimer) {
                clearTimeout(maskTimer);
                maskTimer = null;
            }
            currentCategory = 'all';
            activeSearchQuery = '';
            clearUrgentBadges();
            syncActiveChip();
        }
    }, true);
}

function renderChips(bar) {
    bar.innerHTML = '';

    const indicator = document.createElement('div');
    indicator.className = 'so-active-indicator';
    if (lastIndicatorRect) {
        indicator.style.width = `${lastIndicatorRect.width}px`;
        indicator.style.height = `${lastIndicatorRect.height}px`;
        indicator.style.transform = `translate3d(${lastIndicatorRect.left}px, ${lastIndicatorRect.top || 0}px, 0)`;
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
        setTimeout(() => updateActiveIndicator(true), 150);
    });
}

function attachBarResizeObserver(bar) {
    if (typeof ResizeObserver === 'undefined' || bar.dataset.soObserved) return;
    bar.dataset.soObserved = '1';
    const ro = new ResizeObserver(() => updateActiveIndicator(true));
    ro.observe(bar);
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
        attachBarResizeObserver(bar);
        return;
    }

    // Strategy 2: Content Wrapper (.aeF)
    const mainWrapper = document.querySelector('.aeF');
    if (mainWrapper) {
        mainWrapper.insertBefore(bar, mainWrapper.firstChild);
        attachBarResizeObserver(bar);
        return;
    }

    // Strategy 3: Scroll Container (.AO)
    const mainDetails = document.querySelector('.AO');
    if (mainDetails) {
        mainDetails.insertBefore(bar, mainDetails.firstChild);
        attachBarResizeObserver(bar);
    }
}

// Robust Observer to handle Gmail's dynamic navigation/pagination
const observer = new MutationObserver(() => {
    if (!document.getElementById('student-organizer-bar')) {
        injectTopBar();
    }
    if (currentCategory !== 'all') {
        maskSearchBox();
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
    if (currentCategory !== 'all') {
        maskSearchBox();
        maskAddressBar();
    }
    if (currentCategory === 'urgent' && !isSortingUrgent) sortUrgentRows();
}, 500);

init();
