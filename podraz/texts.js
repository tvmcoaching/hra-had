/* PODRAZ – texty: jen tituly na diplom. Po smrti se žádné hlášky neukazují. */
var PODRAZ_TEXTS = {
  // Tituly na diplom (max = do kolika smrtí)
  titles: [
    { max: 30, title: 'Podezřele dobrý' },
    { max: 100, title: 'Normální člověk' },
    { max: 300, title: 'Vytrvalec' },
    { max: Infinity, title: 'Tohle už je láska' }
  ]
};

if (typeof module !== 'undefined' && module.exports) module.exports = PODRAZ_TEXTS;
