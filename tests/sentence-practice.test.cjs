const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'Athenaze_Test_3_Section_And_Topic_Flashcards.html'), 'utf8');
class Element {
  constructor() {
    this.children = []; this.listeners = {}; this.attributes = {}; this.style = {}; this.textContent = '';
    this.classList = {toggle() {}, remove() {}};
  }
  append(child) { this.children.push(child); }
  replaceChildren() { this.children = []; }
  setAttribute(key, value) { this.attributes[key] = value; }
  addEventListener(key, callback) { this.listeners[key] = callback; }
  set innerHTML(value) { this.children = []; }
  click() { if (!this.disabled) this.listeners.click?.(); }
}
function load(saved = {}) {
  const elements = Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m => [m[1], new Element()]));
  const context = vm.createContext({
    document: {getElementById: id => elements[id], createElement: () => new Element(), createTextNode: text => ({textContent: text}), addEventListener() {}},
    localStorage: {getItem: key => saved[key] ?? null, setItem: (key, value) => saved[key] = value},
    window: {matchMedia: () => ({matches: true})},
  });
  vm.runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], context);
  return {elements, saved, read: code => vm.runInContext(code, context), button: label => elements.topicButtons.children.find(b => b.children[0].textContent === label)};
}
const label = 'Test 3 practice sentences';

test('Final Exam removes exact and equivalent vocabulary while preserving distinct meanings', () => {
  const app = load();
  const vocabulary = JSON.parse(app.read('JSON.stringify(finalCards.filter(c => c.topic === "vocab"))'));
  const pair = c => JSON.stringify([c.front,c.back]);
  assert.equal(new Set(vocabulary.map(pair)).size, vocabulary.length);
  const equivalents = {
    't5-10b-vocab-2':'c001','t5-10a-vocab-2':'c016','t5-10a-vocab-3':'c012','t5-10a-vocab-4':'t4-8a-v5',
    't5-10b-vocab-3':'final-vocab-2pwf6y','t5-10b-vocab-9':'final-vocab-jmxt0d',
    't4-9a-v13':'final-vocab-1qf5yil','t5-10a-vocab-1':'c004','t4-8a-v3':'c005',
  };
  const removed = Object.keys(equivalents);
  const originals = JSON.parse(app.read('JSON.stringify([...allCards,...laterCards,...test5Cards].filter(c => c.topic === "vocab"))'));
  assert.deepEqual(originals.filter(c => !vocabulary.some(kept => kept.id === c.id)).map(c => c.id).sort(), removed.sort());
  for (const [duplicateId,retainedId] of Object.entries(equivalents)) {
    assert.ok(originals.some(c => c.id === duplicateId));
    assert.ok(vocabulary.some(c => c.id === retainedId));
  }
  for (const front of ['ἀποφεύγω','τύπτω','ἐπί + dative / accusative','ἀφικνέομαι']) {
    const variants = vocabulary.filter(c => c.front === front);
    assert.equal(variants.length, 1, front);
  }
  for (const id of ['t4-8a-v9','t4-9a-v8','t5-9b-vocab-5','t5-9b-vocab-13']) {
    assert.ok(vocabulary.some(c => c.id === id), id);
  }
  assert.equal(app.read('allCards.length'), 338);
  assert.equal(app.read('laterCards.length'), 500);
  assert.equal(app.read('test5Cards.length'), 205);
  const saved = {'athenaze-test3-comprehensive-v2':JSON.stringify({c001:false,'t5-10b-vocab-2':true})};
  const rated = load(saved);
  rated.elements.final.click(); rated.button('I · Vocabulary').click(); rated.elements.review.click();
  assert.equal(rated.read('display[0].id'), 'c001');
  assert.equal(rated.read('ratings["t5-10b-vocab-2"]'), true);
});

test('Final Exam vocabulary partitions at 6α and keeps independent review queues', () => {
  const app = load();
  app.elements.final.click();
  app.button('I · Vocabulary').click();
  const choose = label => app.elements.grammarButtons.children.find(b => b.children[0].textContent === label).click();
  choose('Before 6α · 5α–5β');
  assert.equal(app.read('display.length'), 46);
  assert.ok(app.read('display.every(c => c.topic === "vocab" && ["5a","5b"].includes(c.section))'));
  const earlyIds = JSON.parse(app.read('JSON.stringify(display.map(c => c.id))'));
  const earlyMiss = app.read('display[0].id');
  app.elements.missed.click();
  choose('6α onward · 6α–10β');
  assert.equal(app.read('display.length'), 171);
  assert.ok(app.read('display.some(c => c.section === "6a")'));
  assert.ok(app.read('display.every(c => c.topic === "vocab" && !["5a","5b"].includes(c.section))'));
  const laterIds = JSON.parse(app.read('JSON.stringify(display.map(c => c.id))'));
  assert.equal(new Set([...earlyIds,...laterIds]).size, 217);
  assert.equal(app.button('I · Vocabulary').attributes['aria-pressed'], 'true');
  assert.equal(app.elements.review.textContent, 'Review missed (0)');
  const laterMiss = app.read('display[0].id');
  app.elements.missed.click(); app.elements.review.click();
  assert.equal(app.read('display.length'), 1);
  assert.equal(app.read('display[0].id'), laterMiss);
  choose('Before 6α · 5α–5β'); app.elements.review.click();
  assert.equal(app.read('display.length'), 1);
  assert.equal(app.read('display[0].id'), earlyMiss);
  const reloaded = load(app.saved);
  reloaded.elements.final.click(); reloaded.button('I · Vocabulary').click();
  reloaded.elements.review.click();
  assert.equal(reloaded.read('display.length'), 2);
  reloaded.elements.test3.click(); reloaded.button('Vocabulary').click(); reloaded.elements.review.click();
  assert.equal(reloaded.read('display[0].id'), laterMiss);
  for (const [section,visible,hidden,count] of [
    ['5a','Before 6α · 5α–5β','6α onward · 6α–10β',26],
    ['5b','Before 6α · 5α–5β','6α onward · 6α–10β',20],
    ['6a','6α onward · 6α–10β','Before 6α · 5α–5β',null],
  ]) {
    app.elements.section.listeners.change({target:{value:section}});
    app.button('I · Vocabulary').click(); choose(visible);
    assert.ok(app.read('display.every(c => c.section === section)'));
    assert.ok(!app.elements.grammarButtons.children.some(b => b.children[0].textContent === hidden));
    if (count) assert.equal(app.read('display.length'), count);
  }
});

