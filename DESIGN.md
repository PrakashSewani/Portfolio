# Design — The Stand

Someone takes the stand, says a few things worth hearing, and hands over. The page is that talk.

## Idea

My work is one story told many times: eight devices into one panel, scattered logins into one sign-in,
three AI providers behind one API. **Many parts, one system.** So the page has one object: 675 bars
that keep rebuilding themselves. Each shape has to explain its line, not decorate it.

| Scene | The bars become | Because |
| --- | --- | --- |
| Name | PRAKASH SEWANI, standing on a black lacquer floor | I take the stand |
| Speech | a cloud of loose parts, tumbling | parts that never learned to work together |
| Eight devices. One panel. | eight panels, each in its own colour, that dock into one with a live chart | a config-driven panel; visitors can switch device, and it takes that device's colour |
| 10% → 85% | a building at night that goes up floor by floor; a brighter band keeps passing over it | each lit window is covered code, and the tests keep running |
| 675 → 91 | red that spreads over the same wall, then falls straight down until 91 are left in a calm light | one bar per point, counted by the tests |
| Then I go home and build my own. | a house at night with one window lit, built from the bars that fell | the office had a wall of lit windows, home has one, and it is mine |
| NexusRelay | three streams through one gate with two lights running round it | one API in front of three providers, checking every request |
| Jury Forge | seven slabs around a page of white, red and green lines; a light goes down it and their eyes follow | a jury reading a pull request, then its verdict |
| CodeAtlas AI | a planet filling the screen, six satellites going round it like electrons and lighting the ground they pass (a whole globe on phones and open foldables) | one map, six specialists reading it |
| Noobie | a four-colour dial whose needle climbs from green to red | four levels of risk: the newer the domain, the redder |
| Class Spy | `.btn`, which opens into `{ }` with coloured rules inside | hover over a class name, see the CSS behind it |
| How I got here | three steps with lit edges, built from the ground up | three stages |
| Contact | YOUR TURN from edge to edge (two lines on phones), and the house lights come up. Type a name and the bars spell it | the visitor takes the stand |

## Rules

1. **One line, one object, one screen.** If a scene needs a second paragraph, cut the scene.
2. **Colour is light.** The interface is black, white and grey. Colour only comes from the lamps in
   `MOODS` or from a bar that is switched on. Only a lamp gets a halo; metal has to be bright enough to earn one.
3. **The visitor drives, and never ends up nowhere.** Everything follows the scroll and runs backwards, and the camera
   moves as long as the page does. Whoever stops halfway is taken on to the next finished shape, at the speed they
   had: no stop shows rubble, a half-counted number or a screen without words. Sections change in place, so nothing
   scrolls past. The pointer is a torch, a click is a shockwave. What moves by itself says what the shape is for, and
   nothing else does. Two exceptions: the speech lights up at reading pace, and the panel goes through its eight
   devices by itself until somebody picks one, because people who only scroll would never see it rebuild. It does not
   do that with reduced motion.
4. **Nothing invented.** Every number comes from the résumé. 91 bars really stay up.
   And no bar where it doesn't belong: a slice of a letter is one plank, letters stand level, every box in the heap
   rests on something, and nothing shines through the planet.
5. **The words never wait.** Text paints first and scrolls from the first moment. No preloader.
6. **Sides have a reason.** Work stays on the right, because the lit wall turns into the red one in place. The
   projects are separate things, so they change sides, with one that fills the screen in the middle. The steps
   stay right because they climb that way.
7. **Sections have no address.** Buttons scroll; the URL never changes. A refresh starts from the top, and coming
   back from a link returns to the same place (the script at the top of `index.html`).

## Type and colour

Schibsted Grotesk, one family, one file. Its slab "I" gives SEWANI a shape worth building.
Headlines 700–800 with tight tracking, body 400, sentence case, no labels above headings.

| Token | Dark | House lights up |
| --- | --- | --- |
| `--bg` | `#000` | `#f4f4f4` |
| `--ink` | `#f5f5f5` | `#0a0a0a` |
| `--soft` | `#c9c9c9` | `#565656` |

`--soft` is this light because it sits on lit floor, not on black: it has to clear 4.5:1 there.

## When the stage can't run

- **No JavaScript:** an ordinary page, one section under the other.
- **No WebGL, or only in software:** the words alone, with the lines about the sculpture left out.
- **The graphics card drops the page:** the words are back at once, and the stage as soon as the card is.
- **Reduced motion:** every shape is shown finished; no smoothing, ripple or pointer effects.
- **Slow device:** resolution steps down until frames keep up, but not when it is the browser that draws less often
  to save power. No screen gets more than 3.8 million pixels: above that nobody sees the difference.
- **Nobody there:** drawing stops after 30 seconds without input, and carries on where it was.

## Bars to clear

Lighthouse 95+ on mobile, 100 for accessibility. No frame over 20 ms while scrolling on a laptop.
Text 4.5:1 against what is really behind it, reflections included (3:1 for headlines).
Check Safari as well as Chrome, a 660 px tall phone, and an open foldable, with the address bar showing and gone:
that is where things break first.
