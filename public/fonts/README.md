# Fonts

| Folder       | Face                                                                                                                                                                                      | In git |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `vazirmatn/` | Vazirmatn (OFL), loaded by `next/font/local` in `src/app/[locale]/layout.tsx`. The fallback.                                                                                              | yes    |
| `ravi/`      | Ravi, the brand face (FQ-1, FE-FND-03), loaded by `@font-face` in `src/app/globals.css`. Web-licensed, **never committed** (this repository is public; `.gitignore` excludes the folder). | no     |

## Installing Ravi on a machine or server

Copy the twelve `.woff` files below into `public/fonts/ravi/` before `npm run build` (or `npm run dev`). Without them the app builds and runs on Vazirmatn; the browser's 404s for the missing `/fonts/ravi/*.woff` files are expected then, not a bug. `fa` uses Ravi FaNum (Persian digits, ASCII digits included); `en` uses Ravi Fa-En (Latin digits).

| File in `public/fonts/ravi/` | Source in the licensed archive            |
| ---------------------------- | ----------------------------------------- |
| `ravi-fanum-400.woff`        | `Ravi/FaNum/Ravi FaNum 03 Regular.woff`   |
| `ravi-fanum-500.woff`        | `Ravi/FaNum/Ravi FaNum 04 Medium.woff`    |
| `ravi-fanum-600.woff`        | `Ravi/FaNum/Ravi FaNum 05 SemiBold.woff`  |
| `ravi-fanum-700.woff`        | `Ravi/FaNum/Ravi FaNum 06 Bold.woff`      |
| `ravi-fanum-800.woff`        | `Ravi/FaNum/Ravi FaNum 07 ExtraBold.woff` |
| `ravi-fanum-900.woff`        | `Ravi/FaNum/Ravi FaNum 08 Black.woff`     |
| `ravi-faen-400.woff`         | `Ravi/Fa-En/Ravi FA-EN 03 Regular.woff`   |
| `ravi-faen-500.woff`         | `Ravi/Fa-En/Ravi FA-EN 04 Medium.woff`    |
| `ravi-faen-600.woff`         | `Ravi/Fa-En/Ravi FA-EN 05 SemiBold.woff`  |
| `ravi-faen-700.woff`         | `Ravi/Fa-En/Ravi FA-EN 06 Bold.woff`      |
| `ravi-faen-800.woff`         | `Ravi/Fa-En/Ravi FA-EN 07 ExtraBold.woff` |
| `ravi-faen-900.woff`         | `Ravi/Fa-En/Ravi FA-EN 08 Black.woff`     |

From the front-end root, with `SRC` pointing at the extracted archive's `Ravi` folder:

```sh
SRC=/path/to/Ravi
mkdir -p public/fonts/ravi
for pair in 400:"03 Regular" 500:"04 Medium" 600:"05 SemiBold" 700:"06 Bold" 800:"07 ExtraBold" 900:"08 Black"; do
  w=${pair%%:*}; name=${pair#*:}
  cp "$SRC/FaNum/Ravi FaNum $name.woff" "public/fonts/ravi/ravi-fanum-$w.woff"
  cp "$SRC/Fa-En/Ravi FA-EN $name.woff" "public/fonts/ravi/ravi-faen-$w.woff"
done
git check-ignore -v public/fonts/ravi/ravi-fanum-400.woff   # must print the .gitignore rule
```