test('Study Guide is linked on the final deck and has complete cumulative review groups', () => {
  const app = load();
  assert.equal(app.elements.studyGuideLink.hidden, true);
  app.elements.final.click();
  assert.equal(app.elements.studyGuideLink.hidden, false);
  const href = html.match(/id="studyGuideLink"[^>]*><a href="([^"]+)"/)[1];
  const source = path.join(__dirname,'..',decodeURIComponent(href));
  assert.ok(fs.existsSync(source));
  assert.equal(fs.readFileSync(source).subarray(0,4).toString(), '%PDF');
  app.button('Study guide review').click();
  assert.equal(app.read('display.length'), 186);
  for (const button of [...app.elements.grammarButtons.children]) {
    button.click();
    assert.ok(app.read('display.length') > 0);
    assert.ok(app.read('display.every(c => c.topic === "grammar")'));
    app.elements.flip.click();
    assert.ok(app.elements.maintext.textContent);
  }
  const nouns = JSON.parse(app.read('JSON.stringify(finalCards.filter(c => c.subtopic === "guidenouns"))'));
  assert.equal(nouns.length, 32);
  for (const card of nouns) {
    assert.equal(card.back.split('\n').length, 10);
    assert.match(card.back, /vocative singular · /);
    assert.match(card.back, /vocative plural · /);
  }
  for (const [lemma,vocative] of [['δεσπότης','δέσποτα'],['παῖς','παῖ'],['γυνή','γύναι'],['πατήρ','πάτερ'],['μήτηρ','μῆτερ'],['ναῦς','ναῦ']]) {
    assert.ok(nouns.find(c => c.front.startsWith(`${lemma} ·`)).back.includes(`vocative singular · ${vocative}\n`));
  }
  const verbs = JSON.parse(app.read('JSON.stringify(finalCards.filter(c => c.subtopic === "guideverbs"))'));
  assert.match(verbs.find(c => c.front.startsWith('πλέω · present')).back, /1st plural indicative · πλέομεν/);
  assert.match(verbs.find(c => c.front.startsWith('εἰμί · future')).back, /3rd singular indicative · ἔσται/);
  for (const lemma of ['λύω','λύομαι','εἰμί','κομίζω','ἐλαύνω']) {
    const card = verbs.find(c => c.front.startsWith(`${lemma} · future forms`));
    assert.ok(card, lemma);
    assert.equal(card.back.split('\n').length, 7);
    assert.doesNotMatch(card.back, /imperative/);
  }
  app.elements.test4.click();
  assert.equal(app.elements.studyGuideLink.hidden, true);
});

test('Study Guide adds possessive agreement, future participles, and relevant sentence practice', () => {
  const app = load();
  const cards = JSON.parse(app.read('JSON.stringify(finalCards)'));
  const examples = {
    'τοῦ (ἐμός) (παῖς)':'τοῦ ἐμοῦ παιδός',
    'τῇ (σός) (παρθένος)':'τῇ σῇ παρθένῳ',
    'τὰ (αὐτός) (ἔργον)':'τὰ αὐτὰ ἔργα',
    'τῶν (ἡμέτερος) (παρθένος)':'τῶν ἡμετέρων παρθένων',
    'τοῖς (ὑμέτερος) (ἔργον)':'τοῖς ὑμετέροις ἔργοις',
    'τῇ (καλός) (νῆσος)':'τῇ καλῇ νήσῳ',
  };
  for (const [front,back] of Object.entries(examples)) assert.equal(cards.find(c => c.front === front)?.back, back, front);
  const future = cards.filter(c => c.subtopic === 'futureagreement');
  assert.equal(future.length, 66);
  for (const [front,back] of [
    ['τῆς παρθένου (λύω)','τῆς παρθένου λυσούσης'],
    ['τὸ παιδίον (λύω)','τὸ παιδίον λῦσον'],
    ['τοῖς παισί(ν) (ἀκούω)','τοῖς παισί(ν) ἀκουσομένοις'],
    ['τῆς παρθένου (κομίζω)','τῆς παρθένου κομιούσης'],
  ]) assert.equal(future.find(c => c.front.split('\n')[0] === front)?.back, back, front);
  assert.ok(future.every(c => c.front.includes('Supply the future') && c.source.includes('Study Guide §2A2')));
  const sentences = cards.filter(c => c.subtopic === 'guidesentences');
  assert.equal(sentences.length, 20);
  assert.equal(sentences.filter(c => c.source.includes('Exercise 9η,')).length, 13);
  assert.ok(sentences.some(c => c.front.includes('ἐμὸς κύων')));
  assert.ok(sentences.some(c => c.front.includes('ἀκουσόμενοι')));
  const saved = {'athenaze-test3-comprehensive-v2':JSON.stringify({c182:false})};
  const review = load(saved);
  review.elements.final.click(); review.button('Study guide review').click(); review.elements.review.click();
  assert.equal(review.read('display[0].id'), 'c182');
});

test('Final Exam follows the six announced sections and vocabulary scope', () => {
  const app = load();
  app.elements.final.click();
  assert.equal(app.elements.final.attributes['aria-pressed'], 'true');
  assert.equal(app.elements.deckTitle.textContent, 'Athenaze Final Exam · Study Deck');
  assert.doesNotMatch(app.elements.eyebrow.textContent, /undefined|December/);
  assert.deepEqual(app.elements.topicButtons.children.map(b => b.children[0].textContent), [
    'All material','I · Vocabulary','II · Future forms','III · Present conjugation',
    'IV · Noun / adjective agreement','V · Participle agreement','VI · Greek → English','Study guide review',
  ]);
  const cards = JSON.parse(app.read('JSON.stringify(finalCards)'));
  assert.equal(cards.length, 1582);
  assert.equal(new Set(cards.map(c => c.id)).size, cards.length);
  const vocabulary = cards.filter(c => c.topic === 'vocab');
  assert.equal(vocabulary.length, 217);
  assert.equal(vocabulary.filter(c => c.section === '5a').length, 26);
  assert.equal(vocabulary.filter(c => c.section === '5b').length, 20);
  assert.ok(vocabulary.every(c => /^(?:[5-9][ab]|10[ab])$/.test(c.section)));
  assert.equal(cards.filter(c => c.topic === 'translation').length, 297);
  assert.ok(cards.some(c => c.topic === 'translation' && c.section === 'foundation'));
  assert.ok(!cards.some(c => c.topic === 'translation' && c.subtopic === 'phrases'));
  assert.match(app.elements.references.textContent, /Study Guide is linked above/);
  assert.match(app.elements.references.textContent, /bonus section.*not specified/);
});

