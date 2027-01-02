// ==========================================
// LIGHTBOX DES SCÈNES (PAR STUDIO OU ACTRICE)
// ==========================================

// NOTE : les fonctions parseDate / normalizeDate / DATE_MONTHS vivent dans utils.js.
// scenes.js n'a plus de copie locale du parsing de date.

// Ordre de précision (pour le tri à timestamp égal) :
// day > month > year > null
const DATE_PRECISION_ORDER = { day: 2, month: 1, year: 0 };

// --- FONCTION GÉNÉRIQUE POUR CONSTRUIRE LA MODALE ---
function openScenesModal(title, filteredImages) {
    const scenesMap = new Map();
    
    filteredImages.forEach(img => {
        if (!img._collection) return;
        const col = img._collection;
        
        // Plus de re-clé : on regroupe directement par l'objet collection
        // (les collections sont uniques et bien définies par buildCollections)
        if (!scenesMap.has(col)) {
            scenesMap.set(col, { 
                title: col.title || "Untitled or unknown title", 
                dateStr: col.date, 
                actresses: Array.from(col.actresses).join(', '),
                images: [] 
            });
        }
        scenesMap.get(col).images.push(img);
    });

    const scenesArray = Array.from(scenesMap.values());
    scenesArray.forEach(scene => {
        const parsed = parseDate(scene.dateStr);
        scene.formattedDate = parsed.formatted;
        scene.timestamp = parsed.timestamp;
        scene.granularity = parsed.granularity;
    });
    
    // Tri : du plus récent au plus ancien.
    //   - dates valides    : timestamp desc, puis précision (day > month > year) à timestamp égal
    //   - dates inconnues  : timestamp === 0        → après les dates valides
    //   - d_null           : timestamp === -Infinity → tout à la fin
    scenesArray.sort((a, b) => {
        const aNull = a.timestamp === -Infinity;
        const bNull = b.timestamp === -Infinity;
        if (aNull && bNull) return 0;
        if (aNull) return 1;
        if (bNull) return -1;

        const aUnknown = a.timestamp === 0;
        const bUnknown = b.timestamp === 0;
        if (aUnknown && bUnknown) return 0;
        if (aUnknown) return 1;
        if (bUnknown) return -1;

        if (a.timestamp !== b.timestamp) return b.timestamp - a.timestamp;

        // timestamp égal → tie-break par précision (plus précis = plus récent)
        const aP = DATE_PRECISION_ORDER[a.granularity] ?? -1;
        const bP = DATE_PRECISION_ORDER[b.granularity] ?? -1;
        return bP - aP;
    });

    let modal = document.getElementById('scenes-modal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'scenes-modal';
        modal.className = 'scenes-modal';
        document.body.appendChild(modal);

        // ⬇⬇⬇ ÉCOUTEUR DE CLIC POUR RENVOYER VERS LA GALLERY ⬇⬇⬇
        modal.addEventListener('click', (e) => {
            // Fermer si on clique sur le fond noir
            if (e.target === modal) {
                closeScenesModal();
                return;
            }
            
            // Ouvrir la lightbox gallery si on clique sur une miniature
            const thumb = e.target.closest('.scene-thumb-wrapper');
            if (thumb) {
                e.stopPropagation();
                const galleryId = thumb.dataset.gallery;
                
                closeScenesModal(); 
                if (typeof window.openGalleryByGalleryId === 'function') {
                    window.openGalleryByGalleryId(galleryId); 
                }
            }
        });
    }

    let html = `
        <div class="scenes-modal-content">
            <div class="scenes-modal-header">
                <h2>${title}</h2>
                <button class="scenes-close-btn">&times;</button>
            </div>
            <div class="scenes-list">
    `;

    if (scenesArray.length === 0) {
        html += `<p style="text-align:center; color:#999; padding: 20px;">No scenes found.</p>`;
    }

    scenesArray.forEach(scene => {
        html += `
            <div class="scene-item">
                <div class="scene-title">
                    <strong>${scene.formattedDate}</strong> : ${scene.title} <span>(${scene.actresses})</span>
                </div>
                <div class="scene-gallery">
        `;
        
        scene.images.forEach(img => {
            html += `
                <div class="scene-thumb-wrapper" data-gallery="${img.dataset.gallery}">
                    <img src="${img.src}" class="scene-thumb" loading="lazy">
                    <div class="scene-thumb-overlay">${img.dataset.gallery || '?'}</div>
                </div>
            `;
        });
        
        html += `</div></div>`;
    });

    html += `</div></div>`;
    modal.innerHTML = html;

    modal.classList.add('visible');
    document.body.style.overflow = 'hidden';

    // On utilise onclick pour éviter d'empiler les écouteurs à chaque ouverture
    modal.querySelector('.scenes-close-btn').onclick = closeScenesModal;
}

