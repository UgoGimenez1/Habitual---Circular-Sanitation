# Website

`npm run build` creates the site in `dist/website` from:

- `home.html`: homepage text
- `style.css`: layout
- `../content/published/`: every article, newest first
- `../brand/`: logo, colours, type and photos

It also creates the article index, RSS feed, sitemap and link previews.

## Before launch, in `site.config.json`

1. Fill in `contacto`. Contact buttons stay hidden while it is empty.
2. Set `url` to the final web address, because every shared link uses it.
3. Set `publicado` to `true`, which lets search engines list the site.

Links carry `utm_` tags naming the channel. Counting visits also needs an analytics service, which is not installed.