test('Final Exam conjugation gives full paradigms and individual forms for all six named verbs', () => {
  const app = load();
  app.elements.final.click();
  app.button('III · Present conjugation').click();
  const choose = label => app.elements.grammarButtons.children.find(b => b.children[0].textContent === label).click();
  choose('Full present paradigms');
  assert.equal(app.read('display.length'), 6);
  const expected = {
    'λύω':['λύω','λύεις','λύει','λύομεν','λύετε','λύουσι(ν)','λύειν','λῦε','λύετε'],
    'φιλέω':['φιλῶ','φιλεῖς','φιλεῖ','φιλοῦμεν','φιλεῖτε','φιλοῦσι(ν)','φιλεῖν','φίλει','φιλεῖτε'],
    'τιμάω':['τιμῶ','τιμᾷς','τιμᾷ','τιμῶμεν','τιμᾶτε','τιμῶσι(ν)','τιμᾶν','τίμα','τιμᾶτε'],
    'ἔρχομαι':['ἔρχομαι','ἔρχει / ἔρχῃ','ἔρχεται','ἐρχόμεθα','ἔρχεσθε','ἔρχονται','ἰέναι','ἴθι','ἴτε'],
    'ἡγέομαι':['ἡγοῦμαι','ἡγεῖ / ἡγῇ','ἡγεῖται','ἡγούμεθα','ἡγεῖσθε','ἡγοῦνται','ἡγεῖσθαι','ἡγοῦ','ἡγεῖσθε'],
    'θεάομαι':['θεῶμαι','θεᾷ','θεᾶται','θεώμεθα','θεᾶσθε','θεῶνται','θεᾶσθαι','θεῶ','θεᾶσθε'],
  };
  const cards = JSON.parse(app.read('JSON.stringify(display)'));
  for (const [lemma, forms] of Object.entries(expected)) {
    const card = cards.find(c => c.front.startsWith(`Write the full present conjugation of ${lemma}.`));
    assert.ok(card, lemma);
    assert.deepEqual(card.back.split('\n').map(line => line.split(' · ')[1]), forms);
    if (lemma === 'ἔρχομαι') assert.match(card.note, /Attic uses ἰέναι, ἴθι, and ἴτε/);
  }
  app.elements.flip.click();
  assert.equal(app.elements.maintext.textContent.split('\n').length, 9);
  choose('Individual present forms');
  assert.equal(app.read('display.length'), 54);
  app.elements.missed.click(); app.elements.review.click();
  assert.equal(app.read('display.length'), 1);
  app.elements.known.click();
  assert.equal(app.elements.card.disabled, true);
});

test('Final Exam noun and adjective agreement covers all declensions and irregular models', () => {
  const app = load();
  const cards = JSON.parse(app.read('JSON.stringify(finalCards.filter(c => c.topic === "nounagreement"))'));
  assert.equal(cards.length, 507);
  assert.deepEqual([...new Set(cards.map(c => c.subtopic))].sort(), ['firstdeclension','seconddeclension','thirddeclension']);
  const nouns = ['κρήνη','ὑδρία','μέλιττα','μάχαιρα','δεσπότης','νεανίας','ἀγρός','ἔργον','δένδρον','ὁδός','παρθένος',
    'φύλαξ','αἴξ','παῖς','ὄνομα','χειμών','κύων','κλώψ','ῥήτωρ','πατήρ','μήτηρ','θυγάτηρ','ἀνήρ','χείρ','γυνή',
    'γέρων','πόλις','ἄστυ','βασιλεύς','ναῦς','βοῦς','νῆσος'];
  for (const noun of nouns) {
    const matching = cards.filter(c => c.front.endsWith(`(${noun})`));
    assert.ok(matching.length >= 8, noun);
    for (const number of ['singular','plural']) {
      for (const grammaticalCase of ['nominative','genitive','dative','accusative']) {
        assert.ok(matching.some(c => c.note.includes(number) && c.note.includes(grammaticalCase)), `${noun} ${grammaticalCase} ${number}`);
      }
    }
  }
  const examples = {
    'τῆς (μέγας) (χείρ)':'τῆς μεγάλης χειρός',
    'τοῦ (πολύς) (ἔργον)':'τοῦ πολλοῦ ἔργου',
    'τῇ (σώφρων) (παρθένος)':'τῇ σώφρονι παρθένῳ',
    'τὰ (μέγας) (ἔργον)':'τὰ μεγάλα ἔργα',
    'ταῖς (πᾶς) (παρθένος)':'ταῖς πάσαις παρθένοις',
    'τὸ (εἷς) (ἔργον)':'τὸ ἓν ἔργον',
    'ταῖς (τέτταρες) (γυνή)':'ταῖς τέτταρσι(ν) γυναιξί(ν)',
  };
  for (const [front,back] of Object.entries(examples)) assert.equal(cards.find(c => c.front === front)?.back, back, front);
  for (const [lemma, ending] of [['ναῦς','νηΐ'],['γυνή','γυναιξί(ν)'],['ἀνήρ','ἀνδράσι(ν)'],['πατήρ','πατρός'],['πόλις','πόλεων'],['βοῦς','βοΐ']]) {
    assert.ok(cards.some(c => c.front.endsWith(`(${lemma})`) && c.back.endsWith(ending)), lemma);
  }
});

