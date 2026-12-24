/* What the two people at the camp say to each other.

   Every entry is one short conversation: [who starts, condition, line, line, ...]. The two take turns.
   It is used only when its condition holds for the sky on screen, so every fact is true of the place, date and
   time the visitor is looking at; `null` always holds. A line is text, or a function of `s`, the state built by
   campState() in sky.js. s.up('Sirius') gives a direction such as "in the south-east", or '' if it is down or the
   sky is too bright; s.above('Sirius') ignores the daylight.
   Marks at the end of a line say what happens while it is spoken:
     *  the other one laughs     ^  both look up     >  the speaker points at the thing they are talking about */
(function () {
  'use strict';
  function night(s) { return !s.day; }
  function day(s) { return s.day; }
  function dark(s) { return s.dark; }
  function morning(s) { return s.day && s.hour < 12; }
  function afternoon(s) { return s.day && s.hour >= 12; }
  function chosen(s) { return s.chosen; }
  function snowy(s) { return s.snow > .5; }
  function fireside(s) { return s.temp < 11.5; }
  function polarNight(s) { return s.polar === 'night'; }
  function polarDay(s) { return s.polar === 'day'; }
  function far(s) { return Math.abs(s.lat); }
  // About something in the sky: it has to be up, and then they can point at it
  function sees(name, also) {
    function condition(s) { return s.up(name) && (!also || also(s)); }
    condition.about = name;
    return condition;
  }
  // Something bright that is up there behind the blue
  function hidden(s) { return s.day && ['Orion', 'Sirius', 'Vega', 'Antares', 'Arcturus'].find(function (name) { return s.above(name); }) || ''; }
  hidden.about = hidden;
  function meteor(s) { return s.dark && s.meteor; }
  meteor.about = 'meteor';
  // A fist at arm's length covers about ten degrees
  function fists(lat) {
    var halves = Math.round(lat / 5);
    return ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'][Math.floor(halves / 2)] + (halves % 2 ? ' and a half' : '') + (halves === 2 ? ' fist' : ' fists');
  }

  // A time as somebody would say it: "25 minutes", "An hour and 10 minutes"
  function roughly(minutes) {
    var m = 5 * Math.round(minutes / 5), h = Math.floor(m / 60);
    return h ? (h === 1 ? 'An hour' : 'Two hours') + (m % 60 ? ' and ' + m % 60 + ' minutes' : '') : m + ' minutes';
  }

  // The tone: two astrophysicists who have known each other for years and love the sky. They get carried away,
  // interrupt, tease and look after each other, and neither of them ever says so. No swearing, politics or religion.
  // Stories about real people are true, and no joke is about anyone alive.
  // He observes in visible and ultraviolet light and adores white dwarfs. She times pulsars with radio telescopes and plays the guitar.
  var talks = {
    // The first thing a visitor hears
    hello: [
      ['him', night, 'Oh, hello! Mind the tripod. It took me an hour to get it level.', 'It took ten minutes. You talked to it for the other fifty.', 'It works better when it feels appreciated. *'],
      ['him', morning, 'Morning! Sorry, this is late for us. We’re usually asleep by now.', 'You are asleep. Your eyes are just open.', 'That’s dark adaptation. I’m saving them for tonight. *'],
      ['him', afternoon, 'Hello! You’ve come at a bad time, I’m afraid. There’s only one star out.', 'It’s a good one, though.', 'It’s fine. It’s a bit close. *'],
      ['him', chosen, function (s) { return 'Oh, hello. Welcome to ' + s.spot + '. You moved us, didn’t you?'; }, 'I like it here.', 'You said that about the last place.', 'I’m very easy to please. You’re the one with the tripod. *'],
      ['him', function (s) { return s.ocean; }, 'Hello! You’re exactly on the other side of the Earth from Mumbai.', 'Which is the middle of the Pacific Ocean.', 'Not so loud. The tent doesn’t know. *'],
      ['him', snowy, 'Hello! Come in by the fire. Bring your hands.', 'Ignore him. He’s about ninety percent scarf.', 'And ten percent tea. We’ve measured. *'],
      ['him', null, 'Hi! Quick question, and there’s no wrong answer. Favourite star?', 'There is a wrong answer. He’ll go quiet and then send you a paper.', 'One paper. With a very readable introduction. *'],
      ['him', null, 'Hello! Before you ask, it’s astronomy. Not astrology.', 'Somebody asked him for a horoscope once. He gave them a table of planet positions.', 'To six decimal places! It was far more accurate. *'],
      ['her', night, 'Hi! Grab a blanket. He’s about to point at something.', 'I wasn’t going to… okay, but look at that. ^', 'There it is. New record. *'],
      ['her', morning, 'Good morning! There’s tea. There’s also toast, but it’s had a journey.', 'I got distracted. It’s mostly carbon now.', 'Small, dense, full of carbon and slowly going cold. You study those.', '…Give me the toast. *'],
      ['her', function (s) { return afternoon(s) && !s.polar; }, 'Hello! Pull up a chair. He’s waiting for it to get dark.', 'I’m enjoying the afternoon.', 'You’ve looked at your watch nine times.', 'It’s a very nice watch. *'],
      ['her', chosen, function (s) { return 'Welcome to ' + s.spot + '! No luggage, no passport, no middle seat.'; }, 'And not one gram of carbon.', 'This is how all conferences should work. *'],
      ['her', function (s) { return s.opposite; }, 'Hello! It’s the opposite time of day at home. My body has questions.', 'Your body had questions before we left.', 'It had one question. It was about lunch. *'],
      ['her', snowy, 'Hello! Don’t mind the snow. We’ve decided it’s character building.', 'You decided. I was asleep.', 'You were building character. *'],
      ['her', null, 'Oh, nice, somebody new! Quick, ask him about white dwarfs.', 'You don’t have to do that.', 'Look at his face, though.', '…I’ve got a short version. *'],
      ['her', null, 'Hello! We do stars, tea, and arguments about units.', 'They’re not arguments. She’s wrong in metres and I’m right in parsecs.', 'A parsec’s a silly thing to be right in. *']
    ],
    // The sky the visitor is looking at
    sky: [
      // Stars
      ['him', sees('Sirius'), 'See Sirius? Brightest star in the night sky. Now ignore it. >', 'It’s got a white dwarf, hasn’t it?', 'It’s got a white dwarf! A whole Sun, squashed smaller than the Earth.', 'You’re the only person who looks at Sirius and cheers for the other one. *'],
      ['her', sees('Sirius'), function (s) { return 'That light left Sirius in ' + Math.floor(s.year - 8.6) + '. >'; }, function (s) { return 'What were we doing in ' + Math.floor(s.year - 8.6) + '?'; }, 'I was telling you to bring a spare battery.', 'And it’s only just got here.', 'The light has. I’m still waiting for the battery. *'],
      ['her', sees('Sirius'), 'That’s the Dog Star. And there’s the dog, fast asleep underneath it. >', 'He doesn’t know it’s the Dog Star.', 'You don’t know that he doesn’t know.', '…That’s fair. I’ve no data on that. *'],
      ['him', sees('Procyon'), 'Over there’s the Little Dog. Canis Minor. >', 'That’s two stars.', 'It’s a small dog.', 'That isn’t a dog. That’s a stick.', 'Ours would still bring it back. *'],
      ['him', sees('40 Eridani'), 'That faint one’s got the first white dwarf anybody ever noticed. >', 'What did they make of it?', 'That it couldn’t be right. Hot, white, and far too faint.', 'So it went under “check the equipment”.', 'All the best things do. *'],
      ['him', sees('Algol'), 'That’s Algol. Two stars, and the small one looks older than the big one. >', 'Big stars age faster, though. So that’s backwards.', 'Right! Because it used to be the big one. It’s been handing its mass over for ages.', 'So one got old and the other got bigger.', 'It’s called the Algol paradox.', 'It’s called having children. *'],
      ['her', sees('Algol'), 'Every 2.87 days that star dims for a few hours, and then it comes back. >', 'That’s one star going in front of the other.', 'It’s the slowest drummer I’ve ever loved.', 'And it’s never dropped a beat. *'],
      ['her', sees('Betelgeuse'), 'Has it gone yet?', 'Betelgeuse? No. Still there. >', 'You’d tell me, wouldn’t you?', 'You’d see it in broad daylight. You wouldn’t need me.', 'I’d still want you to tell me.', 'I’d call you first.'],
      ['him', sees('Betelgeuse'), 'If Betelgeuse had already gone off, we wouldn’t know for centuries. >', 'Has it?', 'Almost certainly not. It’s probably got a hundred thousand years.', 'Then why d’you check it every single night?', 'Because of the “almost”. *'],
      ['her', sees('Betelgeuse'), 'If you put Betelgeuse where the Sun is, we’d be inside it. >', 'Well inside. But it’s so puffed up that most of it’s thinner than air.', 'So it’s enormous, it’s red, and it’s mostly nothing.', 'I’ve been to talks like that. *'],
      ['him', sees('Orion'), 'You know Orion isn’t really a thing? Those stars are nowhere near each other. >', 'Don’t ruin Orion.', 'I’m not! I’m saying they only line up from here.', 'So it only works from where we’re standing.', 'Only from here.', 'Then we’ve got very good seats.'],
      ['her', sees('Orion Nebula'), 'See the fuzzy bit by Orion’s belt? Stars are being born in there. Right now. >', 'Thirteen hundred years ago.', 'I know.', 'Sorry.', '…Are they all right?', 'They’re doing really well. *'],
      ['him', sees('Pleiades'), 'How many can you count? >', 'In the Pleiades? Six. You?', 'Six. Everybody gets six.', 'And we all just agreed to call them the Seven Sisters.', 'For thousands of years. Nobody wanted to be the one to bring it up. *'],
      ['her', sees('Pleiades', function (s) { return s.year < 2032; }), 'That light left the Pleiades in about 1582. >', 'That’s the year they dropped ten days from the calendar.', 'People went to bed on the fourth and woke up on the fifteenth.', 'I’d have missed so many deadlines.', 'You’d have missed them anyway. You’d just have had a reason. *'],
      ['her', sees('Aldebaran'), 'That orange one looks like part of the cluster. It isn’t. >', 'Aldebaran. It’s less than half as far away. It just wandered into the photo.', 'Every group photo has one.', 'Usually it’s me.', 'It’s always you. *'],
      ['her', sees('Capella'), 'That looks like one star. Guess how many it is. >', 'Four. Two pairs.', 'You could’ve let me have that.', '…Is it two?', 'It’s four!', 'No! Really? *'],
      ['her', sees('Canopus'), 'Second brightest star at night, and most of Europe’s never seen it. >', 'Spacecraft use it to work out which way they’re facing.', 'So it gives directions to robots, and nobody’s written it a song.', 'Are you writing it a song?', 'I’ve got the first line.'],
      ['him', sees('Southern Cross'), 'That’s the smallest constellation in the whole sky. >', 'And it’s on five national flags.', 'Hydra’s the biggest, and it isn’t on any.', 'Nobody can draw Hydra. *'],
      ['her', sees('Alpha Centauri'), 'There’s our nearest neighbour. Four light-years. >', 'Voyager would need over seventy thousand years to get that far.', 'And you moan about popping round to your aunt’s.', 'My aunt asks harder questions. *'],
      ['him', sees('Omega Centauri'), 'That smudge is ten million stars. >', 'Isn’t it meant to be what’s left of a galaxy we ate?', 'Probably. The Milky Way had the rest and left the middle.', 'Like an apple core.', '…I’m never going to un-see that. *'],
      ['her', sees('Large Magellanic Cloud'), 'In 1987 a star blew up in that little cloud, and the neutrinos got here before the light did. >', 'They walk straight out. The light has to wait for the blast to reach the surface.', 'So after a hundred and sixty thousand years…', '…they won by about three hours.', 'Best photo finish ever. *'],
      ['him', function (s) { return !s.day && s.lat < -15; }, 'Up north you get heroes, lions and a dragon. Know what’s down here?', 'Go on.', 'An air pump, a furnace, a clock and a set square.', 'That isn’t mythology. That’s an equipment list.', 'An astronomer named them. Honestly, I’d have done the same. *'],
      ['him', sees('Vega'), 'That’s the first star anyone ever photographed. 1850. >', 'How did it come out?', 'As a dot.', 'So nothing’s changed.', 'It was a very good dot. *'],
      ['her', sees('Vega'), 'Vega gets to be the Pole Star one day. In about twelve thousand years. >', 'The Earth’s axis wobbles. Polaris is only filling in.', 'Does Polaris know?', 'I think it suspects. *'],
      ['him', sees('Polaris', function (s) { return s.lat >= 13 && s.lat < 75; }), 'Want our latitude? No phone. Hold out your fist.', 'Is this maths or a fight?', function (s) { return 'A fist’s about ten degrees. Polaris is ' + fists(s.lat) + ' up, so we’re about ' + 5 * Math.round(s.lat / 5) + ' degrees north. >'; }, function (s) { return 'And the phone says ' + s.lat.toFixed(1) + '.'; }, 'The phone needed satellites. I needed a hand. *'],
      ['her', sees('Polaris'), 'Everyone thinks the Pole Star’s the brightest. >', 'It’s about the forty-eighth.', 'It just stands in the right place and never moves.', 'That’s how you get tenure. *'],
      ['her', sees('Mizar'), 'At weddings back home they point out those two. Vashistha and Arundhati. >', 'Mizar and Alcor. There are six stars in there, actually. A four and a two.', 'So it isn’t a couple.', 'No.', 'It’s a joint family. *'],
      ['her', sees('Big Dipper'), 'Those are the Saptarishi. The seven sages. >', 'Or a saucepan.', 'Or a plough, or a wagon, or a bear with a ridiculous tail.', 'Seven stars, and nobody’s ever agreed on anything.', 'So it’s a committee. *'],
      ['him', sees('Arcturus'), 'In 1933 they used the light from Arcturus to switch on the World’s Fair. >', 'A star turned the lights on?', 'A telescope caught it, a photocell made a current, and Chicago lit up.', 'That’s the most romantic light switch I’ve ever heard of. *'],
      ['her', sees('Arcturus'), 'Arcturus is only passing through. In 150,000 years you won’t even be able to see it. >', 'It’s about as close as it ever gets right now.', 'So this is the good bit.', 'This is exactly the good bit. ^'],
      ['him', sees('Spica'), 'Spica’s two stars, so close that they pull each other egg-shaped. >', 'Round and round, every four days.', 'They’ll never be properly round again.', 'I’ve had lunches like that. *'],
      ['him', sees('Antares'), '“Antares” means “rival of Mars”. >', 'Antares would swallow Mars. The whole orbit.', 'So it’s not much of a rivalry.', 'Has anyone told Mars?', 'We keep sending robots. None of them wants to bring it up. *'],
      ['her', sees('Galactic centre'), 'There’s a black hole down there as heavy as four million Suns. Who took its picture? >', '…Radio telescopes.', 'Sorry, it’s windy. Who?', 'Radio telescopes. Eight of them. Working together. It was very impressive.', 'Thank you. I just like hearing it. *'],
      ['him', sees('Galactic centre'), 'There’s a cloud near the middle of the galaxy with the stuff that makes raspberries taste of raspberries. >', 'Ethyl formate. It smells of rum, too.', 'So the centre of the galaxy is…', 'Dessert.', 'And we’re out here in the suburbs with half a packet of biscuits. *'],
      ['her', sees('Galactic centre'), 'The first person to hear that was only trying to find out why phone calls hissed. >', 'Jansky, in the thirties. He ruled out everything on Earth.', 'And it was the middle of the Milky Way. On the phone.', 'What did the phone company say?', '“Lovely, thanks.” And they gave him another job. *'],
      ['him', sees('Cygnus X-1'), 'There’s a black hole up there. Hawking bet that it wasn’t one. >', 'He bet against black holes?', 'As insurance. If they didn’t exist, he’d wasted years, but at least he’d win the bet.', 'That’s the most scientist thing I’ve ever heard.', 'He was delighted to lose. *'],
      ['her', sees('Andromeda'), 'That smudge is about the furthest thing you can see with just your eyes. >', 'Two and a half million light-years. That light’s older than our whole species.', 'And it came all this way and landed in your eye.', 'After a trip like that, the least I can do is look up. ^'],
      ['him', sees('Andromeda'), 'They’ve redone the sums on Andromeda. It might miss us. >', 'I thought we were definitely colliding!', 'It’s about fifty-fifty now. Some time in the next ten billion years.', 'So the fate of two galaxies is a coin toss. I’ll pencil it in. *'],
      ['her', sees('Hercules cluster'), 'In 1974 we sent a message to a cluster up there in Hercules. >', 'When does it arrive?', 'In about 25,000 years.', 'And if they answer?', 'Another 25,000.', 'And I thought journals were slow. *'],
      ['him', sees('Libra'), 'That one’s called Zubenelgenubi. >', 'Bless you.', 'It means “the southern claw”. Libra used to be part of the scorpion.', 'So the scales are stolen property.', 'And the scorpion’s right behind them. *'],
      ['her', sees('Fomalhaut'), 'There’s nothing bright near Fomalhaut, so they call it the lonely star. >', 'It’s got two companions, actually. One of them’s two and a half light-years out.', 'So it isn’t lonely. It’s just bad at answering messages.', '…Is this about my phone? *'],
      ['him', sees('Regulus'), 'Regulus spins so fast it’s squashed. Once round every sixteen hours. >', 'The Sun takes nearly a month.', 'Something spun it up. Something small, that gave it most of its mass.', '…It’s a white dwarf, isn’t it?', 'It’s nearly a white dwarf! Give it time!', 'You were so calm about it this time. *'],
      ['him', sees('Crab Nebula'), 'In 1054 a star blew up over there. You could see it in the daytime for three weeks. >', 'Chinese astronomers called it a guest star.', 'It turned up without warning, it was very bright, it stayed for ages…', '…and it left a mess that’s still there.', 'So, exactly like a guest. *'],
      ['her', sees('Crab Nebula'), 'There’s a pulsar over there in the Crab Nebula, doing thirty turns a second. >', 'What note is that?', 'A very low B flat. Nearly the bottom of a piano.', 'So an exploded star’s up there spinning in B flat.', 'I’d go and see that band. *'],
      // The Moon
      ['her', sees('Moon', function (s) { return !s.day && s.moonLit > .5; }), 'You’re doing the sigh.', 'It isn’t a sigh. It’s a background measurement.', 'It’s the Moon! It’s gorgeous! >', 'It’s scattered light across half my sky.', 'And it’s gorgeous.', '…It’s a bit gorgeous. ^'],
      ['her', sees('Moon', function (s) { return s.sunAlt < 4 && s.moonAlt < 14 && s.moonLit > .6; }), 'Look at the size of that Moon! >', 'It’s the same size as always. You can cover it with your little finger.', 'Let me have this.', '…It’s enormous.', 'Thank you. *'],
      ['her', sees('Moon', function (s) { return !s.day && s.moonLit > .25; }), 'The Moon’s about as dark as an old road, you know. >', 'It only reflects about twelve percent.', 'And look at it.', 'It’s amazing what a bit of light does.', 'That’s all any of us need, really. Decent lighting. *'],
      ['him', sees('Moon', function (s) { return !s.day && s.moonLit < .3; }), 'See the dark part of the Moon, glowing a little? That’s our light. >', 'So we’re lighting up the Moon?', 'Right now, yes. Oceans, clouds, all of it.', 'I feel oddly proud.', 'Everyone does. Nobody admits it.'],
      ['him', sees('Moon', night), 'There are mirrors up there. We bounce lasers off them. >', 'And?', 'It’s moving away. Nearly four centimetres a year.', 'Did we do something?', 'Tides.', 'It’s always tides. *'],
      ['her', sees('Moon'), 'One of the Apollo astronauts got hay fever on the Moon. >', 'There aren’t any plants on the Moon.', 'It was the dust. It smells like gunpowder and gets into everything.', 'So he went nearly four hundred thousand kilometres from the nearest flower…', '…and sneezed. *'],
      ['him', sees('Moon', day), 'Somebody wrote to ask me why the Moon’s out in the daytime. >', 'What did you tell them?', 'That it’s allowed.', 'That’s your whole answer?', 'And a diagram. And then a second diagram. *'],
      ['him', sees('Moon', function (s) { return !s.day && s.moonLit > .97; }), 'Full Moon. So the Sun’s exactly behind us, on the other side of the Earth. >', 'Is that meant to be comforting?', 'It means everything’s where it should be.', 'Except the galaxies you wanted to look at.', 'Except the galaxies. *'],
      ['her', sees('Moon'), 'You could fit every other planet between here and the Moon. >', 'On a good day. It has to be near its furthest.', 'Jupiter, Saturn, all of them, in a row.', 'The tides would be unbelievable.', 'Can I have one fact without the consequences? *'],
      // The planets
      ['him', sees('Jupiter'), 'A few dots in a row next to Jupiter. That’s all Galileo saw. >', 'And the next night they’d moved.', 'And suddenly not everything went round the Earth.', 'The whole Universe got rearranged because somebody looked twice.', 'That’s the whole job. Looking twice.'],
      ['her', sees('Jupiter'), 'In 1955 somebody picked up a strange radio noise and blamed a farmhand driving home from a date.', 'Was it the farmhand?', 'It was Jupiter. >', 'To be fair, they both rumble. *'],
      ['her', sees('Jupiter'), 'People call Jupiter a failed star. >', 'It’d need about eighty times the mass. It never even applied.', 'It’s not a failed star. It’s a wildly successful planet.', 'Would you write my next reference? *'],
      ['her', sees('Saturn'), 'You know what everyone says the first time they see Saturn? >', '“Is that real?”', 'And then they go very quiet, and then they ask for another look.', '…Do you want another look?', 'I thought you’d never ask.'],
      ['him', sees('Saturn'), 'Saturn’s rings would reach most of the way to the Moon. And they’re about ten metres thick. >', 'Ten metres?', 'Make them as thin as paper, and the page is nearly three kilometres wide.', 'So that’s the flattest thing in the Solar System.', 'After this camping mat. *'],
      ['her', sees('Mars'), 'Sunsets on Mars are blue, you know. >', 'Red days and blue sunsets. It’s our sky backwards.', 'And the only ones who’ve ever seen one are robots.', 'They sent pictures.', 'Of course they did. Nobody can resist photographing a sunset. *'],
      ['him', sees('Mars'), 'One of the rovers up there once hummed “Happy Birthday” to itself. >', 'On its own?', 'On its own. First song ever played on another planet.', 'Right. This next one’s for the rover.'],
      ['him', sees('Venus'), 'Venus goes round the Sun quicker than it turns once on its axis. >', 'So it has a birthday before it’s even turned round.', 'And it spins backwards.', 'So it’s slow, it’s going the wrong way, and it’s still the brightest planet in the sky.', 'I’ve worked with people like that. *'],
      ['her', sees('Venus'), 'For ages people thought the morning star and the evening star were two different things. >', 'And it was Venus both times.', 'Nobody had ever seen them at the same party.', 'That should’ve been a clue. *'],
      ['her', sees('Venus', function (s) { return s.sunAlt > -10 && s.hour >= 12; }), 'First star! I get to make a wish. >', 'That’s Venus.', 'I’ve already wished.', '…I’ll allow it. With minor corrections. *'],
      // Any night
      ['him', dark, 'Who’s got a phone on? My eyes had just adjusted!', 'I’m looking up the thing you’re pointing at.', 'The thing’s right there! ^', 'There’s a much better picture of it on here.', 'I’m going to need another twenty minutes. And an apology. *'],
      ['him', dark, 'To see something really faint, don’t look straight at it. Look just to the side. ^', 'That’s how I deal with my email.', 'Does that work?', 'For the faint ones. The angry ones are still visible. *'],
      ['him', dark, 'Why’s the sky dark at night?', 'Because the Sun’s gone down. Is this a trap?', 'If the Universe went on for ever and always had, you’d see a star in every single direction.', 'So the whole sky would be bright.', 'But it’s dark. So there was a beginning.', 'And you can see that from a field. With no telescope. ^'],
      ['him', meteor, 'Oh! Did you see that? ^', 'See what?', 'Meteor! Right across! Huge!', 'Where?', 'Gone.', 'Three hours I’ve been out here, and I blinked. *'],
      ['her', meteor, 'There! Did you see that one? ^', 'I was at the eyepiece.', 'It was the best one of the night.', 'You say that every time I’m at the eyepiece.', 'And every time it’s true. *'],
      ['him', dark, 'We’re inside the galaxy, so nobody’s ever seen it from the outside. ^', 'So every picture of it I’ve ever seen is a drawing?', 'Every single one.', 'Somebody should go out there and take a photo.', 'It’d take a hundred thousand years to get the picture back.', 'Then everyone had better have their eyes open. *'],
      ['him', dark, 'From the middle of a city you’d see about twenty of these. ^', 'And the other four thousand?', 'Behind the street lights.', 'So we switched off the whole Universe to light up a car park. *'],
      ['him', night, 'Oh, that’s new. That wasn’t there last night. It’s a pair! One red, one green. ^', 'It’s got its landing gear down.', '…A very close binary.', 'With a drinks trolley. *'],
      ['him', night, 'Nothing. Completely black. I think I’ve found a void.', 'Is the cap on?', 'There’s a famous one in Boötes. They’re real, voids.', 'Is the cap on?', '…I’ve found the cap. *'],
      ['him', function (s) { return s.dark && !s.moonUp; }, 'No Moon. No clouds.', 'Say it.', 'If I say it, something’ll happen.', 'Say it.', '…It’s a good night.', 'It’s a really good night. ^'],
      ['him', night, 'What’s that you’re playing?', 'Nothing. I’m just seeing what goes with the sky.', 'And?', 'It wants something slow.', '…Don’t stop. ^'],
      ['him', night, 'Got it! It’s right in the middle. Quick, before it drifts.', 'You haven’t looked yet.', 'I’ll go after you.', 'It drifts out in a minute!', 'So look quickly.'],
      ['him', function (s) { return s.dark && s.shower; }, function (s) { return 'We’re flying through an old dust trail this week. The ' + s.shower + '. ^'; }, 'So the shooting stars are basically crumbs.', 'Very old, very fast crumbs.', 'Best crumbs in the Solar System. *'],
      ['her', dark, 'How many stars can you actually see, do you think? ^', 'About nine thousand, in the whole sky.', 'That’s all?', 'And half of those are below the horizon.', 'So the rest are under my feet.', 'Somebody else has got those.'],
      ['her', dark, 'Most shooting stars are about the size of a grain of sand.', 'Hitting the air at up to seventy kilometres a second.', 'So people are out there making wishes on grit.', 'Did you ever make one?', 'Obviously I made one. *'],
      ['her', night, 'What’s that wispy thing? Is that a nebula? ^', 'Oh, that’s lovely. Look at the structure.', 'It’s moving.', '…It’s a cloud.', 'You’d got your notebook out. *'],
      ['her', night, 'The stars aren’t really twinkling. That’s just our air wobbling. ^', 'It flies dead straight for centuries and gets ruined in the last ten kilometres.', 'That’s you, carrying tea.', 'Every time. One metre from the table. *'],
      ['her', function (s) { return !s.day && s.temp < 6; }, 'My toes are at three kelvin.', 'That’s the temperature of deep space.', 'I know what I said.', '…Do you want my spare socks?', 'I’m already wearing your spare socks. *'],
      ['her', function (s) { return !s.day && s.hour < 4 && !s.polar; }, 'We should sleep.', 'We should.', '…What’s that one? ^', 'Which one? Oh, that’s a good one. Come here.'],
      ['her', night, 'That’s the Kettle. Those three are the spout. ^', 'You can’t just make up a constellation.', 'Somebody made up all of them.', '…What’s that one, then?', 'The Dog, Waiting For Something.', 'I’m writing that down. *'],
      ['her', dark, 'It’s not one picture, is it? Everything up there’s a different age. ^', 'Eight years ago. Four hundred years ago. Two million years ago.', 'It’s a family album where nobody’s the right age.', 'And the baby pictures are right at the back.'],
      ['her', night, 'That bright one that went over last night was the Space Station.', 'There are people in that dot.', 'I waved.', 'They’re doing nearly twenty-eight thousand kilometres an hour.', 'So I waved quickly. *'],
      ['her', night, 'You said ten more minutes.', 'It’s been ten minutes.', 'It’s been an hour and a half.', '…Ten more minutes?', 'Ten more minutes. Budge up. *'],
      ['him', function (s) { return !s.day && !s.polar && s.hour < 9 && s.sunAlt > -12; }, 'The birds have started.', 'That’s the end, then.', 'There’s still twenty minutes of dark in the west.', '…You’re going to chase it, aren’t you?', 'I’ve already got my shoes on. *'],
      // Seasons and latitudes
      ['him', fireside, 'A fire’s just sunlight coming back out, you know. The tree saved it.', 'How old’s this one?', 'Forty rings. So that’s forty summers.', 'Forty summers, keeping us warm.', '…I was going to say chemical potential energy.', 'I know you were. *'],
      ['her', fireside, 'Not too hot, not too cold. We’re in the habitable zone.', 'You mean the distance from the fire.', 'Any closer and your boots melt.', 'That was one boot. *'],
      ['her', function (s) { return far(s) < 6; }, 'From the equator you can see every star there is, if you wait a year.', 'Everyone else gets the edited version.', 'I packed for a weekend.', '…So, a year. *'],
      ['him', function (s) { return s.dark && far(s) > 80; }, 'Hardly anything rises up here, and hardly anything sets. They just go round and round. ^', 'All night?', 'All winter.', 'That’s either very peaceful or very annoying.', 'Depends how long you’ve been here. *'],
      ['him', polarNight, function (s) { return 'The Sun isn’t coming back until ' + s.polarEnd + '.'; }, 'You’re smiling.', 'It’s one very, very long observing run.', 'And when are you planning to sleep?', function (s) { return s.polarEnd + '. *'; }],
      ['her', function (s) { return s.polar === 'night' && s.dark && s.hour > 5 && s.hour < 12; }, 'Is it morning yet?', 'It’s been morning for hours.', 'It’s pitch dark!', 'It’s a very subtle morning. *'],
      ['her', polarDay, function (s) { return 'You do know it won’t get dark here until ' + s.polarEnd + '?'; }, 'I know that now.', 'You brought three telescopes.', 'I’ve had some excellent views of the Sun. With a filter. *'],
      ['him', polarDay, 'I’ve worked it out. The Sun isn’t setting. It’s circling.', 'Like a shark.', '…I was calmer before you said that. *'],
      ['her', function (s) { return s.dark && far(s) > 60 && far(s) < 76; }, 'Come on, Sun. One little eruption. I want an aurora. ^', 'You’re asking it to throw a billion tonnes of plasma at us.', 'Nicely. *'],
      ['him', function (s) { return !s.day && s.midnight > -17 && s.sunAlt < -6 && s.sunAlt > -12; }, 'It never gets properly dark here this time of year.', 'It’s beautiful.', 'It’s nautical twilight.', 'You say that like it’s a medical condition. *'],
      ['her', function (s) { return s.temp < 12 && s.lat > 0 && s.sunLongitude > 271 && s.sunLongitude < 298; }, 'It’s freezing, and we’re nearly at our closest to the Sun all year.', 'Five million kilometres closer than in July.', 'It doesn’t feel like it’s making an effort.', 'It’s the angle. It’s always the angle. *'],
      ['him', function (s) { return s.sunLongitude > 271 && s.sunLongitude < 298; }, 'The horoscopes say the Sun’s in Capricorn. It’s in Sagittarius.', 'So they’re out of date.', 'By about two thousand years. The sky moved, and nobody told the newspapers.', 'So I’ve been reading the wrong one?', 'You’ve been reading them?', '…For research. *'],
      // By day
      ['him', day, 'There’s a perfectly good sky up there and I can’t see any of it. ^', 'You can see the Sun.', 'It’s just standing in front of everything.', 'It’s keeping you alive.', 'It could do that a bit further to the left. *'],
      ['him', hidden, function (s) { var name = hidden(s); return name + (/s$/.test(name) ? ' is' : '’s') + ' up, you know. ' + s.above(name).replace('in the', 'In the') + '. Right behind all that blue. >'; }, 'You’re pointing at nothing.', function (s) { return 'I’m pointing at ' + hidden(s) + '. >'; }, 'You look like a man hailing a taxi. *'],
      ['him', day, 'Per cubic metre, the middle of the Sun makes about as much heat as a compost heap.', 'That can’t be right.', 'It’s just a very, very big compost heap.', 'So litre for litre, I’m beating the Sun.', 'About five times over.', 'I’m having that printed on a mug. *'],
      ['him', sees('Sun'), 'That’ll be a white dwarf one day, you know. >', 'The Sun? When?', 'Seven or eight billion years.', 'And you’ve already got that look on your face.', 'I’m just saying. It’s going to be lovely. *'],
      ['him', day, 'We found helium in the Sun before anyone found it on Earth.', '1868. There was an eclipse, and they were watching it from Guntur.', 'It took another twenty-seven years to find any down here.', 'And now we put it in balloons.', 'We really should be more impressed at birthday parties. *'],
      ['him', day, 'There’s a sundial in Jaipur so big that you can watch the shadow move.', 'How fast does it go?', 'About a hand’s width a minute.', 'And how long did you stand there?', '…About two metres. *'],
      ['him', function (s) { return s.sunAlt > 8 && s.sunAlt < 80; }, function (s) { return 'Your shadow should be ' + (1 / Math.tan(s.sunAlt * Math.PI / 180)).toFixed(1) + ' times your height right now.'; }, 'Did you measure my shadow?', function (s) { return 'I worked it out. The Sun’s ' + Math.round(s.sunAlt) + '° up.'; }, 'A normal person would just say “nice weather”.', function (s) { return 'It’s nice weather. One over the tangent of ' + Math.round(s.sunAlt) + '. *'; }],
      ['him', day, 'The Sun’s light peaks in green, and nobody ever believes me.', 'So why doesn’t it look green?', 'Because it sends all the other colours as well.', 'So green’s its favourite, and it’s just being polite.', '…I’m teaching it like that from now on. *'],
      ['him', day, 'The Sun’s four hundred times wider than the Moon, and four hundred times further away.', 'So they look exactly the same size.', 'It’s a complete coincidence. And it won’t last. The Moon’s drifting off.', 'So we’re here for the bit where it works.', 'Right place, right time.'],
      ['him', function (s) { return s.time < Date.UTC(2027, 7, 2); }, 'There’s a total eclipse in August 2027. Over six minutes of it, if you’re in Egypt.', 'You’ve been talking about that for years.', 'I’ve booked.', 'You’ve booked?', 'Two seats. You’d have sulked. *'],
      ['him', day, 'One sunspot can be bigger than the whole Earth.', 'And it only looks dark because everything round it’s brighter.', 'On its own at night, it’d be about as bright as the full Moon.', 'I’m telling that to every student who thinks they’re the slow one.'],
      ['him', day, 'The surface of the Sun’s boiling. Every bubble’s bigger than Maharashtra.', 'How long does a bubble last?', 'About ten minutes.', 'So it’s a four-and-a-half-billion-year-old kettle.', 'And still no tea. *'],
      ['him', sees('Sun'), 'The Sun’s surface is about 5,500 degrees. The thin stuff above it’s over a million.', 'So it gets hotter as you walk away from the fire?', 'And after eighty years, nobody can fully explain it.', 'It’s the nearest star we’ve got!', 'I know! It’s right there! >*'],
      ['him', function (s) { return s.day && s.hour < 11 && !s.polar; }, 'I’ve just had breakfast. Or dinner. I’ve lost the thread.', 'Observers call it night lunch.', 'That’s the one at midnight.', 'So what’s the one at seven in the morning?', 'Regret. *'],
      ['her', day, 'You know my telescope’s working right now.', 'Don’t.', 'Broad daylight. Straight through the clouds. In the rain, if it likes.', 'Please don’t.', 'How’s yours?', '…It’s resting. *'],
      ['her', day, 'If the Sun went out, we wouldn’t know for eight minutes.', 'Eight minutes and twenty seconds.', 'What would you do with them?', 'Nothing. I wouldn’t know.', 'You’d spend them correcting me about the twenty seconds. *'],
      ['her', day, 'This sunlight spent thousands of years getting out of the Sun, and then eight minutes getting here.', 'It keeps bumping into things on the way out.', 'That’s me leaving a party.', 'You once said goodbye to the same dog three times.', 'He was upset! *'],
      ['her', day, 'A little girl asked me why the sky’s blue. ^', 'And you said blue light scatters more.', 'And she said, “Then why isn’t it violet?”', '…What did you say?', 'I asked if she was looking for a PhD position. *'],
      ['her', function (s) { return s.minutesLeft > 5 && s.minutesLeft < 150; }, function (s) { return roughly(s.minutesLeft) + ' till sunset.'; }, 'I know.', 'You’ve set an alarm, haven’t you?', 'Three.', 'What are the other two for?', 'Nautical twilight and astronomical twilight. *'],
      ['her', sees('Sun'), 'The Sun isn’t yellow, you know. It’s white. >', 'Every child in the world draws it yellow.', 'Every child draws it with a smile, too.', 'That part I can’t rule out. *'],
      ['her', day, 'The Sun’s humming, you know. One note every five minutes.', 'How far down is that on the guitar?', 'Nearly fifteen octaves below the bottom string.', 'Could you play it?', 'I’d need a guitar seventeen kilometres long.', 'We’d never get it in the car. *'],
      ['her', day, 'If you photograph the Sun at the same time every day for a year, it draws a figure of eight.', 'That’s the tilt and the orbit together.', 'The astronomy isn’t the hard part.', 'It’s being anywhere at the same time every day. *'],
      ['her', sees('Sun'), 'Every second, the Sun turns four million tonnes of itself into light. >', 'And it’s done that for four and a half billion years.', 'And it’s never mentioned it once.', 'You mentioned it when you gave up sugar for a day.', 'It was a very long day. *'],
      ['her', day, 'No two people ever see the same rainbow.', 'Different drops, different eyes. Always at forty-two degrees.', 'So every one I’ve ever seen was just for me.', 'Technically, yes.', 'You could’ve stopped before “technically”. *'],
      ['her', function (s) { return s.day && s.temp > 18; }, 'Shade’s just a very small night.', 'That’s… actually correct.', 'The real one’s the same thing. It’s only the Earth’s shadow.', 'So I do all my best work in the shade.', 'Under the biggest parasol there is. *']
    ],
    // Physics and astronomy, day or night
    physics: [
      // Her pulsars and his white dwarfs
      ['her', null, 'A sugar cube of neutron star weighs about as much as every person on Earth.', 'All of us? In one cube?', 'All of us.', '…Just milk for me, thanks. *'],
      ['her', null, 'When a pulsar gets old, it slows down. Then sometimes it finds a partner and spins right back up.', 'By stealing the partner’s gas.', 'We call it recycling.', 'And what’s left of the partner?', '…A white dwarf.', 'So that’s who’s been eating my white dwarfs. *'],
      ['him', null, 'Some of my white dwarfs are so light that the Universe isn’t old enough to have made them.', 'But there they are.', 'A star can’t get that small on its own. It needs a partner to take the outside off.', 'So every one of them had help.', 'Every single one.', 'That’s the nicest thing you’ve ever said about mass transfer. *'],
      ['her', null, 'There’s a pulsar that does 84 beats a minute. You could walk in time to it.', 'How steady is it?', 'Millions of years, and it’s never sped up for the chorus.', 'You speed up for the chorus.', 'That’s not an error. That’s feeling. *'],
      ['him', null, 'What’s the fastest pulsar you’ve got?', '716 turns a second. The size of a city, spinning faster than a blender.', 'And what note’s that?', 'Somewhere between F and F sharp.', 'So it’s out of tune.', 'You go and tell it. *'],
      ['her', null, 'I can tell you when this pulsar’s going to tick, a year from now, to a millionth of a second.', 'That’s better than the trains.', 'It’s better than you.', 'The pulsar doesn’t have to find parking. *'],
      ['her', null, 'The first pulsar they ever found got the nickname LGM-1.', 'Little Green Men.', 'As a joke. Mostly.', 'And what was it really?', 'A dead star the size of a city, ticking. Which is somehow stranger. *'],
      ['him', null, 'The first planets anyone found around another star were going round a dead one.', 'A pulsar! One of mine!', 'Nobody had thought of looking there.', 'That’s always where my keys are, too. *'],
      ['her', null, 'We’re using pulsars as clocks, to feel gravitational waves go past.', 'How long does one wave take?', 'Ten years. Maybe twenty.', 'One wave?', 'And you get bored waiting for the kettle. *'],
      ['her', null, 'How much would a teaspoon of your white dwarf weigh?', 'About five tonnes.', 'So, an elephant.', 'A very calm elephant. *'],
      ['him', null, 'Do you know what holds up a white dwarf? Electrons refusing to share.', 'That’s it?', 'No fuel, no fire. Just billions of years of personal space.', 'I’ve seen you do that with a blanket. *'],
      ['her', null, 'Explain your job to my mother in one sentence.', 'I look for dead stars that are slowly turning into crystal.', 'Like diamonds?', 'A bit. Carbon and oxygen, about the size of the Earth.', 'She’s going to ask why you’re still renting. *'],
      ['her', null, 'You found five thousand pairs of stars that nobody had ever catalogued.', 'Five thousand and ninety-nine.', 'And where are your keys?', '…Keys don’t show up in the ultraviolet. *'],
      ['her', null, 'You used a radio telescope once.', 'One project. It was the VLA.', 'And how was it?', '…It was wonderful. There was silicon all round a dying star.', 'I’m not going to say anything.', 'You’re saying it with your face. *'],
      ['him', null, 'My black hole only wakes up every few years.', 'And you just wait by the phone.', 'I’ve got alerts set up.', 'That’s waiting by the phone. *'],
      ['him', null, 'One star’s easy. Two stars are complicated.', 'And three?', 'Three’s chaos. Usually one of them gets thrown out.', 'So it’s a flatshare. *'],
      ['him', null, 'So one star swells up, swallows the other one, and they spiral in together.', 'And what do you call that?', 'A common envelope.', 'I’d call it a red flag. *'],
      // Black holes
      ['her', null, 'How small would I have to squash this samosa to make a black hole?', 'Trillions of times smaller than a proton.', 'And then what?', 'It’d evaporate instantly. With the energy of two megatons.', '…I’ll just eat it.', 'Halves? *'],
      ['him', null, 'If you fell into a small black hole, you’d be stretched into one long thin strand.', 'And you serious people decided to call that…', '…Spaghettification.', 'With a straight face.', 'It’s in the exam. *'],
      ['her', null, 'What’d happen if I fell into a really big black hole?', 'You’d cross the edge without noticing a thing.', 'That’s quite nice.', 'And then you could never tell anyone.', 'That’s the worst part. *'],
      ['her', null, 'Want to hear two black holes collide?', 'Go on.', '…Whoop.', 'That’s it?', 'A fifth of a second. It took over a billion years to get here.', 'Do it again. *'],
      ['her', null, 'There’s a black hole in Perseus humming a B flat. Fifty-seven octaves below middle C.', 'That’s a bit low for me.', 'Each wave takes about ten million years.', 'And people complain about your solos. *'],
      // Radio against everything else
      ['her', null, 'A hydrogen atom waits about ten million years, flips over, and sends out one tiny radio wave.', 'And you build a dish the size of a building to catch it.', 'I’d feel terrible if nobody did. *'],
      ['him', null, 'How much energy does a radio telescope actually catch?', 'Sagan said all of them together, ever, had caught less than one snowflake hitting the ground.', 'Ever?', 'And we got pulsars, quasars and the Big Bang out of it.', 'Best use of a snowflake I’ve ever heard. *'],
      ['her', null, 'They had a mystery radio signal at Parkes for years. It mostly turned up around lunchtime.', '…Was it the microwave?', 'It was the microwave.', 'How long did that take them?', 'Seventeen years. *'],
      ['her', null, 'Best note anyone ever wrote on a chart? 1977. They circled the signal in red and wrote “Wow!”', 'Did it ever come back?', 'Never. Seventy-two seconds, once.', 'That’s the shortest peer review in history. And the nicest. *'],
      ['her', null, 'If your eyes worked in radio, you’d hardly see any stars.', 'So what would I see?', 'Dead ones. And black holes in other galaxies.', 'So your sky’s basically a ghost story.', 'With a really good beat. *'],
      ['her', null, 'My telescope could pick up a mobile phone on Mars.', 'Could it pick up mine?', 'From the car park. It did. That’s why I ran out shouting.', 'I did wonder about that. *'],
      ['him', null, 'About one percent of the fuzz on an old TV was left over from the Big Bang.', 'So my grandmother was hitting the Big Bang with her slipper.', 'Did it help?', 'Sometimes! *'],
      ['him', null, 'When they first picked up the afterglow of the Big Bang, they blamed the pigeons.', 'What pigeons?', 'The ones living in the antenna. They cleaned it all out, and the hiss was still there.', 'So it was either pigeons or the beginning of time.', 'Always rule out the pigeons first. *'],
      // Relativity and other everyday physics
      ['her', null, 'You’re late.', 'In my frame of reference I’m exactly on time.', 'The food was in my frame of reference.', '…Is there any left in yours? *'],
      ['him', null, 'We’re doing 370 kilometres a second right now, compared with the oldest light there is.', 'And you were still twenty minutes late.', '…I was going the other way. *'],
      ['him', null, 'Time runs a tiny bit faster upstairs, you know.', 'So my neighbour on the tenth floor’s ageing faster than me?', 'About a millionth of a second every ten years.', 'Good. He plays the drums. *'],
      ['him', null, 'Without Einstein, the map on your phone would drift ten kilometres a day.', 'We drifted ten kilometres yesterday.', 'That wasn’t relativity.', 'No. That was you saying “I know a short cut”. *'],
      ['him', null, 'I’ve never actually seen you as you are. Only as you were, five nanoseconds ago.', 'And how was I?', 'Younger.', 'Charming. *'],
      ['her', null, 'How much sugar?', 'One and a half barn-megaparsecs.', '…That’s a teaspoon, isn’t it?', 'A ridiculously small area times a ridiculously large distance.', 'How long have you been waiting to say that?', 'Since my first year. *'],
      ['her', null, 'How big’s an erg? In real life.', 'About one mosquito, flying.', 'And a supernova?', 'A one with fifty-one noughts after it. Of those.', 'That’s the worst camping trip I can imagine. *'],
      ['her', null, 'Why do the tea leaves always end up in the middle?', 'Einstein wrote a paper about that. 1926.', 'About tea?', 'About rivers. But he started with the tea.', 'So I’m not procrastinating. I’m following Einstein. *'],
      ['him', null, 'An electron in an atom’s a bit like your guitar string. Only certain notes fit.', 'That’s actually lovely.', 'That’s the first lecture.', 'What happens in the second one?', 'They stop smiling. *'],
      ['him', null, 'Every fret on that guitar’s the twelfth root of two.', 'I’ve never once thought about that while I was playing.', 'I’ve never once not. *'],
      ['him', null, 'In 1991 one single particle hit the air as hard as a cricket ball.', 'One particle?', 'They called it the Oh-My-God particle.', 'Who bowled it?', 'Nobody knows. It’s still with the third umpire. *'],
      ['her', null, 'Sixty billion neutrinos just went through your thumbnail.', 'And another sixty billion.', 'And not one of them stopped to say hello.', 'There’s about a one in four chance that one will. Once, in your whole life.', 'I hope I’m in. *'],
      ['him', null, 'The day’s getting longer. About two milliseconds every century.', 'I’ve felt every one of them on a Monday.', 'It’s the Moon. The tides are slowing us down.', 'So I can blame the Moon for Mondays.', 'A bit, yes. *'],
      // Stars, planets and distances
      ['her', null, 'From Alpha Centauri, the Sun’s just one extra star in Cassiopeia.', 'A nice bright one, though.', 'I like to think somebody’s out there pointing at us.', 'And somebody next to them’s saying, “It isn’t even a binary.” *'],
      ['him', null, 'Hold up your thumb. Shut one eye, then the other. See it jump?', 'Parallax.', 'That’s how we measure how far away the stars are.', 'So the whole map of the galaxy started with somebody winking. *'],
      ['him', null, 'If the Sun was a football, the Earth would be a mustard seed, twenty-four metres away.', 'And the next star?', 'Another football. Six thousand kilometres away.', 'What’s in between?', 'Pretty much nothing.', 'That’s the worst football match I’ve ever heard of. *'],
      ['him', null, 'When two galaxies collide, the stars almost never hit each other.', 'Hundreds of billions of stars, and nobody bumps into anybody?', 'There’s just that much room.', 'And I can’t get off the train at Dadar without losing a button. *'],
      ['her', null, 'The smallest stars burn so slowly that not one of them has ever died.', 'The Universe isn’t old enough yet.', 'There’s a little red star out there that’s been going since nearly the beginning.', 'And it hasn’t even reached middle age.', 'I want its doctor. *'],
      ['him', null, 'Blue stars are the hot ones. Red stars are the cool ones.', 'So every tap in the world’s wrong.', 'Every single one.', 'Has anybody told the plumbers?', 'I’ve started with ours. He was very patient with me. *'],
      ['him', null, 'We can find a planet from a star dimming by one part in ten thousand.', 'And you didn’t notice I’d cut my hair.', '…Did you?', 'In March.', 'It’s a long-period variation. *'],
      ['her', null, 'There’s a planet where it rains glass. Sideways.', 'At several thousand kilometres an hour.', 'And you complained about the drizzle.', 'It was going sideways! *'],
      ['him', null, 'There are planets with two suns. You’d have two shadows.', 'And two sunsets?', 'Every evening.', 'I’d never get you indoors. *'],
      ['him', null, 'There are more trees on Earth than stars in the Milky Way.', 'No.', 'Three trillion trees. A few hundred billion stars.', 'So you’re studying the smaller sample.', 'Trees don’t explode. *'],
      ['her', null, 'The iron in your blood was made in a star that blew up.', 'Several, probably.', 'So you’re descended from a series of explosions.', 'You’ve seen my desk. *'],
      ['her', null, 'A lot of the gold on Earth probably came from neutron stars crashing together.', 'That’d make a good advert for a jeweller.', '“Two dead stars, one terrible accident.”', '“Free engraving.” *'],
      ['him', null, 'About fifty tonnes of space dust lands on the Earth every day.', 'That explains the tent.', 'That’s crumbs.', 'You can’t rule it out. *'],
      ['him', null, 'Voyager 1’s about a light-day away now. Say hello, and it’s two days before you hear back.', 'That’s faster than you answer messages.', 'It gets fewer messages.', 'It’s got a better excuse. *'],
      ['her', null, 'There’s a slide guitar on Voyager. Blind Willie Johnson.', 'And Kesarbai Kerkar, singing Bhairavi.', 'Somebody sat down and chose what to play to the whole galaxy.', 'What would you have sent?', 'Something with an easy chorus. In case they want to join in. *'],
      ['him', null, function (s) { return 'Our old TV signals are still going out there. ' + Math.floor(s.year - 1983.48) + ' light-years away, it’s 1983.'; }, 'India’s winning the World Cup!', 'Nobody tell them how it ends. *'],
      ['her', null, 'Are you still upset about Pluto?', 'It’s got five moons and a heart. An actual heart, on the front.', 'So that’s a yes.', 'I’m completely over it.', 'You’re wearing the badge. *'],
      // The Universe
      ['him', null, 'The Universe made stars fastest about ten billion years ago. They call it cosmic noon.', 'So what time is it now?', 'Late afternoon, I suppose.', 'That’s the best light, though.'],
      ['her', null, 'Every distant galaxy’s moving away from us.', 'From everyone. It looks the same wherever you stand.', 'So it isn’t something we said.', 'It isn’t something we said. *'],
      ['him', null, 'There are two ways to measure how fast the Universe is expanding, and they don’t agree.', 'How far apart are they?', 'About eight percent.', 'That’s not a crisis. That’s splitting a restaurant bill.', 'People have stopped speaking over both. *'],
      ['him', null, 'Everything we’ve ever seen is about five percent of the Universe.', 'Five percent. After four hundred years of telescopes.', '…With grace marks, we could still scrape a pass. *'],
      ['her', null, 'Dark matter holds the whole galaxy together, and nobody’s ever seen it.', 'Or caught any. Or worked out what it is.', 'So somebody’s doing all the work, and nobody knows their name.', 'Dark matter’s whoever books the meeting rooms. *'],
      ['him', null, 'There were two big ideas for dark matter. WIMPs and MACHOs.', 'Somebody enjoyed that.', 'They’ve ruled out most of the MACHOs.', 'And the WIMPs?', 'Still hiding. *'],
      ['him', null, 'The man who named the Big Bang didn’t believe in it.', 'Hoyle. On the radio, in 1949.', 'And the name stuck.', 'So the biggest thing that ever happened was named by somebody arguing against it.', 'That’s basically peer review. *'],
      ['him', null, 'We call it the distance ladder. Every step depends on the one below.', 'And every step’s got an error bar.', 'And the whole Universe is at the top.', 'Health and safety would never allow it. *'],
      ['her', null, 'Gravity bends light, so one galaxy can be a lens for the one behind it.', 'So the thing in the way is the reason you can see it.', 'That’s never once worked with you at a concert. *'],
      ['him', null, 'Fermi was having lunch one day, and he suddenly said, “Where is everybody?”', 'The aliens or the waiters?', 'It’s been a paradox ever since. *'],
      // How astronomers talk
      ['him', null, 'We need a name for the new survey.', 'SAMOSA.', 'You can’t just… what would it even stand for?', 'Survey of Accreting, Magnetic or Otherwise Strange Astrophysics.', '…That’s annoyingly good.', 'And nobody would ever miss a meeting. *'],
      ['him', null, 'There’s the Very Large Telescope. Then the Extremely Large Telescope.', 'Didn’t they want an Overwhelmingly Large one?', 'A hundred metres across. It got cancelled.', 'Too overwhelming?', 'For the accountants, yes. *'],
      ['her', null, 'I told a chemist that we call oxygen a metal.', 'You didn’t.', 'And carbon. And neon.', 'What did she do?', 'She put down her fork, very slowly. *'],
      ['him', null, 'Planetary nebulae have nothing to do with planets. It’s been over two hundred years.', 'Why doesn’t somebody fix it?', 'It’s like calling your neighbour the wrong name. After a while it’s too late.', 'That’s true. You still call yours Suresh.', '…His name isn’t Suresh? *'],
      ['her', null, 'Go on, then, optical person. Why do brighter stars get smaller numbers?', 'A Greek astronomer called the bright ones “first class”. Two thousand years ago.', 'And nobody’s ever fixed it.', 'We made it logarithmic.', 'You made it worse. *'],
      ['her', null, 'Uranus was nearly called George, you know.', 'After the king. Herschel was very keen.', 'Mercury, Venus, Earth, Mars, Jupiter, Saturn, George.', '…Honestly, it would’ve saved a lot of trouble. *'],
      // People who looked up before us
      ['him', null, 'Raman worked out why the sea’s blue on a ship. Chandrasekhar did the white dwarf limit on a ship.', 'Weren’t they related?', 'Uncle and nephew. And the nephew was nineteen.', 'What is it with that family and boats?', 'I’ve looked up the ferry times. *'],
      ['him', null, 'Cecilia Payne worked out what stars are made of. In her PhD thesis.', 'And they talked her into writing that it was “almost certainly not real”.', 'It was real.', 'It was most of the Universe.', 'I think about that every time I delete a sentence.'],
      ['him', null, 'Le Gentil sailed all the way to India to watch Venus cross the Sun.', 'And there was a war, so he was stuck at sea when it happened.', 'So he waited eight years for the next one.', 'And it was cloudy.', 'Then he went home, and they’d declared him dead.', '…Put the kettle on. *'],
      ['him', null, 'Bose’s paper got rejected, so he posted it to Einstein.', 'Just like that?', 'Einstein translated it himself and sent it in.', 'That’s one way to deal with Reviewer 2. *'],
      ['him', null, 'Aryabhata said the Earth spins, fifteen hundred years ago. He explained it with a boat.', 'How?', 'From a moving boat, the riverbank looks like it’s going backwards. Same with the stars.', 'That’s much better than yours. You used an orange.', 'You ate the orange. *'],
      ['him', null, 'Kepler once had to stop work and defend his mother in a witch trial.', 'Did he win?', 'It took six years, but yes.', 'And you couldn’t pick me up from the station. *'],
      ['him', null, 'Kepler had no money for a New Year’s present once, so he wrote a little book about snowflakes.', 'As the present?', 'About why they’ve all got six corners.', 'So that’s what I’m getting this year.', 'It’s only a draft. *'],
      ['him', null, 'Tycho Brahe lost part of his nose in a duel. Over maths, supposedly.', 'Who was right?', 'Nobody wrote it down.', 'So he lost his nose and didn’t even get a citation. *'],
      ['her', null, 'The Royal Society couldn’t afford to print Newton’s Principia. They’d spent the money on a book about fish.', 'Was it a good book about fish?', 'Nobody bought it. They paid Halley his wages in leftover copies.', 'In fish books?', 'And we complain about our stipends. *'],
      ['him', null, 'Galileo saw Neptune in 1612. He drew it and everything.', 'That’s two hundred years before anyone discovered it!', 'He thought it was just another star.', 'So he had a whole planet in his notes and never noticed.', 'This is why I’m scared of my old notebooks. *'],
      ['him', null, 'They kept one of Galileo’s fingers. It’s in a museum in Florence.', 'Which finger?', 'The middle one.', 'Good for him. *'],
      ['him', null, 'A physicist once made his cat a co-author.', 'Why?', 'He’d typed “we” all the way through, and he was on his own.', 'Did the cat ever publish again?', 'Once. In French. *'],
      ['her', null, 'There’s a lab in Brisbane that’s been watching tar drip since 1927.', 'How often does it drip?', 'About once in ten years. One time they missed it, because somebody went for a drink.', 'That’s observing. That’s exactly what observing’s like. *']
    ],
    // Everything else: tea, the dog, teaching, papers and people
    life: [
      // The dog
      ['him', day, 'He’s run about two kilometres, and his displacement’s zero.', 'I’ve had whole years like that. *'],
      ['her', day, 'He catches them every single time. Look at that.', 'That’s projectile motion. He’s solving it in half a second.', 'You needed a whole whiteboard.', 'I included air resistance. *'],
      ['him', day, 'He’s brought back the same ball nineteen times.', 'That’s better than most papers.', 'And he hasn’t once asked to be first author. *'],
      ['her', day, 'He only has to look at you, and you stop working.', 'He had something in his ear.', 'For twenty minutes?', 'It’s a very deep ear. *'],
      ['him', night, 'Is he asleep?', 'He’s asleep and awake until somebody opens the biscuits.', 'That’s not a measurement. That’s a bribe. *'],
      ['her', night, 'He’s dreaming.', 'How can you tell?', 'His feet are running.', 'What’s he chasing?', 'Same ball, probably. *'],
      ['him', null, 'A mathematician timed his dog fetching a ball out of a lake. It took the quickest route nearly every time.', 'So dogs can do calculus.', 'Ours won’t show his working. *'],
      ['him', null, 'Let’s assume the dog’s a sphere.', 'After last night’s dinner, that’s not an assumption. *'],
      ['her', null, 'There were six biscuits. Now there are four.', 'Did you see anything?', 'No. I’m inferring it from the missing mass.', 'So, dark matter.', 'It’s got crumbs on its nose. *'],
      // Camp
      ['her', null, 'Where did we park?', 'I know exactly how fast we were going.', 'That’s not funny. I’ve got the heavy bag.', 'It’s a little bit funny.', '…It’s a little bit funny. *'],
      ['her', null, 'Your tea’s gone cold.', 'It hasn’t gone cold. It’s reached equilibrium.', 'So have I. Make another one. *'],
      ['her', null, 'I tidied the tent.', 'You lowered its entropy! Which means it went up somewhere else.', 'It did. In my back. *'],
      ['her', null, 'Is the tent level?', 'To first order.', 'I woke up outside it.', '…There were some higher-order terms. *'],
      ['her', null, 'How long for the rice?', 'Order of ten minutes.', 'Is that ten or a hundred?', '…Yes. *'],
      ['her', null, 'Is the kettle on?', 'It launched late and it’s over budget, but it’s on.', 'This is why we named it after a space telescope. *'],
      ['him', null, 'Studies show that people who drink tea are happier.', 'Which studies?', 'This one.', 'What’s the sample size?', 'Two. *'],
      ['her', null, 'Was it a nice dinner?', 'It was consistent with a nice dinner.', 'You can just say yes.', 'I’d want to go again first. *'],
      ['her', null, 'You paused the film.', 'The Moon was upside down.', 'It was a love scene.', 'In the wrong hemisphere. *'],
      ['her', null, 'What do you do when it’s cloudy?', 'I work on the data from when it was clear.', 'And how much have you got left?', 'I could do with a six-year monsoon. *'],
      // Why they do it
      ['her', null, 'My aunt bought me a star once. It came with a certificate.', 'That’s not… no. That’s lovely.', 'You can say it.', 'It isn’t official.', 'I know it isn’t.', '…Have you got the coordinates? I’ll find it for you.'],
      ['him', null, 'A little kid asked me what’s at the edge of the Universe.', 'What did you say?', 'I asked her what she thought.', 'And?', '“A gift shop.” *'],
      ['him', null, 'People always say all this makes them feel small.', 'Does it make you feel small?', 'No. It makes me feel invited.', '…That was nearly a poem.', 'Don’t tell the department. *'],
      ['her', null, 'If we ever met aliens, what’d you ask first?', 'What they use for units.', 'Not “where are you from”?', 'You can’t understand the answer without the units.', '…I hate that you’re right. *'],
      ['her', null, 'Would you go to space, if somebody offered?', 'You can’t boil a proper kettle up there. The bubbles don’t rise.', 'That’s your only objection?', 'It’s a big one.', 'Fine. I’ll stay and have tea, then.'],
      ['her', null, 'If you could stand next to one thing out there, what would it be?', 'A white dwarf.', 'You’d be crushed. It’s a hundred thousand times our gravity.', 'Happily, though. *'],
      ['her', null, 'What’s your favourite star?', 'You can’t ask me that. They can hear you.', 'Mine’s the Sun.', 'That’s such a safe answer.', 'It’s the only one that’s ever dried my washing. *'],
      ['her', null, 'The first thing I ever found with a telescope was the Moon.', 'Everyone starts with the Moon.', 'Then I knocked the tripod and lost it.', 'You lost the Moon?', 'For ten minutes! It’s harder than you’d think! *'],
      ['her', null, 'Do you think the Universe knows we’re here?', 'We’re made of it. So a bit of it does.', '…Which bit?', 'This bit. The bit with the tea. *'],
      ['her', null, 'Why do you do this, really?', 'It’s all just up there, every night, for free. Somebody ought to look.', 'We’re looking.', 'Exactly. So that’s covered.'],
      // Teaching, papers and conferences
      ['him', null, 'I’m teaching time dilation at nine in the morning.', 'How’s that going?', 'For me it’s fifty minutes. For them it’s about four hours.', 'So it’s a live demonstration. *'],
      ['him', null, 'I showed them the Andromeda Galaxy.', 'What did they say?', '“Is this in the exam?”', '…Is it?', 'It is now. *'],
      ['her', null, 'Somebody in class asked the question that everyone was scared to ask.', 'What happened?', 'Thirty people breathed out.', 'Give that one a medal.'],
      ['him', null, 'It’s a brilliant result. We’re within a factor of two.', 'That’s amazing!', '…Do we ever tell people why that’s amazing?', 'Let’s just never let an engineer hear us. *'],
      ['him', null, 'The code ran first time.', 'Oh no.', 'I know. I’ve been staring at it for an hour.', 'What did you get?', 'A star with a mass of minus four. *'],
      ['him', null, 'I worked out the size of that star. It’s bigger than the galaxy.', 'Did you mix up centimetres and kilometres?', 'I might have discovered something enormous.', 'You’ve discovered centimetres. *'],
      ['him', null, 'They gave me telescope time!', 'That’s brilliant! When?', 'July.', '…In the monsoon?', 'I’m choosing to focus on “they gave me”. *'],
      ['him', null, 'The referee says my paper needs “a few small changes”.', 'How many?', 'Thirty-one.', 'Are any of them small?', 'One’s a comma. *'],
      ['him', null, 'There’s a famous paper on writer’s block, and it’s completely blank.', 'What did the referee say?', '“The most concise manuscript I have ever seen.”', 'That’s the nicest thing a referee’s ever said to anyone. *'],
      ['her', null, 'You set an alarm to submit a paper?', 'The first one on the list gets read more. There are studies.', 'So how did it go?', 'I was second.', 'By how much?', '…One second. *'],
      ['her', null, 'I’m practising my talk. Pretend you’re the audience.', 'This is more of a comment than a question…', 'That’s very realistic. Stop. *'],
      ['him', null, 'Never ask somebody when they’ll finish their thesis.', 'What do you ask instead?', 'Whether they’ve eaten.'],
      ['him', null, 'Everyone at that conference seemed so sure of themselves.', 'I hid in the loo for the whole coffee break.', '…I was in the corridor, pretending to be on the phone.', 'We could’ve hidden together! *'],
      ['him', null, 'The deadline’s midnight, “anywhere on Earth”. That means the last time zone there is.', 'Who lives there?', 'Nobody. Two empty islands in the Pacific.', 'So it’s only ever midnight for…', '…Academics. *'],
      ['her', null, 'Somebody told me their new diet’s light-years ahead.', '…A light-year’s a distance.', 'I know.', 'Did you tell them?', 'It was a wedding. I went and stood in the garden for a minute. *']
    ]
  };

  // What they say when the visitor changes something. `s.flips` counts how often it has been changed in the last
  // minute. For a new latitude, `s.moved` is the distance in degrees, `s.north` its direction, and `s.crossed` is
  // true if it passed the equator.
  function flips(n) { return function (s) { return s.flips === n; }; }
  function manyFlips(s) { return s.flips > 5; }
  function asked(polar, theme) { return function (s) { return s.polar === polar && s.theme === theme; }; }
  var reactions = {
    // Night to day
    day: [
      ['him', null, 'Hey! I was that close.', 'To what?', 'I don’t know! That’s why I was looking! *'],
      ['her', null, '…Did somebody just switch the Sun on?', 'I had forty seconds left on that exposure.', 'It’s going to be a lovely bright one, then. *'],
      ['him', null, 'That light travelled for centuries to get here…', '…and you turned the Sun on just before it landed.', 'It won’t mind. It’s light. It hasn’t felt a second go by.'],
      ['her', null, 'Good morning! Apparently!', 'My body thinks it’s two o’clock at night.', 'Your body thinks that at lunch. *'],
      ['him', null, 'My eyes! I’d just got them properly dark.', 'Twenty minutes, he sat still for that. It was the quietest he’s ever been. *'],
      ['her', null, 'There goes the night.', 'It’s all still up there. You just can’t see it through this.', 'He says that every single morning. It’s quite sweet, actually.'],
      ['him', null, 'Right. Well. That’s bedtime.', 'You study stars. You can’t be scared of one.', 'I’m not scared. We just don’t get on. *'],
      ['her', null, 'Ooh, that’s warm. Can we keep this one?', 'Five minutes. Then I want my stars back.', 'It is a star.', '…My other stars. *'],
      ['him', null, 'I was just about to find something, you know.', 'You’d found a moth.', 'It was a very bright moth. *'],
      ['her', null, 'That’s a whole night gone in about a second.', 'And I still haven’t answered that email. *'],
      ['him', null, 'Okay. Sun’s up. Lens cap on.', 'He’s careful now. We lost a sock once.', 'It was a very small fire. *'],
      ['her', null, 'Morning! Anyone for breakfast?', 'We’ve only just had dinner.', 'Then we’re making excellent time. *'],
      ['him', null, 'All those stars, and you’ve picked the nearest one.', 'It’s the only one that does breakfast. *'],
      ['her', null, 'I can hear birds.', 'They’re as confused as we are. Listen to them.', 'That one’s just shouting “what?” *'],
      ['him', null, 'Who did that?', 'Don’t look at me. My telescope works in the daytime.', '…You’ve been waiting to say that.', 'All night. *']
    ],
    // Day to night
    night: [
      ['him', null, 'Oh, finally. Where’s my telescope?', 'You’re leaning on it. *'],
      ['her', null, 'And… lights out.', 'Nobody look at their phone. Nobody.', 'Twenty minutes, everyone. He means it. *'],
      ['him', null, 'Thank you! I’ve been waiting for this all day.', 'You slept through most of it.', 'I was waiting lying down. *'],
      ['her', null, 'Oh, look. There they all are. ^', 'They were there the whole time.', 'I know. It still gets me every single time.'],
      ['him', null, 'Right. Where did we leave off?', 'You were telling me about white dwarfs.', 'Was I?', 'You always were. *'],
      ['her', null, 'You just turned the Sun off. Like a bathroom light.', 'If I’d known it was that easy, I’d have done it years ago. *'],
      ['him', null, 'That’s the nicest thing anybody’s done for me all week.', 'I made you lunch.', '…The nicest astronomical thing. *'],
      ['her', null, 'That was quick. No sunset, no nothing.', 'No twilight! I’ve got a whole slide about twilight.', 'We know. It’s eleven slides. *'],
      ['him', null, 'Evening, everyone!', 'Listen to him. He’s only just woken up. *'],
      ['her', null, 'Give it ten minutes and you’ll see twice as much.', 'Twenty. Your eyes need twenty.', 'He’s right. It’s very annoying. *'],
      ['him', null, 'Somewhere on the other side of the world, they’ve just got their morning back.', 'Do you think they’ll want to swap?', 'They can’t have it. This one’s mine. *'],
      ['her', null, 'Shh. The dog’s going to bed.', 'He’s got the right idea.', 'He’s got the good blanket, that’s what he’s got. *'],
      ['him', null, 'The Earth normally needs half a day to do that.', 'It doesn’t usually have a button. *'],
      ['her', null, 'Here we go. Look how happy he is.', 'It’s dark! It’s properly dark!', 'I’ve seen people less excited at weddings. *'],
      ['him', null, 'Best seat in the house. ^', 'There isn’t a house.', 'That’s why it’s the best seat.']
    ],
    // The button, again and again
    often: [
      ['her', flips(3), 'On, off, on. Are you looking for something?', 'It’s an experiment. Let them finish.', 'So where’s the control group?', '…I think we’re the control group. *'],
      ['her', flips(3), 'Day, night, day. I’ve said good morning to him twice.', 'You meant it the first time. *'],
      ['him', flips(4), 'That’s two whole days gone in under a minute.', 'I’ve had Mondays longer than that. *'],
      ['him', flips(4), 'Do you mind? I’ve set this telescope up twice now.', 'He’s loving it, really. Look at his face. *'],
      ['her', flips(5), 'The poor Moon doesn’t know whether it’s coming or going.', 'It’s going. Nearly four centimetres a year. *'],
      ['her', flips(5), 'The birds have stopped asking.', 'The owl and the rooster are sharing a branch. They’ve got a lot to talk about. *'],
      ['her', manyFlips, 'The sunflowers have given up.', 'They’re just looking at the ground now.', 'Same, to be honest. *'],
      ['him', manyFlips, 'At this rate I’ll have finished that paper by lunchtime.', 'Which lunchtime? There’ve been four. *'],
      ['her', manyFlips, 'You want to see if we’ll run out of things to say, don’t you?', 'We teach. We can do fifty minutes without notes. *'],
      ['him', manyFlips, 'You’ve turned the Sun into a pulsar.', 'It’s a bit slow, but the timing’s coming along. *'],
      ['her', manyFlips, 'If anybody’s watching from another star, they’ll think this is a signal.', 'What does it say?', '“Hello. We’ve found the switch.” *'],
      ['her', manyFlips, 'Some people pop bubble wrap.', 'And some people spin a planet. Six trillion trillion kilos of it.', 'It does look very satisfying.'],
      ['him', manyFlips, 'I’ve had eleven breakfasts.', 'You had seconds at four of them. *'],
      ['her', manyFlips, 'I think I can see time.', 'What does it look like?', 'Tired. *']
    ],
    // The button was used where the Sun never rises or never sets
    stuck: [
      ['him', asked('night', 'light'), function (s) { return 'You can press it. It won’t help. The Sun’s not coming up until ' + s.polarEnd + '.'; }, 'So it isn’t the button.', 'It’s the planet. *'],
      ['her', asked('night', 'light'), 'Nothing? No Sun at all?', 'The Earth’s leaning over, and we’re round the back.', 'So we’re sitting in the shade of the whole world.', '…That’s actually rather lovely.'],
      ['her', asked('night', 'light'), 'Come on, Sun. Just a little bit.', function (s) { return s.polarEnd + '. It’s very firm about it.'; }, 'It’s worse than my landlord. *'],
      ['him', asked('night', 'light'), 'I’m afraid we’re out of daylight.', 'Is there a waiting list?', function (s) { return 'Until ' + s.polarEnd + '. *'; }],
      ['her', asked('night', 'dark'), 'It was already dark. You’ve made it dark twice.', 'I felt the difference. *'],
      ['him', asked('night', 'dark'), 'Night again. And by “again” I mean “still”.', 'He’s so happy. Look at him. *'],
      ['him', asked('day', 'dark'), 'You tried to give me a night. That’s really kind.', function (s) { return 'It isn’t going to get dark here until ' + s.polarEnd + '.'; }, 'It’s the thought that counts. *'],
      ['her', asked('day', 'dark'), function (s) { return 'No night up here. Not until ' + s.polarEnd + '.'; }, 'I’ve been wearing a blanket on my head.', 'He calls it the dome. *'],
      ['him', asked('day', 'dark'), 'It won’t set. It just goes round and round the edge.', 'Like a guest who’s got their coat on and won’t leave. *'],
      ['her', asked('day', 'dark'), 'I’m afraid that button’s only for decoration here.', 'I’ve pressed it nine times.', 'I know. I heard you. *'],
      ['him', asked('day', 'light'), 'It was day. You asked for day. It’s day.', 'Don’t overthink it. We’ll take the win. *'],
      ['her', asked('day', 'light'), 'More daylight! It’s the one thing we’re not short of.', 'We’re short of biscuits.', 'We weren’t this morning.', 'It’s been this morning for weeks. *']
    ],
    // The real sunrise or sunset, while the page is open
    dawn: [
      ['her', null, 'Oh, look, look! It’s coming up! ^', 'It isn’t, though. That’s us. We’re turning round to face it.', '…That’s so much better.'],
      ['her', null, 'That’s a real one, you know. Nobody pressed anything.', 'That light left the Sun eight minutes ago.', 'Worth getting up for.', 'We haven’t been to bed. *'],
      ['him', null, 'And that’s my shift over.', 'Go to bed. I’ll tell you if anything explodes.', 'Wake me if it’s a good one. *']
    ],
    dusk: [
      ['her', null, 'See the Sun, just touching the edge there? It’s already gone.', 'The air bends its light round the corner. We’re looking at a Sun that isn’t there.', 'And it’s still showing off. *'],
      ['him', null, 'A real sunset. No buttons.', 'Are you getting a bit emotional?', 'It’s about to get dark. Of course I’m emotional. *'],
      ['her', null, 'Don’t say anything for a minute. Just look. ^', '…', 'Okay. Now tell me about the atmosphere.', 'Thank you. So… *']
    ],
    // Up and down the slider, again and again
    wander: [
      ['her', null, 'North. South. North. Are we lost?', 'They’re looking around. Let them look around.', 'I’m just holding on to the tea, that’s all. *'],
      ['him', null, 'I’ve seen every season in the last minute.', 'Autumn hardly had time to take its coat off. *'],
      ['her', null, 'I’ve changed my coat six times.', 'The third one was nice.', 'Wasn’t it? I miss that one. *'],
      ['him', null, 'I’ve given up levelling the tripod.', 'It flinches now when he comes near it. *'],
      ['her', null, 'You’re looking for the perfect latitude, aren’t you?', 'There isn’t one. The sky’s good everywhere.', 'It’s the company, really.', '…And the tea. *']
    ],
    latitude: [
      ['him', function (s) { return s.moved > 40; }, function (s) { return 'That’s about ' + (Math.round(s.moved * 1.112) * 100).toLocaleString('en-US') + ' kilometres. With one finger.'; }, 'And you didn’t spill a drop.', 'I did, actually. *'],
      ['her', function (s) { return s.crossed; }, 'We just went over the equator! Did anyone feel a bump?', 'There isn’t a bump.', 'There should be a bump. *'],
      ['him', function (s) { return s.crossed; }, 'New hemisphere. All the seasons have swapped over.', 'And you’ve packed for the other one.', '…And I’ve packed for the other one. *'],
      ['him', function (s) { return Math.abs(s.lat - 19.1) < 3; }, 'This is Mumbai’s latitude. Same stars as home.', 'Same humidity, too.', 'I can almost hear the trains.'],
      ['him', function (s) { return Math.abs(s.lat - 32.8) < 2.5; }, 'There’s an observatory at this latitude, up in Ladakh. Four and a half thousand metres.', 'That’s a lot of stairs.', 'Unbelievable sky, though. Just not much air to go with it. *'],
      ['him', function (s) { return Math.abs(s.lat + 24.6) < 3; }, 'This is the Atacama’s latitude. Some of the best telescopes in the world are down here.', 'Why there?', 'It hardly ever rains.', 'You’d move there tomorrow.', 'I’d have moved there yesterday. *'],
      ['her', function (s) { return s.lat < -40 && s.lat > -50; }, 'Sailors call this the Roaring Forties.', 'I can hear why.', 'I’ve tied the tent to the telescope and the telescope to you. *'],
      ['her', function (s) { return s.lat <= -50 && s.lat > -60; }, 'First it’s the Roaring Forties, then the Furious Fifties, then the Screaming Sixties.', 'Who comes up with these?', 'Somebody with a very wet hat. *'],
      ['him', function (s) { return Math.abs(far(s) - 45) < 2; }, 'Halfway from the equator to the pole. Nearly.', 'Nearly?', 'The Earth bulges. The real halfway’s sixteen kilometres further on.', 'I’m not packing up again for sixteen kilometres. *'],
      ['him', function (s) { return Math.abs(far(s) - 23.4) < 1.6; }, 'The tropic moves, you know. About fifteen metres closer to the equator every year.', 'Where’s it going?', 'The Earth’s slowly standing up a bit straighter.', 'Good. My mother’s been telling it for years. *'],
      ['her', function (s) { return Math.abs(s.lat - 51.5) < 2; }, 'This is Greenwich’s latitude. Where somebody just… decided where east starts.', 'You’ve got to start somewhere.', 'They started next to the tea. *'],
      ['her', function (s) { return Math.abs(s.lat - 69.6) < 2; }, 'There’s a whole city up here. Tromsø. Nearly two months without a sunrise.', 'How do they cope?', 'Candles, coffee, and going outside to look at the aurora.', 'So, perfectly, then. *'],
      ['him', function (s) { return s.lat > 84; }, 'Every time zone in the world meets at the Pole. It can be any time you like.', 'What time would you like it to be?', 'Night.', 'I should’ve guessed. *'],
      ['her', function (s) { return s.lat < -84; }, 'They use New Zealand time at the South Pole, because that’s where the planes come from.', 'So is it today or tomorrow?', 'Yes. *'],
      ['him', function (s) { return s.lat > 66.5; }, 'Up here, magnetic north and true north don’t agree.', 'By how much?', 'It depends where you stand.', 'I know couples like that. *'],
      ['her', function (s) { return far(s) > 50 && s.season === 'Summer'; }, 'Summer, this far from the equator? Bedtime’s cancelled.', 'So’s astronomy.', 'Oh, your face. *'],
      ['him', function (s) { return far(s) > 45 && s.season === 'Winter' && !s.polar; }, 'Short days and really, really long nights. I could live here.', 'You’d forget what a vegetable looks like. *'],
      ['him', function (s) { return s.lat < -25; }, 'The Moon’s upside down from here.', 'Maybe it’s us.', '…It’s definitely us. *'],
      ['him', function (s) { return s.lat > 10 && s.north; }, 'One degree further north, and the Pole Star goes up by one degree. Every time.', 'That’s the only simple exchange rate in your life. *'],
      ['her', function (s) { return far(s) < 60; }, 'Ooh, new trees.', 'There’s a whole new bit of sky, and you’re looking at the trees?', 'The trees are closer. *'],
      ['her', null, 'Has everyone got their things?', 'I’ve got the telescope.', 'Has anyone got the dog? *'],
      ['him', null, 'Well, that’s my star chart ruined.', 'Turn it round a bit.', '…Oh, that’s annoying. That works. *'],
      ['him', function (s) { return s.lat > 80; }, 'We’re nearly at the North Pole. From here, almost every direction’s south.', 'So I can’t get lost?', 'You can get spectacularly lost. *'],
      ['her', function (s) { return s.lat > 66.5; }, 'This is the Arctic. I said somewhere warm.', 'I heard “somewhere with a view”.', 'Those don’t even sound alike. *'],
      ['him', function (s) { return s.lat < -70; }, 'Antarctica’s one of the best places on Earth for astronomy. Cold, dark, dry and empty.', 'You’ve just described your flat. *'],
      ['her', function (s) { return s.lat < -66.5; }, 'There aren’t any polar bears down here. They’re all at the other end.', 'So what have we got?', 'Penguins.', 'I can work with penguins. *'],
      ['him', function (s) { return far(s) < 6; }, 'You weigh about half a percent less on the equator, you know.', 'I’m having the second samosa, then. *'],
      ['her', function (s) { return far(s) < 6; }, 'The Sun just drops here. It’s day, it’s day, it’s day, and then… thud.', 'Twilight’s only about twenty minutes.', 'That’s not long enough to find the torch. *'],
      ['him', function (s) { return s.lat < -15 && s.lat > -60; }, 'Orion does a handstand down here.', 'Good for him. At his age. *'],
      ['her', function (s) { return s.lat < -26 && s.lat > -66; }, 'The midday Sun’s in the north down here. We’ve put the chairs on the wrong side.', 'I drew a diagram.', 'I know. I used it to light the stove. *'],
      ['him', function (s) { return !s.day && s.lat < -15; }, 'You can see things from down here that we never get at home.', 'Like what?', 'The Magellanic Clouds. Two whole galaxies, just sitting there.', 'And you waited till now to bring me? *'],
      ['her', snowy, 'Snow! I’ve got completely the wrong shoes.', 'I packed for this.', 'You packed lenses.', 'They’re very warm lenses. *'],
      ['him', function (s) { return s.temp > 23; }, 'I can feel my hands again.', 'How are they?', 'Grateful. *'],
      ['him', function (s) { return s.lat > 12 && s.lat < 80; }, function (s) { return 'The Pole Star’s ' + Math.round(s.lat) + '° up now. You moved it with one finger.'; }, 'It used to take sailors weeks to do that.', 'They had to steer. *'],
      ['her', function (s) { return !s.snow && far(s) < 60; }, 'Seat belts on, please.', 'There aren’t any.', 'Then hold on to something with a handle. *'],
      ['him', null, 'You moved us, not the stars. They haven’t noticed.', 'My tea noticed. *']
    ]
  };

  // What a conversation is about, by its name in the sky
  function topic(entry, state) {
    var about = entry[1] && entry[1].about;
    return typeof about === 'function' ? about(state) : about || '';
  }
  // What a line mentions lights up in the sky. Most things are called by their own name in LANDMARKS in sky.js; these are not.
  var ALSO = { 'Sun': /\bSun(?!-)\b|only one star out/, 'Moon': /\bMoon\b/, 'Polaris': /Polaris|Pole Star/, 'Sirius': /Sirius|Dog Star/, 'Little Dog': /Little Dog/,
    'Pleiades': /Pleiades|Seven Sisters/, 'Large Magellanic Cloud': /Magellanic/, 'Small Magellanic Cloud': /Magellanic/, 'Crab Nebula': /Crab/,
    'Milky Way': /Milky Way|inside the galaxy/, 'Galactic centre': /middle of the galaxy/ };
  var NAMED = ['Procyon', 'Algol', 'Betelgeuse', 'Orion', 'Andromeda', 'Vega', 'Antares', 'Aldebaran', 'Capella', 'Canopus', 'Southern Cross', 'Alpha Centauri',
    'Omega Centauri', 'Arcturus', 'Regulus', 'Spica', 'Libra', 'Fomalhaut', 'Boötes', 'Cassiopeia', 'Hydra', 'Perseus', 'Sagittarius', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];
  function mentions(text) {
    return NAMED.filter(function (name) { return text.indexOf(name) >= 0; })
      .concat(Object.keys(ALSO).filter(function (name) { return ALSO[name].test(text); }));
  }
  // An entry as it will be spoken under this sky
  function script(entry, state) {
    return { about: topic(entry, state), turns: entry.slice(2).map(function (line, i) {
      var text = typeof line === 'function' ? line(state) : line, marks = /[ *^>]*$/.exec(text)[0];
      text = text.slice(0, text.length - marks.length);
      return { who: i % 2 ? entry[0] === 'him' ? 'her' : 'him' : entry[0], text: text, names: mentions(text),
        laugh: marks.indexOf('*') >= 0, look: marks.indexOf('^') >= 0, point: marks.indexOf('>') >= 0 };
    }) };
  }
  var heard = [], last = null, count = 0;
  // Something that fits this sky and has not been heard yet, preferably one that `best` likes. After all of them, they start again.
  function pick(list, state, best, always) {
    var fits = list.filter(function (entry) { return !entry[1] || entry[1](state); });
    var fresh = fits.filter(function (entry) { return heard.indexOf(entry) < 0; });
    if (!fresh.length) {
      heard = heard.filter(function (entry) { return fits.indexOf(entry) < 0; });
      fresh = fits.length > 1 ? fits.filter(function (entry) { return entry !== last; }) : fits;
    }
    var liked = fresh.filter(best);
    if (liked.length && (always || Math.random() < .8)) fresh = liked;
    last = fresh[Math.floor(Math.random() * fresh.length)] || null;
    if (last) heard.push(last);
    return last;
  }
  // The next conversation, begun by `who`: first a hello, then mostly the sky
  function start(who, state) {
    var group = count ? ['sky', 'physics', 'sky', 'life'][(count - 1) % 4] : 'hello';
    function begins(entry) { return entry[0] === who; }
    count++;
    var entry = pick(talks[group].filter(begins), state, group === 'sky' ? function (entry) {
      var about = topic(entry, state);
      return about && state.inView(about);              // about something the visitor can see right now
    } : function (entry) { return entry[1]; }, group === 'sky');
    var talk = script(entry || pick(talks.physics.filter(begins), state, Boolean), state);
    talk.hello = group === 'hello';
    return talk;
  }
  // Their answer to a change. `state.away` names whoever is inside the tent. Something about this very place comes first.
  function react(kind, state) {
    var entry = pick(reactions[kind].filter(function (entry) { return entry[0] !== state.away; }), state, function (entry) { return entry[1]; });
    return entry && script(entry, state);
  }
  window.CampTalk = { start: start, react: react, script: script, talks: talks, reactions: reactions };
})();
