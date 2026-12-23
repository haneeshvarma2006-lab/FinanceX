import { defineCloudflareConfig } from '@opennextjs/cloudflare';

// No incremental cache: every page is rendered per person, so there is nothing to keep.
export default defineCloudflareConfig();