test('Final Exam participles return whole phrases and identify ambiguous neuter cases', () => {
  const app = load();
  const cards = JSON.parse(app.read('JSON.stringify(finalCards.filter(c => c.topic === "participle"))'));
  assert.equal(cards.length, 264);
  assert.equal(new Set(cards.map(c => c.front)).size, cards.length);
  const examples = {
    'τῆς παρθένου (βαδίζω)':'τῆς παρθένου βαδιζούσης',
    'τῆς παρθένου (θεάομαι)':'τῆς παρθένου θεωμένης',
    'τοῖς παισί(ν) (ἡγέομαι)':'τοῖς παισί(ν) ἡγουμένοις',
    'τῶν παρθένων (τιμάω)':'τῶν παρθένων τιμωσῶν',
    'τῇ παρθένῳ (φιλέω)':'τῇ παρθένῳ φιλούσῃ',
    'τοῦ παιδίου (λύομαι)':'τοῦ παιδίου λυομένου',
    'τὸ παιδίον (εἰμί)':'τὸ παιδίον ὄν',
    'τῆς παρθένου (ἔρχομαι)':'τῆς παρθένου ἰούσης',
  };
  for (const [front,back] of Object.entries(examples)) assert.equal(cards.find(c => c.front.split('\n')[0] === front)?.back, back, front);
  assert.match(cards.find(c => c.front.startsWith('τὸ παιδίον (λύω)')).note, /nominative or accusative singular/);
  assert.ok(cards.filter(c => c.subtopic === 'middleagreement').length > 0);
  assert.ok(cards.filter(c => c.subtopic === 'activeagreement').length > 0);
  const saved = {'athenaze-test3-comprehensive-v2':JSON.stringify({'final-participle-1n744h2':false})};
  const retained = load(saved);
  retained.elements.final.click(); retained.button('V · Participle agreement').click(); retained.elements.review.click();
  assert.equal(retained.read('display.length'), 1);
  assert.match(retained.elements.maintext.textContent, /^τοῦ παιδὸς \(λύω\)/);
  retained.elements.flip.click();
  assert.equal(retained.elements.maintext.textContent, 'τοῦ παιδὸς λύοντος');
});

test('Final Exam filters and shared ratings work across decks and reloads', () => {
  const app = load();
  app.elements.final.click();
  const sections = JSON.parse(app.read('JSON.stringify(deck.sections)'));
  for (const section of ['all',...sections]) {
    app.elements.section.listeners.change({target:{value:section}});
    for (const button of [...app.elements.topicButtons.children]) {
      button.click();
      assert.ok(app.read('display.length') > 0);
      assert.ok(app.read('display.every(c => section === "all" || c.section === section)'));
      assert.equal(app.button(button.children[0].textContent).attributes['aria-pressed'], 'true');
      app.elements.flip.click();
      assert.equal(app.elements.maintext.textContent, app.read('display[index].back'));
    }
  }
  app.elements.section.listeners.change({target:{value:'all'}});
  app.button('II · Future forms').click();
  const choose = label => app.elements.grammarButtons.children.find(b => b.children[0].textContent === label).click();
  choose('Learn the rules');
  assert.equal(app.read('display.length'), 18);
  const sharedId = app.read('display[0].id');
  app.elements.missed.click();
  choose('Memorize the extra piece');
  assert.equal(app.read('display.length'), 33);
  assert.equal(app.elements.review.textContent, 'Review missed (0)');
  app.elements.test5.click();
  app.button('Future verb forms').click();
  choose('Learn the rules'); app.elements.review.click();
  assert.equal(app.read('display.length'), 1);
  assert.equal(app.read('display[0].id'), sharedId);
  const reloaded = load(app.saved);
  reloaded.elements.final.click();
  reloaded.button('II · Future forms').click(); reloaded.elements.review.click();
  assert.equal(reloaded.read('display[0].id'), sharedId);
  reloaded.elements.known.click();
  assert.equal(reloaded.elements.card.disabled, true);
});

test('shared final questions retain the same identity and all final cards have usable content', () => {
  const app = load();
  assert.ok(app.read('finalCards.filter(c => !c.id.startsWith("final-")).every(c => [...allCards,...laterCards,...test5Cards].includes(c))'));
  const all = JSON.parse(app.read('JSON.stringify(Object.values(decks).flatMap(d => d.cards))'));
  const byId = new Map();
  for (const card of all) {
    if (byId.has(card.id)) assert.deepEqual(card, byId.get(card.id), card.id);
    byId.set(card.id, card);
  }
  const cards = JSON.parse(app.read('JSON.stringify(finalCards)'));
  for (const c of cards) {
    for (const key of ['id','front','back','section','topic','source']) assert.ok(c[key], `${c.id} ${key}`);
    assert.equal(typeof c.note, 'string');
    assert.doesNotMatch(c.front+c.back+c.note, /undefined|NaN|\uFFFD|\?{3,}/u);
    if (c.topic !== 'grammar') assert.match(c.front, /[\u0370-\u03ff\u1f00-\u1fff]/u);
  }
});

