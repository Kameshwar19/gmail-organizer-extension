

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

function init() {
    injectTopBar();
    // Aggressive scanning for dynamic loading
    setInterval(scanAndTagRows, 1000);
}

function scanAndTagRows() {
    // Find all potential row candidates
    const rows = [];
    const subjects = document.querySelectorAll('span.bog');
    subjects.forEach(subj => {
        const row = subj.closest('tr');
        if (row) rows.push(row);
    });
    const divRows = document.querySelectorAll('div[role="row"]');
    divRows.forEach(r => rows.push(r));

    const uniqueRows = [...new Set(rows)];

    uniqueRows.forEach(row => {
        // Skip if already tagged (optional optimization, but reliable to re-tag for correctness)
        // row.dataset.soProcessed = "true";

        const subjSpan = row.querySelector('span.bog');
        const subjectText = subjSpan ? subjSpan.innerText.toLowerCase() : row.innerText.toLowerCase();

        // Sender Extraction
        let senderText = '';
        const emailAttrNode = row.querySelector('[email]');
        if (emailAttrNode) {
            senderText = emailAttrNode.getAttribute('email').toLowerCase();
        } else {
            // Fallback for some views
            senderText = row.innerText.split('\n')[0].toLowerCase();
        }

        let categoryAssigned = null;

        // 1. Check Specific Categories (Order matters)
        for (const [catId, config] of Object.entries(CATEGORIES)) {
            if (catId === 'general') continue; // Skip general, it's catch-all

            const keywordMatch = config.keywords.some(keyword => subjectText.includes(keyword) || row.innerText.toLowerCase().includes(keyword));
            const senderMatch = config.senders ? config.senders.some(sender => senderText.includes(sender)) : false;

            if (keywordMatch || senderMatch) {
                categoryAssigned = catId;
                break; // STRICT SINGLE CATEGORY: Stop at first match
            }
        }

        // 2. Fallback to General if nothing else matched
        if (!categoryAssigned) {
            categoryAssigned = 'general';
        }

        row.dataset.soCategory = categoryAssigned;
    });

    applyFilter(currentCategory);
}

function applyFilter(categoryId) {
    currentCategory = categoryId;
    const rows = document.querySelectorAll('tr[role="row"], div[role="row"], tr.zA');

    rows.forEach(row => {
        // Safe check for rows that might not be emails (like headers) is hard, 
        // effectively we trust the dataset we put there.
        if (!row.dataset.soCategory) return;

        let match = false;
        if (categoryId === 'all') {
            match = true;
        } else {
            if (row.dataset.soCategory === categoryId) match = true;
        }

        if (match) {
            row.style.removeProperty('display');
            row.classList.remove('so-hidden-row');
        } else {
            row.style.setProperty('display', 'none', 'important');
            row.classList.add('so-hidden-row');
        }
    });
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
    // Also re-scan rows if DOM changed significantly
    scanAndTagRows();
});

observer.observe(document.body, {
    childList: true,
    subtree: true
});

// Keep interval as a low-frequency backup
setInterval(() => {
    if (!document.getElementById('student-organizer-bar')) injectTopBar();
    scanAndTagRows();
}, 2000);

init();
