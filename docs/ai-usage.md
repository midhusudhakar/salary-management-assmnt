# How AI was used

The brief asks for the use of AI tools. This project was built with Claude Code.

**Who did what.** I chose the technologies and the design below. Claude explained each step and wrote the code. I ran and tested
every step on my own machine before pushing it, and asked for changes where I wanted something different.

## My instructions

The assessment brief, and these requirements:

1. The architecture should show system design skills.
2. It must be highly scalable, with Docker for development and for deployment on Kubernetes.
3. Use a queue and a cache.
4. Use Make for machine setup, image builds and every other task that we repeat.
5. PostgreSQL, the queue and the cache run inside the single container with the backend and the frontend. When it scales, the
   app connects to external ones.
6. Seed on a fresh start only, not after a restart.
7. Test the API with Playwright. `make apitest` builds the image, starts the app, seeds, runs the tests and writes a report.
8. Node.js and Express for the backend, Next.js and Mantine for the frontend.
9. Build it step by step, and push after each concept.

## Where I steered it

- Claude first produced the whole application at once. I stopped that and had it rebuilt in small steps that I could follow and test.
- Claude started with a separate PostgreSQL container for development. I had PostgreSQL moved into our own image, so that
  development runs the same way as the single container.
- Claude made separate images for development and production. I had them replaced by one image with a setting for the mode, so that
  nobody can use the wrong one.
- I left Kubernetes out for now. Running many containers with Docker already shows that the app can scale.

## Mistakes that testing found

- **A slow list.** Every search read all 10,000 rows, until measuring showed it and indexes were added.
- **Tests that needed a newer Node.js.** Playwright refused to start with the Node.js 18 on my laptop. Now it runs in a container.
- **A hidden panel.** The "Saved" message covered part of the salary history, so it moved to the other side of the screen.
