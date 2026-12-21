# Metadata validation catalogs

The checked-in catalog snapshots are pinned to these upstream revisions:

- [CameraDatabase](https://github.com/leavestylecode/CameraDatabase), commit `374a630bac7847f851b3746e82aa528262ef0b5c` (MIT)
- [CameraSensorSizeDatabase](https://github.com/openMVG/CameraSensorSizeDatabase), commit `07da7acbf97348405cf859ce76a00ac642ba1fc5` (MIT)
- [LensDB](https://github.com/Luminoid/lens-db), commit `66c77e7c55810867c0c35e06dc7c28b99775f602` (CC BY-NC-SA 4.0)
- [Lensfun database](https://github.com/lensfun/lensfun/tree/master/data/db), commit `f6becae1fff2016dd4efeaef9373b4d43b995a4c` (CC BY-SA 3.0)

The upstream license texts are included beside each catalog. LensDB data has been
transformed only for lookup/indexing by this application; this derived catalog
is provided under CC BY-NC-SA 4.0. Changes to the catalog sources can be pulled
with `npm run catalogs:sync`.
