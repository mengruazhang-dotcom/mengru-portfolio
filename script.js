// ===== Global =====
window.editMode = window.editMode || false;

// ===== Nav =====
var navToggleBtn = document.querySelector('.nav-toggle');
var navLinksUl = document.querySelector('.nav-links');
if (navToggleBtn && navLinksUl) {
  navToggleBtn.addEventListener('click', function() { navLinksUl.classList.toggle('open'); });
  navLinksUl.querySelectorAll('a').forEach(function(a) {
    a.addEventListener('click', function() { navLinksUl.classList.remove('open'); });
  });
}

// ===== Navbar hide/show =====
var lastScroll = 0;
var navbar = document.getElementById('navbar');
window.addEventListener('scroll', function() {
  var curr = window.scrollY;
  if (navbar) navbar.style.transform = (curr > lastScroll && curr > 100) ? 'translateY(-100%)' : 'translateY(0)';
  lastScroll = curr;
});

// ===== Scroll fade-in =====
var observer = new IntersectionObserver(function(entries) {
  entries.forEach(function(e) { if (e.isIntersecting) e.target.classList.add('visible'); });
}, { threshold: 0.1 });
document.querySelectorAll('.timeline-item, .portfolio-card, .skill-category, .edu-card, .stat-card, .contact-card').forEach(function(el) {
  el.classList.add('fade-in');
  observer.observe(el);
});

// ===================================
//  GLOBAL EDIT MODE - ALL TEXT EDITABLE
// ===================================
var PAGE_DATA_KEY = 'portfolio_page_v1';
var EDITABLE_SELECTOR = [
  '.hero-greeting', '.hero-text h1', '.hero-text h2', '.hero-desc',
  '.about-text p', '.stat-number', '.stat-label',
  '.timeline-header h3', '.timeline-role', '.timeline-date',
  '.timeline-detail li', '.timeline-detail h4',
  '.tag', '.tag-desc',
  '.skill-tag', '.skill-category h3',
  '.card-body h3', '.card-body p',
  '.section-subtitle',
  '.edu-badge', '.edu-card h3', '.edu-major', '.edu-date',
  '.contact-card span',
  '.section-title'
].join(',');

function loadPageData() {
  try { return JSON.parse(localStorage.getItem(PAGE_DATA_KEY) || '{}'); } catch(e) { return {}; }
}

function savePageData(data) {
  localStorage.setItem(PAGE_DATA_KEY, JSON.stringify(data));
}

// Load all saved text on init
(function initPageText() {
  var saved = loadPageData();
  document.querySelectorAll(EDITABLE_SELECTOR).forEach(function(el, i) {
    if (saved[i]) el.textContent = saved[i];
  });
})();

// Make all text elements editable in edit mode
function enableGlobalEditing() {
  document.querySelectorAll(EDITABLE_SELECTOR).forEach(function(el, idx) {
    el.setAttribute('data-edit-idx', idx);
    el.addEventListener('click', onEditableClick);
    el.addEventListener('blur', onEditableBlur);
    el.addEventListener('keydown', onEditableKeydown);
  });
}

function onEditableClick(e) {
  if (!window.editMode) return;
  e.stopPropagation();
  this.contentEditable = true;
  this.focus();
  var sel = window.getSelection();
  sel.removeAllRanges();
  if (document.caretRangeFromPoint) {
    var range = document.caretRangeFromPoint(e.clientX, e.clientY);
    if (range) { sel.removeAllRanges(); sel.addRange(range); }
  }
}

function onEditableBlur() {
  this.contentEditable = false;
  // Save all editable text
  var data = {};
  document.querySelectorAll(EDITABLE_SELECTOR).forEach(function(el, i) {
    data[i] = el.textContent;
  });
  savePageData(data);
}

function onEditableKeydown(e) {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); this.blur(); }
}

enableGlobalEditing();

// ===================================
//  DATA PERSISTENCE
// ===================================
var CARDS_KEY = 'portfolio_cards_v4';

function loadCardData() {
  try { return JSON.parse(localStorage.getItem(CARDS_KEY) || '{}'); } catch(e) { return {}; }
}

function saveCardData(index, data) {
  var all = loadCardData();
  all[index] = data;
  localStorage.setItem(CARDS_KEY, JSON.stringify(all));
  try {
    fetch('/save-card', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: index, title: data.title, desc: data.desc, mediaUrl: data.mediaUrl, tags: data.tags })
    }).catch(function(){});
  } catch(e) {}
}

function setCardMedia(mediaDiv, url, fileType) {
  mediaDiv.innerHTML = '';
  if (fileType && fileType.indexOf('video') === 0) {
    var video = document.createElement('video');
    video.src = url;
    video.muted = true;
    video.loop = true;
    video.autoplay = true;
    video.playsInline = true;
    mediaDiv.appendChild(video);
  } else {
    var img = document.createElement('img');
    img.src = url;
    img.alt = 'AI work';
    mediaDiv.appendChild(img);
  }
}

