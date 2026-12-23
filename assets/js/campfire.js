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

  // The observer, usually at the telescope
  var observer = {
    hello: [
      [function (s) { return s.day && s.hour < 12; }, 'Good morning. The telescope is asleep. I am only pretending to be awake.'],
      [function (s) { return s.day && s.hour >= 12; }, 'Good afternoon. You have caught an observational astronomer at the least useful time of day.'],
      [night, 'Good evening. Mind the tripod. It has ended longer collaborations than ours.'],
      [null, 'Hello. Pull up a chair. The light has travelled much further than you have.'],
      [null, 'Welcome. No booking needed. The Universe has been open access for 13.8 billion years.'],
      [function (s) { return s.chosen; }, function (s) { return 'Welcome to ' + s.spot + '. You moved a whole planet to get here, so do stay a while.'; }],
      [function (s) { return s.opposite; }, 'Hello from the opposite side of Earth. We are the right way up. So are you.'],
      [function (s) { return s.snow > .5; }, 'Good to see you. Come near the fire. Frostbite is not a recognised research output.']
    ],
    sky: [
      [sees('Sirius'), function (s) { return 'Sirius is up ' + s.up('Sirius') + '. Its companion is a white dwarf: the mass of the Sun in something the size of Earth.'; }],
      [sees('Procyon'), function (s) { return 'Procyon, ' + s.up('Procyon') + ', also keeps a white dwarf companion. It is a popular arrangement.'; }],
      [sees('40 Eridani'), function (s) { return '40 Eridani is up ' + s.up('40 Eridani') + '. One of its stars was the first white dwarf ever found. At first it looked like a mistake.'; }],
      [sees('Algol'), 'Algol is up. Every 2.87 days it fades for a few hours as one star passes in front of the other. Reliable, unlike me before coffee.'],
      [sees('Betelgeuse'), 'Betelgeuse should explode within the next hundred thousand years or so. I have kept the evening free.'],
      [sees('Andromeda'), 'The Andromeda Galaxy is up. Its light left 2.5 million years ago, which makes it the slowest reply I have waited for.'],
      [sees('Vega'), 'Vega is up. In about 12,000 years it will be our pole star. Succession planning, done properly.'],
      [sees('Antares'), 'Antares is up. The name means rival of Mars. Even stars get compared with their colleagues.'],
      [sees('Galactic centre'), function (s) { return 'The centre of the Milky Way is ' + s.up('Galactic centre') + '. A black hole of four million Suns sits there, mostly being quiet.'; }],
      [function (s) { return !s.day && s.moonUp && s.moonLit > .6; }, function (s) { return 'The Moon is ' + Math.round(s.moonLit * 100) + '% lit. Beautiful, and terrible for faint stars. We stay civil.'; }],
      [function (s) { return s.dark && !s.moonUp; }, 'Dark sky, no Moon. This is what an observer means by perfect weather.'],
      [sees('Jupiter'), function (s) { return 'Jupiter is up ' + s.up('Jupiter') + '. Steady binoculars show its four large moons. They got Galileo into a good deal of trouble.'; }],
      [sees('Saturn'), function (s) { return 'Saturn is up ' + s.up('Saturn') + '. A small telescope shows the rings. People go quiet the first time. So did I.'; }],
      [sees('Mars'), 'Mars is up. Sunsets there are blue. A reviewer would still ask for a second planet.'],
      [sees('Venus'), 'Venus is up. It takes longer to spin once than to go round the Sun. I have had weeks like that.'],
      [function (s) { return !s.day && s.lat > 8; }, function (s) { return 'Polaris stands about ' + Math.round(s.lat) + '° up, the same as our latitude. The oldest navigation service still running.'; }],
      [function (s) { return !s.day && s.lat < -8; }, 'No bright star marks the south celestial pole. Down here you navigate with the Southern Cross and some patience.'],
      [function (s) { return s.polar === 'night'; }, function (s) { return 'The Sun will not rise here until ' + s.polarEnd + '. Observers call this a career opportunity.'; }],
      [function (s) { return s.polar === 'day'; }, function (s) { return 'The Sun will not set here until ' + s.polarEnd + '. I came for the stars. Nobody checked the latitude.'; }],
      [function (s) { return s.sunAlt > 8 && s.sunAlt < 80; }, function (s) { return 'The Sun is ' + Math.round(s.sunAlt) + '° up, so your shadow is about ' + (1 / Math.tan(s.sunAlt * Math.PI / 180)).toFixed(1) + ' times your height.'; }],
      [day, 'The stars are all still up there. The Sun is simply talking over them.'],
      [day, 'The sky is blue because air scatters short wavelengths most. Everyone asks. Few stay for the fourth power.'],
      [day, 'That sunlight left about eight minutes ago. By my standards, that is breaking news.'],
      [function (s) { return s.minutesLeft > 5 && s.minutesLeft < 150; }, function (s) { return 'About ' + s.timeLeft + ' of daylight left. Then my working day begins.'; }],
      [function (s) { return Math.abs(s.lat) < 85; }, function (s) { return 'At this latitude the ground is carrying us east at about ' + Math.round(167.4 * Math.cos(s.lat * Math.PI / 180)) * 10 + ' km/h. You are holding up well.'; }],
      [function (s) { return s.sunLongitude > 262 && s.sunLongitude < 305; }, 'Earth is closest to the Sun in early January. Seasons come from tilt, not distance. I repeat this every year.'],
      [function (s) { return s.day && s.season === 'Winter' && !s.polar && s.noon < 35; }, function (s) { return 'Winter at ' + s.spot + ': the Sun reaches only ' + Math.round(s.noon) + '° at noon. Short days, long observing runs.'; }],
      [function (s) { return s.season === 'Summer' && !s.polar && Math.abs(s.lat) > 45; }, 'Summer this far from the equator means short nights. The stars arrive late and leave early.'],
      [night, 'Stars twinkle because of our air, not because they are pleased to see us.'],
      [function (s) { return s.temp < 3; }, function (s) { return 'I would say roughly ' + Math.round(s.temp).toString().replace('-', '\u2212') + ' °C out here. Cold air, steady hands, questionable judgement.'; }],
      [function (s) { return !s.day && s.temp > 19; }, 'A warm night. The mosquitoes report excellent seeing.']
    ],
    wit: [
      [null, 'I am excellent with anything that takes a thousand years to reply.'],
      [null, 'My error bars are honest. My time estimates are not.'],
      [null, 'Every faint smudge is a discovery until you clean the eyepiece.'],
      [null, 'In astronomy, agreeing to within a factor of two is a cordial relationship.'],
      [null, 'I had a joke about dark matter, but nobody has detected it yet.'],
      [null, 'Single stars get the attention. Pairs get the interesting endings.'],
      [null, 'A clear night, a working mount, a finished proposal. Choose two.'],
      [null, 'More than nine in ten stars will end as white dwarfs. It is a quiet retirement, unless there is a companion.'],
      [null, 'A teaspoon of white dwarf would weigh about five tonnes. Please do not stir.'],
      [null, 'Magnitudes run backwards: brighter stars get smaller numbers. We have had two thousand years to fix it.'],
      [null, 'The telescope gathers light. The coffee gathers the observer.'],
      [null, 'Patience is an instrument. It is the only one here that never needs calibrating.']
    ]
  };

  // The guitarist
  var guitarist = {
    hello: [
      [function (s) { return s.day && s.hour < 12; }, 'Good morning. Here comes the Sun. I know the chords and the spectrum.'],
      [function (s) { return s.day && s.hour >= 12; }, 'Good afternoon. Sit down. This song is in no hurry, and neither is the Sun.'],
      [night, 'Good evening. What a beautiful sky. I am only the soundtrack.'],
      [null, 'Hello. Requests are welcome, within reason and roughly four chords.'],
      [null, 'Welcome. You look like someone who reads the footnotes.'],
      [function (s) { return s.chosen; }, function (s) { return 'So this is ' + s.spot + '. New horizon, same guitar.'; }],
      [function (s) { return s.opposite; }, 'Greetings from the far side of Earth. Same Sun, other shift.'],
      [function (s) { return s.snow > .5; }, 'Hello. Playing in gloves is difficult. Playing without them is worse.']
    ],
    sky: [
      [function (s) { return s.moonUp; }, 'The Moon is up. Its light takes 1.3 seconds to arrive. Slightly late, like most drummers.'],
      [function (s) { return s.moonUp; }, 'The Moon drifts away by 3.8 centimetres a year. It is the longest goodbye in the solar system.'],
      [function (s) { return !s.day && s.moonUp && s.moonLit > .95; }, 'A full Moon rises around sunset, every time. I wish the band were as punctual.'],
      [function (s) { return !s.day && s.moonUp && s.moonLit < .3; }, 'See the dim part of that Moon? That is sunlight reflected off Earth. We are its night light.'],
      [sees('Pleiades'), function (s) { return 'The Pleiades are up ' + s.up('Pleiades') + '. Dinosaurs were walking around long before those stars were born.'; }],
      [sees('Orion'), function (s) { return 'Orion is up ' + s.up('Orion') + '. Near the belt there is a cloud still making stars. No deadline, clearly.'; }],
      [sees('Orion'), 'Rigel burns blue, Betelgeuse glows red, and they share one constellation. Every band has two of those.'],
      [sees('Aldebaran'), 'Aldebaran looks like part of the Hyades, but it is less than half as far away. Good manners, wrong family.'],
      [sees('Capella'), 'Capella looks like one star. It is four, in two pairs. Excellent harmony.'],
      [sees('Canopus'), function (s) { return 'Canopus is up ' + s.up('Canopus') + '. It is the second brightest star at night, and most of Europe never sees it.'; }],
      [sees('Southern Cross'), 'The Southern Cross is up. It appears on several national flags. Very good reviews.'],
      [sees('Alpha Centauri'), 'Alpha Centauri is up: the nearest star system, four light-years off. Practically a neighbour. Never visits.'],
      [sees('Arcturus'), 'Arcturus is up. In 1933 its light was used to switch on the Chicago World\u2019s Fair. A star with stage experience.'],
      [sees('Cygnus X-1'), function (s) { return 'Somewhere ' + s.up('Cygnus X-1') + ' is Cygnus X-1, a black hole of about 20 Suns. We know it by the X-rays of its dinner.'; }],
      [sees('Jupiter'), 'Jupiter outweighs all the other planets together, two and a half times over. That is the bass section.'],
      [sees('Saturn'), 'Saturn is less dense than water. It would float, given a large enough bath and an understanding landlord.'],
      [sees('Mars'), 'Mars is up. The red is rust. Even planets need maintenance.'],
      [day, 'Every second the Sun turns about four million tonnes of itself into light. A committed performer.'],
      [day, 'Sunlight spends many thousands of years getting out of the Sun, then eight minutes reaching us. The last stretch always goes quickly.'],
      [day, 'The Sun rings like a bell, with notes about five minutes long. Too low for me to sing.'],
      [function (s) { return s.day && !s.polar && s.noon > 40; }, function (s) { return 'At solar noon today the Sun stands ' + Math.round(s.noon) + '° high here. That is when I move to the shade.'; }],
      [function (s) { return s.day && s.snow > .5; }, 'Fresh snow reflects most of the sunlight that lands on it. Winter is partly caused by winter.'],
      [function (s) { return Math.abs(s.lat) < 6; }, 'At the equator the stars rise straight up and set straight down. Over a year you can see the whole sky.'],
      [function (s) { return Math.abs(s.lat) < 6; }, 'Days here last about twelve hours all year. Very good for rhythm.'],
      [function (s) { return s.polar === 'night'; }, 'No sunrise for weeks. I have finally found a venue that never closes early.'],
      [function (s) { return s.polar === 'day'; }, 'The Sun is up at every hour here. An evening concert is a matter of opinion.'],
      [function (s) { return s.dark && Math.abs(s.lat) > 75; }, 'This close to the pole, the stars circle and hardly any of them set. Nobody leaves early.'],
      [function (s) { return s.season === 'Autumn'; }, 'Autumn here. The green fades and the other pigments get their turn. Spectroscopy, performed by trees.'],
      [function (s) { return s.season === 'Spring'; }, 'Spring here. Days lengthen fastest near the equinox. The sky does a good crescendo.'],
      [function (s) { return s.season === 'Summer'; }, 'It is summer here because this half of Earth leans towards the Sun. Posture matters.'],
      [function (s) { return s.season === 'Winter' && !s.day && !s.polar; }, 'Long winter nights, and the brightest stars of the year. Worth the numb fingers.'],
      [function (s) { return s.sunLongitude >= 270 || s.sunLongitude >= 90 && s.sunLongitude < 180; }, function (s) {
        return 'Right now it is winter in ' + (fromNorth(s) ? 'Europe and summer in Australia' : 'Australia and summer in Europe') + '. One planet, two wardrobes.'; }]
    ],
    wit: [
      [null, 'Kepler wrote melodies for the planets. Earth got three notes and a complaint about misery.'],
      [null, 'William Herschel was a professional musician before he found Uranus. I keep that in mind on slow evenings.'],
      [null, 'To a radio telescope the sky is not silent. It hisses, like an amplifier with ambition.'],
      [null, 'A black hole in the Perseus cluster hums 57 octaves below middle C. My guitar stops at E.'],
      [null, 'Quantum mechanics keeps white dwarfs from collapsing. Nothing so reliable supports this chair.'],
      [null, 'I know one song about neutron stars. It is very dense and over quickly.'],
      [null, 'I tried to write a song about entropy. It kept falling apart.'],
      [null, 'Astronomers call everything heavier than helium a metal. It makes discussing genres difficult.'],
      [null, 'The calcium in your bones was made in stars. You have excellent sources.'],
      [null, 'Every physicist\u2019s love song begins the same way: assume a spherical heart.'],
      [null, 'Two stars, one orbit, three chords. That is the whole set list.'],
      [null, 'In theory this chord is correct. Observation disagrees.']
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