test('sentence cards cover only the announced test topics in Greek-to-English form', () => {
  const app = load();
  const cards = JSON.parse(app.read('JSON.stringify(allCards)'));
  const practice = cards.filter(c => c.subtopic === 'practice');
  assert.equal(cards.length, 338);
  assert.equal(new Set(cards.map(c => c.id)).size, cards.length);
  assert.equal(practice.length, 84);
  assert.equal(cards.filter(c => c.topic === 'translation').length, practice.length);
  assert.equal(new Set(practice.map(c => c.front.normalize('NFC').trim())).size, practice.length);
  const focuses = new Set();
  const allowedFocuses = ['Middle / deponent verbs','3rd-declension nouns','Dative case','Prepositions','Reflexive pronouns','Substantive adjectives'];
  for (const card of practice) {
    assert.equal(card.topic, 'translation');
    assert.ok(card.front && card.back && card.note);
    assert.match(card.front, /[\u0370-\u03ff\u1f00-\u1fff]/u);
    assert.match(card.back, /[A-Za-z]/);
    assert.doesNotMatch(card.front + card.back, /_____|undefined|�/u);
    assert.doesNotMatch(card.back, /[\u0370-\u03ff\u1f00-\u1fff]/u);
    assert.match(card.note, /^Greek → English\. Test focus: /);
    assert.match(card.source, /^[67][αβ] · (?:Exercise|Grammar|Reading)/u);
    for (const focus of card.note.match(/Test focus: ([^.]+)\./)[1].split('; ')) {
      assert.ok(allowedFocuses.includes(focus));
      focuses.add(focus);
    }
  }
  assert.deepEqual([...focuses].sort(), allowedFocuses.sort());
  const numbers = n => Array.from({length:n}, (_, i) => String(i+1));
  const selectedItems = {
    '6γ':['1b','2a','2b','3b','4b','5a','5b'], '6δ':['1b','2a','2b','3b','4b','5b'],
    '6η':numbers(10), '6ι':numbers(10), '6λ':numbers(10), '6μ':[...numbers(10),'12'],
    '6ξ':['1a','2a','3a','4a','5a'], '7γ':['1a','1b','2','3','4','5','6'], '7δ':numbers(12),
  };
  for (const [exercise, expected] of Object.entries(selectedItems)) {
    const matching = practice.filter(c => c.source.includes(`Exercise ${exercise},`));
    assert.deepEqual(matching.map(c => c.source.split(', ')[1]).sort(), expected.sort(), exercise);
    for (const card of matching) assert.match(card.source, /\(2nd ed\.\)$/);
  }
  const removed = ['c255','c292','c293','c296','c300','c302','c304','c331', ...numbers(5).map(n => `c${309+Number(n)}`), ...numbers(10).map(n => `c${332+Number(n)}`), 'c344','c346','c348','c350','c352','c353','c354','c355','c356'];
  assert.equal(removed.length, 32);
  assert.ok(removed.every(id => !cards.some(c => c.id === id)));
  assert.ok(['c260','c281','c282','c283','c284','c285'].every(id => practice.some(c => c.id === id)));
});

test('category counts and visible cards follow all three textbook section filters', () => {
  const app = load();
  for (const [section, count] of [['all',84],['6a',24],['6b',36],['7a',24]]) {
    app.elements.section.listeners.change({target: {value: section}});
    assert.equal(app.read('topic'), 'all');
    assert.equal(app.button(label).attributes['aria-label'], `${label} (${count})`);
    app.button(label).click();
    assert.equal(app.read('display.length'), count);
    assert.ok(app.read('display.every(c => c.subtopic === "practice" && (section === "all" || c.section === section))'));
    assert.equal(app.button(label).attributes['aria-pressed'], 'true');
    assert.equal(app.elements.grammarGroup.hidden, true);
    assert.match(app.elements.filterSummary.textContent, /2nd edition/);
    assert.match(app.elements.filterSummary.textContent, /Greek → English/);
    const first = app.read('display[index].id');
    app.elements.next.click(); app.elements.prev.click();
    assert.equal(app.read('display[index].id'), first);
    app.elements.shuffle.click();
    assert.equal(app.read('display.length'), count);
  }
});

test('reused and new cards flip, persist ratings, and work in missed-card review', () => {
  const saved = {'athenaze-test3-comprehensive-v2': JSON.stringify({c261:false, c004:true})};
  const app = load(saved);
  app.button(label).click();
  assert.equal(app.read('ratings.c261'), false);
  assert.equal(app.read('ratings.c004'), true);
  app.elements.review.click();
  assert.equal(app.read('display.length'), 1);
  assert.equal(app.read('display[0].id'), 'c261');
  app.elements.flip.click();
  assert.equal(app.elements.maintext.textContent, app.read('display[0].back'));
  assert.match(app.elements.source.textContent, /Exercise 6η/);
  assert.match(app.elements.category.textContent, /Test 3 practice sentences/);
  app.elements.known.click();
  assert.equal(app.read('display.length'), 0);
  assert.equal(app.elements.card.disabled, true);
  app.elements.review.click();
  app.read('index = display.findIndex(c => c.id === "c291"); render();');
  app.elements.missed.click();
  app.elements.review.click();
  assert.equal(app.read('display[0].id'), 'c291');
  assert.equal(load(saved).read('ratings.c291'), false);
  assert.equal(JSON.parse(saved['athenaze-test3-comprehensive-v2']).c261, true);
  assert.equal(JSON.parse(saved['athenaze-test3-comprehensive-v2']).c004, true);
});

test('deponent category is preserved and Translation contains the same selected sentences', () => {
  const app = load();
  app.button('Deponent verb translations').click();
  assert.equal(app.read('display.length'), 11);
  app.button('Translation').click();
  assert.equal(app.read('display.length'), 84);
});

test('Test 4 categories follow the announced test and respect section filters', () => {
  const app = load();
  const allIds = JSON.parse(app.read('JSON.stringify([...allCards,...laterCards].map(c => c.id))'));
  assert.equal(new Set(allIds).size, allIds.length);
  app.elements.test4.click();
  assert.equal(app.elements.test4.attributes['aria-pressed'], 'true');
  assert.equal(app.elements.test3.attributes['aria-pressed'], 'false');
  assert.deepEqual(app.elements.section.children.map(option => option.value), ['all','7b','8a','8b','9a']);
  assert.equal(app.read('display.length'), 500);
  assert.equal(app.button(label), undefined);
  assert.equal(app.button('Deponent verb translations'), undefined);
  assert.equal(app.button('Middle / deponent verbs'), undefined);
  assert.equal(app.button('Test 4 practice sentences'), undefined);
  assert.match(app.elements.deckTitle.textContent, /Test 4/);
  for (const [section, count, category, subcategory] of [
    ['7b',22,'Sentence grammar','Interrogative / indefinite words'],
    ['8a',12,'Participle forms','Match participles to nouns'],
    ['8b',31,'Sentence grammar','Numbers and expressions of time'],
    ['9a',12,'Participle forms','Endings'],
  ]) {
    app.elements.section.listeners.change({target: {value: section}});
    assert.ok(app.read('display.every(c => c.section === section)'));
    assert.ok(app.button('Vocabulary'));
    app.button(category).click();
    assert.equal(app.elements.grammarGroup.hidden, false);
    const subtopic = app.elements.grammarButtons.children.find(button => button.children[0].textContent === subcategory);
    subtopic.click();
    assert.ok(app.read('display.length > 0 && display.every(c => c.subtopic === topic)'));
    assert.equal(app.button(category).attributes['aria-pressed'], 'true');
    app.button('Greek → English').click();
    assert.equal(app.read('display.length'), count);
    assert.ok(app.read('display.every(c => c.section === section && c.subtopic === "practice" && c.back && c.source.includes("(2nd ed.)"))'));
    app.elements.flip.click();
    assert.equal(app.elements.maintext.textContent, app.read('display[index].back'));
  }
});

