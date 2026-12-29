// ==========================================
// SOMMAIRE DE LAYOUT.JS
// ==========================================
// 1. COMPOSITION DES COLONNES
//    - computeColumns : découpe les images en colonnes de 12u
//      selon leur forme (defaultShape / specialShape_1) et leur orientation.
//      Types de colonnes :
//        - 4P                    : 4 portraits defaultShape (largeur 2u)
//        - 6L                    : 6 landscapes defaultShape (largeur 3u)
//        - 12-mixed              : 6 P-default + 6 L-default (largeur 6u)
//        - 6L-special            : 6 landscapes specialShape_1 (largeur 2,5u)
//        - 12-mixed-special-A    : 12 P-special + 2 L-default (largeur 6u)
//        - 12-mixed-special-B    : 6 P-special + 3 P-default + 4 L-default (largeur 6u)
//        - leftover-mixed        : restes, empilés par orientation
//    - hasVisibleIncompleteColumns : détermine si le batch courant est incomplet
//      (largeurs exprimées en ½u).
//
// 2. REGROUPEMENT PAR PRÉFIXE
//    - groupImagesByPrefix : sépare images et vidéos/iframes, regroupe les images
//      par préfixe de galerie, accumule les préfixes tant que la colonne visible
//      est incomplète, puis construit les groupes.
//
// 3. CONSTRUCTION DU DOM
//    - buildGalleryLayout : transforme les colonnes en lignes/colonnes DOM.
//      Chaque conteneur d'image reçoit data-orientation et data-shape.
//    - shuffleLines : mélange l'ordre des lignes d'une colonne avec une règle
//      de non-répétition (80 % de chance de changer de type à chaque ligne).
// ==========================================

function computeColumns(images) {
  const cols = [];
  let remaining = [...images];
  let leftover = [];

  const isPortrait  = img => img.dataset.orientation === "portrait";
  const isLandscape = img => img.dataset.orientation === "landscape";
  const isSpecial   = img => img.dataset.shape === "specialShape_1";
  const isDefault   = img => img.dataset.shape !== "specialShape_1";

  while (remaining.length) {
    const batch = [...leftover, ...remaining.splice(0, 12)];
    leftover = [];
    let unused = [...batch];

    // --- 12-mixed-special-B : 6 P-special + 3 P-default + 4 L-default ---
    // (2 lignes de 3 P-special, 1 ligne de 3 P-default, 2 lignes de 2 L-default)
    while (true) {
      const sp = unused.filter(i => isSpecial(i) && isPortrait(i));
      const dp = unused.filter(i => isDefault(i) && isPortrait(i));
      const dl = unused.filter(i => isDefault(i) && isLandscape(i));
      if (sp.length >= 6 && dp.length >= 3 && dl.length >= 4) {
        const imgs = [...sp.slice(0, 6), ...dp.slice(0, 3), ...dl.slice(0, 4)];
        cols.push({ type: '12-mixed-special-B', imgs });
        unused = unused.filter(i => !imgs.includes(i));
      } else break;
    }

    // --- 12-mixed-special-A : 12 P-special + 2 L-default ---
    // (4 lignes de 3 P-special, 1 ligne de 2 L-default)
    while (true) {
      const sp = unused.filter(i => isSpecial(i) && isPortrait(i));
      const dl = unused.filter(i => isDefault(i) && isLandscape(i));
      if (sp.length >= 12 && dl.length >= 2) {
        const imgs = [...sp.slice(0, 12), ...dl.slice(0, 2)];
        cols.push({ type: '12-mixed-special-A', imgs });
        unused = unused.filter(i => !imgs.includes(i));
      } else break;
    }

    // --- 6L-special : 6 L-special ---
    while (true) {
      const sl = unused.filter(i => isSpecial(i) && isLandscape(i));
      if (sl.length >= 6) {
        const imgs = sl.slice(0, 6);
        cols.push({ type: '6L-special', imgs });
        unused = unused.filter(i => !imgs.includes(i));
      } else break;
    }

    // --- 12-mixed (default uniquement) : 6 P-default + 6 L-default ---
    {
      const dp = unused.filter(i => isDefault(i) && isPortrait(i));
      const dl = unused.filter(i => isDefault(i) && isLandscape(i));
      if (dp.length === 6 && dl.length === 6 && unused.length === 12) {
        cols.push({ type: '12-mixed', imgs: [...dp, ...dl] });
        unused = [];
      }
    }

    // --- 4P (default) ---
    while (true) {
      const dp = unused.filter(i => isDefault(i) && isPortrait(i));
      if (dp.length >= 4) {
        const imgs = dp.slice(0, 4);
        cols.push({ type: '4P', imgs });
        unused = unused.filter(i => !imgs.includes(i));
      } else break;
    }

    // --- 6L (default) ---
    while (true) {
      const dl = unused.filter(i => isDefault(i) && isLandscape(i));
      if (dl.length >= 6) {
        const imgs = dl.slice(0, 6);
        cols.push({ type: '6L', imgs });
        unused = unused.filter(i => !imgs.includes(i));
      } else break;
    }

    leftover = [...unused];
  }

  if (leftover.length > 0) {
    cols.push({ type: 'leftover-mixed', imgs: leftover });
  }

  return cols;
}

