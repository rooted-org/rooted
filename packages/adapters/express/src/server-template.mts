import { buildMiddlewareBlock, buildServerPreamble } from '@rooted/adapter'

/**
 * Builds the `server.mjs` that ships in the output directory. Everything up to the Express instance is shared with the other node adapters;
 * what follows is the part only Express does.
 */
export function buildExpressTemplate(hasMiddleware: boolean): string {
	const preamble = buildServerPreamble({
		frameworkImports: `import express from 'express'`,
		hasMiddleware,
	})

	// A sub-app mounted at the base sees /api/ping for /gym/api/ping, like the dev server does
	const mountMiddleware = hasMiddleware
		? `const middlewareApp = express()
middlewareApp.disable('x-powered-by')
await registerMiddleware(middlewareApp)
app.use(base, middlewareApp)
`
		: ''

	return `${preamble}const app = express()
// No x-powered-by header: there's no reason to tell every visitor which server and framework this is
app.disable('x-powered-by')
${buildMiddlewareBlock(hasMiddleware)}${mountMiddleware}
// Canonical slash, after your middleware so an API route it owns is never
// redirected out from under it.
app.use((req, res, next) => {
  const target = (req.method === 'GET' || req.method === 'HEAD') ? canonicalRedirect(req.url) : undefined
  if (target) return res.redirect(301, target)
  next()
})

// Serves all pre-rendered HTML files and static assets automatically, but not the server's own files
const serveStatic = express.static(__dirname)
app.use(base, (req, res, next) => isServerFile(req.path) ? next() : serveStatic(req, res, next))

// Parameterized routes: Express 5 reads :param and *wildcard the same way the route table writes them
for (const route of dynamicRoutes) {
  app.get(prefix + route, (_req, res) =>
    res.status(200).type('html').send(fallbackHtml)
  )
}

// Anything else is a real 404. Navigations still get the SPA shell so the
// browser-side router can render a 404 page; everything else gets an empty
// body, because answering an image request with HTML only confuses things.
app.use((req, res) => {
  if (!(req.headers.accept ?? '').includes('text/html')) return res.status(404).end()
  res.status(404).type('html').send(fallbackHtml)
})

const port = Number(process.env.PORT ?? 3000)
app.listen(port, '0.0.0.0', () => console.log(\`Listening on http://0.0.0.0:\${port}\`))
`
}