test('all ten assigned nouns have full declension and identification practice', () => {
  const app = load();
  const cards = JSON.parse(app.read('JSON.stringify(laterCards)'));
  const nouns = cards.filter(card => card.topic === 'noun');
  const lemmas = ['χειμών','κύων','κλώψ','ῥήτωρ','πατήρ','μήτηρ','θυγάτηρ','ἀνήρ','χείρ','γυνή'];
  assert.equal(nouns.length, 100);
  assert.deepEqual([...new Set(nouns.map(card => card.front.split(' · ')[0]))].sort(), lemmas.sort());
  for (const lemma of lemmas) {
    for (const number of ['singular','plural']) {
      for (const grammaticalCase of ['nominative','genitive','dative','accusative','vocative']) {
        const matches = nouns.filter(card => card.front === `${lemma} · ${grammaticalCase} ${number}`);
        assert.equal(matches.length, 1, `${lemma} ${grammaticalCase} ${number}`);
        const recognition = cards.find(card => card.topic === 'identify' && card.front.endsWith(` ${matches[0].back}.`));
        assert.ok(recognition, matches[0].back);
        assert.ok(recognition.back.includes(`${grammaticalCase} ${number}`));
        assert.match(recognition.back, /^(Masculine|Feminine)/);
      }
    }
  }
  const answer = front => nouns.find(card => card.front === front).back;
  assert.equal(answer('κλώψ · genitive plural'), 'κλωπῶν');
  assert.equal(answer('κλώψ · accusative singular'), 'κλῶπα');
  assert.equal(answer('ῥήτωρ · vocative singular'), 'ῥῆτορ');
  assert.equal(answer('ῥήτωρ · genitive plural'), 'ῥητόρων');
  assert.equal(answer('χείρ · dative plural'), 'χερσί(ν)');
  assert.equal(answer('γυνή · vocative singular'), 'γύναι');
  const winter = cards.find(card => card.topic === 'identify' && card.front.endsWith(' χειμών.'));
  assert.match(winter.back, /nominative singular or vocative singular/);
  const dog = cards.find(card => card.topic === 'identify' && card.front.endsWith(' κύων.'));
  assert.match(dog.back, /^Masculine or feminine/);
  app.elements.test4.click();
  app.button('Identify noun forms').click();
  assert.equal(app.read('display.length'), 87);
  app.elements.flip.click();
  assert.equal(app.elements.maintext.textContent, winter.back);
  app.elements.missed.click();
  app.elements.review.click();
  assert.equal(app.read('display.length'), 1);
  app.elements.known.click();
  assert.equal(app.read('display.length'), 0);
});

test('participle drills cover both voices, all endings, and noun agreement', () => {
  const app = load();
  const cards = JSON.parse(app.read('JSON.stringify(laterCards)'));
  const endings = cards.filter(card => card.subtopic === 'endings');
  assert.equal(endings.length, 20);
  for (const voice of ['active','middle']) {
    for (const number of ['singular','plural']) {
      for (const grammaticalCase of ['nominative','genitive','dative','accusative','vocative']) {
        assert.equal(endings.filter(card => card.front === `Present ${voice} participle endings · ${grammaticalCase} ${number} (m., f., n.)`).length, 1);
      }
    }
  }
  const agreement = cards.filter(card => card.subtopic === 'agreement');
  assert.equal(agreement.filter(card => card.source.includes('Exercise 9β,')).length, 10);
  const answer = (voice, noun) => agreement.find(card => card.front === `Supply the present ${voice} participle of λύω to agree with ${noun}.`).back;
  assert.equal(answer('active', 'τῷ νεανίᾳ'), 'λύοντι');
  assert.equal(answer('active', 'ταῖς γυναιξί(ν)'), 'λυούσαις');
  assert.equal(answer('active', 'τοῖς ἔργοις'), 'λύουσι(ν)');
  assert.equal(answer('active', 'ὦ νεανία'), 'λύων');
  assert.equal(answer('middle', 'τῇ γυναικί'), 'λυομένῃ');
  assert.equal(answer('middle', 'τῶν ἔργων'), 'λυομένων');
  assert.equal(answer('middle', 'ὦ νεανία'), 'λυόμενε');
  assert.equal(answer('middle', 'τοὺς νεανίας'), 'λυομένους');
  assert.equal(new Set(agreement.map(card => card.front)).size, agreement.length);
  assert.equal(cards.filter(card => card.topic === 'vocab').length, 71);
  assert.ok(cards.every(card => card.subtopic !== 'deponent'));
  assert.ok(!cards.some(card => card.front.startsWith('σώφρων ·')));
});

test('switching tests resets filters and keeps saved ratings in the right review queue', () => {
  const saved = {'athenaze-test3-comprehensive-v2': JSON.stringify({c261:false, c004:true})};
  const app = load(saved);
  app.elements.review.click();
  assert.equal(app.read('display[0].id'), 'c261');
  app.elements.test4.click();
  assert.equal(app.read('missedOnly'), false);
  assert.equal(app.elements.review.textContent, 'Review missed (0)');
  const newId = app.read('display[0].id');
  app.elements.missed.click();
  app.elements.review.click();
  assert.equal(app.read('display[0].id'), newId);
  app.elements.test3.click();
  assert.deepEqual(app.elements.section.children.map(option => option.value), ['all','6a','6b','7a']);
  app.elements.review.click();
  assert.equal(app.read('display[0].id'), 'c261');
  const reopened = load(saved);
  reopened.elements.test4.click();
  reopened.elements.review.click();
  assert.equal(reopened.read('display[0].id'), newId);
  assert.equal(reopened.read('ratings.c004'), true);
});