function closeScenesModal() {
    const modal = document.getElementById('scenes-modal');
    if (modal) {
        modal.classList.remove('visible');
        document.body.style.overflow = '';
    }
}

// ==========================================
// FONCTIONS SPÉCIFIQUES (Appelées par les filtres)
// ==========================================

function showScenesForStudio(studioName) {
    // 1. On récupère le studio et tous ses enfants (hiérarchie)
    let validStudios = [studioName.toLowerCase()];
    if (state.studioHierarchy && state.studioHierarchy.has(studioName)) {
        const getChildren = (nodeId) => {
            const node = state.studioHierarchy.get(nodeId);
            node.children.forEach(c => {
                validStudios.push(c.toLowerCase());
                getChildren(c);
            });
        };
        getChildren(studioName);
    }

    // 2. On filtre les images
    const allMedia = window.backupAllMedia || Array.from(document.querySelectorAll('#gallery img'));
    const studioImages = allMedia.filter(el => {
        if (el.tagName.toLowerCase() !== 'img') return false;
        // ⬇⬇⬇ On ignore les images non chargées ⬇⬇⬇
        if (el.hasAttribute('data-src')) return false; 
        
        const studios = (el.dataset.studio || '').toLowerCase().split(',').map(s => s.trim());
        return studios.some(s => validStudios.includes(s));
    });

    // 3. Titre : "Scenes from : Nom du studio"
    openScenesModal(`Scenes from : ${studioName}`, studioImages);
}

function showScenesForActress(actressName) {
    // 1. On nettoie le nom (retire le "main:" ou "am:" et les parenthèses)
    let displayName = actressName.replace(/^(main|am):/, '').replace(/^\(|\)$/g, '');
    
    // 2. On met une majuscule à chaque mot (ex: "nancy ace" -> "Nancy Ace")
    const formattedName = displayName.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
    
    const cleanName = displayName.toLowerCase();
    
    // 3. On filtre les images
    // ⬇⬇⬇ Source complète : collectionActresses inclut (-) et (+),
    //     fallback sur dataset.actress si absent (images sans data-1).
    const allMedia = window.backupAllMedia || Array.from(document.querySelectorAll('#gallery img'));
    const actressImages = allMedia.filter(el => {
        if (el.tagName.toLowerCase() !== 'img') return false;
        // ⬇⬇⬇ On ignore les images non chargées ⬇⬇⬇
        if (el.hasAttribute('data-src')) return false; 

        const rawActs = el.dataset.collectionActresses || el.dataset.actress || '';
        const acts = rawActs.toLowerCase().split(',').map(n => n.trim());
        return acts.some(a => {
            const cleanA = a.replace(/^\(|\)$/g, ''); 
            return cleanA === cleanName || a === cleanName;
        });
    });

    // 4. Titre : "Nom de l'actrice appears in :"
    openScenesModal(`${formattedName} appears in :`, actressImages);
}

console.log("new dating logic");