function hasVisibleIncompleteColumns(images) {
  const cols = computeColumns(images);
  // Largeurs en ½u : 1u = 2
  const W = {
    '4P': 4,
    '6L': 6,
    '12-mixed': 12,
    '6L-special': 5,
    '12-mixed-special-A': 12,
    '12-mixed-special-B': 12,
  };
  let x = 0;
  for (const col of cols) {
    if (col.type === 'leftover-mixed') return x < 1;
    x += W[col.type] || 0;
  }
  return false;
}

// Mélange l'ordre des lignes avec une règle de non-répétition.
// avoidProb = probabilité de choisir un type différent du précédent.
function shuffleLines(lines, avoidProb = 0.8) {
  const remaining = [...lines];
  const result = [];
  let lastType = null;

  while (remaining.length > 0) {
    const different = remaining.filter(l => l.type !== lastType);
    const same = remaining.filter(l => l.type === lastType);

    let pool;
    if (different.length === 0) pool = same;
    else if (same.length === 0) pool = different;
    else pool = Math.random() < avoidProb ? different : same;

    const pick = pool[Math.floor(Math.random() * pool.length)];
    result.push(pick);
    remaining.splice(remaining.indexOf(pick), 1);
    lastType = pick.type;
  }

  return result;
}

function groupImagesByPrefix(mediaItems) {
  const gallery = document.getElementById("gallery");

  // 1. On sépare les images des vidéos ET des iframes
  const images = mediaItems.filter(el => {
    const tag = el.tagName.toLowerCase();
    return tag !== 'video' && tag !== 'iframe';
  });

  const videos = mediaItems.filter(el => {
    const tag = el.tagName.toLowerCase();
    return tag === 'video' || tag === 'iframe';
  });

  // 2. On fait le tri habituel UNIQUEMENT pour les images
  const prefixGroups = new Map();
  images.forEach(img => {
    const data = img.getAttribute("data-gallery") || "";
    const prefix = parseInt(data.split("-")[0], 10) || 0;
    if (!prefixGroups.has(prefix)) prefixGroups.set(prefix, []);
    prefixGroups.get(prefix).push(img);
  });

  const sortedPrefixes = [...prefixGroups.keys()].sort((a, b) => a - b);
  const batches = [];

  let i = 0;
  while (i < sortedPrefixes.length) {
    const start = i;
    let acc = [...prefixGroups.get(sortedPrefixes[i])];
    acc = sortImages(acc);
    i++;

    while (i < sortedPrefixes.length && hasVisibleIncompleteColumns(acc)) {
      acc = acc.concat(prefixGroups.get(sortedPrefixes[i]));
      acc = sortImages(acc);
      i++;
    }
    batches.push({ images: acc, prefixes: sortedPrefixes.slice(start, i) });
  }

  gallery.innerHTML = "";

  // 3. On affiche les groupes d'images
  batches.forEach(({ images: imgs, prefixes }) => {
    const groupDiv = document.createElement("div");
    groupDiv.classList.add("group");
    groupDiv.dataset.group = prefixes.join("-");
    buildGalleryLayout(imgs, groupDiv);
    gallery.appendChild(groupDiv);
  });

  // 4. On affiche le groupe Vidéo/Iframe à la toute fin
  if (videos.length > 0) {
    const videoGroupDiv = document.createElement("div");
    videoGroupDiv.classList.add("group");
    videoGroupDiv.dataset.group = "videos";
    buildGalleryLayout(videos, videoGroupDiv);
    gallery.appendChild(videoGroupDiv);
  }
}