test('Test 5 future prompts reproduce every entry in the instructor handout', () => {
  const app = load();
  const cards = JSON.parse(app.read('JSON.stringify(test5Cards)'));
  const futures = cards.filter(card => card.topic === 'future');
  // Transcribed from References/Future Verb Forms.pdf, in printed order.
  const expected = `ἀποκρίνομαι|ἀποκρινοῦμαι
ἀποκτείνω|ἀποκτενῶ
ἀφικνέομαι|ἀφίξομαι
αἴρω|ἀρῶ
ἀκούω|ἀκούσομαι
βαδίζω|βαδιοῦμαι
βαίνω|βήσομαι
βάλλω|βαλῶ
βλέπω|βλέψομαι
βοάω|βοήσομαι
γιγνώσκω|γνώσομαι
γίγνομαι|γενήσομαι
γράφω|γράψω
δέχομαι|δέξομαι
διώκω|διώξομαι
ἐγείρω|ἐγερῶ
ἐθέλω|ἐθελήσω
εἰμί|ἔσομαι (ἔσται)
ἔρχομαι|εἶμι
ἐλαύνω|ἐλῶ, ἐλᾷ, ἐλᾷς
ἔχω|ἕξω (to have) or σχήσω (to get)
εὑρίσκω|εὑρήσω
ἡγέομαι|ἡγήσομαι
θαυμάζω|θαυμάσομαι
θεάομαι|θεάσομαι
καλέω|καλῶ or καλέσω
κάμνω|καμοῦμαι
κομίζω|κομιῶ
λέγω|λέξω
(κατα-) λείπω|λείψω
λύω|λύσω
μάχομαι|μαχοῦμαι
μένω|μενῶ
νικάω|νικήσω
ὁράω|ὄψομαι
παρασκευάζω|παρασκευάσω
πάσχω|πείσομαι
πάττω|πάσω
πείθω|πείσω
πέμπω|πέμψω
πίνω|πίομαι
πίπτω|πεσοῦμαι
πλέω|πλεύσομαι
σπεύδω|σπεύσω
τιμάω|τιμήσω
τρέπω|τρέψω
τρέχω|δραμοῦμαι
τύπτω|τυπτήσω
(ἀπο-)φεύγω|φεύξομαι
φιλέω|φιλήσω
φυλάττω|φυλάξω`.split('\n').map(line => line.split('|'));
  assert.equal(expected.length, 51);
  assert.deepEqual(futures.map(card => [card.front,card.back]), expected);
  futures.forEach((card,index) => {
    assert.equal(card.source, `Future Verb Forms.pdf · p. ${index < 24 ? 1 : 2}, entry ${index < 24 ? index + 1 : index - 23}`);
  });
  assert.match(futures.find(card => card.front === 'ἐλαύνω').note, /first, third, second singular/);
  assert.match(futures.find(card => card.front === 'ἀκούω').note, /deponent \(D\)/);
  assert.match(futures.find(card => card.front === '(κατα-) λείπω').note, /καταλείψω/);
  assert.match(futures.find(card => card.front === '(ἀπο-)φεύγω').note, /ἀποφεύξομαι/);
  app.elements.test5.click();
  assert.deepEqual(app.elements.topicButtons.children.map(button => button.children[0].textContent), ['All material','Vocabulary','Future verb forms','Greek → English']);
  app.button('Future verb forms').click();
  assert.equal(app.read('display.length'), 51);
  assert.equal(app.elements.grammarGroup.hidden, false);
});

test('Test 5 future groups match the supplied 18/33 split and keep their own missed queues', () => {
  const saved = {'athenaze-test3-comprehensive-v2': JSON.stringify({'t5-handout-31':true,'t5-handout-51':false})};
  const app = load(saved);
  const choose = label => app.elements.grammarButtons.children.find(button => button.children[0].textContent === label).click();
  const cards = JSON.parse(app.read('JSON.stringify(test5Cards.filter(card => card.topic === "future"))'));
  const rules = cards.filter(card => card.subtopic === 'rulesfuture');
  const extra = cards.filter(card => card.subtopic === 'extrafuture');
  const expectedRules = ['λύω','γράφω','(κατα-) λείπω','πέμπω','τρέπω','δέχομαι','λέγω','πείθω','σπεύδω','παρασκευάζω','ἡγέομαι','θεάομαι','νικάω','τιμάω','φιλέω','ἀποκρίνομαι','κομίζω','μένω'];
  assert.deepEqual(rules.map(card => card.front).sort(), expectedRules.sort());
  assert.equal(extra.length, 33);
  assert.equal(new Set([...rules,...extra].map(card => card.id)).size, 51);
  for (const verb of ['ἀκούω','βαδίζω','βλέπω','βοάω','διώκω','θαυμάζω','(ἀπο-)φεύγω']) {
    assert.match(extra.find(card => card.front === verb).note, /middle future ending/);
  }
  assert.match(rules.find(card => card.front === 'θεάομαι').note, /ᾱ/);
  assert.match(rules.find(card => card.front === 'μένω').note, /only in accent/);
  assert.match(extra.find(card => card.front === 'πάττω').note, /πατ-/);
  assert.match(extra.find(card => card.front === 'φυλάττω').note, /φυλακ-/);
  app.elements.test5.click();app.button('Future verb forms').click();
  assert.deepEqual(app.elements.grammarButtons.children.map(button => button.children[0].textContent), ['All future verbs','Learn the rules','Memorize the extra piece']);
  choose('Learn the rules');
  assert.equal(app.read('display.length'), 18);
  assert.equal(app.elements.review.textContent, 'Review missed (0)');
  assert.equal(app.button('Future verb forms').attributes['aria-pressed'], 'true');
  app.elements.shuffle.click();
  assert.ok(app.read('display.every(card => card.subtopic === "rulesfuture")'));
  app.elements.missed.click();
  const missedId = app.read('Object.keys(ratings).find(id => id !== "t5-handout-51" && ratings[id] === false)');
  choose('Memorize the extra piece');
  assert.equal(app.read('display.length'), 33);
  assert.equal(app.elements.review.textContent, 'Review missed (1)');
  app.elements.review.click();app.elements.flip.click();
  assert.equal(app.read('display[0].id'), 't5-handout-51');
  assert.match(app.elements.extra.textContent, /φυλακ-/);
  app.elements.known.click();
  assert.equal(app.read('display.length'), 0);
  choose('All future verbs');app.elements.review.click();
  assert.equal(app.read('display[0].id'), missedId);
  assert.equal(load(saved).read('ratings["t5-handout-51"]'), true);
  for (const [section,ruleCount,extraCount] of [['10a',16,25],['10b',2,8]]) {
    app.elements.section.listeners.change({target: {value:section}});
    app.button('Future verb forms').click();choose('Learn the rules');
    assert.equal(app.read('display.length'), ruleCount);
    choose('Memorize the extra piece');
    assert.equal(app.read('display.length'), extraCount);
  }
});

