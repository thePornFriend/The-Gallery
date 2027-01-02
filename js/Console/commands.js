// ==========================================
// CONSOLE COMMANDS — v1.2
// Usage : cmd("help : 1")
// ==========================================
//
// Commandes disponibles :
//   again              → réaffiche le message de démarrage
//   to-do              → affiche les to-do (tout ou une section)
//   help : 1..4        → topics d'aide (à rédiger)
//   check              → vérifie si une image existe déjà
//   show               → affiche un sous-ensemble / liste
//   restore            → restaure la galerie complète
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
// MESSAGES (welcome + liste des commandes)
// ==========================================

function displayWelcome() {
    console.log(
        '%c⚡ Commandes prêtes',
        'color: #00f0ff; font-weight: bold; font-size: 1.1em;'
    );
    console.log('  cmd("again")               →  réaffiche ce message');
    console.log('  cmd("to-do")               →  affiche tous les to-do');
    console.log('  cmd("to-do : <number>")    →  affiche le paragraphe indiqué');
    console.log('  cmd("help : 1")            →  topic d\'aide n°1');
    console.log('  cmd("check : <url>")       →  vérifie si une image existe déjà');
    console.log('  cmd("show : colorless")    →  affiche les images sans data-clr');
    console.log('  cmd("show : tagless")      →  affiche les éléments sans data-tag');
    console.log('  cmd("show : commands")     →  liste toutes les commandes');
    console.log('  cmd("restore")             →  restaure la galerie complète');
}

function displayCommands() {
    let out = '⚡ Commandes disponibles :\n';
    Object.entries(COMMANDS).forEach(([key, cmd]) => {
        out += `\n  ${cmd.usage.padEnd(40)} — ${cmd.description}`;
        if (cmd.examples) {
            out += '\n' + cmd.examples
                .map(ex => `      ex: cmd("${ex}")`)
                .join('\n');
        }
    });
    return out;
}


// ==========================================
// REGISTRE DES COMMANDES
// ==========================================

const COMMANDS = {

    again: {
        description: 'Réaffiche le message de démarrage',
        usage: 'again',
        examples: ['again'],
        run: () => {
            displayWelcome();
            return null;
        }
    },

    'to-do': {
        description: 'Affiche les to-do (tout ou une section)',
        usage: 'to-do | to-do : <N>',
        examples: ['to-do', 'to-do : 3'],
        run: async (arg) => {
            let text;
            try {
                const res = await fetch('data/to-do-list.txt');
                if (!res.ok) return `⚠️  Fichier introuvable : data/to-do-list.txt (${res.status})`;
                text = await res.text();
            } catch (err) {
                return `⚠️  Erreur de chargement : ${err.message}`;
            }

            // Split sur le marqueur "// to-do"
            const blocks = text.split('// to-do').slice(1).map(b => b.trim()).filter(Boolean);

            if (blocks.length === 0) return '⚠️  Aucun bloc to-do trouvé dans le fichier';

            const n = (arg || '').trim();

            // Sans argument : tout afficher
            if (!n) {
                blocks.forEach((b, i) => {
                    console.log(`%c━━━ to-do #${i + 1} ━━━`, 'color: #ffc0cb; font-weight: bold;');
                    console.log(b);
                });
                return `📋 ${blocks.length} bloc(s) affiché(s)`;
            }

            // Avec argument : section N
            const idx = parseInt(n, 10);
            if (isNaN(idx) || idx < 1 || idx > blocks.length) {
                return `⚠️  Index invalide : « ${n} »   (1 à ${blocks.length})`;
            }
            console.log(`%c━━━ to-do #${idx} ━━━`, 'color: #ffc0cb; font-weight: bold;');
            console.log(blocks[idx - 1]);
            return null;
        }
    },

    help: {
        description: 'Affiche un topic d\'aide',
        usage: 'help : <1-4>',
        examples: ['help : 1', 'help : 2'],
        run: (arg) => {
            const num = (arg || '').trim();
            if (!num) return '⚠️  Usage : help : <1-4>   (topics dispo : 1, 2, 3, 4)';
            if (/^[1-4]$/.test(num)) return `📄 Topic ${num} — (à rédiger)`;
            return `⚠️  Topic inconnu : « ${num} »   (topics dispo : 1, 2, 3, 4)`;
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
        description: 'Affiche un sous-ensemble de la galerie / liste les commandes',
        usage: 'show : <colorless | tagless | again | commands>',
        examples: ['show : colorless', 'show : tagless', 'show : again', 'show : commands'],
        run: (arg) => {
            const mode = (arg || '').trim().toLowerCase();
            if (!mode) return '⚠️  Usage : show : <colorless | tagless | again | commands>';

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
            if (mode === 'again') {
                displayWelcome();
                return null;
            }
            if (mode === 'commands') {
                return displayCommands();
            }
            return `⚠️  Mode inconnu : « ${mode} »   (modes : colorless, tagless, again, commands)`;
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
        const idx = trimmed.indexOf(':');
        action = trimmed.slice(0, idx).trim().toLowerCase();
        arg = trimmed.slice(idx + 1).trim();
    } else {
        const parts = trimmed.split(/\s+/);
        action = parts[0].toLowerCase();
        arg = parts.slice(1).join(' ');
    }

    const cmd = COMMANDS[action];
    if (!cmd) return `⚠️  Commande inconnue : « ${action} »   (tape "cmd('again')")`;

    try {
        return cmd.run(arg);
    } catch (err) {
        console.error(err);
        return `❌ Erreur dans « ${action} » : ${err.message}`;
    }
}


// ==========================================
// EXPOSITION GLOBALE
// ==========================================
window.cmd = runCommand;
window.runCommand = runCommand;

// Message de démarrage
displayWelcome();

console.log("console_commands.js > v1.2");
