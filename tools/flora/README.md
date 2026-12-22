Scripts that made the textures in `public/tex/flora`. Work folder: `flora-work/` (ignored by git), pictures in `flora-work/gen/`.

1. `gen.sh flora-work bark ivy ...` makes source pictures from `prompts/` with the image model.
2. `bake.sh flora-work` packs them: `bake.py` = leaf atlas (colour, alpha, normal, roughness, translucency) and `src/world2/flora/atlas.js`, `tile.py` = tiling bark, moss, muscle, waterfall and lava.
