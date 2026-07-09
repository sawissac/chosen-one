This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Database

Postgres runs in Docker and **must** be the `pgvector` image — the knowledge base stores
embeddings in a `vector(768)` column:

```bash
pnpm docker:up        # pgvector/pgvector:pg15
pnpm prisma:generate  # generated client is git-ignored
pnpm prisma:migrate   # creates the `vector` extension + HNSW index
```

## Knowledge base (RAG)

Each project has a knowledge base. Documents are chunked, embedded, and stored in
pgvector; at chat time the most similar chunks are retrieved and prepended to the
system prompt. Toggle it per message with the **Knowledge** button in the chat panel.

Embeddings are pinned **per project** (Settings → Embedding Settings). Both supported
models produce 768-dimension vectors:

- **Ollama** — `nomic-embed-text`. Local and free; run `ollama pull nomic-embed-text` first.
- **Google** — `gemini-embedding-001`. Uses the project's Google API key.

The provider is locked once a project has embedded documents — vectors from different
models are not comparable. Delete the documents to switch.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
