# AFTERIMAGE

A browser playable, original neon grid puzzle. Stage 1 includes movement, walls, waiting, keyboard and touch controls, and a move counter. No dependencies or build step are required.

## Run locally

Open `index.html` in a modern browser. The JavaScript uses native ES modules; if your browser blocks modules from `file://`, run a static server from this folder (for example `python -m http.server 8000`) and open `http://localhost:8000`.

## Run the browser tests

Open `tests.html` using the same method. The page reports individual movement engine checks.

## Publish with GitHub Pages

This folder currently has no Git repository or remote configured. To publish it, create a GitHub repository, then from this folder run:

```sh
git init
git add .
git commit -m "Build AFTERIMAGE Stage 1"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

In the repository, open **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/ (root)`, then save. GitHub will show the public URL on that page when deployment completes. All asset references are relative so project subdirectory URLs work.
