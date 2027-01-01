# 3D car models — attribution

APEX GP's cars are real-time 3D models from the
[Khronos glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets),
loaded at runtime with three.js `GLTFLoader` (see `src/drive/carModel.ts`).

| File | Model | Author | License |
| --- | --- | --- | --- |
| `car-concept.glb` | Car Concept (red two-tone coupe) | Khronos Group sample asset | [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/) |
| `milk-truck.glb` | Cesium Milk Truck | Cesium | [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/) |

Notes:

- The milk truck's branding is **not** used in-game: its textured body material
  (which carries the Cesium logo) is replaced with a plain tinted material at
  load time. Only the unbranded geometry, glass, trim and wheels are shown.
- Both models retain their CC-BY-4.0 terms; see the upstream LICENSE files for
  the full text. Trademarks/logos of Khronos Group and Cesium are excluded,
  per the upstream license notes.

## Track scenery (`models/track/*.glb`)

Circuit dressing (trees, rocks, mountains, buildings, grandstand, lamps,
cones, barriers, billboards) comes from
[mintdotgg/free-low-poly-models](https://github.com/mintdotgg/free-low-poly-models),
licensed [CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/) —
no attribution required, credited here for completeness. Models are renamed
on copy (e.g. `curved-palm-tree.glb` → `palm-a.glb`); see
`src/drive/trackModel.ts` for the kind→file map. The billboard's brand
artwork is dropped at load (vertex-color bake), like the milk truck.
