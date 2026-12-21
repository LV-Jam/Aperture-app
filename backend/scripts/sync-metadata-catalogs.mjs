import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const target = join(import.meta.dirname, "..", "data", "metadata-catalogs");
const sources = [
  {
    path: "camera-database/camera_data.json",
    url: "https://raw.githubusercontent.com/leavestylecode/CameraDatabase/374a630bac7847f851b3746e82aa528262ef0b5c/data/camera_data.json",
  },
  {
    path: "camera-database/LICENSE",
    url: "https://raw.githubusercontent.com/leavestylecode/CameraDatabase/374a630bac7847f851b3746e82aa528262ef0b5c/LICENSE",
  },
  {
    path: "openmvg/sensor_database_detailed.csv",
    url: "https://raw.githubusercontent.com/openMVG/CameraSensorSizeDatabase/07da7acbf97348405cf859ce76a00ac642ba1fc5/sensor_database_detailed.csv",
  },
  {
    path: "openmvg/LICENSE",
    url: "https://raw.githubusercontent.com/openMVG/CameraSensorSizeDatabase/07da7acbf97348405cf859ce76a00ac642ba1fc5/LICENSE",
  },
  {
    path: "lens-db/lenses.json",
    url: "https://raw.githubusercontent.com/Luminoid/lens-db/66c77e7c55810867c0c35e06dc7c28b99775f602/data/lenses.json",
  },
  {
    path: "lens-db/LICENSE",
    url: "https://raw.githubusercontent.com/Luminoid/lens-db/66c77e7c55810867c0c35e06dc7c28b99775f602/LICENSE",
  },
  {
    path: "lensfun/COPYING.CC_BY-SA_3.0",
    url: "https://raw.githubusercontent.com/lensfun/lensfun/f6becae1fff2016dd4efeaef9373b4d43b995a4c/data/COPYING.CC_BY-SA_3.0",
  },
];

async function download(url) {
  const response = await fetch(url, {
    headers: { "User-Agent": "Aperture-metadata-catalog-sync" },
  });
  if (!response.ok) {
    throw new Error(`Catalog download failed (${response.status}): ${url}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

await mkdir(target, { recursive: true });
for (const source of sources) {
  const destination = join(target, source.path);
  await mkdir(join(destination, ".."), { recursive: true });
  await writeFile(destination, await download(source.url));
}

const lensFunCommit = "f6becae1fff2016dd4efeaef9373b4d43b995a4c";
const lensFunFilesResponse = await fetch(
  `https://api.github.com/repos/lensfun/lensfun/contents/data/db?ref=${lensFunCommit}&per_page=100`,
  { headers: { "User-Agent": "Aperture-metadata-catalog-sync" } },
);
if (!lensFunFilesResponse.ok) {
  throw new Error(`Could not list Lensfun catalog files (${lensFunFilesResponse.status})`);
}

const lensFunFiles = await lensFunFilesResponse.json();
const xmlFiles = lensFunFiles.filter(
  (file) => file.type === "file" && file.name.endsWith(".xml"),
);
if (xmlFiles.length === 0) throw new Error("Lensfun catalog contains no XML files");

const lensFunTarget = join(target, "lensfun", "db");
await mkdir(lensFunTarget, { recursive: true });
await Promise.all(
  xmlFiles.map(async (file) => {
    const url = `https://raw.githubusercontent.com/lensfun/lensfun/${lensFunCommit}/data/db/${file.name}`;
    await writeFile(join(lensFunTarget, file.name), await download(url));
  }),
);

console.info(`Downloaded metadata catalogs to ${target}`);
