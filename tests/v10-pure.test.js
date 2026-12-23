// Tests de la logique pure du module v10 (sondages, slash, dés, recherche floue).
// Lancer : node tests/v10-pure.test.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const start = html.indexOf('/*PURE-START*/');
const end = html.indexOf('/*PURE-END*/');
assert(start > -1 && end > start, 'marqueurs PURE introuvables');
const code = html.slice(start, end);
const { parsePoll, encodePoll, parseSlash, rollDice, fuzzyScore } =
  new Function(code + ';return {parsePoll,encodePoll,parseSlash,rollDice,fuzzyScore}')();

// Sondages : aller-retour encodage/décodage (le contenu est scellé E2E tel quel)
const enc = encodePoll('On joue à quoi ?', ['Minecraft', 'Roblox', 'Valorant']);
assert.deepStrictEqual(parsePoll(enc), { question: 'On joue à quoi ?', options: ['Minecraft', 'Roblox', 'Valorant'] });
assert.strictEqual(parsePoll('message normal'), null);
assert.strictEqual(parsePoll('📊 [lapid-poll] Q | une seule'), null, 'minimum 2 options');
assert.strictEqual(parsePoll(encodePoll('Q', Array(10).fill('x'))), null, 'maximum 9 options');
assert(parsePoll(encodePoll('Q', Array(9).fill('x'))), '9 options acceptées');
assert.strictEqual(parsePoll(encodePoll('a|b', ['c', 'd'])).question, 'a/b', 'les | sont neutralisés');

// Commandes slash
assert.deepStrictEqual(parseSlash('/poll Q | A | B'), { cmd: 'poll', arg: 'Q | A | B' });
assert.deepStrictEqual(parseSlash('/shrug'), { cmd: 'shrug', arg: '' });
assert.strictEqual(parseSlash('pas une commande'), null);
assert.strictEqual(parseSlash('/'), null);

// Dés (rng déterministe)
const seq = [0, 0.5, 0.999];
let i = 0;
const r = rollDice('3d6', () => seq[i++]);
assert.deepStrictEqual(r.rolls, [1, 4, 6]);
assert.strictEqual(r.total, 11);
assert.strictEqual(rollDice('d20', () => 0).rolls[0], 1);
assert.strictEqual(rollDice('nimporte', () => 0), null);
assert.strictEqual(rollDice('99d6', () => 0).n, 20, 'plafond 20 dés');

// Recherche floue
assert(fuzzyScore('gen', '# général Serveur') > fuzzyScore('gen', '# autre-genre Serveur'));
assert(fuzzyScore('fav', '🔖 Messages favoris Action') >= 0);
assert.strictEqual(fuzzyScore('zzz', '# général'), -1);
assert(fuzzyScore('', 'peu importe') >= 0);
assert(fuzzyScore('mp', '@ Marie Message privé') >= 0);

console.log('OK — tous les tests v10 passent');