// Load saved data on init
(function initCards() {
  var RELEASE_BASE = 'https://github.com/mengruazhang-dotcom/mengru-portfolio/releases/download/v1.0/';
  var data = loadCardData();
  var needsSave = false;
  document.querySelectorAll('.portfolio-card').forEach(function(card, i) {
    var d = data[i];
    if (!d) return;
    var media = card.querySelector('.card-media');
    var body = card.querySelector('.card-body');
    // Fix old .bin URLs to correct extensions
    if (d.mediaUrl && d.mediaUrl.indexOf('.bin') !== -1) {
      if (d.mediaType && d.mediaType.indexOf('video') === 0) {
        d.mediaUrl = d.mediaUrl.replace('.bin', '.mp4');
      } else {
        d.mediaUrl = d.mediaUrl.replace('.bin', '.png');
      }
      needsSave = true;
    }
    // Convert local paths to GitHub Release URLs
    if (d.mediaUrl && d.mediaUrl.indexOf('assets/upload_') !== -1 && d.mediaUrl.indexOf('github.com') === -1) {
      var filename = d.mediaUrl.split('/').pop().split('?')[0];
      d.mediaUrl = RELEASE_BASE + filename;
      needsSave = true;
    }
    if (d.mediaUrl && media) setCardMedia(media, d.mediaUrl, d.mediaType);
    if (d.title) { var h = body.querySelector('h3'); if (h) h.textContent = d.title; }
    if (d.desc) { var p = body.querySelector('p'); if (p) p.textContent = d.desc; }
  });
  if (needsSave) localStorage.setItem(CARDS_KEY, JSON.stringify(data));
})();

function getCardData(index) {
  var existing = loadCardData()[index] || {};
  var card = document.querySelectorAll('.portfolio-card')[index];
  if (!card) return existing;
  var body = card.querySelector('.card-body');
  return {
    mediaUrl: existing.mediaUrl || '',
    mediaType: existing.mediaType || '',
    title: body.querySelector('h3') ? body.querySelector('h3').textContent : '',
    desc: body.querySelector('p') ? body.querySelector('p').textContent : '',
    tags: body.querySelector('.card-tags') ? body.querySelector('.card-tags').innerHTML : ''
  };
}

// ===================================
//  CARD INTERACTIONS
// ===================================
document.querySelectorAll('.portfolio-card').forEach(function(card, index) {
  var media = card.querySelector('.card-media');
  var body = card.querySelector('.card-body');
  var titleEl = body ? body.querySelector('h3') : null;
  var descEl = body ? body.querySelector('p') : null;

  // --- Upload image on media click (edit mode) ---
  if (media) {
    media.addEventListener('click', function(e) {
      if (!window.editMode) return;
      e.stopPropagation();

      var input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*,video/mp4';
      input.onchange = function() {
        var file = input.files[0];
        if (!file) return;
        media.innerHTML = '<div class="card-placeholder"><i class="fas fa-spinner fa-spin"></i><span>上传中...</span></div>';
        var formData = new FormData();
        formData.append('file', file);
        fetch('/upload', { method: 'POST', body: formData })
          .then(function(res) { return res.json(); })
          .then(function(data) {
            var url = data.url + '?t=' + Date.now();
            setCardMedia(media, url, file.type);
            var cd = getCardData(index);
            cd.mediaUrl = url;
            cd.mediaType = file.type;
            saveCardData(index, cd);
          })
          .catch(function() {
            var blobUrl = URL.createObjectURL(file);
            setCardMedia(media, blobUrl, file.type);
            var cd = getCardData(index);
            cd.mediaUrl = blobUrl;
            cd.mediaType = file.type;
            saveCardData(index, cd);
          });
      };
      input.click();
    });

    // Right-click to delete
    media.addEventListener('contextmenu', function(e) {
      if (!window.editMode) return;
      e.preventDefault();
      if (media.querySelector('img')) {
        media.innerHTML = '<div class="card-placeholder"><i class="fas fa-cloud-upload-alt"></i><span>点击上传截图/视频</span></div>';
        var cd = getCardData(index);
        delete cd.mediaUrl;
        delete cd.mediaType;
        saveCardData(index, cd);
      }
    });
  }

  // --- Edit title/desc (edit mode) ---
  [titleEl, descEl].forEach(function(el) {
    if (!el) return;
    el.addEventListener('click', function(e) {
      if (!window.editMode) return;
      e.stopPropagation();
      el.contentEditable = true;
      el.focus();
      var sel = window.getSelection();
      sel.removeAllRanges();
      if (document.caretRangeFromPoint) {
        var range = document.caretRangeFromPoint(e.clientX, e.clientY);
        if (range) { sel.removeAllRanges(); sel.addRange(range); }
      }
    });
    el.addEventListener('blur', function() {
      el.contentEditable = false;
      saveCardData(index, getCardData(index));
    });
    el.addEventListener('keydown', function(e) {
      if (e.key === 'Enter') { e.preventDefault(); el.blur(); }
    });
  });
});
