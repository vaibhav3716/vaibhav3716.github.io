/* What the two people at the camp say.
   Each line is [condition, text], or [condition, text, answer] where the other person replies. A line is used only when its condition holds for the sky on screen,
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
      [function (s) { return s.chosen; }, 'Keep moving that slider. I have now levelled this tripod at every latitude on Earth, and I am not bitter.'],
      [function (s) { return !s.day && s.snow > .5; }, 'Frosty air holds very little water, so the sky is clearer. The Universe charges extra for quality.'],
      [sees('Capella'), 'Capella is about 43 light-years away. That light set out before the web existed. I envy it.'],
      [sees('Pleiades'), 'The Pleiades are called the Seven Sisters. Most people count six. It is our longest-running clerical error.'],
      [day, 'There is a safe way to look at the Sun, and it is never the one you were about to try.'],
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
    // PhD life, academia as it is now, and people in general
    life: [
      [null, 'A PhD makes you the world expert in something so narrow that nobody can check.'],
      [null, 'Never ask how long a PhD takes. It is like asking a star its age. The answer depends on the model.'],
      [null, 'In one study, students expected to finish their thesis in 34 days. It took 56. The other 22 were called tomorrow.'],
      [null, 'A thesis is never finished. At some point somebody kind takes it away from you.'],
      [null, 'In 1975 a physicist listed his cat as co-author, because he had typed \u201cwe\u201d throughout. The cat later published alone.'],
      [null, 'Krebs\u2019s paper on how cells get energy was turned away because of a backlog. He won the Nobel Prize. Keep your rejection letters.'],
      [null, 'Peter Higgs said he would not be productive enough for academia today. All he did was predict a particle.'],
      [null, 'Scientists in Australia once spent five centuries of combined time on one year\u2019s grant proposals. Most were not funded.'],
      [null, 'Radio astronomers chased a mystery signal for years. It was the kitchen microwave. Someone kept opening it before the beep.'],
      [null, 'One laboratory has watched tar drip since 1927. A drop falls about once a decade. One was missed because someone went for a drink.'],
      [null, 'In 1974 a psychologist published a paper on writer\u2019s block. The page was blank. The reviewer asked for no changes.'],
      [null, 'Between 2016 and 2022 the number of papers per year grew by almost half. The number of evenings did not.'],
      [null, 'We measure scientists by counting papers. It is like measuring rain by counting umbrellas.'],
      [null, '\u201cFurther research is needed\u201d is the one result in science that has always been reproduced.'],
      [null, '\u201cData available on request\u201d is the academic way of saying good luck.'],
      [null, 'Reviewer 1 liked the paper. Reviewer 2 wanted a different paper, ideally one by Reviewer 2.'],
      [null, 'A postdoc is a quantum state: employed, until somebody looks at the contract.'],
      [null, 'Many PhD students, fewer postdocs, very few professors. We see this in stars as well. We call it mass loss.'],
      [null, 'A poster session is speed dating for people who brought graphs.'],
      [null, 'An abstract is the trailer for a film that most people will never watch.'],
      [null, 'Everyone in the room thinks they are the only impostor. Statistically, they cannot all be right.'],
      [null, '\u201cAs is well known\u201d means the author has lost the reference.'],
      [null, '\u201cLeft as an exercise for the reader\u201d means the author tried it too.'],
      [null, 'Academic freedom means you may work any seventy hours of the week you like.'],
      [null, 'A chatbot once invented a paper for me to read. It was better organised than most of the real ones.'],
      [null, 'Being wrong is most of the job. The skill lies in being wrong by smaller and smaller amounts.'],
      [null, 'I trust anyone who can say \u201cI do not know\u201d. It is the shortest honest paper there is.'],
      [null, 'We can weigh a star we will never visit. We still cannot agree on a time for the group meeting.']
    ],
    talk: [
      [null, 'The guitarist asked what a thesis is about. I said you find out when it is finished.',
        'I asked for one sentence. I was given a literature review.'],
      [null, 'I told the guitarist I was almost done.',
        'In astronomy, almost means within a factor of ten.'],
      [null, 'I explained impostor syndrome over dinner. Then I worried that I had explained it badly.',
        'It was a flawless demonstration.'],
      [null, 'I wrote one sentence today. Then I removed it.',
        'Net progress: zero. Character development: enormous.'],
      [null, 'I said I would answer one email and come straight back. The fire had gone out.',
        'The email said \u201cthanks\u201d.'],
      [null, 'According to my calculations, we are exactly on the path.',
        'We were in the lake.'],
      [null, 'The guitarist read my draft and found it very clear. I am adding three equations.',
        'I understood it. Apparently that was the problem.'],
      [null, 'I explained my work to a six-year-old, who asked better questions than any referee.',
        'The six-year-old also wanted a snack. So did the referee.'],
      [null, 'I do have a plan B. It is plan A with a bigger telescope.',
        'Plan C is an apology to the bank.'],
      [null, 'The guitarist asked what I do for fun. I showed my spreadsheet.',
        'It has a tab called fun. It is empty.'],
      [null, 'I was told to network at the conference. I spoke to one person for two hours.',
        'It was the person who runs the cloakroom. We still get a card every year.'],
      [null, 'I told the guitarist we would pack up after one more observation. That was three hours ago.',
        'One more observation. I have met glaciers with better time management.'],
      [null, 'The guitarist says I prefer the telescope to people. I asked for a larger sample.',
        'The sample is me. I have been here the whole time.'],
      [null, 'I said the tea was about right, within errors. Nobody has spoken to me since.',
        'The error was four spoons of sugar. I stand by the silence.'],
      [null, 'The guitarist wished on a shooting star. I explained that it was a grain of dust. Apparently that was not the moment.',
        'My wish was for one evening without an explanation.'],
      [null, 'I put up the tent myself. It is structurally sound, to first order.',
        'To second order, it is a blanket with ambitions.'],
      [null, 'We disagreed about who snores. I offered to publish the spectrogram.',
        'I have seen the spectrogram. We agreed never to speak of it.'],
      [null, 'The guitarist asked for a quick explanation of binary stars. We are now on page four of the assumptions.',
        'I asked at breakfast.'],
      [null, 'I promised not to mention white dwarfs at dinner. Dinner lasted eleven minutes.',
        'Eleven minutes and four seconds. I keep records too.'],
      [null, 'I was asked what I wanted for my birthday. I said photons.',
        'I bought socks. They reflect photons.'],
      [null, 'We were not lost on the way here. I knew our position relative to the galactic centre.',
        'We were in a field with a cow. The cow knew the way.'],
      [null, 'The guitarist says all my images are just dots. They are extremely important dots.',
        'I was shown four hundred dots. I clapped at the wrong one.'],
      [null, 'I once used the word trivially during an argument. I would not repeat the experiment.',
        'The argument was about who forgot the tent pegs. It was not trivial.']
    ],
    wit: [
      [null, 'Stars are simple. Two stars are complicated. Three stars are a conference.'],
      [null, 'I have met more than five thousand binary stars, and not one has asked how my day was.'],
      [null, 'The Universe is expanding. My desk is the strongest evidence I have.'],
      [null, 'There are two kinds of astronomer: those who have observed with the lens cap on, and those who deny it.'],
      [null, 'We measure in parsecs, magnitudes and solar masses, because normal units would let other people join in.'],
      [null, 'A light-year is a distance. I will say this once, calmly. Then I will say it again, less calmly.'],
      [null, 'Someone asked if I had ever met an alien. I said I had been to a poster session at five in the evening.'],
      [null, 'Planetary nebulae have nothing to do with planets. We found that out quite early and changed nothing.'],
      [null, 'If the Sun became a black hole, Earth would keep orbiting as before. Dark, frozen, but punctual.'],
      [null, 'Cosmologists once disagreed on the expansion rate by a factor of two. Now it is about eight percent, and much louder.'],
      [null, 'Space begins about 100 kilometres up. It is closer than most airports feel.'],
      [null, 'The first planets outside the Solar System were found around a dead star. We had checked nowhere sensible.'],
      [null, 'The first pulsar was nicknamed LGM-1, for little green men. Someone in that office was fun.'],
      [null, 'Cecilia Payne worked out what stars are made of in her PhD thesis and was told she was wrong. She was not.'],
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
      [sees('Venus'), 'Venus is hotter than Mercury, even though Mercury is closer to the Sun. Never underestimate atmosphere.'],
      [sees('Antares'), 'Antares is so large that it would swallow the orbit of Mars. That is one way to end a rivalry.'],
      [function (s) { return s.chosen; }, 'Another latitude? I had just got the last tent peg in.'],
      [function (s) { return s.snow > .5; }, 'There is snow in my boot. I have given it a name, because it is clearly staying.'],
      [function (s) { return s.temp > 19; }, 'No jacket needed. I packed four. I do not trust anyone who describes the weather as mild.'],
      [day, 'Shade is only a small piece of night. I like the travel size.'],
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
    // PhD life, academia as it is now, and people in general
    life: [
      [null, 'A study of 531 conference talks found that two thirds of the jokes got only a polite chuckle. So take your time. I can wait.'],
      [null, 'Left alone for fifteen minutes with a button that gave electric shocks, many people pressed it. We now carry the button in our pockets.'],
      [null, 'People say they want the truth. Then you show them the error bars.'],
      [null, 'You walk into a room and forget why. Psychologists call it the doorway effect. Academics call it a career.'],
      [null, '\u201cAny questions?\u201d is how a teacher measures the exact length of silence.'],
      [null, 'One student asks the simple question, and thirty others quietly breathe out. That student is a public service.'],
      [null, 'We open the fridge twice, hoping the contents have changed. In science this is called replication.'],
      [null, 'Pressing the lift button again does nothing. Physicists know this. We press it anyway, with better notation.'],
      [null, 'Humans can predict an eclipse a thousand years ahead, but not whether they will be on time for dinner.'],
      [null, 'Everyone apologises for a late reply. Nobody has ever apologised for the email itself.'],
      [null, 'A quick meeting is like a frictionless pulley. Useful in theory. Never seen in a building.'],
      [null, 'I put \u201cwrite a list\u201d on my list, so I could cross something out. In a grant report, that is called a milestone.'],
      [null, 'Academics have a fine work-life balance. They think about work at home and about life at work.'],
      [null, 'The cleanest kitchen in any city belongs to someone with a chapter due tomorrow.'],
      [null, 'Never ask a PhD student what comes next. Ask whether they have eaten.'],
      [null, 'Free samosas are the only proven way to fill a seminar. I have seen very dignified people run.'],
      [null, '\u201cAs per my last email\u201d is the strongest language permitted in a university.'],
      [null, 'Nobody will remember the typo on slide twelve. Everybody will remember that you ran into lunch.'],
      [null, 'There is no final version. There is only final_2_REAL_use_this_one.'],
      [null, 'We compare our first draft with other people\u2019s published work. It is not a fair experiment.'],
      [null, 'People ask me what astronomy is for. Then they show me forty photographs of a sunset.'],
      [null, 'Most people stop asking why at about ten years old. Scientists are the ones nobody told.'],
      [null, 'A rude review hurts for a day. A kind and correct one hurts for a week.'],
      [null, 'A stipend is a truly scientific quantity: small, with a large uncertainty.'],
      [null, 'You never really understand a subject until you teach it. Then you find out that you still do not.'],
      [null, 'A machine can write an essay in four seconds. Students will still submit it at 11:59.'],
      [null, 'In every group project one person works, one person apologises, and one is discovered during the presentation.'],
      [null, 'We are all very busy. If you look closely, much of it is telling each other how busy we are.']
    ],
    talk: [
      [null, 'I asked whether the astronomer was tired. I was told the data were inconclusive.',
        'I had slept for two hours. It was a small sample.'],
      [null, 'The astronomer applied for a grant to replace this chair.',
        'They offered half a chair and asked for a report on it.'],
      [null, 'Peer review at this camp is simple. I taste the soup and request major revisions.',
        'I addressed every comment. It is now a stew.'],
      [null, 'There are forty browser tabs open on that laptop. I am not allowed to close any of them.',
        'It is not a mess. It is a literature review.'],
      [null, 'I asked for a compliment. I was told that I am significant at three sigma.',
        'In my field that is practically a poem.'],
      [null, 'Someone asked us both for career advice. We looked into the fire for quite a long time.',
        'Then I recommended learning statistics.'],
      [null, 'The astronomer practised a ten-minute talk on me. We missed the last bus.',
        'You said you had no questions. I answered them anyway.'],
      [null, 'I asked for one evening off from science. The astronomer agreed, and then asked for a control evening.',
        'Otherwise, how would we know that it worked?'],
      [null, 'My mother asked what an astronomer does. I said: looks up, sighs, writes it down.',
        'That is also my abstract.'],
      [null, 'The astronomer says that failure is just data. We have a great deal of data.',
        'It is a beautifully sampled disaster.'],
      [null, 'I asked what the point of it all is. The astronomer said nobody knows, and then made me tea.',
        'It seemed like the most useful result available.'],
      [null, 'I asked the astronomer for the time. I was given sidereal time.',
        'It was correct. The restaurant was simply in the wrong frame.'],
      [null, 'I asked whether the milk was still good. The answer came with a confidence interval.',
        'And the milk was within it. Barely.'],
      [null, 'The astronomer says we are all stardust, so whose turn it is to wash up is a philosophical question.',
        'I stand by that. The plates are also stardust.'],
      [null, 'I said the sky looked nice. I received a forty-minute lecture and, somehow, homework.',
        'The homework was optional. The deadline was not.'],
      [null, 'The astronomer packed two telescopes, nine eyepieces and no spoons.',
        'You can stir tea with a tent peg. You cannot see Saturn with a spoon.'],
      [null, 'Astronomers call a site seeing-limited when the air is the problem. This one is astronomer-limited.',
        'That is fair. I will cite it.'],
      [null, 'We named the kettle after a space telescope, because it also takes forever to launch.',
        'It is over budget as well.'],
      [null, 'I suggested a beach holiday. The astronomer asked about the beach\u2019s light pollution.',
        'It was a fair question. The beach had a lighthouse.'],
      [null, 'There is a spreadsheet for loading the car. It has an appendix.',
        'The appendix explains the biscuits. Read it before you judge.'],
      [null, 'The astronomer can find a galaxy from memory and cannot find the car keys.',
        'The galaxy stays where I left it.'],
      [null, 'I fell asleep during a story about dust. I was told it was very interesting dust.',
        'You woke up for the best part. There was more dust.'],
      [null, 'The astronomer waves at satellites. I laughed. Then one flared, and I waved too.',
        'It is only polite. They are at work.']
    ],
    wit: [
      [null, 'The Universe has no centre and no edge. I explained this to an aunt, who asked when I am getting married.'],
      [null, 'Nothing travels faster than light, except news in a physics department.'],
      [null, 'Astronauts grow a few centimetres in space. I have never wanted a career change more.'],
      [null, 'There are clouds in space full of alcohol. Astronomers insist they were looking for something else.'],
      [null, 'Astronauts say space smells of burnt metal. So does my cooking. I could be a training facility.'],
      [null, 'The day gets about two milliseconds longer every century. I have felt all of them on Mondays.'],
      [null, 'Gravity is the weakest of the four forces. Kindly explain that to my suitcase.'],
      [null, 'Physicists still argue over whether hot water can freeze faster than cold. Meanwhile, I would like my tea.'],
      [null, 'Voyager carries greetings to aliens in 55 languages. My last text is still on one tick.'],
      [null, 'The Space Station is the most expensive thing ever built, and its toilet has broken down. I feel better about my flat.'],
      [null, 'Students ask if this will be in the exam. It is the Universe. It is in every exam.'],
      [null, 'Every camping trip has two phases: this is so peaceful, and what was that noise.'],
      [null, 'The observable Universe is 93 billion light-years across, and I still could not find parking.'],
      [null, 'The best thing about a tent is how much it makes you love your house.'],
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

  // A line in `talk` has an answer, which the other person gives next.
  var answers = { him: null, her: null };
  function talker(who, lines) {
    var used = [], turn = 0, last = null, other = who === 'him' ? 'her' : 'him';
    // The order mixes greetings, talk, sky, life and jokes, and repeats nothing until a group has been used up.
    return function (state) {
      var answer = answers[who];
      answers.him = answers.her = null;
      if (answer) return answer;
      var group = turn === 0 ? 'hello' : ['talk', 'sky', 'life', 'talk', 'wit', 'sky', 'life', 'talk', 'sky', 'wit', 'life', 'hello'][(turn - 1) % 12];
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
      answers[other] = last[2] || null;
      return typeof last[1] === 'function' ? last[1](state) : last[1];
    };
  }
  // What they say when the visitor changes something: [who, condition, text, answer].
  // `s.flips` counts how often it has been changed in the last minute. For a new latitude, `s.moved` is the
  // distance in degrees, `s.north` its direction, and `s.crossed` is true if it passed the equator.
  function far(s) { return Math.abs(s.lat); }
  var reactions = {
    day: [
      ['him', null, 'I was this close to a discovery. Now I am this close to sunburn.',
        'It was a moth. I was watching.'],
      ['her', null, 'Twelve hours in one second, and I will still be asked what I did with the time.',
        'Say that the night is under review.'],
      ['him', null, 'Those photons travelled for centuries. You pressed the button just before they arrived.',
        'They will not mind. They have never experienced time.'],
      ['her', null, 'That is the fastest end to an observing run since clouds were invented.',
        'Clouds at least give you a chance to swear first.'],
      ['him', null, 'Daylight. I will now pretend to enjoy the outdoors.',
        'We are outdoors. We have been outdoors the whole time.'],
      ['her', null, 'Morning people have a button now. I was afraid of this.',
        'I am a night person. I am being discontinued.'],
      ['him', null, 'The Sun is only an ordinary star that stood too close.',
        'Every party has one.'],
      ['her', null, 'The rooster would like a word about the schedule.',
        'The owl is already in the queue.'],
      ['him', null, 'I had one hour of telescope time. It has become one hour of sunbathing.',
        'The proposal did promise broader impact.'],
      ['her', null, 'You just skipped an entire night. I had plans for that night.', 'I had data in that night.'],
      ['her', null, 'Good morning, apparently. My sleep schedule will be writing to you.', 'So will my telescope.'],
      ['her', null, 'Instant sunrise. No alarm, no tea, no warning.', 'I was in the middle of an exposure.'],
      ['her', null, 'The astronomer has been switched off. Please try again after dark.', 'I can hear you.'],
      ['her', null, 'That was the shortest night of my life, and I have marked exam papers until dawn.', 'I would call it statistically insignificant.'],
      ['her', null, 'Welcome to the day side of Earth. Sunscreen is on the table.', 'The stars are still up there. I am simply taking their word for it.']
    ],
    night: [
      ['him', null, 'Thank you. I have been waiting for this all day.',
        'You slept through most of it.'],
      ['her', null, 'Darkness falls. Somewhere, a PhD student has just started the day.',
        'Somewhere, another has just remembered that it was due today.'],
      ['him', null, 'Night: the only meeting room in science that nobody has double-booked.',
        'The clouds have a standing reservation.'],
      ['her', null, 'The mosquitoes would like to thank you personally.',
        'They are like reviewers. They arrive late and they want blood.'],
      ['him', null, 'Now you are looking at the past. That is not poetry, it is the speed of light.',
        'It can be both. I checked.'],
      ['her', null, 'The night looks empty until you sit still for twenty minutes.',
        'That is dark adaptation. It is also good advice.'],
      ['him', null, 'People are afraid of the dark until they see how much is in it.',
        'Then they see the price of a telescope.'],
      ['her', null, 'You ended the working day with one click. Please come and run our department.',
        'You would be promoted by Friday and exhausted by Monday.'],
      ['him', null, 'I have always wanted to ask a star to dim the lights.',
        'It was very professional about it.'],
      ['her', null, 'Sunset by button. Very romantic, if nobody explains it.', 'I was only going to mention the rotation. Briefly. With slides.'],
      ['her', null, 'It is dark, and the astronomer is running. I have never seen anyone so happy about a tripod.', 'The sky will not observe itself.'],
      ['her', null, 'You turned off the Sun. Just like that. Before dinner.', 'It is the best thing anyone has done all day.'],
      ['her', null, 'Night already? I had just found the good chair.', 'They are the same chair.'],
      ['her', null, 'Somewhere on the other side of Earth, people just got their daylight back. They will not thank you.', 'I will. Thank you.'],
      ['her', null, 'Earth normally needs half a day for that, and makes much less fuss.', 'Earth has no deadlines.']
    ],
    often: [
      ['her', function (s) { return s.flips === 3; }, 'Is this a decision or an experiment?',
        'If it is an experiment, I would like to meet the control group.'],
      ['him', function (s) { return s.flips === 4; }, 'Two whole days have gone by in a minute. I believe my contract has expired.',
        'That is about how long they are now.'],
      ['her', function (s) { return s.flips === 5; }, 'The Moon has asked me to ask you to stop.',
        'The Moon can take it up with the tides.'],
      ['her', function (s) { return s.flips > 5; }, 'Somewhere, a solar panel is having a breakdown.',
        'Its output is now a square wave. I am almost impressed.'],
      ['him', function (s) { return s.flips > 5; }, 'At this speed you could finish a PhD by teatime.',
        'Not the corrections.'],
      ['her', function (s) { return s.flips > 5; }, 'I respect the commitment. Most people stop when the jokes repeat.',
        'They repeat? I was told these were peer reviewed.'],
      ['him', function (s) { return s.flips > 5; }, 'You are testing whether we will run out of things to say. We are academics.',
        'We have only ever run out of time.'],
      ['her', function (s) { return s.flips === 3; }, 'Day, night, day. We are people, not a light bulb.', 'I have now unpacked this telescope three times.'],
      ['her', function (s) { return s.flips === 4; }, 'At this rate a year will be over by lunch.', 'Finally, a timescale that funding agencies understand.'],
      ['her', function (s) { return s.flips === 5; }, 'The trees think it is next spring. The birds have filed a complaint.', 'The owl has resigned.'],
      ['her', function (s) { return s.flips > 5; }, 'Some people pop bubble wrap. You rotate a planet.', 'It weighs six trillion trillion kilograms. Respect the wrist.'],
      ['her', function (s) { return s.flips > 5; }, 'I have had eleven breakfasts and no sleep. I think I can see time.', 'Time is fine. It is the rest of us I worry about.'],
      ['her', function (s) { return s.flips > 5; }, 'You know Earth has to turn for this? It is starting to feel dizzy.', 'Angular momentum would like a word with you.']
    ],
    // The button was used where the Sun never rises or never sets
    stuck: [
      ['him', function (s) { return s.polar === 'night' && s.theme === 'light'; }, 'The button works. The tilt of the Earth does not take requests.',
        'It has been stuck at 23.4 degrees for ages. Nobody will fix it.'],
      ['her', function (s) { return s.polar === 'night' && s.theme === 'light'; }, 'Sunrise is delayed because of orbital mechanics. We apologise for the inconvenience.',
        'There is no replacement bus.'],
      ['her', function (s) { return s.polar === 'night' && s.theme === 'dark'; }, 'Night again. And by again, I mean still.',
        'You call it bleak. I call it an uninterrupted dataset.'],
      ['him', function (s) { return s.polar === 'day' && s.theme === 'dark'; }, 'The Sun only goes round and round up there. It never reaches a conclusion.',
        'I have been in that meeting.'],
      ['her', function (s) { return s.polar === 'day' && s.theme === 'dark'; }, 'You tried to end the day. We have all tried. It does not end.',
        'It is exactly like marking.'],
      ['him', function (s) { return s.polar === 'day' && s.theme === 'light'; }, 'It was day. You asked for day. It is day.',
        'That is what the astronomer calls a robust result.'],
      ['her', function (s) { return s.polar === 'night' && s.theme === 'light'; }, 'You asked for daylight. The Sun said no.', function (s) { return 'It said to come back on ' + s.polarEnd + '. It was very firm about it.'; }],
      ['her', function (s) { return s.polar === 'night' && s.theme === 'light'; }, 'Pressing it harder will not help. I tried in my first week.', 'It is not the button. It is the planet.'],
      ['her', function (s) { return s.polar === 'night' && s.theme === 'dark'; }, 'It was already dark. You have now made it dark twice.', 'I felt the difference.'],
      ['her', function (s) { return s.polar === 'day' && s.theme === 'dark'; }, 'You asked for night. At this latitude that button is decorative.', 'I have pressed it nine times. I counted.'],
      ['her', function (s) { return s.polar === 'day' && s.theme === 'dark'; }, function (s) { return 'No night here until ' + s.polarEnd + '. I have started wearing a blanket on my head.'; }, 'We call it the dome.'],
      ['her', function (s) { return s.polar === 'day' && s.theme === 'light'; }, 'More daylight? It is the only thing we have not run out of.', 'We are, however, out of biscuits.']
    ],
    // The real sunrise or sunset, while the page is open
    dawn: [
      ['her', null, 'A real sunrise. The light is about eight minutes old, and still the freshest thing at this camp.',
        'I made that bread on Monday.'],
      ['her', null, 'That was a real sunrise. Nobody pressed anything. I checked.', 'My shift is over. Wake me when it is dark.']],
    dusk: [
      ['her', null, 'A real sunset. The Sun you just watched had already gone. The air bends its light over the horizon.',
        'Even the Sun hands things in after the deadline.'],
      ['her', null, 'That was a real sunset. No buttons. The original version.', 'Finally. Nobody touch anything.']],
    // Up and down the slider, again and again
    wander: [
      ['her', null, 'You are looking for the perfect latitude. People do the same with jobs.',
        'The sky is good everywhere. It is the chair that matters.'],
      ['him', null, 'I saw every season in one minute. I felt sorry for autumn.',
        'It hardly had time to drop anything.'],
      ['her', null, 'This is not indecision. This is a survey.',
        'From pole to pole. Even the error bars are seasick.'],
      ['her', null, 'North, south, north. Pick a hemisphere. The tea is spilling.', 'I have stopped levelling the tripod. It no longer trusts me.'],
      ['him', null, 'I have changed coats six times in one minute. I am a fashion show with a telescope.', 'The third coat was the best one.']
    ],
    latitude: [
      ['him', function (s) { return s.moved > 40; }, function (s) { return 'You have just moved us about ' + Math.round(s.moved * 1.112) * 100 + ' km. The carbon footprint was one finger.'; },
        'And the tea did not spill. Put that in the acknowledgements.'],
      ['her', function (s) { return s.crossed; }, 'We crossed the equator. Sailors hold a ceremony for that. I have a biscuit.',
        'The biscuit counts.'],
      ['him', function (s) { return s.crossed; }, 'New hemisphere. The seasons have swapped and nobody updated the calendar.',
        'I packed for the wrong half of the planet. Again.'],
      ['him', function (s) { return Math.abs(s.lat - 19.1) < 3; }, 'Mumbai is at this latitude. The sky feels familiar. So does the humidity.',
        'I can almost hear the train announcements.'],
      ['him', function (s) { return Math.abs(s.lat - 32.8) < 2.5; }, 'At this latitude, in Ladakh, India has an observatory 4,500 metres up. Superb sky. Breathing is optional.',
        'I would like to opt in.'],
      ['him', function (s) { return Math.abs(s.lat + 24.6) < 3; }, 'This is the latitude of Chile\u2019s Atacama Desert. It is so dry that astronomers wept with joy.',
        'The tears evaporated before anyone could publish.'],
      ['her', function (s) { return s.lat < -40 && s.lat > -50; }, 'Sailors call this belt the Roaring Forties. It was not named for its quiet evenings.',
        'I have tied the tent to the telescope, and the telescope to you.'],
      ['her', function (s) { return s.lat <= -50 && s.lat > -60; }, 'First the Roaring Forties, then the Furious Fifties, then the Screaming Sixties.',
        'It sounds like an academic career.'],
      ['him', function (s) { return Math.abs(far(s) - 45) < 2; }, 'Halfway from the equator to the pole. Nearly. Earth bulges, so the true midpoint is 16 km further on.',
        'I came here for certainty.'],
      ['him', function (s) { return Math.abs(far(s) - 23.4) < 1.6; }, 'This tropic drifts about 15 metres closer to the equator every year.',
        'Even lines on a map are slowly moving somewhere warmer.'],
      ['her', function (s) { return Math.abs(s.lat - 51.5) < 2; }, 'The latitude of Greenwich, where somebody simply decided where east begins.',
        'They had to put the line somewhere. It was close to the tea.'],
      ['her', function (s) { return Math.abs(s.lat - 69.6) < 2; }, 'People in Tromsø live at this latitude. They go two months without a sunrise and are still nicer than me before breakfast.',
        'I have met you before breakfast. That is not a high bar.'],
      ['him', function (s) { return s.lat > 84; }, 'Every time zone meets at the pole. It is any time you like, and still too late to submit.',
        'So every deadline is both past and future. I feel at home.'],
      ['her', function (s) { return s.lat < -84; }, 'The South Pole station keeps New Zealand time, because that is where the flights come from.',
        'So even here somebody is getting the meeting time wrong.'],
      ['him', function (s) { return s.lat > 66.5; }, 'Up here, magnetic north and true north do not agree with each other.',
        'I know couples like that.'],
      ['her', function (s) { return far(s) > 50 && s.season === 'Summer'; }, 'Summer, this far from the equator. Bedtime has been cancelled.',
        'So has astronomy.'],
      ['him', function (s) { return far(s) > 45 && s.season === 'Winter' && !s.polar; }, 'Short days and very long nights. I would like to thank the tilt of the Earth for its support.',
        'I would like to thank my second pair of socks.'],
      ['him', function (s) { return s.lat < -25; }, 'Down here the Moon looks upside down. The Moon says it is us.',
        'I am with the Moon.'],
      ['him', function (s) { return s.lat > 10 && s.north; }, 'For every degree you go north, the Pole Star climbs by one degree.',
        'Finally, an exchange rate I can trust.'],
      ['her', function (s) { return far(s) < 60; }, 'They say that travel changes you. So far it has only changed the trees.',
        'The trees seem happier.'],
      ['her', null, 'New latitude, same problems. I checked my inbox.',
        'Science is universal. So is spam.'],
      ['him', null, 'Each time you do that, my star chart needs revision.',
        'Reviewer 2 would like you to move it back.'],
      ['him', function (s) { return s.lat > 80; }, 'Almost at the North Pole. From here, nearly every road leads south. There are no roads.', 'I asked for somewhere quiet. This is my own fault.'],
      ['her', function (s) { return s.lat > 66.5; }, 'This is the Arctic. I distinctly said somewhere warm.', 'I heard somewhere with a view.'],
      ['him', function (s) { return s.lat < -70; }, 'Antarctica is one of the best places on Earth for astronomy. The commute needs work.', 'So does everything else about it.'],
      ['her', function (s) { return s.lat < -66.5; }, 'Antarctica. No shops, no trees, and no polar bears. They are all at the other end.', 'We have penguins. Penguins respect an early night.'],
      ['him', function (s) { return far(s) < 6; }, 'You weigh about half a percent less at the equator. No diet has ever been this easy.', 'I am staying.'],
      ['her', function (s) { return far(s) < 6; }, 'The equator. The Sun goes straight up, straight down, and takes no questions.', 'Twilight here lasts about twenty minutes. I barely have time to panic.'],
      ['him', function (s) { return s.lat < -15 && s.lat > -60; }, 'Southern hemisphere. Orion stands on his head here and refuses to discuss it.', 'I would also be upset.'],
      ['her', function (s) { return s.lat < -26 && s.lat > -66; }, 'Down here the midday Sun is in the north. I put the chairs on the wrong side. Again.', 'I drew a diagram. Nobody read the diagram.'],
      ['her', function (s) { return s.snow > .5; }, 'Snow. You moved one finger, and I need a completely different coat.', 'I packed for this. I packed lenses.'],
      ['him', function (s) { return s.temp > 23; }, 'Warm again. The telescope prefers the cold, but the telescope was not consulted.', 'I can feel my hands. I vote we stay.'],
      ['him', function (s) { return s.lat > 12 && s.lat < 80; }, function (s) { return s.spot + '. The Pole Star is now ' + Math.round(s.lat) + '° up. You moved it with one finger. I needed a degree.'; }, 'I needed a map and a bus.'],
      ['her', function (s) { return !s.snow && far(s) < 60; }, 'Passengers are reminded that this camp has no seat belts.', 'Please keep your eyepieces inside the vehicle.'],
      ['him', null, 'You moved us, not the stars. They have not noticed. They rarely do.', 'I noticed. My tea noticed.']
    ]
  };
  var heard = [];
  function react(kind, state) {
    // `state.away` names whoever is inside the tent
    var fits = reactions[kind].filter(function (line) { return line[0] !== state.away && (!line[1] || line[1](state)); });
    var fresh = fits.filter(function (line) { return heard.indexOf(line) < 0; });
    if (!fresh.length) { heard = heard.filter(function (line) { return fits.indexOf(line) < 0; }); fresh = fits; }
    if (!fresh.length) return null;
    // Something about this very place comes before a general remark
    var exact = fresh.filter(function (line) { return line[1]; });
    if (exact.length && Math.random() < .8) fresh = exact;
    var line = fresh[Math.floor(Math.random() * fresh.length)];
    function say(text) { return typeof text === 'function' ? text(state) : text || null; }
    heard.push(line);
    answers.him = answers.her = null;
    answers[line[0] === 'him' ? 'her' : 'him'] = say(line[3]);
    return { who: line[0], text: say(line[2]) };
  }
  window.CampTalk = { react: react, reactions: reactions, him: talker('him', observer), her: talker('her', guitarist), answers: answers, lines: { him: observer, her: guitarist } };
})();