test('Test 5 translation practice follows the assigned homework and chapter readings', () => {
  const app = load();
  const cards = JSON.parse(app.read('JSON.stringify(test5Cards)'));
  const allIds = JSON.parse(app.read('JSON.stringify([allCards,laterCards,test5Cards].flat().map(card => card.id))'));
  assert.equal(new Set(allIds).size, allIds.length);
  assert.equal(cards.length, 205);
  assert.deepEqual([...new Set(cards.map(card => card.topic))].sort(), ['future','translation','vocab']);
  for (const [section,count] of [['9b',17],['10a',7],['10b',16]]) {
    assert.equal(cards.filter(card => card.section === section && card.topic === 'vocab').length, count);
  }
  const homework = cards.filter(card => card.subtopic === 'homework');
  assert.equal(homework.length, 28);
  for (const [exercise,count] of [['9ζ',5],['10θ',10],['10κ',5],['10λ',8]]) {
    const matching = homework.filter(card => card.source.includes(`Exercise ${exercise},`));
    assert.deepEqual(matching.map(card => Number(card.source.split(', ')[1])).sort((a,b) => a-b), Array.from({length:count}, (_,i) => i+1));
  }
  assert.equal(cards.filter(card => card.subtopic === 'phrases' && card.source.includes('Exercise 9ε,')).length, 14);
  assert.ok(!cards.some(card => /Exercise (?:9η|10δ|10η|10ι),/.test(card.source)));
  const readings = cards.filter(card => card.subtopic === 'reading');
  assert.equal(readings.length, 72);
  for (const [section,pages] of [['9b',[142,143,144]],['10a',[157]],['10b',[165,166]]]) {
    const actualPages = [...new Set(readings.filter(card => card.section === section).map(card => Number(card.source.match(/p\. (\d+)/)[1])))].sort((a,b) => a-b);
    assert.deepEqual(actualPages, pages);
  }
  for (const card of cards) {
    assert.ok(card.front && card.back && card.source);
    assert.doesNotMatch(card.front + card.back, /undefined|�/);
  }
  for (const card of cards.filter(card => card.topic === 'translation')) {
    assert.match(card.front, /[\u0370-\u03ff\u1f00-\u1fff]/u);
    assert.doesNotMatch(card.back, /[\u0370-\u03ff\u1f00-\u1fff]/u);
    assert.match(card.source, /\(2nd ed\.\)$/);
  }
  assert.equal(new Set(cards.filter(card => card.topic === 'translation').map(card => card.front)).size, 114);
});

test('Test 5 chapter and translation filters preserve retained ratings across all three tests', () => {
  const saved = {'athenaze-test3-comprehensive-v2': JSON.stringify({c004:true, 't4-7b-v1':false, 't5-10b-contractfuture-11':true, 't5-9b-9ζ-1':false})};
  const app = load(saved);
  const chooseSubtopic = (application,label) => application.elements.grammarButtons.children.find(button => button.children[0].textContent === label).click();
  app.elements.test5.click();
  assert.deepEqual(app.elements.section.children.map(option => option.value), ['all','9b','10a','10b']);
  assert.equal(app.read('ratings["t5-10b-contractfuture-11"]'), true);
  assert.equal(app.elements.test5.attributes['aria-pressed'], 'true');
  assert.match(app.elements.deckTitle.textContent, /Test 5/);
  for (const [section,total,subcategory,count] of [
    ['9b',48,'Homework sentences',5],
    ['10a',11,'Assigned readings',11],
    ['10b',55,'Homework sentences',23],
  ]) {
    app.elements.section.listeners.change({target: {value:section}});
    app.button('Greek → English').click();
    assert.equal(app.read('display.length'), total);
    chooseSubtopic(app,subcategory);
    assert.equal(app.read('display.length'), count);
    assert.ok(app.read('display.every(card => card.section === section && card.subtopic === topic)'));
    assert.equal(app.button('Greek → English').attributes['aria-pressed'], 'true');
    app.elements.flip.click();
    assert.equal(app.elements.maintext.textContent, app.read('display[index].back'));
  }
  app.elements.section.listeners.change({target: {value:'all'}});
  app.button('Future verb forms').click();
  const missedId = app.read('display[0].id');
  app.elements.missed.click();
  app.elements.review.click();
  assert.equal(app.read('display[0].id'), missedId);
  app.elements.test4.click();app.elements.review.click();
  assert.equal(app.read('display[0].id'), 't4-7b-v1');
  app.elements.test3.click();assert.equal(app.read('ratings.c004'), true);
  const reopened = load(saved);
  reopened.elements.test5.click();reopened.button('Future verb forms').click();reopened.elements.review.click();
  assert.equal(reopened.read('display.length'), 1);
  assert.equal(reopened.read('display[0].id'), missedId);
  reopened.elements.known.click();
  assert.equal(reopened.read('display.length'), 0);
  reopened.button('Greek → English').click();chooseSubtopic(reopened,'Homework sentences');reopened.elements.review.click();
  assert.equal(reopened.read('display[0].id'), 't5-9b-9ζ-1');
});
