/* What the two people at the camp say.
   Each line is [condition, text]. A line is used only when its condition holds for the sky on screen,
   so every fact is true of the place, date and time the visitor is looking at. `null` always holds.
   `s` is the state built by campState() in sky.js. s.up('Sirius') gives a direction such as
   "in the south-east", or '' if it is down or the sky is too bright. */
(function () {
  'use strict';
  function night(s) { return !s.day; }
  function day(s) { return s.day; }
  function sees(name) { return function (s) { return s.up(name); }; }
  function fromNorth(s) { return s.sunLongitude >= 270 || s.sunLongitude < 80; }

  // The tone: dry, bold, and safe to read aloud in a department meeting. No swearing, politics or religion,
  // and the jokes about real people are true stories, and none are about anyone alive.

  // The observer, usually at the telescope
  var observer = {
    hello: [
      [function (s) { return s.day && s.hour < 12; }, 'Good morning. For an astronomer this is the middle of the night. Please speak softly.'],
      [function (s) { return s.day && s.hour >= 12; }, 'Good afternoon. The nearest star is out, and it is ruining my view of all the others.'],
      [night, 'Good evening. Mind the tripod. It has ended longer collaborations than ours.'],
      [null, 'Hello. Before you ask: astronomer, not astrologer. I cannot fix your Tuesday.'],
      [null, 'Welcome. No booking needed. The Universe has been open access for 13.8 billion years, and it still has fewer paywalls than journals.'],
      [function (s) { return s.chosen; }, function (s) { return 'Welcome to ' + s.spot + '. You dragged an entire planet to get here. Some people just take a taxi.'; }],
      [function (s) { return s.opposite; }, 'Hello from the opposite side of Earth. Nobody has fallen off. I check hourly.'],
      [function (s) { return s.snow > .5; }, 'Come near the fire. Frostbite is not a recognised research output. I asked.']
    ],
    sky: [
      [sees('Sirius'), function (s) { return 'Sirius, ' + s.up('Sirius') + ', gets all the attention. Its small white dwarf companion has the mass of a Sun. Every group project has one.'; }],
      [sees('Procyon'), function (s) { return 'Procyon, ' + s.up('Procyon') + ', lives with the core of a dead star and seems perfectly happy. I do not judge. I take spectra.'; }],
      [sees('40 Eridani'), function (s) { return '40 Eridani is up ' + s.up('40 Eridani') + '. It hosts the first white dwarf ever found. The data looked so wrong that it had to be right.'; }],
      [sees('Algol'), 'Algol is up. One of its stars grew old by giving its mass to the other, which now looks younger. Parents will understand.'],
      [sees('Betelgeuse'), 'In 2019 Betelgeuse went dim and we all cancelled our plans for a supernova. It was mostly dust. I have not forgiven it.'],
      [sees('Andromeda'), 'The Andromeda Galaxy is up. It may merge with ours in a few billion years. I would still answer emails before then.'],
      [sees('Vega'), 'Vega is up. It becomes our pole star in about 12,000 years. Still faster than some appointments.'],
      [sees('Antares'), 'Antares is up. The name means rival of Mars. Mars has never mentioned it.'],
      [sees('Galactic centre'), function (s) { return 'The Milky Way\u2019s black hole is ' + s.up('Galactic centre') + '. Four million Suns, and it barely eats. Hundreds of us are paid to watch it diet.'; }],
      [function (s) { return !s.day && s.moonUp && s.moonLit > .6; }, function (s) { return 'The Moon is ' + Math.round(s.moonLit * 100) + '% lit. Poets adore it. Observers have a different vocabulary, which I will not use here.'; }],
      [function (s) { return s.dark && !s.moonUp; }, 'Dark sky, no Moon, no meetings. If I look emotional, it is the cold.'],
      [sees('Jupiter'), function (s) { return 'Jupiter is up ' + s.up('Jupiter') + '. Galileo saw its moons and was eventually put under house arrest. My reviews have been kinder.'; }],
      [sees('Saturn'), function (s) { return 'Saturn is up ' + s.up('Saturn') + '. Show someone the rings once and you have ruined a sensible career in finance.'; }],
      [sees('Mars'), 'Mars is up. It is the only planet known to be inhabited entirely by robots. They publish more than I do.'],
      [sees('Venus'), 'Venus is named after the goddess of love. It is 460 °C with clouds of acid. Whoever named it had been through something.'],
      [function (s) { return !s.day && s.lat > 8; }, function (s) { return 'Polaris is only about the 48th brightest star. It is famous for standing in the right place, ' + Math.round(s.lat) + '° up. That is called networking.'; }],
      [function (s) { return !s.day && s.lat < -8; }, 'There is no bright pole star down here. The southern sky trusts you to work it out like an adult.'],
      [function (s) { return s.polar === 'night'; }, function (s) { return 'The Sun is gone until ' + s.polarEnd + '. Most people call this bleak. I call it unlimited telescope time.'; }],
      [function (s) { return s.polar === 'day'; }, function (s) { return 'The Sun will not set until ' + s.polarEnd + '. I brought a telescope. I would like to speak to whoever planned this trip.'; }],
      [function (s) { return s.sunAlt > 8 && s.sunAlt < 80; }, function (s) { return 'The Sun is ' + Math.round(s.sunAlt) + '° up, so your shadow is ' + (1 / Math.tan(s.sunAlt * Math.PI / 180)).toFixed(1) + ' times your height. Go on, measure it. I will wait.'; }],
      [day, 'The stars are all still up there. One of them is just being very loud about it.'],
      [day, 'Yes, I know why the sky is blue. No, you cannot leave before I get to the fourth power of the wavelength.'],
      [day, 'If the Sun went out, we would not know for eight minutes. Longer, if we formed a committee.'],
      [function (s) { return s.minutesLeft > 5 && s.minutesLeft < 150; }, function (s) { return 'About ' + s.timeLeft + ' until sunset. You call it the end of the day. I call it clocking in.'; }],
      [function (s) { return Math.abs(s.lat) < 85; }, function (s) { return 'You are moving east at about ' + Math.round(167.4 * Math.cos(s.lat * Math.PI / 180)) * 10 + ' km/h right now. So nobody can say you did nothing today.'; }],
      [function (s) { return s.sunLongitude > 271 && s.sunLongitude < 298; }, 'Horoscopes put the Sun in Capricorn today. It is actually in Sagittarius. Astrology is 2,000 years behind on its updates.'],
      [function (s) { return s.sunLongitude > 262 && s.sunLongitude < 305; }, 'Earth is closest to the Sun in early January. If distance made the seasons, Europe would be at the beach by now.'],
      [function (s) { return s.chosen; }, 'You moved the slider and the whole sky tilted. The flat Earth has no comment at this time.'],
      [function (s) { return s.day && s.season === 'Winter' && !s.polar && s.noon < 35; }, function (s) { return 'Winter at ' + s.spot + '. The Sun gets ' + Math.round(s.noon) + '° up at noon and gives up. Relatable, but not publishable.'; }],
      [function (s) { return s.season === 'Summer' && !s.polar && Math.abs(s.lat) > 45; }, 'Summer up here means almost no night. Everyone is delighted. I am coping.'],
      [night, 'Stars twinkle because our air is badly behaved. The star is completely innocent.'],
      [function (s) { return s.temp < 3; }, function (s) { return 'Roughly ' + Math.round(s.temp).toString().replace('-', '\u2212') + ' °C out here. I have a warm bed and a degree, and I chose this.'; }],
      [function (s) { return !s.day && s.temp > 19; }, 'A warm night. The mosquitoes report excellent seeing, and an all-you-can-eat observer.']
    ],
    wit: [
      [null, 'Tycho Brahe lost part of his nose in a duel, reportedly over mathematics. Peer review has improved. Slightly.'],
      [null, 'Le Gentil waited eight years in Asia for one transit of Venus. It was cloudy. At home he had been declared dead.'],
      [null, 'The afterglow of the Big Bang was first blamed on pigeon droppings in the antenna. Always rule out the pigeons.'],
      [null, 'Galileo\u2019s finger is on display in a museum in Florence. It is the middle one. History has a sense of humour.'],
      [null, 'Kepler paused his research to defend his mother in a witch trial. He won. So yes, I do accept extension requests.'],
      [null, 'A white dwarf that takes too much from its partner can explode. I study this professionally. I also give relationship advice.'],
      [null, 'One star swells, swallows its partner, and they spiral together. We call it a common envelope. Films call it a red flag.'],
      [null, 'Most of the matter in the Universe is dark matter. We have never detected a particle of it. We are, however, very confident.'],
      [null, 'In astronomy, being right to within a factor of two is a triumph. Never let us split the bill.'],
      [null, 'Every faint smudge is a discovery until you clean the eyepiece. I have discovered my own thumbprint twice.'],
      [null, 'A teaspoon of white dwarf weighs about five tonnes. Nobody has ever asked for a second spoon.'],
      [null, 'Brighter stars get smaller magnitudes. It made sense to someone 2,000 years ago and we were too polite to say anything.'],
      [null, 'My error bars are large because I am honest. Be suspicious of anyone with tiny ones.'],
      [null, 'The guitarist has played one song since we got here. I have catalogued it as a periodic source.'],
      [null, 'The guitarist asked if I ever look at anything on Earth. I said I was building up to it.'],
      [null, 'The Sun will end as a white dwarf: small, hot and slowly cooling, telling everyone it used to be a star.']
    ]
  };

  // The guitarist. Only a few of the lines are about music: tea, trains, teaching and camp life get their turn.
  var guitarist = {
    hello: [
      [function (s) { return s.day && s.hour < 12; }, 'Good morning. Here comes the Sun. I am legally required to play it.'],
      [function (s) { return s.day && s.hour >= 12; }, 'Good afternoon. Sit down. The astronomer is useless until dark, so you get me.'],
      [night, 'Good evening. The stars are free, the tea is hot, and the astronomer is already explaining something.'],
      [null, 'Hello. Tea is ready. It has been ready for an hour, because someone found a galaxy.'],
      [null, 'Welcome. You came to a physicist\u2019s website and poked the scenery. I like you already.'],
      [function (s) { return s.chosen; }, function (s) { return 'So this is ' + s.spot + '. No visa, no luggage, no middle seat. This is how travel should work.'; }],
      [function (s) { return s.opposite; }, 'Greetings from the far side of Earth. Same Sun, other shift, no overtime.'],
      [function (s) { return s.snow > .5; }, 'Hello. I packed for a pleasant evening under the stars. The stars did not mention this.']
    ],
    sky: [
      [function (s) { return s.moonUp; }, 'The Moon reflects about 12% of the light it gets and takes full credit for the evening. We have all worked with someone like that.'],
      [function (s) { return s.moonUp; }, 'The Moon moves 3.8 centimetres further away every year. No argument, no explanation. Just space.'],
      [function (s) { return !s.day && s.moonUp && s.moonLit > .95; }, 'Full Moon tonight. Studies keep finding that it does not make people strange. They manage that on their own.'],
      [function (s) { return !s.day && s.moonUp && s.moonLit < .3; }, 'See the dim part of that Moon? That is Earth, reflecting on it. We should all reflect more.'],
      [sees('Pleiades'), function (s) { return 'The Pleiades are up ' + s.up('Pleiades') + '. Those stars are younger than the first dinosaurs. Hot, blue and living far too fast.'; }],
      [sees('Orion'), function (s) { return 'Orion is up ' + s.up('Orion') + '. Thousands of years of hunting and he has caught nothing. The belt still looks good.'; }],
      [sees('Orion'), 'Rigel is hot, blue and burning out fast. Betelgeuse is huge, red and about to blow. You have now met my first band.'],
      [sees('Aldebaran'), 'Aldebaran looks like one of the Hyades but is not even close to them. It is just standing near a cooler group.'],
      [sees('Capella'), 'Capella looks like one star. It is four, in two pairs. That is not a star, that is a dinner party.'],
      [sees('Canopus'), function (s) { return 'Canopus is up ' + s.up('Canopus') + '. Second brightest star at night, and most of Europe has never met it. Their loss.'; }],
      [sees('Southern Cross'), 'The Southern Cross is up. The smallest constellation, and it is on several national flags. Know your worth.'],
      [sees('Alpha Centauri'), 'Alpha Centauri is up: the nearest star system, four light-years away. Finally, a neighbour who respects boundaries.'],
      [sees('Arcturus'), 'Arcturus is up. In 1933 its light was used to switch on the Chicago World\u2019s Fair. My living room light still needs two tries.'],
      [sees('Cygnus X-1'), function (s) { return 'Somewhere ' + s.up('Cygnus X-1') + ' is the black hole Cygnus X-1. Stephen Hawking bet against it and lost. Never bet against the X-rays.'; }],
      [sees('Jupiter'), 'Jupiter would need about 80 times its mass to become a star. It is fine. It does not want to talk about it.'],
      [sees('Saturn'), 'Saturn would float in water, if you could find a bath that size. It would leave a ring.'],
      [sees('Mars'), 'Mars is up. A whole planet of rust. Somewhere out there is a very disappointed owner.'],
      [day, 'The Sun turns four million tonnes of itself into light every second and has never once posted about it.'],
      [day, 'Sunlight takes many thousands of years to get out of the Sun, then eight minutes to get here. It is always the paperwork.'],
      [day, 'The Sun rings like a bell, far too low to hear. 4.6 billion years of humming, and not one neighbour has complained.'],
      [function (s) { return s.day && !s.polar && s.noon > 40; }, function (s) { return 'The Sun peaks at ' + Math.round(s.noon) + '° here today. I peak shortly after lunch and then decline sharply.'; }],
      [function (s) { return s.day && s.snow > .5; }, 'Snow reflects most sunlight back into space, which keeps it cold, which keeps the snow. Winter runs entirely on spite.'],
      [function (s) { return Math.abs(s.lat) < 6; }, 'From the equator you can see every star in the sky over a year. Everyone else gets the free version.'],
      [function (s) { return Math.abs(s.lat) < 6; }, 'Twelve hours of day, twelve of night, all year. The equator is the only place on Earth with work-life balance.'],
      [function (s) { return s.polar === 'night'; }, 'No sunrise for weeks. I said I would do the dishes in the morning. I love it here.'],
      [function (s) { return s.polar === 'day'; }, 'The Sun never sets here. I have had three breakfasts today and nobody can prove which was wrong.'],
      [function (s) { return s.dark && Math.abs(s.lat) > 75; }, 'This close to the pole, hardly any star sets. They go round and round all night. It is basically a department meeting.'],
      [function (s) { return s.season === 'Autumn'; }, 'Autumn. The trees drop everything, look spectacular doing it, and rest for months. I have questions about my own schedule.'],
      [function (s) { return s.season === 'Spring'; }, 'Spring here. Everything is blooming and full of hope. It must be before the results come out.'],
      [function (s) { return s.season === 'Summer'; }, 'It is summer here because Earth leans 23.4 degrees. Best posture mistake anyone ever made.'],
      [function (s) { return s.season === 'Winter' && !s.day && !s.polar; }, 'Long winter night, brilliant stars, no feeling in my toes. Two out of three. I have accepted worse holidays.'],
      [function (s) { return s.sunLongitude >= 270 || s.sunLongitude >= 90 && s.sunLongitude < 180; }, function (s) {
        return 'Right now ' + (fromNorth(s) ? 'Europe is in coats and Australia is in sunscreen' : 'Australia is in coats and Europe is in sunscreen') + '. Same planet. It just refuses to sit up straight.'; }]
    ],
    wit: [
      [null, 'Herschel wanted to name Uranus \u201cGeorge\u201d. We said no, and then we chose worse.'],
      [null, 'The Royal Society could not afford to print Newton\u2019s Principia. It had spent the money on a book about fish.'],
      [null, 'Newton once pushed a blunt needle in beside his own eye to study colour. This is why we have ethics forms.'],
      [null, 'Teaching physics is easy. You say \u201cassume no friction\u201d and thirty people stop trusting you at once.'],
      [null, 'I asked how long the kettle would take. I was given an order of magnitude.'],
      [null, 'A black hole in Perseus hums 57 octaves below middle C. My neighbours complain about far less.'],
      [null, 'Astronomers call everything heavier than helium a metal. Oxygen is a metal. Do not let them near a record shop.'],
      [null, 'The calcium in your bones came from dying stars. So technically you are well connected.'],
      [null, 'Entropy always increases. I am not messy, I am in agreement with the second law.'],
      [null, 'A neutron star packs more than a Sun into the width of a city. Mumbai at rush hour is a fair approximation.'],
      [null, 'Quantum mechanics holds up white dwarfs without any fuel at all. I need three teas and a chair.'],
      [null, 'The camper talks to the telescope. The telescope has never answered. It is their longest relationship.'],
      [null, 'The camper says the telescope is nearly aligned. I have finished two novels and a biryani.'],
      [null, 'Physicists say two objects cannot occupy the same place. They have never taken the 8:47 local.'],
      [null, 'Pluto lost its planet status in 2006 and kept orbiting anyway. Be like Pluto.'],
      [null, 'In theory, this chord is correct. In practice, three birds have left.']
    ]
  };

  function talker(lines) {
    var used = [], turn = 0, last = null;
    // The order runs greeting, sky, joke, sky, and repeats nothing until a group has been used up.
    return function (state) {
      var group = turn === 0 ? 'hello' : ['sky', 'wit', 'sky', 'sky', 'wit', 'sky', 'hello'][(turn - 1) % 7];
      turn++;
      var fits = lines[group].filter(function (line) { return !line[0] || line[0](state); });
      if (!fits.length) fits = lines[group = 'wit'];
      var fresh = fits.filter(function (line) { return used.indexOf(line) < 0; });
      if (!fresh.length) {
        used = used.filter(function (line) { return lines[group].indexOf(line) < 0; });
        fresh = fits.filter(function (line) { return line !== last; });
        if (!fresh.length) fresh = fits;
      }
      last = fresh[Math.floor(Math.random() * fresh.length)];
      used.push(last);
      return typeof last[1] === 'function' ? last[1](state) : last[1];
    };
  }
  window.CampTalk = { him: talker(observer), her: talker(guitarist), lines: { him: observer, her: guitarist } };
})();
