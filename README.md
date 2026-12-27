# iNaturalist Tools

A suite of companion tools for [iNaturalist](https://www.inaturalist.org) — explore your observations, track your progress, and find what to go look for next. Built with vanilla HTML, CSS, and JavaScript, no build step, no external dependencies.

**Live site:** https://glauberramos.github.io/inat/

## The tools

### Your stats & progress

- **User Profile** — detailed stats: observation quality grades, identification categories, threatened/endemic/introduced/native species, streaks, and a world coverage map
- **Achievements** — milestones and badges earned from your observations
- **Lifelist Timeline** — your species sorted by first observation date
- **Tree of Life** — how much of the tree of life have you seen? Progress across any taxonomic rank
- **Country States** — track observations across the states of the US, Brazil, Canada, Australia, and France on interactive maps
- **Field Card** — turn your stats into a shareable card you can download
- **Sticker Collage** (formerly Bird Collage) — every bird and mammal species you've observed as a sticker: birds from [huashu-bird-sticker](https://github.com/alchaincyf/huashu-bird-sticker), mammals from [mammal-stickers](https://github.com/glauberramos/mammal-stickers) (both CC BY 4.0). Show birds, mammals or both; filter by place or project, date range, months, group, photos or sounds, quality and native/endemic/introduced; sized by body mass (or true size); download for Instagram (post, story) or as a 4K wallpaper. Inspired by [Everybird](https://everybird.yusuftaleb.com/)

### Explore your species

- **SpeciesDex** — find the species you're missing nearby, Pokédex-style: the most observed species in a place, marked with the ones you've already seen
- **Fresh Nearby** — species seen in a place over the last 7, 14 or 30 days that you haven't recorded yet, compared with all your observations or only those from that place
- **Species Observed** — browse and filter all species you've observed (includes a "My Rarest Species" view — your species with the fewest observations worldwide)
- **Observations** — browse observations by user, place or project, 200 per page, with the same filters as Species Observed
- **Species Identified** — browse species you've identified for others
- **First Observer** / **First Identifier** — species you were the first to record or identify on iNaturalist

### Compare & discover

- **Location Species Compare** — compare species between two places
- **Users Species Compare** — compare species between two users
- **Project Search** — find iNaturalist projects by name and location
- **iNaturalist Top Users** — top observers and identifiers in any place or project, ranked by observations, species, or identifications, with your own position highlighted

### Create & embed

- **Widget Builder** — create embeddable observation widgets for any website
- **Draft Observations** — create drafts, edit images, and submit (beta)

## Running locally

No server or build required. Clone the repo and open `index.html` in your browser — the pages work over `file://`. An internet connection is needed, since everything is fetched live from the iNaturalist API.

## Technical details

- Vanilla HTML/CSS/JS, no external dependencies
- Data comes from the [iNaturalist API](https://api.inaturalist.org/v1/docs/) (observations, species counts, identifications, users, places, projects)
- Species counts use `verifiable=true` to match what iNaturalist's own Explore pages show
- Responsive design with dark mode
