# VisionAI — Image Classification Engine

A fullstack web app that classifies uploaded images using a custom-trained deep learning model (`best.pt`). Users drag-and-drop or browse an image, the backend runs PyTorch/YOLOv8 inference, and results (label + confidence score) appear with smooth animations. Recent predictions are stored and shown in a history sidebar.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/image-classifier run dev` — run the React frontend (port 25737)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite + Tailwind + Framer Motion (deep navy/cyan theme)
- API: Express 5 + Multer (file uploads)
- DB: PostgreSQL + Drizzle ORM (`predictions` table)
- ML: Python 3.11 + PyTorch (CPU) + Ultralytics YOLOv8
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — API contract (source of truth)
- `lib/db/src/schema/predictions.ts` — DB schema for prediction history
- `artifacts/api-server/src/routes/predict.ts` — `/api/predict` and `/api/predict/history` routes
- `artifacts/api-server/src/scripts/predict.py` — Python inference script (spawned as subprocess)
- `artifacts/image-classifier/src/` — React frontend
- `attached_assets/best_1781377599725.pt` — PyTorch/YOLOv8 classification model

## Architecture decisions

- The `/api/predict` endpoint is NOT in the OpenAPI spec because multipart/form-data with binary fields generates browser-only `File`/`Blob` types that conflict with the server-side Zod lib. The frontend uses raw `fetch` with `FormData` instead.
- The Express server spawns a Python subprocess (`predict.py`) for inference to avoid running PyTorch natively in Node.js.
- PyTorch is installed CPU-only (`torch --index-url .../whl/cpu`) to avoid disk quota issues from CUDA packages.
- Prediction history is stored in PostgreSQL and served via a generated React Query hook.

## Product

- Upload any JPG, PNG, WebP, or GIF image
- Backend preprocesses the image and runs it through `best.pt`
- Frontend shows the top classification label + confidence % with animated confidence bars
- Top-5 alternative predictions displayed with staggered animations
- Recent prediction history shown in sidebar, auto-refreshed after each prediction

## Gotchas

- Python subprocess timeout is 120s — first inference may take longer due to model loading
- Run `pip install torch --index-url https://download.pytorch.org/whl/cpu --no-cache-dir` and `pip install ultralytics --no-cache-dir` if packages are missing after environment reset
- The model path is resolved from `attached_assets/best_1781377599725.pt` at workspace root

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
