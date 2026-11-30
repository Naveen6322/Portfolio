// ===== Theme Toggle =====
const toggleBtn = document.getElementById('theme-toggle');
const root = document.documentElement;

const savedTheme = localStorage.getItem('theme');
if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
  root.setAttribute('data-theme', 'dark');
  if (toggleBtn) toggleBtn.textContent = '☀️';
}

if (toggleBtn) {
  toggleBtn.addEventListener('click', () => {
    const isDark = root.getAttribute('data-theme') === 'dark';
    if (isDark) {
      root.removeAttribute('data-theme');
      toggleBtn.textContent = '🌙';
      localStorage.setItem('theme', 'light');
    } else {
      root.setAttribute('data-theme', 'dark');
      toggleBtn.textContent = '☀️';
      localStorage.setItem('theme', 'dark');
    }
  });
}

// ===== Mobile Nav Toggle =====
const navToggle = document.getElementById('nav-toggle');
const navMenu = document.getElementById('nav-menu');

if (navToggle && navMenu) {
  navToggle.addEventListener('click', () => {
    navMenu.classList.toggle('open');
    navToggle.textContent = navMenu.classList.contains('open') ? '✕' : '☰';
  });

  navMenu.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      navMenu.classList.remove('open');
      navToggle.textContent = '☰';
    });
  });
}

// ===== Search Functionality =====
const searchBtn = document.getElementById('search-btn');
const searchOverlay = document.getElementById('search-overlay');
const searchInput = document.getElementById('search-input');
const searchClose = document.getElementById('search-close');
const searchResults = document.getElementById('search-results');

// All searchable pages with keywords
const searchData = [
  {
    title: 'Home',
    url: '/',
    icon: '🏠',
    description: 'Main landing page with overview, experience, projects, and skills',
    keywords: 'home landing overview introduction naveen sap abap developer python django rest api experience internship unfold ecentric training innoval projects booknest blog rfid helmet skills'
  },
  {
    title: 'About',
    url: '/about/',
    icon: '👤',
    description: 'About me — education, expertise, objective, and social links',
    keywords: 'about me profile education mca bcom st josephs american college bangalore madurai expertise objective sap abap python django dsa iot linkedin github email'
  },
  {
    title: 'Projects',
    url: '/projects/',
    icon: '💼',
    description: 'All projects — SAP ABAP, Django web apps, and IoT systems',
    keywords: 'projects booknest book shop ordering billing sap abap module pool django blog rest crud authentication portfolio rfid bus ticketing iot smart helmet alcohol detection arduino react native'
  },
  {
    title: 'Resume',
    url: '/resume/',
    icon: '📄',
    description: 'Download or view resume PDF',
    keywords: 'resume cv pdf download view document curriculum vitae'
  },
  {
    title: 'Contact',
    url: '/contact/',
    icon: '✉️',
    description: 'Contact form, email, phone, LinkedIn, and location',
    keywords: 'contact email phone linkedin location bangalore message send reach out gmail naveenram'
  },
  {
    title: 'Experience — Unfold Internship',
    url: '/#experience',
    icon: '🏢',
    description: 'Backend Developer Intern at Unfold (Jul–Sep 2024)',
    keywords: 'unfold internship backend developer subscription clothing django rest api postman sqlite'
  },
  {
    title: 'Experience — eCentric Internship',
    url: '/#experience',
    icon: '🏢',
    description: 'Software Developer Intern at eCentric / Tuhund ERP (Jan–Jun 2024)',
    keywords: 'ecentric tuhund erp software developer intern agile api web modules'
  },
  {
    title: 'SAP ABAP Training',
    url: '/#training',
    icon: '📚',
    description: 'SAP ABAP Training at Innoval Solutions',
    keywords: 'sap abap training innoval solutions open sql internal tables selection screens classical reports function modules'
  },
  {
    title: 'Technical Skills',
    url: '/#skills',
    icon: '⚡',
    description: 'SAP ABAP, Python, Django, C, C++, SQL, Git, Agile',
    keywords: 'skills sap abap python c++ javascript sql django rest framework sqlite mysql sap gui postman vscode git agile scrum dsa oop'
  },
  {
    title: 'BookNest — SAP ABAP Project',
    url: '/projects/',
    icon: '📦',
    description: 'Book Shop Ordering & Billing System — SAP ABAP Capstone',
    keywords: 'booknest book shop ordering billing sap abap capstone module pool sapmz63 database tables gui statuses subscreen'
  }
];

