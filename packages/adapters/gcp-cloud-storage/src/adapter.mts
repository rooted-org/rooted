import { staticAdapter } from '@rooted/adapter'

import type { AdapterRoutes } from '@rooted/adapter'
import type { Plugin } from 'vite'

/**
 * Options for {@link gcpCloudStorageAdapter}.
 */
export type GcpCloudStorageAdapterOptions = {
	/**
	 * Manual route list for projects that don't use `generateRouteManifest`.
	 * See {@link AdapterRoutes}.
	 */
	routes?: AdapterRoutes
}

/**
 * Adapter for Google Cloud Storage static website hosting.
 *
 * Writes pre-rendered HTML files and a `404.html` SPA shell.
 * A bucket has no website config until you set one, so do that once:
 *
 * ```sh
 * gcloud storage buckets update gs://<bucket> --web-main-page-suffix=index.html --web-error-page=404.html
 * ```
 *
 * GCS only applies that config to requests that reach the bucket through your own domain.
 * Links like `storage.googleapis.com/<bucket>/plants/3/` don't get `index.html` or `404.html`.
 * A plain CNAME to `c.storage.googleapis.com` only does HTTP.
 * For HTTPS on your domain you need a Cloud Load Balancer in front of the bucket.
 *
 * @example `vite.config.ts`
 * ```ts
 * import { rootedManifest } from '@rooted/application'
 * import { gcpCloudStorageAdapter } from '@rooted-adapters/gcp-cloud-storage'
 *
 * export default rootedManifest({
 *   plugins: [gcpCloudStorageAdapter()],
 * })
 * ```
 */
export function gcpCloudStorageAdapter(options?: GcpCloudStorageAdapterOptions): Plugin[] {
	return staticAdapter({ name: 'rooted:gcp-cloud-storage', routes: options?.routes })
}
