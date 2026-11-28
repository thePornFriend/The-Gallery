// ==========================================
// SOMMAIRE DE MAIN.JS
// ==========================================
// 1. INITIALISATION GLOBALE
//    - Déclaration des variables globales (allMediaData, heavyMediaData, lightMediaData).
//
// 2. PARSEUR TEXTE BRUT (parseRawTxtToHtml)
//    - Lit les fichiers .txt.
//    - Laisse passer les balises HTML brutes (qui commencent par '<').
//    - Reconstruit les balises <img> à partir du format brut (data-1, data-2, poids, url).
//    - Gère les modificateurs d'actrices (+) et (-).
//    - Transforme 'src' en 'data-src' si data-weight="heavy" (pour le lazy loading).
//
// 3. CHARGEMENT DE LA GALERIE (loadGalleryFromTxt)
//    - Fetch les fichiers .txt listés dans lists.js (ou test.txt en mode test).
//    - Injecte le HTML généré dans un div temporaire.
//    - Sépare les médias légers (affichés immédiatement) des médias lourds (data-src).
//    - Appelle initApp() avec toutes les données.
//
// 4. INITIALISATION & MISE À JOUR GLOBALE (initApp)
//    - Gère le fond d'écran dynamique (updateBodyBackground) : Néon, Chiaroscuro, Filtre Couleur.
//    - Injecte le fond dynamique dans le panneau de filtre (.filter).
//    - Lance toutes les fonctions d'initialisation des filtres (createFilterCheckboxes, etc.).
//    - Expose window.refreshFiltersAndGallery() pour que filters.js puisse recharger la galerie.
//    - Gère le bouton global "Load all heavy".
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {
  const gallery = document.getElementById("gallery");
  
  // Variables globales pour la gestion des images lourdes
  window.allMediaData = [];
  window.heavyMediaData = [];
  window.lightMediaData = [];
  window.isHeavyLoaded = false;

  // ==========================================
  // PARSEUR POUR LE FORMAT TEXTE BRUT (RÈGLES STRICTES)
  // ==========================================
  function parseRawTxtToHtml(rawText) {
      const lines = rawText.split('\n');
      let htmlOutput = '';
      let currentData1 = '';
      
      // Fonction utilitaire pour appliquer un (+) ou (-) sans nom à toutes les actrices
      function applyModToAll(dataString, mod) {
          let acts = dataString.split(',');
          acts = acts.map(a => {
              let trimmed = a.trim();
              // On n'applique le mod que si l'actrice n'est pas déjà modifiée
              if (trimmed && !trimmed.startsWith('(+)') && !trimmed.startsWith('(-)')) {
                  return `(${mod})${trimmed}`;
              }
              return trimmed;
          });
          return acts.join(', ');
      }
      
      lines.forEach((line, index) => {
          const trimmed = line.trim();
          if (!trimmed) return;
          
          try {
              // On laisse passer les balises HTML brutes
              if (trimmed.startsWith('<')) {
                  htmlOutput += trimmed + '\n';
                  return;
              }
              
              // Mise en mémoire du data-1
              if (trimmed.startsWith('data-1=')) {
                  currentData1 = trimmed.substring(7).trim();
                  if (currentData1.startsWith('"') && currentData1.endsWith('"')) {
                      currentData1 = currentData1.slice(1, -1);
                  }
                  return;
              }
              
              // Règle 1 : La ligne commence par "-" ou "!"
              if (trimmed.startsWith('-') || trimmed.startsWith('!')) {
                  const isHeavy = trimmed.startsWith('!');
                  let content = trimmed.substring(1).trim();
                  let parts = content.split(';').map(p => p.trim());
                  
                  // Règle 2 : Minimum 2 blocs
                  if (parts.length < 2) return; 
                  
                  // Règle 4 : Dernier bloc = URL
                  let url = parts.pop();
                  if (!url) return; 
                  
                  let localData1 = currentData1; 
                  let actressesBlock = null;
                  let data2 = '';
                  let dataClr = '';
                  
                  // Règle 3 : Premier bloc
                  if (parts.length > 0 && parts[0].startsWith('(')) {
                      actressesBlock = parts.shift();
                  }
                  
                  // Règle 5 : Blocs suivants (Data-2 puis Data-Clr)
                  if (parts.length > 0) data2 = parts.shift();
                  if (parts.length > 0) dataClr = parts.shift();
                  
                  // --- TRAITEMENT DES ACTRICES ---
                  if (actressesBlock) {
                      let blocks = [actressesBlock];
                      while (blocks.length > 0) {
                          let block = blocks[0].trim();

                          // Cas 1 : Le bloc entier est juste "(+)" ou "(-)"
                          if (block === '(+)' || block === '(-)') {
                              let mod = block[1];
                              localData1 = applyModToAll(localData1, mod);
                              blocks.shift();
                              continue;
                          }

                          // Cas 2 : Le bloc contient des noms spécifiques et/ou des modificateurs globaux
                          if (block.includes('(+)') || block.includes('(-)')) {
                              let actressMods = block.split(',').map(s => s.trim());
                              let globalMod = null; // Pour stocker un (+) ou (-) sans nom

                              actressMods.forEach(item => {
                                  const itemMatch = item.match(/^\(([+-])\)(.*)/);
                                  if (itemMatch) {
                                      let itemMod = itemMatch[1];
                                      let itemName = itemMatch[2].trim();
                                      
                                      if (itemName !== '') {
                                          // Modificateur avec nom : on remplace spécifiquement
                                          const escapedName = itemName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                                          const regex = new RegExp(`(?<=^|,)\\s*${escapedName}\\s*(?=,|$|-)`, 'i');
                                          localData1 = localData1.replace(regex, `(${itemMod})${itemName}`);
                                      } else {
                                          // Modificateur sans nom : on le garde en mémoire pour l'appliquer aux autres
                                          globalMod = itemMod; 
                                      }
                                  }
                              });

                              // Si on a trouvé un "(+)" ou "(-)" sans nom dans la liste, on l'applique aux restantes
                              if (globalMod) {
                                  localData1 = applyModToAll(localData1, globalMod);
                              }

                              blocks.shift();
                              continue; 
                          }
                          break;
                      }
                  }
                  
                  // --- GÉNÉRATION DE LA BALISE ---
                  let attrs = `data-1="${localData1}"`;
                  if (data2) attrs += ` data-2="${data2}"`;
                  if (dataClr) attrs += ` data-clr="${dataClr}"`;
                  
                  let srcAttr = isHeavy ? `data-src="${url}"` : `src="${url}"`;
                  
                  htmlOutput += `<img ${attrs} ${srcAttr} data-fallback="">\n`;
              }
          } catch (err) {
              console.warn(`%c⚠️ Erreur de formatage ignorée ligne ${index + 1} :\n%c${trimmed}`, "color: #FF9800;", "color: #FFF; font-family: monospace;");
          }
      });
      return htmlOutput;
  }

  // ==========================================
  // CHARGEMENT DE LA GALERIE
  // ==========================================
  async function loadGalleryFromTxt() {
    let txtFiles = window.GALLERY_TXT_FILES || []; 
    
    // Vérifier test.txt
    try {
        const testRes = await fetch(`data/test.txt`);
        if (testRes.ok) {
            console.log("🧪 Mode TEST activé : seul test.txt sera lu.");
            txtFiles = ['test.txt'];
        }
    } catch (e) {}

    try {
        const fetchPromises = txtFiles.map(async (filename) => {
            const res = await fetch(`data/${filename}`);
            if (!res.ok) return '';
            return await res.text();
        });

        const contents = await Promise.all(fetchPromises);
        let allHtml = '';
        contents.forEach(content => {
            if (!content) return;
            allHtml += parseRawTxtToHtml(content) + '\n';
        });
        
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = allHtml;
        const allElements = Array.from(tempDiv.querySelectorAll('img, video, iframe'));
        
        autoPopulateDatasets(allElements);

        window.allMediaData = [];
        window.heavyMediaData = [];
        window.lightMediaData = [];

        allElements.forEach(el => {
            window.allMediaData.push(el);
            if (el.tagName.toLowerCase() === 'img' && el.hasAttribute('data-src')) {
                window.heavyMediaData.push(el);
            } else {
                window.lightMediaData.push(el);
            }
        });

        gallery.innerHTML = '';
        window.lightMediaData.forEach(el => gallery.appendChild(el));

        initApp(window.allMediaData);
        
    } catch (error) {
        console.error(error);
        gallery.innerHTML = `<p style="text-align:center; color:red; padding: 20px;">Erreur de chargement.</p>`;
    }
  }

  // ==========================================
  // INITIALISATION & MISE À JOUR GLOBALE
  // ==========================================
  function initApp(galleryImages) {
    function getOrCreateChiaroLayer() {
      let el = document.getElementById('chiaro-layer');
      if (!el) {
        el = document.createElement('div');
        el.id = 'chiaro-layer';
        el.style.cssText = 'position:fixed;inset:0;z-index:-1;pointer-events:none;background:linear-gradient(to bottom right, #000 0%, transparent 100%);opacity:0;transition:opacity 0.6s ease;';
        document.body.appendChild(el);
      }
      return el;
    }

    function updateBodyBackground() {
      const chiaroLayer = getOrCreateChiaroLayer();
      let bgColor = '', bgTransition = '0.3s ease';
      if (state.colorFilter.colorActive || state.colorFilter.lumActive) {
        const hue = state.colorFilter.colorActive ? state.colorFilter.hue : 0;
        const sat = state.colorFilter.colorActive ? 100 : 0;
        const light = state.colorFilter.lumActive ? Math.round(state.colorFilter.luminance * 100) : 50;
        bgColor = `hsl(${hue}, ${sat}%, ${light}%)`;
        bgTransition = '0.15s ease';
      } else if (state.neonController && state.neonController.isActive()) {
        bgColor = state.currentNeonColor;
        bgTransition = '3s linear';
      } else if (state.chiaroscuroActive) {
        bgColor = state.CHIARO_YELLOW;
        bgTransition = '0.6s ease';
      }
      document.body.style.transition = `background-color ${bgTransition}`;
      document.body.style.backgroundColor = bgColor;
      const filterElement = document.querySelector('.filter');
      if (filterElement) {
        filterElement.style.transition = `background-color ${bgTransition}`;
        filterElement.style.backgroundColor = bgColor;
      }
      chiaroLayer.style.opacity = (state.chiaroscuroActive && !(state.colorFilter.colorActive || state.colorFilter.lumActive)) ? '1' : '0';
    }

    // Initialisation
    buildCollections(galleryImages);
    applyLazyLoading(galleryImages);
    
    createFilterCheckboxes(galleryImages);
    initGallerySearchFilter(galleryImages);
    initColorFilter(updateBodyBackground);
    enableCollapsibleFilters();
    enableTagBackgroundChange(updateBodyBackground);

    initGhostFilter();
  }

  // Fonction globale appelée par filters.js quand une image lourde est chargée
  window.refreshFiltersAndGallery = function() {
    // 1. Mettre à jour le compteur global du bouton
    const heavyBtn = document.getElementById('load-heavy-btn');
    const heavyCountDisplay = document.getElementById('heavy-count-display');
    if (heavyBtn && heavyCountDisplay) {
        heavyCountDisplay.textContent = window.heavyMediaData.length;
        if (window.heavyMediaData.length === 0) {
            heavyBtn.disabled = true;
            heavyBtn.innerHTML = "All heavy loaded";
        }
    }

    // 2. Reconstruire les filtres (pour mettre à jour les +X)
    if (typeof createFilterCheckboxes === 'function') {
        createFilterCheckboxes(window.allMediaData);
    }
    
    // 3. Rafraîchir la galerie
    if (typeof state !== 'undefined' && state.triggerFilter) {
        state.triggerFilter();
    }
  };

  // Gérer le bouton global "Load all"
  document.addEventListener('click', (e) => {
      if (e.target && e.target.id === 'load-heavy-btn') {
          if (window.heavyMediaData.length === 0) return;
          
          window.heavyMediaData.forEach(el => {
              el.src = el.getAttribute('data-src');
              el.removeAttribute('data-src');
          });
          
          window.isHeavyLoaded = true;
          window.heavyMediaData = []; 
          window.refreshFiltersAndGallery();
      }
  });

  loadGalleryFromTxt();
});

console.log("main > (+) empty RULE");