function openSearch() {
  if (searchOverlay) {
    searchOverlay.classList.add('show');
    if (searchInput) {
      searchInput.value = '';
      searchInput.focus();
      renderResults('');
    }
    document.body.style.overflow = 'hidden';
  }
}

function closeSearch() {
  if (searchOverlay) {
    searchOverlay.classList.remove('show');
    document.body.style.overflow = '';
  }
}

function renderResults(query) {
  if (!searchResults) return;

  if (!query.trim()) {
    searchResults.innerHTML = searchData.map(item =>
      `<a href="${item.url}" class="search-result-item">
        <span class="search-icon">${item.icon}</span>
        <div>
          <div class="search-title">${item.title}</div>
          <div class="search-desc">${item.description}</div>
        </div>
      </a>`
    ).join('');
    return;
  }

  const terms = query.toLowerCase().split(/\s+/);
  const scored = searchData.map(item => {
    const searchText = `${item.title} ${item.description} ${item.keywords}`.toLowerCase();
    let score = 0;
    for (const term of terms) {
      if (item.title.toLowerCase().includes(term)) score += 10;
      if (item.description.toLowerCase().includes(term)) score += 5;
      if (item.keywords.includes(term)) score += 3;
    }
    return { ...item, score };
  }).filter(item => item.score > 0).sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    searchResults.innerHTML = `
      <div class="search-empty">
        <p>😕 No results for "<strong>${query}</strong>"</p>
        <p style="font-size:13px; color: var(--text-muted);">Try: home, projects, sap abap, resume, contact</p>
      </div>`;
    return;
  }

  searchResults.innerHTML = scored.map(item => {
    const highlighted = item.title.replace(
      new RegExp(`(${terms.join('|')})`, 'gi'),
      '<mark>$1</mark>'
    );
    return `<a href="${item.url}" class="search-result-item">
      <span class="search-icon">${item.icon}</span>
      <div>
        <div class="search-title">${highlighted}</div>
        <div class="search-desc">${item.description}</div>
      </div>
    </a>`;
  }).join('');
}

if (searchBtn) {
  searchBtn.addEventListener('click', openSearch);
}

if (searchClose) {
  searchClose.addEventListener('click', closeSearch);
}

if (searchOverlay) {
  searchOverlay.addEventListener('click', (e) => {
    if (e.target === searchOverlay) closeSearch();
  });
}

if (searchInput) {
  searchInput.addEventListener('input', (e) => {
    renderResults(e.target.value);
  });

  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSearch();
    if (e.key === 'Enter') {
      const firstResult = searchResults.querySelector('.search-result-item');
      if (firstResult) {
        window.location.href = firstResult.getAttribute('href');
      }
    }
  });
}

// Keyboard shortcut: Ctrl+K or Cmd+K to open search
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
    e.preventDefault();
    openSearch();
  }
  if (e.key === 'Escape') closeSearch();
});

// ===== Scroll Reveal Animation =====
const revealElements = document.querySelectorAll('.reveal');

if (revealElements.length > 0) {
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, {
    threshold: 0.1,
    rootMargin: '0px 0px -40px 0px'
  });

  revealElements.forEach(el => revealObserver.observe(el));
}

// ===== Sticky Header Shadow on Scroll =====
const header = document.querySelector('header');

if (header) {
  window.addEventListener('scroll', () => {
    if (window.scrollY > 10) {
      header.style.boxShadow = '0 4px 20px rgba(0, 0, 0, 0.06)';
    } else {
      header.style.boxShadow = 'none';
    }
  }, { passive: true });
}
