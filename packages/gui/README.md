# GUI

## Look and feel

The GUI is a generic tool. It carries no brand.

It is sober and square, like a scientific instrument:

- No rounded corners.
- Two panels side by side, each one half of the page: the query on the left,
  its result on the right.

## Colors

Color is for the data. The UI stays monochrome, in a low-saturation
aubergine. The values are in `src/styles/index.scss`.

The JSON that agents get has syntax colors, in low saturation too.

On the map, the main contrast is between claims in the result and the
others.

Cluster colors come from iwanthue, up to about 15 clusters. Clusters past
that limit get a placeholder color. It differs from the color of hidden
claims.

## Fonts

IBM Plex Sans for text, IBM Plex Mono for queries and identifiers. They
are served with the GUI, so that a release works offline.

## Icons

All icons come from Phosphor, through `react-icons/pi`.

## Bootstrap

Bootstrap carries the look, through its SASS variables in
`src/styles/index.scss`.