function buildGalleryLayout(images, container = document.getElementById("gallery")) {
  const createDiv = className => { const div = document.createElement("div"); div.className = className; return div; };
  const cols = computeColumns(images);
  container.innerHTML = "";
  const galleryLine = createDiv("line");

  const makeContainer = (img) => {
    const ic = createDiv("img-container");
    ic.dataset.orientation = img.dataset.orientation;
    ic.dataset.shape = img.dataset.shape || "defaultShape";
    const tag = img.tagName.toLowerCase();
    if (tag === 'video' || tag === 'iframe') ic.dataset.isVideo = "true";
    ic.appendChild(img);
    return ic;
  };

  cols.forEach(col => {
    if (col.type === '12-mixed-special-A') {
      const column = createDiv("column");
      column.dataset.columntype = col.type;
      const sp = col.imgs.filter(i => i.dataset.shape === "specialShape_1" && i.dataset.orientation === "portrait");
      const dl = col.imgs.filter(i => i.dataset.shape !== "specialShape_1" && i.dataset.orientation === "landscape");

      // 4 lignes de 3 P-special + 1 ligne de 2 L-default
      const lines = [
        { type: 'SP', imgs: sp.slice(0, 3) },
        { type: 'SP', imgs: sp.slice(3, 6) },
        { type: 'SP', imgs: sp.slice(6, 9) },
        { type: 'SP', imgs: sp.slice(9, 12) },
        { type: 'DL', imgs: dl.slice(0, 2) },
      ];
      const ordered = shuffleLines(lines, 0.8);

      ordered.forEach(line => {
        const lineDiv = createDiv("line " + (line.type === 'SP' ? 'portrait-line' : 'landscape-line'));
        line.imgs.forEach(img => lineDiv.appendChild(makeContainer(img)));
        column.appendChild(lineDiv);
      });
      galleryLine.appendChild(column);
    }
    else if (col.type === '12-mixed-special-B') {
      const column = createDiv("column");
      column.dataset.columntype = col.type;
      const sp = col.imgs.filter(i => i.dataset.shape === "specialShape_1" && i.dataset.orientation === "portrait");
      const dp = col.imgs.filter(i => i.dataset.shape !== "specialShape_1" && i.dataset.orientation === "portrait");
      const dl = col.imgs.filter(i => i.dataset.shape !== "specialShape_1" && i.dataset.orientation === "landscape");

      // 2 lignes de 3 P-special + 1 ligne de 3 P-default + 2 lignes de 2 L-default
      const lines = [
        { type: 'SP', imgs: sp.slice(0, 3) },
        { type: 'SP', imgs: sp.slice(3, 6) },
        { type: 'DP', imgs: dp.slice(0, 3) },
        { type: 'DL', imgs: dl.slice(0, 2) },
        { type: 'DL', imgs: dl.slice(2, 4) },
      ];
      const ordered = shuffleLines(lines, 0.8);

      ordered.forEach(line => {
        const lineDiv = createDiv("line " + (line.type === 'DL' ? 'landscape-line' : 'portrait-line'));
        line.imgs.forEach(img => lineDiv.appendChild(makeContainer(img)));
        column.appendChild(lineDiv);
      });
      galleryLine.appendChild(column);
    }
    else if (col.type === '6L-special') {
      const column = createDiv("column");
      column.dataset.columntype = col.type;
      col.imgs.forEach(img => column.appendChild(makeContainer(img)));
      galleryLine.appendChild(column);
    }
    else if (col.type === '12-mixed') {
      const column = createDiv("column");
      column.dataset.columntype = col.type;
      let unprocessed = [...col.imgs];

      // 2 lignes de 3 P-default + 2 lignes de 2 L-default
      const dp = col.imgs.filter(i => i.dataset.orientation === "portrait");
      const dl = col.imgs.filter(i => i.dataset.orientation === "landscape");
      const lines = [
        { type: 'DP', imgs: dp.slice(0, 3) },
        { type: 'DP', imgs: dp.slice(3, 6) },
        { type: 'DL', imgs: dl.slice(0, 2) },
        { type: 'DL', imgs: dl.slice(2, 4) },
        { type: 'DL', imgs: dl.slice(4, 6) },
      ];
      const ordered = shuffleLines(lines, 0.8);

      ordered.forEach(line => {
        const lineDiv = createDiv("line " + (line.type === 'DL' ? 'landscape-line' : 'portrait-line'));
        line.imgs.forEach(img => lineDiv.appendChild(makeContainer(img)));
        column.appendChild(lineDiv);
      });
      galleryLine.appendChild(column);
    }
    else if (col.type === 'leftover-mixed') {
      const column = createDiv("column");
      column.dataset.columntype = "leftover-mixed";

      // 1. On sépare les P et les L
      const leftoversP = col.imgs.filter(img => img.dataset.orientation === "portrait");
      const leftoversL = col.imgs.filter(img => img.dataset.orientation !== "portrait");

      // 2. On empile les lignes de 3 Portraits
      for (let i = 0; i < leftoversP.length; i += 3) {
        const chunk = leftoversP.slice(i, i + 3);
        const lineDiv = createDiv("line portrait-line");
        chunk.forEach(img => lineDiv.appendChild(makeContainer(img)));
        column.appendChild(lineDiv);
      }

      // 3. On empile les lignes de 2 Paysages
      for (let i = 0; i < leftoversL.length; i += 2) {
        const chunk = leftoversL.slice(i, i + 2);
        const lineDiv = createDiv("line landscape-line");
        chunk.forEach(img => lineDiv.appendChild(makeContainer(img)));
        column.appendChild(lineDiv);
      }

      galleryLine.appendChild(column);
    }
    else {
      // Colonnes complètes classiques (4P, 6L)
      const column = createDiv("column");
      column.dataset.columntype = col.type;
      col.imgs.forEach(img => column.appendChild(makeContainer(img)));
      galleryLine.appendChild(column);
    }
  });
  container.appendChild(galleryLine);
}

console.log("Variation des colonne mix");
