// Tool registry: each tool group appends one export here. src/lib/storefront.ts reads every
// exported array at build time (title, href, description, group).
export { FILE_TOOLS } from './files/tools';
export { FINANCE_REGISTRY } from './finance/tools';
export { DEV_TOOLS } from './dev/tools';
