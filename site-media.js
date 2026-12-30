(async () => {
  const DB_NAME = 'rbTechnologieMediaDB', STORE = 'media';
  const DEFAULT_MEDIA = {
    hero: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=80',
    about: 'https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=900&q=80',
    gallery1: 'https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?auto=format&fit=crop&w=800&q=80',
    gallery2: 'https://images.unsplash.com/photo-1557597774-9d273605dfa9?auto=format&fit=crop&w=800&q=80',
    gallery3: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=800&q=80',
    video: 'https://www.w3schools.com/html/mov_bbb.mp4'
  };

  function openDB() {
    return new Promise((resolve, reject) => {
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => {
        if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE);
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }

  function read(db, key) {
    return new Promise((resolve, reject) => {
      const r = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
      r.onsuccess = () => resolve(r.result || null);
      r.onerror = () => reject(r.error);
    });
  }

  try {
    const db = await openDB();
    const slots = {
      hero: document.querySelector('.hero-media>img'),
      about: document.querySelector('.feature-image img'),
      gallery1: document.querySelectorAll('.gallery-item img')[0],
      gallery2: document.querySelectorAll('.gallery-item img')[1],
      gallery3: document.querySelectorAll('.gallery-item img')[2]
    };

    for (const [key, img] of Object.entries(slots)) {
      if (!img) continue;
      const item = await read(db, key);
      img.src = item?.blob ? URL.createObjectURL(item.blob) : DEFAULT_MEDIA[key];
      img.style.display = 'block';
      const placeholder = img.parentElement.querySelector('.media-placeholder,.image-placeholder');
      if (placeholder) placeholder.style.display = 'none';
    }

    const video = await read(db, 'video');
    const player = document.querySelector('.video-panel video');
    if (player) {
      player.src = video?.blob ? URL.createObjectURL(video.blob) : DEFAULT_MEDIA.video;
      player.load();
    }

    // Render dynamically added extra image & video blocks
    const extraBlocks = JSON.parse(localStorage.getItem('rbExtraBlocks') || '[]');
    const galleryGrid = document.querySelector('.gallery-grid');
    const gallerySection = document.getElementById('gallery');

    for (const block of extraBlocks) {
      const item = await read(db, block.id);
      if (!item?.blob) continue;
      const url = URL.createObjectURL(item.blob);

      if (block.type === 'image' && galleryGrid) {
        const fig = document.createElement('figure');
        fig.className = 'gallery-item';
        fig.innerHTML = `<img src="${url}" alt="${block.title}" style="display:block;"><figcaption>${block.title}</figcaption>`;
        galleryGrid.appendChild(fig);
      } else if (block.type === 'video' && gallerySection) {
        const panel = document.createElement('div');
        panel.className = 'video-panel';
        panel.innerHTML = `<div><p class="eyebrow">VIDEO SHOWCASE</p><h3>${block.title}</h3></div><video controls preload="metadata" src="${url}"></video>`;
        gallerySection.insertBefore(panel, gallerySection.querySelector('.media-note'));
      }
    }
  } catch (e) {
    console.warn('Admin media storage is unavailable', e);
  }

  const details = JSON.parse(localStorage.getItem('rbTechnologieDetails') || 'null');
  if (details) {
    const phoneLinks = document.querySelectorAll('.contact-details a[href^="tel:"]');
    if (phoneLinks[0]) {
      phoneLinks[0].href = 'tel:' + details.phone.replace(/\D/g, '');
      phoneLinks[0].querySelector('strong').textContent = details.phone;
    }
    if (phoneLinks[1]) {
      phoneLinks[1].href = 'tel:' + details.phone2.replace(/\D/g, '');
      phoneLinks[1].querySelector('strong').textContent = details.phone2;
    }
    const email = document.querySelector('.contact-details a[href^="mailto:"]');
    if (email) {
      email.href = 'mailto:' + details.email;
      email.querySelector('strong').textContent = details.email;
    }
    const address = [...document.querySelectorAll('.contact-details a')].find(a =>
      a.querySelector('span')?.textContent.includes('ADDRESS')
    );
    if (address) {
      address.querySelector('strong').textContent = details.address;
      address.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(details.address);
    }
  }
})();
