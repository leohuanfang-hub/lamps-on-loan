# Add a piece

1. Read `STYLE.md`. A piece has to look as if the same hand printed it.
2. Export one GLB: metres, front facing +Z, floor at y = 0, unlit materials, pictures inside the file, 3 MB or less.
3. Put it in `assets/pieces/` and add a row to `assets/manifest.json` with `id`, `name`, `kind`, `tags`, `size_m`, `front`, `file`, `bytes`, `maker` and `set`, which is `everyday`. Add a 160 x 160 picture as `assets/previews/<id>.webp` and name it in `preview`.
4. In `maker`, say who made it and how, including any AI tool. Only send work you made or have the right to give away. No brands, and no characters from films or games.
5. Run `npm run check`, then `npm start`, and add a screenshot of the piece to your pull request.

By sending a pull request you agree that your code is shared under MIT and your assets under the terms in [LICENSE-ASSETS.md](LICENSE-ASSETS.md).
