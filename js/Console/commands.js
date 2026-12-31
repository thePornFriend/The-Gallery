// ==========================================
// CONSOLE COMMANDS — v1
// Usage : cmd("help")
// ==========================================
//
// Commandes disponibles :
//   help          → liste les commandes
//   help : 1..4   → topics d'aide (à rédiger)
//   check         → vérifie si une image existe déjà
//   show          → affiche un sous-ensemble (colorless, tagless)
//   restore       → restaure la galerie complète
//
// ==========================================


// ==========================================
// HELPERS INTERNES
// ==========================================

function _saveBackup() {
    if (!window.backupAllMedia) {
        window.backupAllMedia = Array.from(
            document.querySelectorAll('#gallery img, #gallery video, #gallery iframe')
        );
    }
}

function _applyFilter(predicate, label) {
    _saveBackup();
    const subset = window.backupAllMedia.filter(predicate);
    if (subset.length === 0) {
        return `✅ Aucun élément ne correspond au filtre « ${label} »`;
    }
    groupImagesByPrefix(subset);
    return `🖼️ Filtre « ${label} » : ${subset.length} élément(s) affiché(s)`;
}


// ==========================================
// REGISTRE DES COMMANDES
// ==========================================

const COMMANDS = {

    help: {
        description: 'Affiche l\'aide',
        usage: 'help | help : <topic>',
        examples: ['help', 'help : 1'],
        run: (arg) => {
            const topic = (arg || '').trim();

            // Sans argument : liste auto des commandes
            if (!topic) {
                let out = '⚡ Commandes disponibles :\n';
                Object.entries(COMMANDS).forEach(([key, cmd]) => {
                    out += `\n  ${cmd.usage.padEnd(30)} — ${cmd.description}`;
                    if (cmd.examples) {
                        out += '\n' + cmd.examples
                            .map(ex => `      ex: cmd("${ex}")`)
                            .join('\n');
                    }
                });
                out += '\n\n📚 Topics d\'aide : 1, 2, 3, 4  →  cmd("help : 1")';
                return out;
            }

            // Topic 1..4 (placeholders, à rédiger)
            const num = topic.replace(/^help\s*:\s*/i, '').trim();
            if (/^[1-4]$/.test(num)) {
                return `📄 Topic ${num} — (à rédiger)`;
            }
            return `⚠️  Topic inconnu : « ${topic} »   (topics dispo : 1, 2, 3, 4)`;
        }
    },

    check: {
        description: 'Vérifie si une image URL existe déjà dans le projet',
        usage: 'check : <url>',
        examples: ['check : https://ik.imagekit.io/...jpg'],
        run: (arg) => {
            const url = (arg || '').trim();
            if (!url) return '⚠️  Usage : check : <url>';

            const cleanTarget = url.split('?')[0];
            const allImages = Array.from(document.querySelectorAll('#gallery img'));
            const matches = allImages.filter(img => {
                const imgSrc = (img.getAttribute('src') || '').split('?')[0];
                return imgSrc === cleanTarget;
            });

            if (matches.length > 0) {
                console.log(
                    `%c⚠️ Cette image existe déjà (${matches.length} fois)`,
                    "color: #F44336; font-weight: bold; font-size: 14px;"
                );
                matches.forEach(img => {
                    console.log(
                        `👉 Title: ${img.dataset.title || 'Unknown'} | Gallery: ${img.dataset.gallery || 'Unknown'}`
                    );
                });
                return null;
            }
            return '✅ Cette image n\'est pas encore dans la galerie';
        }
    },

    show: {
        description: 'Affiche uniquement un sous-ensemble de la galerie',
        usage: 'show : <colorless | tagless>',
        examples: ['show : colorless', 'show : tagless'],
        run: (arg) => {
            const mode = (arg || '').trim().toLowerCase();
            if (!mode) return '⚠️  Usage : show : <colorless | tagless>';

            if (mode === 'colorless') {
                return _applyFilter(
                    el => el.tagName.toLowerCase() === 'img'
                       && (!el.dataset.clr || el.dataset.clr.trim() === ''),
                    'colorless'
                );
            }
            if (mode === 'tagless') {
                return _applyFilter(
                    el => !el.dataset.tag || el.dataset.tag.trim() === '',
                    'tagless'
                );
            }
            return `⚠️  Mode inconnu : « ${mode} »   (modes : colorless, tagless)`;
        }
    },

    restore: {
        description: 'Restaure la galerie complète',
        usage: 'restore',
        examples: ['restore'],
        run: () => {
            if (!window.backupAllMedia) {
                return '⚠️  Aucune sauvegarde. Rafraîchis la page (F5).';
            }
            groupImagesByPrefix(window.backupAllMedia);
            return '🔄 Galerie complète restaurée';
        }
    }

};


// ==========================================
// DISPATCHER
// Format accepté : "action : argument" ou "action argument"
// ==========================================

function runCommand(input) {
    if (typeof input !== 'string') return '⚠️  Commande invalide (string attendu)';

    const trimmed = input.trim();
    if (!trimmed) return '⚠️  Commande vide';

    let action, arg;
    if (trimmed.includes(':')) {
        // Priorité au séparateur ':' → "show : colorless"
        const idx = trimmed.indexOf(':');
        action = trimmed.slice(0, idx).trim().toLowerCase();
        arg = trimmed.slice(idx + 1).trim();
    } else {
        // Sinon : premier mot = action, reste = argument
        const parts = trimmed.split(/\s+/);
        action = parts[0].toLowerCase();
        arg = parts.slice(1).join(' ');
    }

    const cmd = COMMANDS[action];
    if (!cmd) return `⚠️  Commande inconnue : « ${action} »   (tape "help")`;

    try {
        return cmd.run(arg);
    } catch (err) {
        console.error(err);
        return `❌ Erreur dans « ${action} » : ${err.message}`;
    }
}


// ==========================================
// EXPOSITION GLOBALE (pour la console DevTools)
// ==========================================
window.cmd = runCommand;          // → cmd("help")
window.runCommand = runCommand;   // alias

// Message de démarrage
console.log(
    '%c⚡ Commandes prêtes',
    'color: #00f0ff; font-weight: bold; font-size: 1.1em;'
);
console.log('  cmd("help")                →  liste les commandes');
console.log('  cmd("help : 1")            →  topic d\'aide n°1');
console.log('  cmd("check : <url>")       →  vérifie si une image existe déjà');
console.log('  cmd("show : colorless")    →  affiche les images sans data-clr');
console.log('  cmd("show : tagless")      →  affiche les éléments sans data-tag');
console.log('  cmd("restore")             →  restaure la galerie complète');

console.log("console_commands.js > v1");
